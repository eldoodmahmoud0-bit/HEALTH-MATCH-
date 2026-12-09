import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, Flag, Loader2, Send, X } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { playHapticFeedback } from '../utils/haptics';

interface ReportErrorModalProps {
  open: boolean;
  itemName: string;
  barcode?: string;
  onClose: () => void;
}

const REPORT_REASONS_AR = [
  'مكونات غير مطابقة للعبوة الأصلية',
  'تحذير حساسية مفقود أو غير دقيق',
  'مكتوب خالي من مسبب لكن العبوة تحتوي عليه',
  'اسم المنتج أو الصورة غير مطابقة',
];

const REPORT_REASONS_EN = [
  'Ingredients do not match original package',
  'Missing or inaccurate allergen warning',
  'Marked allergen-free but package lists traces',
  'Incorrect product title or photo',
];

export function ReportErrorModal({
  open,
  itemName,
  barcode,
  onClose,
}: ReportErrorModalProps) {
  const { t, language, dir } = useI18n();
  const isAr = language === 'ar';
  const reasonsList = isAr ? REPORT_REASONS_AR : REPORT_REASONS_EN;
  const [reason, setReason] = useState(reasonsList[0]);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    playHapticFeedback('tap');
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itemName,
          barcode,
          reason,
          details: details.trim(),
        }),
      });
      const data = (await res.json()) as { ok?: boolean; reportId?: string; error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'تعذر إرسال البلاغ الآن.');
      }
      setSubmittedId(data.reportId || 'RPT-OK');
      playHapticFeedback('success');
    } catch (err) {
      playHapticFeedback('alert');
      setError(err instanceof Error ? err.message : 'تعذر إرسال البلاغ في الوقت الحالي.');
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setSubmittedId(null);
    setDetails('');
    setError(null);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          dir={dir}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#093642]/60 backdrop-blur-xs p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? 'بلّغ عن معلومة غير صحيحة' : 'Report Product Data Error'}
          onClick={resetAndClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-white border border-orange-200/80 p-5 sm:p-6 space-y-4 my-auto hm-shadow-hero"
          >
            <div className="flex items-center justify-between gap-3 border-b border-orange-100 pb-3">
              <div className="flex items-center gap-2 text-[#0F4C5C]">
                <Flag className="w-5 h-5 text-[#FF5E1A]" />
                <h2 className="font-display text-lg font-extrabold">
                  {isAr ? 'بلّغ عن غلط في البيانات' : 'Report Data Issue'}
                </h2>
              </div>
              <button
                type="button"
                onClick={resetAndClose}
                aria-label={t.common.close}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-orange-200 text-[#0F4C5C] hover:bg-[#FFF5EA]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {submittedId ? (
              <div className="py-4 text-center space-y-3">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-[#059669]">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="font-display text-base font-extrabold text-[#0F4C5C]">
                  {isAr
                    ? 'شكراً لحرصك! تم استلام بلاغك للمراجعة الفورية'
                    : 'Thank you! Your report was submitted for review'}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {isAr
                    ? `رقم المتابعة: ${submittedId} · سيقوم فريق التغذية بتحديث بيانات «${itemName}» فوراً.`
                    : `Reference: ${submittedId} · Our safety team will verify "${itemName}" promptly.`}
                </p>
                <button
                  type="button"
                  onClick={resetAndClose}
                  className="rounded-xl bg-[#0F4C5C] px-6 py-2.5 text-xs font-bold text-white hover:bg-[#0B3B49] min-h-[40px]"
                >
                  {t.common.close}
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="rounded-xl bg-[#FFF8EE] border border-orange-200/70 px-3.5 py-2.5 text-xs">
                  <p className="font-bold text-[#0F4C5C] truncate">{itemName}</p>
                  {barcode && (
                    <p className="font-mono text-[11px] text-slate-500 mt-0.5 tabular-nums">
                      {t.scanner.barcodeTab}: {barcode}
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                    {isAr ? 'نوع الخطأ المكتشف' : 'Issue Type'}
                  </label>
                  <select
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:border-[#FF5E1A] focus:outline-none min-h-[42px]"
                  >
                    {reasonsList.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                    {isAr
                      ? 'تفاصيل الملاحظة (ما المكتوب على العبوة؟)'
                      : 'Details (What does the physical label state?)'}
                  </label>
                  <textarea
                    rows={3}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder={
                      isAr
                        ? 'مثال: مكتوب على العبوة قد يحتوي على آثار مكسرات أو شرش لبن...'
                        : 'e.g. Label mentions trace nuts or whey derivative...'
                    }
                    className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-xs text-slate-800 focus:border-[#FF5E1A] focus:outline-none"
                  />
                </div>

                {error && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                    {error}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={resetAndClose}
                    className="rounded-xl border border-orange-200 px-4 py-2 text-xs font-bold text-[#0F4C5C] min-h-[40px]"
                  >
                    {t.common.cancel}
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-5 py-2 text-xs font-bold text-white shadow-sm disabled:opacity-50 min-h-[40px]"
                  >
                    {submitting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>{isAr ? 'إرسال البلاغ' : 'Submit Report'}</span>
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
