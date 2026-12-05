import { useCallback, useEffect, useRef, useState } from 'react';

export const CURRENT_APP_VERSION = '1.0.0';
const APPLIED_VERSION_STORAGE_KEY = 'health_match_applied_version_v1';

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

function parseSemver(version: string): number[] {
  return version
    .trim()
    .replace(/^v/i, '')
    .split('.')
    .map((part) => {
      const n = Number.parseInt(part.replace(/\D/g, ''), 10);
      return Number.isFinite(n) ? n : 0;
    });
}

function compareSemver(a: string, b: string): number {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

function isSafeApkUrl(rawUrl: string | undefined): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('..')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Reject invalid or unsafe protocols (e.g. javascript:, data:)
  }
  return '';
}

function getEffectiveCurrentVersion(): string {
  try {
    const applied = window.localStorage.getItem(APPLIED_VERSION_STORAGE_KEY);
    if (applied && compareSemver(applied, CURRENT_APP_VERSION) > 0) {
      return applied;
    }
  } catch {
    // Ignore storage read errors
  }
  return CURRENT_APP_VERSION;
}

function triggerAnchorDownload(url: string, filename?: string): void {
  const link = document.createElement('a');
  link.href = url;
  if (filename) {
    link.download = filename;
  }
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    link.remove();
  }, 500);
}

