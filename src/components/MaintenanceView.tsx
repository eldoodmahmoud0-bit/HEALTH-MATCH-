import { Lock, RefreshCw, Wrench } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { playHapticFeedback } from '../utils/haptics';
import { HealthMatchLogo } from './Logo';

interface MaintenanceViewProps {
  message: string;
  onRefresh: () => void;
  onOpenAdmin: () => void;
}

export function MaintenanceView({
  message,
  onRefresh,
  onOpenAdmin,
}: MaintenanceViewProps) {
  const { lang, dir, t } = useI18n();
  const isAr = lang === 'ar';

  return (
    <div
      dir={dir}
      className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-[#e6f9f8] via-[#f8fcff] to-[#ecfeff] dark:from-[#0c1429] dark:via-[#090f1d] dark:to-[#07211E] px-4 py-10 text-[#0f172a] dark:text-slate-100"
    >
      <div className="w-full max-w-lg rounded-3xl border border-red-200/80 dark:border-red-500/40 bg-white dark:bg-[#101b33] p-6 sm:p-8 shadow-[0_24px_60px_-20px_rgba(15,47,79,0.2)] text-center space-y-6">
        <div className="flex flex-col items-center gap-3">
          <HealthMatchLogo className="w-16 h-16" />
          <div className="inline-flex items-center gap-2 rounded-xl border border-red-200 dark:border-red-500/40 bg-red-50 dark:bg-red-950/40 px-3.5 py-1.5 text-xs font-extrabold text-red-700 dark:text-red-200">
            <Wrench className="w-4 h-4 shrink-0" />
            <span>{t.maintenance.badge}</span>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="font-display text-2xl font-extrabold text-[#0f2f4f] dark:text-slate-100">
            {t.maintenance.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed bg-[#f0fdfa] dark:bg-[#172747] border border-sky-100 dark:border-slate-600/60 rounded-2xl p-4">
            {message}
          </p>
          <p className="text-xs text-slate-500 dark:text-sky-300">
            {isAr ? t.maintenance.hotlineNote : t.maintenance.hotlineNote}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onRefresh();
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#0f2f4f] to-[#0891b2] px-5 py-3 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:opacity-95 transition-opacity min-h-[44px]"
          >
            <RefreshCw className="w-4 h-4" />
            <span>{t.maintenance.refreshBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onOpenAdmin();
            }}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-600/70 bg-white dark:bg-[#1e293b] px-4 py-3 text-xs font-bold text-[#0f2f4f] dark:text-slate-100 hover:border-[#0f2f4f] min-h-[44px]"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>{t.maintenance.ownerLoginLink}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
