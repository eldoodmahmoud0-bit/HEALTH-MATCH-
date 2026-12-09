import { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { useI18n } from '../i18n/I18nContext';
import { playHapticFeedback } from '../utils/haptics';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { lang, isRtl, t } = useI18n();
  const isAr = lang === 'ar';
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
        title={isAr ? 'تثبيت تطبيق HEALTH MATCH على جهازك' : 'Install HEALTH MATCH app'}
        className={`inline-flex items-center gap-1.5 rounded-xl border border-[#137868]/30 bg-[#137868] text-white font-extrabold shadow-xs hover:bg-[#0F4C5C] active:scale-[0.97] transition-all whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-2 text-[11px] min-h-[38px]' : 'px-3.5 py-2 text-xs min-h-[40px]'
        }`}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>
          {compact ? (isAr ? 'تثبيت' : 'Install') : isAr ? 'تثبيت التطبيق' : 'Install App'}
        </span>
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
          title={isAr ? 'تثبيت التطبيق على آيفون وآيباد' : 'Install on iPhone & iPad'}
          className={`inline-flex items-center gap-1.5 rounded-xl border border-[#137868]/30 bg-[#ECFDF5] text-[#137868] font-extrabold hover:bg-[#137868] hover:text-white active:scale-[0.97] transition-all whitespace-nowrap shrink-0 ${
            compact ? 'px-2.5 py-2 text-[11px] min-h-[38px]' : 'px-3.5 py-2 text-xs min-h-[40px]'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5 shrink-0" />
          <span>
            {compact ? (isAr ? 'تثبيت' : 'Install') : isAr ? 'تثبيت على آيفون' : 'Install on iOS'}
          </span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#093642]/60 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-label={isAr ? 'تثبيت التطبيق على آيفون وآيباد' : 'Install on iOS'}
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-sm rounded-3xl bg-white border border-teal-200 p-6 space-y-4 hm-shadow-hero ${
                isRtl ? 'text-right' : 'text-left'
              }`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-teal-100 pb-3">
                <h3 className="font-display text-base font-extrabold text-[#137868]">
                  {isAr ? 'تثبيت HEALTH MATCH على آيفون' : 'Install HEALTH MATCH on iOS'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={t.common.close}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-teal-200 text-[#0F4C5C] hover:bg-teal-50"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
                <li className="flex items-center gap-2">
                  <Share className="w-4 h-4 text-[#137868] shrink-0" />
                  <span>
                    {isAr
                      ? '1. اضغط على زر المشاركة (Share) أسفل متصفح Safari.'
                      : '1. Tap the Share button in Safari.'}
                  </span>
                </li>
                <li>
                  {isAr
                    ? '2. مرر للأسفل واختر إضافة إلى الشاشة الرئيسية (Add to Home Screen).'
                    : '2. Scroll down and select Add to Home Screen.'}
                </li>
                <li>
                  {isAr
                    ? '3. اضغط إضافة ليظهر تطبيق H-Match كأيقونة مستقلة.'
                    : '3. Tap Add to launch H-Match directly.'}
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full rounded-xl bg-[#137868] py-2.5 text-xs font-bold text-white hover:bg-[#0F4C5C] min-h-[42px]"
              >
                {isAr ? 'فهمت' : 'Got it'}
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
  const { lang, t } = useI18n();
  const isAr = lang === 'ar';
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 start-4 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>{isAr ? 'وضع عدم الاتصال — يتم عرض البيانات المحفوظة' : t.header.offlineBadge}</span>
    </div>
  );
}
