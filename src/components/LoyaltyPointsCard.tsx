import { useMemo, useState } from 'react';
import { Award, Check, Copy, Gift, ScanLine, Sparkles } from 'lucide-react';
import { LOYALTY_REWARDS } from '../data/catalog';
import { useI18n } from '../i18n/I18nContext';
import type { FamilyProfile, Product } from '../types/healthMatch';
import { encodeEan13Modules } from '../utils/emergencyBarcode';
import { playHapticFeedback } from '../utils/haptics';
import { computeLoyaltyBarcode } from '../utils/loyaltyBarcode';
import { LoyaltySpinWheel } from './LoyaltySpinWheel';

interface LoyaltyPointsCardProps {
  profile: FamilyProfile;
  healthPoints: number;
  onScanLoyaltyCode?: (barcode: string) => void;
  onPointsEarned?: (points: number, reason: string) => void;
  onAddToCart?: (product: Product) => void;
}

export function LoyaltyPointsCard({
  profile,
  healthPoints,
  onScanLoyaltyCode,
  onPointsEarned,
  onAddToCart,
}: LoyaltyPointsCardProps) {
  const { t, language, dir } = useI18n();
  const isAr = language === 'ar';
  const [copied, setCopied] = useState(false);
  const [wheelOpen, setWheelOpen] = useState(true);

  const { ean13, loyaltyId } = useMemo(
    () => computeLoyaltyBarcode(profile),
    [profile]
  );

  const modules = useMemo(() => encodeEan13Modules(ean13), [ean13]);

  const unlockedRewardsCount = useMemo(
    () => LOYALTY_REWARDS.filter((r) => healthPoints >= r.pointsCost).length,
    [healthPoints]
  );

  const handleCopy = async () => {
    playHapticFeedback('success');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(ean13);
      }
    } catch {
      // Clipboard fallback
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      dir={dir}
      className="rounded-3xl border border-amber-300/80 bg-gradient-to-br from-[#0f2f4f] via-[#135E6E] to-[#0B3945] text-white p-5 sm:p-6 shadow-[0_14px_34px_-14px_rgba(15,47,79,0.55)]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        {/* Member Loyalty Details */}
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex items-center gap-2 text-xs font-extrabold text-amber-300">
              <Award className="w-4 h-4" />
              <span>{t.loyalty.barcodeCardTitle}</span>
            </div>
            <span className="font-mono text-xs text-slate-300">{loyaltyId}</span>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <p className="text-xs text-slate-100/85">
                {isAr ? 'صاحب الكرت' : 'Cardholder'}
              </p>
              <h3 className="font-display text-xl font-extrabold text-white">
                {profile.name}
              </h3>
            </div>
            <div className="text-end">
              <p className="text-xs text-amber-200/90">{t.loyalty.currentPoints}</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-amber-300 tabular-nums">
                {healthPoints} {t.common.points}
              </p>
            </div>
          </div>

          <p className="text-xs text-sky-50/90 leading-relaxed flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span>
              {unlockedRewardsCount > 0
                ? isAr
                  ? `متاح لديك حالياً ${unlockedRewardsCount} مكافآت جاهزة للاستبدال عند مسح الكرت في الكاشير أو الماسح.`
                  : `You have ${unlockedRewardsCount} rewards ready to redeem at checkout or via scanner.`
                : isAr
                  ? `اكسب ${Math.max(0, 120 - healthPoints)} نقطة إضافية لفتح مكافأة التوصيل المجاني عبر 15260.`
                  : `Earn ${Math.max(0, 120 - healthPoints)} more ${t.common.points} to unlock free delivery via 15260.`}
            </span>
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setWheelOpen((v) => !v);
              }}
              aria-expanded={wheelOpen}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-amber-400 to-amber-300 px-4 py-2 text-xs font-extrabold text-[#0f2f4f] shadow-sm hover:from-amber-300 hover:to-amber-200 active:scale-[0.97] transition-all min-h-[40px]"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>
                {wheelOpen
                  ? isAr
                    ? 'إخفاء عجلة الحظ'
                    : 'Hide Lucky Wheel'
                  : t.loyalty.spinWheelTitle}
              </span>
            </button>

            {onScanLoyaltyCode && (
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  onScanLoyaltyCode(ean13);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0891b2] to-[#10b981] px-4 py-2 text-xs font-bold text-white shadow-sm hover:from-[#0e7490] hover:to-[#0891b2] active:scale-[0.97] transition-all min-h-[40px]"
              >
                <ScanLine className="w-3.5 h-3.5" />
                <span>{isAr ? 'فحص وتفعيل الكرت بالماسح' : t.common.scanNow}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20 active:scale-[0.97] transition-all min-h-[40px]"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5 text-amber-300" />}
              <span>
                {copied
                  ? t.common.copied
                  : isAr
                    ? 'نسخ باركود النقاط'
                    : `${t.common.copy} Barcode`}
              </span>
            </button>
          </div>
        </div>

        {/* Scannable EAN-13 Sticker */}
        <div className="lg:col-span-5 bg-white text-slate-900 rounded-2xl p-3.5 sm:p-4 flex flex-col items-center justify-center shadow-inner">
          <div className="w-full flex items-center justify-between text-[10px] font-bold text-[#0f2f4f] mb-1.5 px-1">
            <span>HEALTH MATCH LOYALTY</span>
            <span className="font-mono text-[#0891b2]">{healthPoints} PTS</span>
          </div>
          <svg
            viewBox={`0 0 ${modules.length} 46`}
            className="w-full max-w-[230px] h-14"
            role="img"
            aria-label={`HEALTH MATCH Loyalty Barcode ${ean13}`}
          >
            <rect width={modules.length} height="46" fill="#FFFFFF" />
            {Array.from(modules).map((bit, idx) =>
              bit === '1' ? (
                <rect key={idx} x={idx} y="2" width="1" height="42" fill="#0F172A" />
              ) : null
            )}
          </svg>
          <p className="font-mono text-xs font-bold tracking-[0.22em] text-slate-900 mt-1.5 tabular-nums">
            {ean13}
          </p>
          <span className="text-[10px] text-slate-500 mt-0.5 text-center">
            {isAr
              ? 'امسح هذا الباركود بماسح التطبيق أو في الفروع'
              : 'Scan this barcode in the app or at any branch'}
          </span>
        </div>
      </div>

      {/* Built-in Lucky Wheel Game */}
      {wheelOpen && onPointsEarned && onAddToCart && (
        <LoyaltySpinWheel
          profile={profile}
          healthPoints={healthPoints}
          onPointsEarned={onPointsEarned}
          onAddToCart={onAddToCart}
        />
      )}
    </div>
  );
}
