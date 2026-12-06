import { useCallback, useEffect, useRef, useState } from 'react';

export const CURRENT_VERSION = '1.0.0';
export const CURRENT_APP_VERSION = CURRENT_VERSION;

interface VersionManifest {
  version?: string;
  apkUrl?: string;
  releaseNotes?: string;
}

export interface AppUpdateState {
  updateAvailable: boolean;
  dismissed: boolean;
  currentVersion: string;
  latestVersion: string;
  apkUrl: string;
  releaseNotes: string;
  hasServiceWorkerUpdate: boolean;
  downloading: boolean;
  progress: number;
  completed: boolean;
  downloadError: string | null;
  readyApkDownloadUrl: string | null;
  checkForUpdates: (forceShow?: boolean) => Promise<boolean>;
  startUpdateDownload: () => Promise<void>;
  dismissUpdate: () => void;
}

function isSafeApkUrl(rawUrl: string | undefined): string {
  try {
    if (!rawUrl || typeof rawUrl !== 'string') return '';
    const trimmed = rawUrl.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('..')) {
      return trimmed;
    }
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // Reject invalid or unsafe URLs
  }
  return '';
}

function triggerAnchorDownload(url: string, filename?: string): void {
  try {
    if (typeof document === 'undefined' || !url) return;
    const link = document.createElement('a');
    link.href = url;
    if (filename) {
      link.download = filename;
    }
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      try {
        link.remove();
      } catch {
        // Ignore cleanup error
      }
    }, 600);
  } catch {
    // Fallback to direct navigation if anchor creation fails
    try {
      window.location.href = url;
    } catch {
      // Ignore navigation error
    }
  }
}

async function clearAllBrowserCaches(): Promise<void> {
  try {
    if (typeof window !== 'undefined' && 'caches' in window && window.caches) {
      const cacheKeys = await window.caches.keys();
      await Promise.allSettled(cacheKeys.map((key) => window.caches.delete(key)));
    }
  } catch {
    // Ignore Cache API errors in restricted or offline environments
  }
}

