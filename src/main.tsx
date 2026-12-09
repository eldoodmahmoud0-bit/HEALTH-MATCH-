import { Component, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { I18nProvider, LANG_STORAGE_KEY } from './i18n/I18nContext';
import { isRtlLanguage } from './i18n/languages';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  private handleRecover = async () => {
    try {
      if (typeof window !== 'undefined' && 'caches' in window) {
        const keys = await window.caches.keys();
        await Promise.allSettled(keys.map((k) => window.caches.delete(k)));
      }
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.allSettled(regs.map((r) => r.unregister()));
      }
    } catch {
      // Ignore cleanup failures
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      let isRtl = true;
      try {
        const savedLang = window.localStorage.getItem(LANG_STORAGE_KEY) || 'ar';
        isRtl = isRtlLanguage(savedLang);
      } catch {
        isRtl = true;
      }

      return (
        <div
          dir={isRtl ? 'rtl' : 'ltr'}
          className={`min-h-screen flex items-center justify-center bg-[#F7FAF9] p-6 ${
            isRtl ? 'text-right' : 'text-left'
          }`}
        >
          <div className="max-w-md w-full rounded-3xl border border-orange-200 bg-white p-6 space-y-4 shadow-lg">
            <h1 className="font-display text-xl font-extrabold text-[#0F4C5C]">
              {isRtl ? 'حدث توقف مؤقت في التطبيق' : 'Temporary App Recovery Needed'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {isRtl
                ? 'لا تقلق، بياناتك محفوظة بأمان على جهازك. اضغط على الزر بالأسفل لإعادة تشغيل التطبيق وتحديث الكاش فوراً.'
                : 'Your data is safely stored on your device. Tap below to reload the app and refresh cache.'}
            </p>
            <button
              type="button"
              onClick={() => void this.handleRecover()}
              className="w-full rounded-2xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-5 py-3 text-sm font-extrabold text-white shadow-md hover:brightness-105 transition-all min-h-[46px]"
            >
              {isRtl ? 'إعادة تشغيل التطبيق الآن' : 'Restart App Now'}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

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

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <I18nProvider>
      <App />
    </I18nProvider>
  </AppErrorBoundary>
);
