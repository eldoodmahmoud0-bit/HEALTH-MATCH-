import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Download, ExternalLink, RefreshCw, Sparkles, X } from 'lucide-react';
import type { AppUpdateState } from '../hooks/useAppUpdate';
import { playHapticFeedback } from '../utils/haptics';

interface AppUpdateModalProps {
  updateState: AppUpdateState;
}

export function AppUpdateModal({ updateState }: AppUpdateModalProps) {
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

  return (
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
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#093642]/65 backdrop-blur-xs p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28 }}
            className="w-full max-w-md rounded-3xl border border-teal-200 bg-white p-6 space-y-5 hm-shadow-hero text-right"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-teal-100 pb-4">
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
                    className="font-display text-lg font-extrabold text-[#0F4C5C]"
                  >
                    {downloading
                      ? completed
                        ? 'اكتمل تنزيل التحديث'
                        : 'جاري تنزيل التحديث...'
                      : 'يرجى تنزيل التحديث'}
                  </h2>
                  <p className="text-xs font-semibold text-[#137868] mt-0.5 tabular-nums">
                    الإصدار الحالي {currentVersion} ← الإصدار الجديد {latestVersion}
                  </p>
                </div>
              </div>

              {!downloading && (
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    dismissUpdate();
                  }}
                  aria-label="إغلاق"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-teal-200 text-[#0F4C5C] hover:bg-teal-50 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {!downloading ? (
              <div className="space-y-4">
                <p className="text-sm text-slate-700 leading-relaxed">
                  يتوفر إصدار جديد من تطبيق <strong>HEALTH MATCH</strong>. يرجى تنزيل التحديث للحصول على أحدث التحسينات وقاعدة فحص الحساسية.
                </p>

                {releaseNotes && (
                  <div className="rounded-2xl border border-emerald-200/80 bg-[#F0FDFA] px-4 py-3 text-xs text-[#0F4C5C] leading-relaxed">
                    {releaseNotes}
                  </div>
                )}

                {downloadError && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800">
                    {downloadError}
                  </p>
                )}

                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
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
                      playHapticFeedback('tap');
                      dismissUpdate();
                    }}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-600 hover:border-teal-300 hover:text-[#0F4C5C] transition-colors min-h-[46px]"
                  >
                    لاحقاً
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 py-1">
                <div className="flex items-center justify-between text-xs font-extrabold text-[#0F4C5C]">
                  <span className="inline-flex items-center gap-1.5">
                    <Download className="w-3.5 h-3.5 text-[#137868]" />
                    <span>
                      {completed
                        ? apkUrl
                          ? 'تم تنزيل ملف التحديث APK بنجاح'
                          : 'تم التحديث — جاري إعادة تشغيل التطبيق...'
                        : 'Download · جاري تنزيل ملفات التحديث'}
                    </span>
                  </span>
                  <span className="font-mono text-sm text-[#137868] tabular-nums">
                    {progress}%
                  </span>
                </div>

                {/* Progress Bar (0% -> 100%) */}
                <div
                  role="progressbar"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-3.5 w-full overflow-hidden rounded-full bg-teal-100/80 border border-teal-200/70"
                >
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                    transition={{ duration: 0.25, ease: 'easeOut' }}
                    className="h-full rounded-full bg-gradient-to-l from-[#FF5E1A] via-[#137868] to-[#0F4C5C]"
                  />
                </div>

                <p className="text-[11px] text-slate-500 text-center">
                  {completed
                    ? apkUrl
                      ? 'إذا لم يبدأ التثبيت تلقائياً، اضغط على زر فتح ملف التحديث أدناه.'
                      : 'سيتم تطبيق الإصدار الجديد وإعادة تحميل HEALTH MATCH تلقائياً.'
                    : 'يرجى الانتظار وعدم إغلاق التطبيق حتى اكتمال التحميل إلى 100%.'}
                </p>

                {completed && readyApkDownloadUrl && (
                  <a
                    href={readyApkDownloadUrl}
                    download={`HEALTH-MATCH-${latestVersion}.apk`}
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
  );
}
