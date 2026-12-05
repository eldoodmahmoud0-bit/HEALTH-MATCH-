import { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { playHapticFeedback } from '../utils/haptics';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          playHapticFeedback('tap');
          void install();
        }}
        title="تثبيت تطبيق HEALTH MATCH على جهازك"
        className={`inline-flex items-center gap-1.5 rounded-xl border border-[#137868]/30 bg-[#137868] text-white font-extrabold shadow-xs hover:bg-[#0F4C5C] active:scale-[0.97] transition-all whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-2 text-[11px] min-h-[38px]' : 'px-3.5 py-2 text-xs min-h-[40px]'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{compact ? 'تثبيت' : 'تثبيت التطبيق'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => {
            playHapticFeedback('tap');
            setShowIOSGuide(true);
          }}
          title="تثبيت التطبيق على آيفون وآيباد"
          className={`inline-flex items-center gap-1.5 rounded-xl border border-[#137868]/30 bg-[#ECFDF5] text-[#137868] font-extrabold hover:bg-[#137868] hover:text-white active:scale-[0.97] transition-all whitespace-nowrap shrink-0 ${
            compact ? 'px-2.5 py-2 text-[11px] min-h-[38px]' : 'px-3.5 py-2 text-xs min-h-[40px]'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>{compact ? 'تثبيت' : 'تثبيت على آيفون'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#093642]/60 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-label="تثبيت التطبيق على آيفون وآيباد"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-3xl bg-white border border-teal-200 p-6 space-y-4 hm-shadow-hero text-right"
            >
              <div className="flex items-center justify-between gap-2 border-b border-teal-100 pb-3">
                <h3 className="font-display text-base font-extrabold text-[#137868]">
                  تثبيت HEALTH MATCH على آيفون
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="إغلاق"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-teal-200 text-[#0F4C5C] hover:bg-teal-50"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
                <li className="flex items-center gap-2">
                  <Share className="w-4 h-4 text-[#137868] shrink-0" />
                  <span>
                    1. اضغط على زر <strong>المشاركة (Share)</strong> أسفل متصفح Safari.
                  </span>
                </li>
                <li>
                  2. مرر للأسفل واختر <strong>إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>.
                </li>
                <li>
                  3. اضغط <strong>إضافة</strong> ليظهر تطبيق <strong>H-Match</strong> كأيقونة مستقلة.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded-xl bg-[#137868] py-2.5 text-xs font-bold text-white hover:bg-[#0F4C5C] min-h-[42px]"
              >
                فهمت
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>وضع عدم الاتصال — يتم عرض البيانات المحفوظة</span>
    </div>
  );
}
