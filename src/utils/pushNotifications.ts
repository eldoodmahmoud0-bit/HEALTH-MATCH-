import type { PushOfferNotification } from '../types/healthMatch';

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerNotificationServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration('/');
    if (existing) {
      return existing;
    }
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return registration;
  } catch {
    return null;
  }
}

export async function getCurrentPushSubscriptionStatus(): Promise<{
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  subscribed: boolean;
  endpoint: string | null;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { supported: false, permission: 'unsupported', subscribed: false, endpoint: null };
  }
  const permission = Notification.permission;
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return {
      supported: true,
      permission,
      subscribed: permission === 'granted',
      endpoint: null,
    };
  }
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    return {
      supported: true,
      permission,
      subscribed: Boolean(sub) || permission === 'granted',
      endpoint: sub?.endpoint || null,
    };
  } catch {
    return { supported: true, permission, subscribed: permission === 'granted', endpoint: null };
  }
}

export async function subscribeToOfferPushNotifications(): Promise<{
  ok: boolean;
  permission: NotificationPermission | 'unsupported';
  webPushRegistered: boolean;
  message: string;
}> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      ok: true,
      permission: 'unsupported',
      webPushRegistered: false,
      message: 'تم تفعيل التنبيهات الحية داخل التطبيق لإشعارك فور صدور إعلانات الشركات الجديدة.',
    };
  }

  let permission: NotificationPermission = Notification.permission;
  if (permission === 'default') {
    try {
      permission = await Notification.requestPermission();
    } catch {
      permission = Notification.permission;
    }
  }

  if (permission === 'denied') {
    return {
      ok: false,
      permission,
      webPushRegistered: false,
      message: 'تم حظر إشعارات المتصفح من إعدادات الجهاز — ستظل تصلك التنبيهات الحية داخل التطبيق.',
    };
  }

  const reg = await registerNotificationServiceWorker();
  if (reg && 'PushManager' in window) {
    try {
      const keyRes = await fetch('/api/push/vapid-public-key');
      if (keyRes.ok) {
        const { publicKey } = (await keyRes.json()) as { publicKey?: string };
        if (publicKey) {
          let subscription = await reg.pushManager.getSubscription();
          if (!subscription) {
            subscription = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(publicKey),
            });
          }
          await fetch('/api/push/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subscription: subscription.toJSON() }),
          });
          return {
            ok: true,
            permission,
            webPushRegistered: true,
            message: 'تم تفعيل إشعارات الدفع لإعلانات الشركات والعروض الجديدة بنجاح!',
          };
        }
      }
    } catch {
      // Fallback gracefully to direct Browser Notification + SSE when PushManager is unavailable in preview iframe
    }
  }

  return {
    ok: permission === 'granted',
    permission,
    webPushRegistered: false,
    message:
      permission === 'granted'
        ? 'تم تفعيل إشعارات المتصفح والتنبيهات الفورية لإعلانات الشركات الجديدة!'
        : 'تم تفعيل التنبيهات الحية داخل التطبيق لإعلانات الشركات الجديدة.',
  };
}

export async function unsubscribeFromOfferPushNotifications(): Promise<void> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration('/');
    const sub = reg ? await reg.pushManager.getSubscription() : null;
    if (sub) {
      await fetch('/api/push/unsubscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      });
      await sub.unsubscribe();
    }
  } catch {
    // Ignore errors
  }
}

export async function showBrowserNotificationForOffer(notif: PushOfferNotification): Promise<void> {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const options: NotificationOptions = {
    body: notif.body,
    icon: '/icon-192x192.png',
    badge: '/icon-192x192.png',
    dir: 'rtl',
    lang: 'ar',
    tag: `hm-offer-${notif.promotionId || notif.id}`,
    data: { promoCode: notif.promoCode, brandId: notif.brandId },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration('/');
      if (reg) {
        await reg.showNotification(notif.title, options);
        return;
      }
    }
  } catch {
    // Fallback to Notification constructor
  }

  try {
    new Notification(notif.title, options);
  } catch {
    // Ignore restricted environments
  }
}
