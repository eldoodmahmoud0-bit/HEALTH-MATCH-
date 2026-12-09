import { useCallback, useEffect, useRef, useState } from 'react';

export const CURRENT_VERSION = '3.0.0';
export const CURRENT_APP_VERSION = CURRENT_VERSION;
export const DISMISSED_VERSION_STORAGE_KEY = 'health_match_dismissed_version';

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

function getDismissedVersion(): string {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return '';
    return (window.localStorage.getItem(DISMISSED_VERSION_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

function saveDismissedVersion(version: string): void {
  try {
    const clean = (version || '').trim();
    if (!clean || typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(DISMISSED_VERSION_STORAGE_KEY, clean);
  } catch {
    // Ignore localStorage failures in restricted or private browsing modes
  }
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
  const latestVersionRef = useRef<string>(CURRENT_VERSION);
  const sessionDismissedVersionRef = useRef<string>('');
  const repeatTimerRef = useRef<number | null>(null);

  const cancelSessionRepeatTimer = useCallback(() => {
    try {
      if (repeatTimerRef.current !== null) {
        window.clearTimeout(repeatTimerRef.current);
        window.clearInterval(repeatTimerRef.current);
        repeatTimerRef.current = null;
      }
    } catch {
      // Ignore timer cleanup error
    }
  }, []);

  const checkForUpdates = useCallback(async (forceShow = false): Promise<boolean> => {
    try {
      if (downloadingRef.current) return false;
      let foundUpdate = false;
      let detectedVersion = '';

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
            detectedVersion = remoteVer;
            latestVersionRef.current = remoteVer;
            setLatestVersion(remoteVer);

            const storedDismissed = getDismissedVersion();
            const alreadyDismissedForVersion =
              storedDismissed === remoteVer ||
              sessionDismissedVersionRef.current === remoteVer;

            if (!forceShow && alreadyDismissedForVersion) {
              setHasVersionUpdate(false);
              setHasServiceWorkerUpdate(false);
              setDismissed(true);
            } else {
              setHasVersionUpdate(true);
              setDismissed(false);
              foundUpdate = true;
            }
          } else {
            latestVersionRef.current = CURRENT_VERSION;
            setLatestVersion(CURRENT_VERSION);
            setHasVersionUpdate(false);
          }
        }
      } catch {
        // Offline or network error: fail silently without breaking or white-screening the app
      }

      // 2. Check Service Worker for waiting update only if the detected version wasn't dismissed
      try {
        const activeTargetVer = detectedVersion || latestVersionRef.current;
        const storedDismissed = getDismissedVersion();
        const suppressedByDismissal =
          !forceShow &&
          ((activeTargetVer !== CURRENT_VERSION && storedDismissed === activeTargetVer) ||
            (sessionDismissedVersionRef.current !== '' &&
              sessionDismissedVersionRef.current === activeTargetVer));

        if (!suppressedByDismissal && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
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
        const targetVer = latestVersionRef.current;
        const storedDismissed = getDismissedVersion();
        if (
          (targetVer !== CURRENT_VERSION && storedDismissed === targetVer) ||
          (sessionDismissedVersionRef.current !== '' &&
            sessionDismissedVersionRef.current === targetVer)
        ) {
          return;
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
      cancelSessionRepeatTimer();
      try {
        window.removeEventListener('hm-sw-update-available', onSwUpdateEvent);
        document.removeEventListener('visibilitychange', onVisibility);
        window.removeEventListener('online', onOnline);
      } catch {
        // Ignore cleanup errors
      }
    };
  }, [checkForUpdates, cancelSessionRepeatTimer]);

  const startUpdateDownload = useCallback(async () => {
    try {
      if (downloadingRef.current) return;
      downloadingRef.current = true;

      // Persist latestVersion immediately and cancel repeat notifications for this version
      const targetVersion =
        latestVersion && latestVersion !== CURRENT_VERSION
          ? latestVersion
          : latestVersionRef.current;
      if (targetVersion) {
        saveDismissedVersion(targetVersion);
        sessionDismissedVersionRef.current = targetVersion;
      }
      cancelSessionRepeatTimer();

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
              triggerAnchorDownload(blobUrl, `HEALTH-MATCH-${targetVersion || 'update'}.apk`);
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
          triggerAnchorDownload(apkUrl, `HEALTH-MATCH-${targetVersion || 'update'}.apk`);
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
  }, [apkUrl, latestVersion, cancelSessionRepeatTimer]);

  const dismissUpdate = useCallback(() => {
    try {
      if (downloadingRef.current) return;
      const versionToDismiss =
        latestVersion && latestVersion !== CURRENT_VERSION
          ? latestVersion
          : latestVersionRef.current;
      if (versionToDismiss) {
        saveDismissedVersion(versionToDismiss);
        sessionDismissedVersionRef.current = versionToDismiss;
      }
      cancelSessionRepeatTimer();
      setHasVersionUpdate(false);
      setHasServiceWorkerUpdate(false);
      setDismissed(true);
    } catch {
      // Ignore dismiss error
    }
  }, [latestVersion, cancelSessionRepeatTimer]);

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
