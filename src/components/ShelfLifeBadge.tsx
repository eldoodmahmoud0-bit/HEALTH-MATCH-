import { AlertTriangle, CalendarDays, CheckCircle2, Clock } from 'lucide-react';
import type { ShelfLifeInfo } from '../utils/productDates';

interface ShelfLifeBadgeProps {
  shelf: ShelfLifeInfo;
  isAr: boolean;
}

export function ShelfLifeOverlayBadge({ shelf, isAr }: ShelfLifeBadgeProps) {
  if (shelf.status === 'expired') {
    return (
      <span
        role="status"
        className="inline-flex items-center gap-1 rounded-lg bg-rose-600/95 text-white border border-rose-300/60 px-2.5 py-1 text-[10px] font-extrabold shadow-md backdrop-blur-xs"
      >
        <AlertTriangle className="w-3 h-3 shrink-0" />
        <span>{isAr ? 'منتهي الصلاحية' : 'Expired'}</span>
      </span>
    );
  }

  if (shelf.status === 'soon') {
    return (
      <span
        role="status"
        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-extrabold shadow-md backdrop-blur-xs border ${
          shelf.isUrgent
            ? 'bg-orange-600/95 text-white border-orange-300/60'
            : 'bg-amber-500/95 text-[#0f172a] border-amber-200/80'
        }`}
      >
        <Clock className="w-3 h-3 shrink-0" />
        <span>
          {isAr
            ? `متبقي ${shelf.daysRemaining} يوم`
            : `${shelf.daysRemaining}d left`}
        </span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-600/90 text-white border border-emerald-200/50 px-2 py-0.5 text-[10px] font-bold shadow-sm backdrop-blur-xs">
      <CheckCircle2 className="w-3 h-3 shrink-0" />
      <span>{isAr ? 'صلاحية سارية' : 'Fresh'}</span>
    </span>
  );
}

interface ShelfLifeTrackerBoxProps {
  shelf: ShelfLifeInfo;
  isAr: boolean;
  compact?: boolean;
  titleAr?: string;
  titleEn?: string;
}

export function ShelfLifeTrackerBox({
  shelf,
  isAr,
  compact = false,
  titleAr = 'الصلاحية',
  titleEn = 'Shelf Life',
}: ShelfLifeTrackerBoxProps) {
  const isExpired = shelf.status === 'expired';
  const isSoon = shelf.status === 'soon';

  const containerClass = isExpired
    ? 'border-rose-300 dark:border-rose-500/50 bg-rose-50/85 dark:bg-rose-950/35'
    : isSoon
      ? 'border-amber-300 dark:border-amber-500/45 bg-amber-50/80 dark:bg-amber-950/30'
      : 'border-sky-100 dark:border-slate-700/70 bg-[#f0fdfa] dark:bg-[#15223e]';

  const badgeClass = isExpired
    ? 'bg-rose-100 text-rose-800 dark:bg-rose-900/70 dark:text-rose-100 border border-rose-200 dark:border-rose-700/60'
    : isSoon
      ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/70 dark:text-amber-100 border border-amber-200 dark:border-amber-700/60'
      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/70 dark:text-emerald-100 border border-emerald-200 dark:border-emerald-700/60';

  const barTrackClass = isExpired
    ? 'bg-rose-200/70 dark:bg-rose-950'
    : isSoon
      ? 'bg-amber-200/70 dark:bg-amber-950'
      : 'bg-emerald-200/60 dark:bg-slate-800';

  const barFillClass = isExpired
    ? 'bg-rose-500'
    : isSoon
      ? shelf.isUrgent
        ? 'bg-orange-500'
        : 'bg-amber-500'
      : 'bg-gradient-to-l from-[#0891b2] to-[#10b981]';

  const alertText = isAr ? shelf.alertMessageAr : shelf.alertMessageEn;
  const statusLabel = isAr ? shelf.statusLabel : shelf.statusLabelEn;

  return (
    <div
      className={`rounded-xl border ${containerClass} ${
        compact ? 'px-3 py-2 space-y-1.5' : 'px-3.5 py-2.5 space-y-2'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
        <span className="inline-flex items-center gap-1 font-bold text-[#0f2f4f] dark:text-slate-100">
          <CalendarDays
            className={`w-3.5 h-3.5 shrink-0 ${
              isExpired
                ? 'text-rose-600 dark:text-rose-400'
                : isSoon
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-[#0891b2] dark:text-cyan-400'
            }`}
          />
          <span>{isAr ? titleAr : titleEn}</span>
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${badgeClass}`}
        >
          {isExpired ? (
            <AlertTriangle className="w-3 h-3 shrink-0" />
          ) : isSoon ? (
            <Clock className="w-3 h-3 shrink-0" />
          ) : (
            <CheckCircle2 className="w-3 h-3 shrink-0" />
          )}
          <span>{statusLabel}</span>
        </span>
      </div>

      {/* Visual remaining shelf-life progress bar */}
      <div className="space-y-1">
        <div
          className={`w-full h-1.5 rounded-full overflow-hidden ${barTrackClass}`}
          role="progressbar"
          aria-valuenow={shelf.progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={isAr ? 'نسبة الصلاحية المتبقية' : 'Remaining shelf life percentage'}
        >
          <div
            className={`h-full rounded-full transition-all duration-300 ${barFillClass}`}
            style={{ width: `${isExpired ? 100 : shelf.progressPct}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono text-slate-600 dark:text-slate-300/90 tabular-nums">
          <span>
            {isAr ? (compact ? 'الإنتاج:' : 'تاريخ الإنتاج:') : 'MFG:'}{' '}
            <strong className="text-[#0f172a] dark:text-white">{shelf.productionDate}</strong>
          </span>
          <span>
            {isAr ? (compact ? 'الانتهاء:' : 'تاريخ الانتهاء:') : 'EXP:'}{' '}
            <strong
              className={
                isExpired
                  ? 'text-rose-700 dark:text-rose-300'
                  : isSoon
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-[#0891b2] dark:text-emerald-300'
              }
            >
              {shelf.expiryDate}
            </strong>
          </span>
        </div>
      </div>

      {alertText && (
        <div
          className={`flex items-start gap-1.5 rounded-lg px-2 py-1.5 text-[10px] font-bold leading-snug ${
            isExpired
              ? 'bg-rose-100/90 text-rose-900 dark:bg-rose-900/50 dark:text-rose-100'
              : 'bg-amber-100/90 text-amber-950 dark:bg-amber-900/50 dark:text-amber-100'
          }`}
        >
          <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
          <span>{alertText}</span>
        </div>
      )}
    </div>
  );
}
