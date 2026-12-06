import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Register Offline-First Service Worker (/sw.js) and notify UI when an update is ready
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const notifyUpdateAvailable = (worker: ServiceWorker | null) => {
    if (!worker) return;
    window.dispatchEvent(
      new CustomEvent('hm-sw-update-available', { detail: { worker } })
    );
  };

  const registerOfflineServiceWorker = () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => {
        void registration.update().catch(() => {});

        const checkSwUpdateOnResume = () => {
          if (document.visibilityState === 'visible') {
            void registration.update().catch(() => {});
          }
        };
        document.addEventListener('visibilitychange', checkSwUpdateOnResume);
        window.addEventListener('focus', () => {
          void registration.update().catch(() => {});
        });

        if (registration.waiting) {
          notifyUpdateAvailable(registration.waiting);
        }
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              notifyUpdateAvailable(installing);
            }
          });
        });
      })
      .catch(() => {
        // Ignore registration errors in unsupported preview contexts
      });
  };

  if (document.readyState === 'complete') {
    registerOfflineServiceWorker();
  } else {
    window.addEventListener('load', registerOfflineServiceWorker, { once: true });
  }
}

// Tier 1 Google Maps Platform quota & auth defense
(window as unknown as Record<string, unknown>).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (msg.includes('OverQuotaMapError') || msg.includes('QuotaExceededError')) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

createRoot(document.getElementById('root')!).render(<App />);
