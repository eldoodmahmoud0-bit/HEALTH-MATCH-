import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Register Offline-First Service Worker (/sw.js)
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const registerOfflineServiceWorker = () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registration) => {
        if (registration.waiting) {
          registration.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
        registration.addEventListener('updatefound', () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              installing.postMessage({ type: 'SKIP_WAITING' });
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
