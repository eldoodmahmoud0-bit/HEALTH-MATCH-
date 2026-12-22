import { Component, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Download, ExternalLink, RefreshCw, Sparkles, X } from 'lucide-react';
import { CURRENT_VERSION, type AppUpdateState } from '../hooks/useAppUpdate';
import { useI18n } from '../i18n/I18nContext';
import { playHapticFeedback } from '../utils/haptics';

interface AppUpdateModalProps {
  updateState: AppUpdateState;
}

interface BoundaryProps {
  children: ReactNode;
}

interface BoundaryState {
  hasError: boolean;
}

class UpdateModalErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false };

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

export function AppUpdateModal({ updateState }: AppUpdateModalProps) {
  const { t, language, dir } = useI18n();
  const isAr = language === 'ar';

  if (!updateState) return null;

  const {
    updateAvailable,
    currentVersion,
    latestVersion,
    apkUrl,
    releaseNotes,
    downloading,
    progress,
    completed,
    downloadError,
    readyApkDownloadUrl,
    startUpdateDownload,
    dismissUpdate,
  } = updateState;

  const displayCurrent = currentVersion || CURRENT_VERSION;
  const safeProgress = Number.isFinite(progress)
    ? Math.max(0, Math.min(100, Math.round(progress)))
    : 0;

  return (
    <UpdateModalErrorBoundary>
      <AnimatePresence>
        {updateAvailable && (
          <motion.div
            key="hm-app-update-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            dir={dir}
            role="dialog"
            aria-modal="true"
            aria-labelledby="hm-update-modal-title"
            className="fixed inset-0 z-[70] flex items-center justify-center bg-[#04181f]/75 backdrop-blur-xs p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: 'spring', stiffness: 360, damping: 28 }}
              className="w-full max-w-md rounded-3xl border border-sky-200 dark:border-slate-700 bg-white dark:bg-[#0f172a] p-6 space-y-5 hm-shadow-hero text-start"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-sky-100 dark:border-slate-700/70 pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0891b2] to-[#0f2f4f] text-white shadow-sm shrink-0">
                    {completed ? (
                      <CheckCircle2 className="w-6 h-6 text-emerald-300" />
                    ) : downloading ? (
                      <RefreshCw className="w-6 h-6 animate-spin" />
                    ) : (
                      <Sparkles className="w-6 h-6 text-amber-300" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2
                      id="hm-update-modal-title"
                      className="font-display text-lg font-extrabold text-[#0f2f4f] dark:text-sky-50"
                    >
                      {downloading
                        ? completed
                          ? isAr
                            ? 'اكتمل تنزيل التحديث'
                            : 'Update Ready'
                          : isAr
                            ? 'جاري تنزيل التحديث...'
                            : 'Downloading Update...'
                        : isAr
                          ? 'يرجى تنزيل التحديث'
                          : 'App Update Available'}
                    </h2>
                    <p className="text-xs font-semibold text-[#0891b2] dark:text-emerald-300 mt-0.5 tabular-nums">
                      {displayCurrent} → {latestVersion}
                    </p>
                  </div>
                </div>

                {!downloading && (
                  <button
                    type="button"
                    onClick={() => {
                      try {
                        playHapticFeedback('tap');
                      } catch {
                        // Ignore audio/haptic error
                      }
                      dismissUpdate();
                    }}
                    aria-label={t.common.close}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-200 dark:border-slate-700 text-[#0f2f4f] dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-slate-800/50 shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {!downloading ? (
                <div className="space-y-4">
                  <p className="text-sm text-slate-700 dark:text-slate-100/90 leading-relaxed">
                    {isAr ? (
                      <>
                        يتوفر إصدار جديد من تطبيق <strong>HEALTH MATCH</strong>. يرجى تنزيل التحديث للحصول على أحدث التحسينات وقاعدة فحص الحساسية.
                      </>
                    ) : (
                      <>
                        A new release of <strong>HEALTH MATCH</strong> is ready with the latest allergy safety updates and improvements.
                      </>
                    )}
                  </p>

                  {releaseNotes && (
                    <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/70 bg-[#ecfeff] dark:bg-emerald-950/40 px-4 py-3 text-xs text-[#0f2f4f] dark:text-emerald-200 leading-relaxed">
                      {releaseNotes}
                    </div>
                  )}

                  {downloadError && (
                    <p className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/60 px-3.5 py-2.5 text-xs font-bold text-rose-800 dark:text-rose-200">
                      {downloadError}
                    </p>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        try {
                          playHapticFeedback('tap');
                        } catch {
                          // Ignore audio/haptic error
                        }
                        void startUpdateDownload();
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#0891b2] to-[#0f2f4f] px-5 py-3 text-sm font-extrabold text-white shadow-[0_10px_24px_-8px_rgba(16,185,129,0.5)] hover:brightness-110 active:scale-[0.98] transition-all min-h-[46px]"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>{isAr ? 'تنزيل التحديث' : 'Download Update'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        try {
                          playHapticFeedback('tap');
                        } catch {
                          // Ignore audio/haptic error
                        }
                        dismissUpdate();
                      }}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1e293b] px-4 py-3 text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-sky-300 hover:text-[#0f2f4f] dark:hover:text-white transition-colors min-h-[46px]"
                    >
                      {isAr ? 'لاحقاً' : 'Later'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 py-1">
                  <div className="flex items-center justify-between text-xs font-extrabold text-[#0f2f4f] dark:text-slate-100">
                    <span className="inline-flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5 text-[#0891b2] dark:text-emerald-400" />
                      <span>
                        {completed
                          ? isAr
                            ? apkUrl
                              ? 'تم تجهيز التحديث — جاري مسح الكاش وإعادة التشغيل'
                              : 'تم مسح الكاش — جاري إعادة تحميل التطبيق...'
                            : apkUrl
                              ? 'Package ready — refreshing cache & reloading'
                              : 'Cache cleared — reloading app...'
                          : isAr
                            ? 'جاري تنزيل التحديث ومسح الكاش القديم...'
                            : 'Downloading update & clearing cache...'}
                      </span>
                    </span>
                    <span className="font-mono text-sm text-[#0891b2] dark:text-emerald-300 tabular-nums">
                      {safeProgress}%
                    </span>
                  </div>

                  {/* Progress Bar (0% -> 100%) */}
                  <div
                    role="progressbar"
                    aria-valuenow={safeProgress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-3.5 w-full overflow-hidden rounded-full bg-sky-100/80 dark:bg-sky-950 border border-sky-200/70 dark:border-slate-700"
                  >
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${safeProgress}%` }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      className="h-full rounded-full bg-gradient-to-l from-[#0891b2] via-[#0891b2] to-[#0f2f4f]"
                    />
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-sky-300/80 text-center">
                    {completed
                      ? isAr
                        ? 'اكتمل التحميل بنسبة 100% — يتم الآن إعادة تشغيل التطبيق بأحدث نسخة.'
                        : '100% complete — restarting with the latest release.'
                      : isAr
                        ? 'يرجى الانتظار حتى اكتمال التحميل إلى 100%.'
                        : 'Please wait until download reaches 100%.'}
                  </p>

                  {completed && readyApkDownloadUrl && (
                    <a
                      href={readyApkDownloadUrl}
                      download={`HEALTH-MATCH-${latestVersion}.apk`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#0891b2] to-[#0d9488] px-5 py-3 text-sm font-extrabold text-white shadow-sm min-h-[44px]"
                    >
                      <ExternalLink className="w-4 h-4 shrink-0" />
                      <span>{isAr ? 'فتح / تثبيت ملف التحديث APK' : 'Install APK Update'}</span>
                    </a>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </UpdateModalErrorBoundary>
  );
}