export function useAppUpdate(): AppUpdateState {
  const [effectiveCurrentVersion, setEffectiveCurrentVersion] = useState<string>(() =>
    getEffectiveCurrentVersion()
  );
  const [latestVersion, setLatestVersion] = useState<string>(CURRENT_APP_VERSION);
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
    if (downloadingRef.current) return false;
    let foundUpdate = false;
    const baselineVersion = getEffectiveCurrentVersion();
    setEffectiveCurrentVersion(baselineVersion);

    // 1. Check /version.json directly from network
    if (typeof navigator === 'undefined' || navigator.onLine) {
      try {
        const res = await fetch(`/version.json?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const data = (await res.json()) as VersionManifest;
          const remoteVer = typeof data.version === 'string' ? data.version.trim() : '';
          const safeApk = isSafeApkUrl(data.apkUrl);
          const notes = typeof data.releaseNotes === 'string' ? data.releaseNotes.trim() : '';

          if (remoteVer) {
            setLatestVersion(remoteVer);
          }
          setApkUrl(safeApk);
          setReleaseNotes(notes);

          if (remoteVer && compareSemver(remoteVer, baselineVersion) > 0) {
            setHasVersionUpdate(true);
            foundUpdate = true;
          } else {
            setHasVersionUpdate(false);
          }
        }
      } catch {
        // Ignore transient offline errors when checking version.json
      }
    }

    // 2. Check Service Worker for waiting/new update
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      try {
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
      } catch {
        // Ignore unsupported SW environments
      }
    }

    if (forceShow && foundUpdate) {
      setDismissed(false);
    }

    return foundUpdate;
  }, []);

  useEffect(() => {
    void checkForUpdates(false);

    const onSwUpdateEvent = (evt: Event) => {
      const custom = evt as CustomEvent<{ worker?: ServiceWorker }>;
      if (custom.detail?.worker) {
        waitingWorkerRef.current = custom.detail.worker;
      }
      setHasServiceWorkerUpdate(true);
    };

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdates(false);
      }
    };

    const onOnline = () => {
      void checkForUpdates(false);
    };

    window.addEventListener('hm-sw-update-available', onSwUpdateEvent);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('online', onOnline);

    return () => {
      window.removeEventListener('hm-sw-update-available', onSwUpdateEvent);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('online', onOnline);
    };
  }, [checkForUpdates]);

  const startUpdateDownload = useCallback(async () => {
    if (downloadingRef.current) return;
    downloadingRef.current = true;
    setDownloading(true);
    setCompleted(false);
    setDownloadError(null);
    setProgress(2);

    const markAppliedAndReload = (reloadAfterMs = 650) => {
      try {
        const targetVer =
          compareSemver(latestVersion, CURRENT_APP_VERSION) > 0
            ? latestVersion
            : effectiveCurrentVersion;
        window.localStorage.setItem(APPLIED_VERSION_STORAGE_KEY, targetVer);
        setEffectiveCurrentVersion(targetVer);
      } catch {
        // Ignore storage errors
      }
      setCompleted(true);
      setProgress(100);
      window.setTimeout(() => {
        window.location.reload();
      }, reloadAfterMs);
    };

    try {
      // Case A: APK download URL available
      if (apkUrl) {
        try {
          const response = await fetch(apkUrl, { cache: 'no-store' });
          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }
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
                  const pct = Math.min(96, Math.max(5, Math.round((received / totalBytes) * 95)));
                  setProgress(pct);
                } else {
                  setProgress((prev) => Math.min(94, prev + 8));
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
            setProgress(100);
            setCompleted(true);

            try {
              window.localStorage.setItem(APPLIED_VERSION_STORAGE_KEY, latestVersion);
            } catch {
              // Ignore storage errors
            }

            triggerAnchorDownload(blobUrl, `HEALTH-MATCH-${latestVersion || 'update'}.apk`);
            downloadingRef.current = false;
            return;
          }
        } catch {
          // CORS or streaming unavailable: animate progress cleanly then open APK link directly
          for (const pct of [25, 55, 82, 100]) {
            setProgress(pct);
            await new Promise((r) => window.setTimeout(r, 180));
          }
          setReadyApkDownloadUrl(apkUrl);
          setCompleted(true);
          triggerAnchorDownload(apkUrl, `HEALTH-MATCH-${latestVersion || 'update'}.apk`);
          downloadingRef.current = false;
          return;
        }
      }

      // Case B: Web / PWA Update -> refresh SW & warm updated assets with real byte progress
      const targets = [
        `/version.json?t=${Date.now()}`,
        '/',
        '/index.html',
        '/manifest.webmanifest',
        '/sw.js',
      ];

      let completedSteps = 0;
      const totalSteps = targets.length + 2;

      const advanceStep = () => {
        completedSteps += 1;
        const pct = Math.min(92, Math.round((completedSteps / totalSteps) * 92));
        setProgress((prev) => Math.max(prev, pct));
      };

      for (const url of targets) {
        try {
          const res = await fetch(url, { cache: 'reload' });
          if (res.body) {
            const reader = res.body.getReader();
            while (true) {
              const { done } = await reader.read();
              if (done) break;
            }
          } else {
            await res.arrayBuffer();
          }
        } catch {
          // Continue cleanly even if a single asset fails
        }
        advanceStep();
        await new Promise((r) => window.setTimeout(r, 120));
      }

      // Refresh Service Worker & activate waiting worker
      if ('serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.getRegistration('/');
          if (reg) {
            await reg.update().catch(() => undefined);
            advanceStep();

            const waiting = waitingWorkerRef.current || reg.waiting;
            if (waiting) {
              await new Promise<void>((resolve) => {
                let settled = false;
                const done = () => {
                  if (settled) return;
                  settled = true;
                  navigator.serviceWorker.removeEventListener('controllerchange', done);
                  resolve();
                };
                navigator.serviceWorker.addEventListener('controllerchange', done);
                waiting.postMessage({ type: 'SKIP_WAITING' });
                window.setTimeout(done, 900);
              });
            }
          }
        } catch {
          // Ignore SW activation errors
        }
      }

      setProgress(98);
      await new Promise((r) => window.setTimeout(r, 200));
      markAppliedAndReload(650);
    } catch {
      setDownloadError('تعذر إكمال تنزيل التحديث. تأكد من اتصالك بالإنترنت وحاول مرة أخرى.');
      setDownloading(false);
      downloadingRef.current = false;
    }
  }, [apkUrl, effectiveCurrentVersion, latestVersion]);

  const dismissUpdate = useCallback(() => {
    if (downloadingRef.current) return;
    setDismissed(true);
  }, []);

  const updateAvailable = !dismissed && (hasVersionUpdate || hasServiceWorkerUpdate);

  return {
    updateAvailable,
    dismissed,
    currentVersion: effectiveCurrentVersion,
    latestVersion:
      compareSemver(latestVersion, effectiveCurrentVersion) > 0
        ? latestVersion
        : effectiveCurrentVersion,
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
