// Service Worker for HEALTH MATCH Web Push Notifications (25%+ Offers)

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  let payload = {
    title: '🔥 عرض خصم 25% من HEALTH MATCH!',
    body: 'تتوفر باقة عروض بخصم 25% لفترة محدودة — اشتري قبل نفاذ الكمية!',
    promoCode: 'SAVE25',
    promotionId: '',
    brandId: 'all',
    image: '/assets/aistudio/Gemini_Generated_Image_4ax1fj4ax1fj4ax1_959b88cf.jpg',
    url: '/',
  };

  try {
    if (event.data) {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    }
  } catch {
    if (event.data) {
      payload.body = event.data.text() || payload.body;
    }
  }

  const options = {
    body: payload.body,
    icon: '/assets/aistudio/Gemini_Generated_Image_4ax1fj4ax1fj4ax1_959b88cf.jpg',
    badge: '/assets/aistudio/Gemini_Generated_Image_4ax1fj4ax1fj4ax1_959b88cf.jpg',
    image: payload.image || undefined,
    dir: 'rtl',
    lang: 'ar',
    tag: payload.promotionId ? `hm-offer-${payload.promotionId}` : 'hm-offer-25',
    renotify: true,
    requireInteraction: true,
    data: {
      url: payload.url || '/',
      promoCode: payload.promoCode,
      promotionId: payload.promotionId,
      brandId: payload.brandId,
    },
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.postMessage({
            type: 'HM_PUSH_NOTIFICATION_CLICK',
            data: event.notification.data || {},
          });
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
