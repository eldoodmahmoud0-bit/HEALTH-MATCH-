// HEALTH MATCH Offline-First Service Worker
// Caches core HTML, CSS, JS, images, logos, and read-only catalog/offer data.
// Strictly bypasses supabase.co and app_settings (network-only) so maintenance mode
// and live system status always reflect immediately on mobile devices.

const CACHE_NAME = 'health-match-v10';
const SHELL_CACHE = `${CACHE_NAME}-shell`;
const RUNTIME_CACHE = `${CACHE_NAME}-runtime`;
const DATA_CACHE = `${CACHE_NAME}-data`;
const ACTIVE_CACHES = new Set([SHELL_CACHE, RUNTIME_CACHE, DATA_CACHE]);

// Replaced at build time by vite-plugin-pwa injectManifest; empty array in dev mode
const WB_MANIFEST = self.__WB_MANIFEST || [];

const CORE_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/manifest.webmanifest',
  '/icon.svg',
  '/icon-192x192.png',
  '/icon-512x512.png',
  '/pwa-maskable-512x512.png',
  '/apple-touch-icon.png',
  '/assets/aistudio/Gemini_Generated_Image_a1082149c6ede6bc_56146818.png',
  '/assets/branches/storefront.jpg',
  '/assets/branches/organic-aisle.jpg',
  '/assets/branches/gf-bakery.jpg',
  '/assets/branches/skincare-counter.jpg',
  '/assets/branches/coastal-boutique.jpg',
  '/assets/branches/express-pickup.jpg',
  '/assets/branches/gf-shelves.jpg',
  '/assets/branches/derma-care.jpg',
  '/assets/branches/oat-beverages.jpg',
  '/assets/branches/safe-pantry.jpg',
];

function collectPrecacheUrls() {
  const urlSet = new Set(CORE_SHELL_ASSETS);
  if (Array.isArray(WB_MANIFEST)) {
    for (const entry of WB_MANIFEST) {
      const rawUrl =
        typeof entry === 'string'
          ? entry
          : entry && typeof entry.url === 'string'
            ? entry.url
            : '';
      if (!rawUrl) continue;
      const normalized = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
      if (normalized.split('?')[0].toLowerCase() === '/version.json') continue;
      urlSet.add(normalized);
    }
  }
  return Array.from(urlSet);
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      const urls = collectPrecacheUrls();
      await Promise.allSettled(
        urls.map(async (url) => {
          try {
            const response = await fetch(url, { cache: 'reload' });
            if (response && response.ok) {
              await cache.put(url, response.clone());
            }
          } catch {
            // Skip individual non-critical asset failures during install
          }
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames.map((name) => {
          if (!ACTIVE_CACHES.has(name)) {
            return caches.delete(name);
          }
          return Promise.resolve(false);
        })
      );
      await self.clients.claim();
    })()
  );
});

function isViteDevRequest(url) {
  const pathname = url.pathname.toLowerCase();
  if (
    pathname.startsWith('/@vite') ||
    pathname.startsWith('/@react-refresh') ||
    pathname.startsWith('/@fs/') ||
    pathname.startsWith('/@id/') ||
    pathname.startsWith('/node_modules/')
  ) {
    return true;
  }
  if (
    pathname.startsWith('/src/') &&
    !pathname.startsWith('/src/assets/')
  ) {
    return true;
  }
  const params = url.searchParams;
  if (params.has('t') || params.has('import') || params.has('direct') || params.has('html-proxy')) {
    return true;
  }
  return false;
}

function isLiveNetworkOnlyUrl(url) {
  const href = url.href.toLowerCase();
  const host = url.hostname.toLowerCase();
  const pathname = url.pathname.toLowerCase();
  return (
    isViteDevRequest(url) ||
    host === 'supabase.co' ||
    host.endsWith('.supabase.co') ||
    href.includes('supabase.co') ||
    href.includes('app_settings') ||
    pathname.includes('app-settings') ||
    pathname.startsWith('/assets/audio/') ||
    pathname.startsWith('/api/media/') ||
    pathname.endsWith('.mp3') ||
    pathname.endsWith('.wav') ||
    pathname.endsWith('.m4a') ||
    pathname.endsWith('.ogg') ||
    pathname === '/api/notifications/stream' ||
    pathname === '/version.json'
  );
}