export function useAppUpdate(): AppUpdateState {
  const [latestVersion, setLatestVersion] = useState<string>(CURRENT_VERSION);
  const [apkUrl, setApkUrl] = useState<string>('');
  const [releaseNotes, setReleaseNotes] = useState<string>('');
  const [hasVersionUpdate, setHasVersionUpdate] = useState(false);
  const [hasServiceWorkerUpdate, setHasServiceWorkerUpdate] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [readyApkDownloadUrl, setReadyApkDownloadUrl] = useState<string | null>(null);

  const waitingWorkerRef = useRef<ServiceWorker | null>(null);
  const downloadingRef = useRef(false);

  const checkForUpdates = useCallback(async (forceShow = false): Promise<boolean> => {
    try {
      if (downloadingRef.current) return false;
      let foundUpdate = false;

      // 1. Always fetch /version.json?v=<timestamp> bypassing cache completely
      try {
        const res = await fetch(`/version.json?v=${Date.now()}`, {
          method: 'GET',
          cache: 'no-store',
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            Pragma: 'no-cache',
            Expires: '0',
          },
        });

        if (res.ok) {
          const data = (await res.json()) as VersionManifest;
          const remoteVer = typeof data?.version === 'string' ? data.version.trim() : '';
          const safeApk = isSafeApkUrl(data?.apkUrl);
          const notes = typeof data?.releaseNotes === 'string' ? data.releaseNotes.trim() : '';

          setApkUrl(safeApk);
          setReleaseNotes(notes);

          if (remoteVer !== '' && remoteVer !== CURRENT_VERSION) {
            setLatestVersion(remoteVer);
            setHasVersionUpdate(true);
            foundUpdate = true;
          } else {
            setLatestVersion(CURRENT_VERSION);
            setHasVersionUpdate(false);
          }
        }
      } catch {
        // Offline or network error: fail silently without breaking or white-screening the app
      }

      // 2. Check Service Worker for waiting update (non-blocking)
      try {
        if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration('/');
          if (reg) {
            if (reg.waiting) {
              waitingWorkerRef.current = reg.waiting;
              setHasServiceWorkerUpdate(true);
              foundUpdate = true;
            }
            if (typeof navigator === 'undefined' || navigator.onLine) {
              await reg.update().catch(() => undefined);
              if (reg.waiting) {
                waitingWorkerRef.current = reg.waiting;
                setHasServiceWorkerUpdate(true);
                foundUpdate = true;
              }
            }
          }
        }
      } catch {
        // Ignore unsupported SW environments
      }

      if (forceShow && foundUpdate) {
        setDismissed(false);
      }

      return foundUpdate;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    try {
      void checkForUpdates(false);
    } catch {
      // Safe fallback on initial check
    }

    const onSwUpdateEvent = (evt: Event) => {
      try {
        const custom = evt as CustomEvent<{ worker?: ServiceWorker }>;
        if (custom.detail?.worker) {
          waitingWorkerRef.current = custom.detail.worker;
        }
        setHasServiceWorkerUpdate(true);
      } catch {
        // Ignore event error
      }
    };

    const onVisibility = () => {
      try {
        if (document.visibilityState === 'visible') {
          void checkForUpdates(false);
        }
      } catch {
        // Ignore visibility check error
      }
    };

    const onOnline = () => {
      try {
        void checkForUpdates(false);
      } catch {
        // Ignore online check error
      }
    };

    try {
      window.addEventListener('hm-sw-update-available', onSwUpdateEvent);
      document.addEventListener('visibilitychange', onVisibility);
      window.addEventListener('online', onOnline);
    } catch {
      // Ignore listener errors
    }

    return () => {
      try {
        window.removeEventListener('hm-sw-update-available', onSwUpdateEvent);
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('online', onOnline);
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [checkForUpdates]);

  const startUpdateDownload = useCallback(async () => {
    try {
      if (downloadingRef.current) return;
      downloadingRef.current = true;
      setDownloading(true);
      setCompleted(false);
      setDownloadError(null);
      setProgress(0);

      const waitMs = (ms: number) =>
        new Promise<void>((resolve) => {
          try {
            window.setTimeout(resolve, ms);
          } catch {
            resolve();
          }
        });

      const finalizeAndReload = async (delayMs = 550) => {
        try {
          await clearAllBrowserCaches();
        } catch {
          // Ignore cache deletion error
        }

        // Activate any waiting Service Worker before reload
        try {
          if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration('/');
            const waiting = waitingWorkerRef.current || reg?.waiting;
            if (waiting) {
              waiting.postMessage({ type: 'SKIP_WAITING' });
              await waitMs(250);
            }
          }
        } catch {
          // Ignore SW skipWaiting error
        }

        setProgress(100);
        setCompleted(true);
        await waitMs(delayMs);

        try {
          window.location.reload();
        } catch {
          downloadingRef.current = false;
        }
      };

      // Case A: APK URL is provided -> download/open APK + progress 0%..100% -> clear caches + reload
      if (apkUrl) {
        let handledViaBlob = false;
        try {
          setProgress(5);
          const response = await fetch(apkUrl, { cache: 'no-store' });
          if (response.ok) {
            const totalBytes = Number(response.headers.get('content-length') || 0);
            const reader = response.body?.getReader();

            if (reader) {
              const chunks: Uint8Array[] = [];
              let received = 0;

              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                if (value) {
                  chunks.push(value);
                  received += value.byteLength;
                  if (totalBytes > 0) {
                    const pct = Math.min(92, Math.max(8, Math.round((received / totalBytes) * 92)));
                    setProgress(pct);
                  } else {
                    setProgress((prev) => Math.min(90, prev + 8));
                  }
                }
              }

              const blobParts: BlobPart[] = chunks.map((chunk) => {
                const copy = new Uint8Array(chunk.byteLength);
                copy.set(chunk);
                return copy.buffer;
              });
              const blob = new Blob(blobParts, {
                type: 'application/vnd.android.package-archive',
              });
              const blobUrl = URL.createObjectURL(blob);
              setReadyApkDownloadUrl(blobUrl);
              setProgress(96);
              triggerAnchorDownload(blobUrl, `HEALTH-MATCH-${latestVersion || 'update'}.apk`);
              handledViaBlob = true;
            }
          }
        } catch {
          // CORS or streaming blocked: smooth fallback progress and open apkUrl directly
        }

        if (!handledViaBlob) {
          for (const pct of [15, 35, 58, 78, 92]) {
            setProgress(pct);
            await waitMs(160);
          }
          setReadyApkDownloadUrl(apkUrl);
          setProgress(96);
          triggerAnchorDownload(apkUrl, `HEALTH-MATCH-${latestVersion || 'update'}.apk`);
        }

        await finalizeAndReload(950);
        return;
      }

      // Case B: Web / PWA Update -> 0% to 100% progress bar -> clear caches -> reload
      const progressSteps = [12, 26, 42, 58, 74, 88, 95];
      const targets = [
        `/version.json?v=${Date.now()}`,
        '/',
        '/index.html',
        '/manifest.webmanifest',
        '/sw.js',
      ];

      let stepIdx = 0;
      for (const url of targets) {
        try {
          await fetch(url, { cache: 'no-store' });
        } catch {
          // Offline or individual asset fetch error: continue safely without crashing
        }
        if (stepIdx < progressSteps.length) {
          setProgress(progressSteps[stepIdx]);
          stepIdx += 1;
        }
        await waitMs(130);
      }

      while (stepIdx < progressSteps.length) {
        setProgress(progressSteps[stepIdx]);
        stepIdx += 1;
        await waitMs(130);
      }

      await finalizeAndReload(550);
    } catch {
      setDownloadError('تعذر إكمال تنزيل التحديث. تأكد من اتصالك بالإنترنت وحاول مرة أخرى.');
      setDownloading(false);
      downloadingRef.current = false;
    }
  }, [apkUrl, latestVersion]);

  const dismissUpdate = useCallback(() => {
    try {
      if (downloadingRef.current) return;
      setDismissed(true);
    } catch {
      // Ignore dismiss error
    }
  }, []);

  const updateAvailable = !dismissed && (hasVersionUpdate || hasServiceWorkerUpdate);

  return {
    updateAvailable,
    dismissed,
    currentVersion: CURRENT_VERSION,
    latestVersion: latestVersion && latestVersion !== CURRENT_VERSION ? latestVersion : CURRENT_VERSION,
    apkUrl,
    releaseNotes,
    hasServiceWorkerUpdate,
    downloading,
    progress,
    completed,
    downloadError,
    readyApkDownloadUrl,
    checkForUpdates,
    startUpdateDownload,
    dismissUpdate,
  };
}
