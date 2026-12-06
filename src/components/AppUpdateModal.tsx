import { Component, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Download, ExternalLink, RefreshCw, Sparkles, X } from 'lucide-react';
import { CURRENT_VERSION, type AppUpdateState } from '../hooks/useAppUpdate';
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
            dir="rtl"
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
              className="w-full max-w-md rounded-3xl border border-teal-200 dark:border-teal-800 bg-white dark:bg-[#081F26] p-6 space-y-5 hm-shadow-hero text-right"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-teal-100 dark:border-teal-800/70 pb-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#137868] to-[#0F4C5C] text-white shadow-sm shrink-0">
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
                      className="font-display text-lg font-extrabold text-[#0F4C5C] dark:text-teal-50"
                    >
                      {downloading
                        ? completed
                          ? 'اكتمل تنزيل التحديث'
                          : 'جاري تنزيل التحديث...'
                        : 'يرجى تنزيل التحديث'}
                    </h2>
                    <p className="text-xs font-semibold text-[#137868] dark:text-emerald-300 mt-0.5 tabular-nums">
                      الإصدار الحالي {displayCurrent} ← الإصدار الجديد {latestVersion}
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
                    aria-label="إغلاق"
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-teal-200 dark:border-teal-800 text-[#0F4C5C] dark:text-teal-200 hover:bg-teal-50 dark:hover:bg-teal-900/50 shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {!downloading ? (
                <div className="space-y-4">
                  <p className="text-sm text-slate-700 dark:text-teal-100/90 leading-relaxed">
                    يتوفر إصدار جديد من تطبيق <strong>HEALTH MATCH</strong>. يرجى تنزيل التحديث للحصول على أحدث التحسينات وقاعدة فحص الحساسية.
                  </p>

                  {releaseNotes && (
                    <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-800/70 bg-[#F0FDFA] dark:bg-emerald-950/40 px-4 py-3 text-xs text-[#0F4C5C] dark:text-emerald-200 leading-relaxed">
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
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#137868] to-[#0F4C5C] px-5 py-3 text-sm font-extrabold text-white shadow-[0_10px_24px_-8px_rgba(19,120,104,0.5)] hover:brightness-110 active:scale-[0.98] transition-all min-h-[46px]"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>تنزيل التحديث</span>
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
                      className="rounded-xl border border-slate-200 dark:border-teal-800 bg-white dark:bg-[#0D2B35] px-4 py-3 text-xs font-bold text-slate-600 dark:text-teal-200 hover:border-teal-300 hover:text-[#0F4C5C] dark:hover:text-white transition-colors min-h-[46px]"
                    >
                      لاحقاً
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 py-1">
                  <div className="flex items-center justify-between text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100">
                    <span className="inline-flex items-center gap-1.5">
                      <Download className="w-3.5 h-3.5 text-[#137868] dark:text-emerald-400" />
                      <span>
                        {completed
                          ? apkUrl
                            ? 'تم تجهيز التحديث — جاري مسح الكاش وإعادة التشغيل'
                            : 'تم مسح الكاش — جاري إعادة تحميل التطبيق...'
                          : 'جاري تنزيل التحديث ومسح الكاش القديم...'}
                      </span>
                    </span>
                    <span className="font-mono text-sm text-[#137868] dark:text-emerald-300 tabular-nums">
                      {safeProgress}%
                    </span>
                  </div>

                  {/* Progress Bar (0% -> 100%) */}
                  <div
                    role="progressbar"
                    aria-valuenow={safeProgress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="h-3.5 w-full overflow-hidden rounded-full bg-teal-100/80 dark:bg-teal-950 border border-teal-200/70 dark:border-teal-800"
                  >
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${safeProgress}%` }}
                      transition={{ duration: 0.2, ease: 'easeOut' }}
                      className="h-full rounded-full bg-gradient-to-l from-[#FF5E1A] via-[#137868] to-[#0F4C5C]"
                    />
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-teal-300/80 text-center">
                    {completed
                      ? 'اكتمل التحميل بنسبة 100% — يتم الآن إعادة تشغيل التطبيق بأحدث نسخة.'
                      : 'يرجى الانتظار حتى اكتمال التحميل إلى 100%.'}
                  </p>

                  {completed && readyApkDownloadUrl && (
                    <a
                      href={readyApkDownloadUrl}
                      download={`HEALTH-MATCH-${latestVersion}.apk`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-5 py-3 text-sm font-extrabold text-white shadow-sm min-h-[44px]"
                    >
                      <ExternalLink className="w-4 h-4 shrink-0" />
                      <span>فتح / تثبيت ملف التحديث APK</span>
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