function isCacheableStaticOrAppAsset(url) {
  if (isLiveNetworkOnlyUrl(url)) return false;
  if (url.origin !== self.location.origin) {
    return (
      url.hostname === 'fonts.googleapis.com' ||
      url.hostname === 'fonts.gstatic.com'
    );
  }
  if (url.pathname.startsWith('/api/')) {
    return false;
  }
  return true;
}

function isReadOnlyCacheableApi(url) {
  if (isLiveNetworkOnlyUrl(url)) return false;
  if (url.origin !== self.location.origin) return false;
  return (
    url.pathname === '/api/promotions' ||
    url.pathname === '/api/notifications' ||
    url.pathname === '/api/config'
  );
}

async function networkFirstWithCacheFallback(request, cacheName, isNavigation) {
  const cache = await caches.open(cacheName);

  try {
    const networkResponse = await fetch(request);
    if (
      networkResponse &&
      (networkResponse.ok || networkResponse.type === 'opaque')
    ) {
      await cache.put(request, networkResponse.clone());
    }
    return networkResponse;
  } catch {
    const cachedExact = await caches.match(request);
    if (cachedExact) return cachedExact;

    const cachedIgnoreSearch = await caches.match(request, { ignoreSearch: true });
    if (cachedIgnoreSearch) return cachedIgnoreSearch;

    if (isNavigation) {
      const cachedIndex =
        (await caches.match('/index.html')) || (await caches.match('/'));
      if (cachedIndex) return cachedIndex;
    }

    const url = new URL(request.url);
    if (url.pathname === '/api/promotions') {
      return new Response(JSON.stringify({ promotions: [], offline: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
    if (url.pathname === '/api/notifications') {
      return new Response(JSON.stringify({ notifications: [], offline: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }
    if (url.pathname === '/api/config') {
      return new Response(JSON.stringify({ mapsApiKey: '', offline: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
      });
    }

    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  // Strictly network-only: never cache or intercept supabase.co, app_settings, or audio range requests
  if (request.headers.has('range') || isLiveNetworkOnlyUrl(url)) {
    return;
  }

  if (request.method !== 'GET') return;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  const isNavigation =
    request.mode === 'navigate' ||
    (request.headers.get('accept') || '').includes('text/html');

  if (isNavigation) {
    event.respondWith(networkFirstWithCacheFallback(request, SHELL_CACHE, true));
    return;
  }

  if (isReadOnlyCacheableApi(url)) {
    event.respondWith(networkFirstWithCacheFallback(request, DATA_CACHE, false));
    return;
  }

  if (isCacheableStaticOrAppAsset(url)) {
    event.respondWith(networkFirstWithCacheFallback(request, RUNTIME_CACHE, false));
  }
});

// Background Sync notification bridge
self.addEventListener('sync', (event) => {
  if (event.tag === 'hm-offline-sync') {
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
        for (const client of clients) {
          client.postMessage({ type: 'HM_SYNC_NOW' });
        }
      })
    );
  }
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    void self.skipWaiting();
  }
});

// Web Push & Notification Handlers
self.addEventListener('push', (event) => {
  let payload = {
    title: '🔥 عرض جديد من HEALTH MATCH!',
    body: 'تتوفر باقة عروض جديدة لمنتجات الحساسية — اطلب الآن عبر 15260!',
    promoCode: 'HMSAFE',
    promotionId: '',
    brandId: 'all',
    image: '/icon-512x512.png',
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
    icon: '/icon-192x192.png',
    badge: '/icon-192x192.png',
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
