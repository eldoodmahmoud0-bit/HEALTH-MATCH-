import { useState } from 'react';
import {
  Award,
  Barcode,
  Check,
  CheckCircle2,
  ChefHat,
  Copy,
  Lock,
  ScanLine,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { BRANCH_SEEDS, LOYALTY_REWARDS, PRODUCT_DATA_LAST_UPDATED } from '../data/catalog';
import { useI18n } from '../i18n/I18nContext';
import { translateLoyaltyReward } from '../i18n/translations';
import type {
  AppTab,
  FamilyProfile,
  LoyaltyReward,
  Product,
} from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';
import { LoyaltyPointsCard } from './LoyaltyPointsCard';

interface LoyaltyPointsTabViewProps {
  activeProfile: FamilyProfile;
  healthPoints: number;
  pointsHistory: Array<{ id: string; label: string; delta: number }>;
  activeReward: LoyaltyReward | null;
  onRedeemReward: (reward: LoyaltyReward) => void;
  onScanLoyaltyCode: (barcode: string) => void;
  onPointsEarned: (points: number, reason: string) => void;
  onAddToCart: (product: Product) => void;
  onNavigate: (tab: AppTab) => void;
}

const REWARD_COUPON_CODES: Record<string, string> = {
  'rew-delivery': 'HM-DELIVERY15',
  'rew-pantry': 'HM-PANTRY100',
  'rew-skin': 'HM-DERMA150',
  'rew-1': 'HM-DELIVERY15',
  'rew-2': 'HM-PANTRY100',
  'rew-3': 'HM-DERMA150',
};

export function LoyaltyPointsTabView({
  activeProfile,
  healthPoints,
  pointsHistory,
  activeReward,
  onRedeemReward,
  onScanLoyaltyCode,
  onPointsEarned,
  onAddToCart,
  onNavigate,
}: LoyaltyPointsTabViewProps) {
  const { t, language, dir } = useI18n();
  const isAr = language === 'ar';
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleCopyCoupon = async (code: string) => {
    playHapticFeedback('success');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      }
    } catch {
      // Ignore clipboard permissions
    }
    setCopiedCode(code);
    window.setTimeout(() => {
      setCopiedCode((prev) => (prev === code ? null : prev));
    }, 2000);
  };

  return (
    <div dir={dir} className="space-y-8 pb-16">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-orange-200/70 dark:border-teal-800/70 pb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FF5E1A] dark:text-amber-300 mb-1">
            <Award className="w-4 h-4" />
            <span>
              {isAr
                ? 'برنامج الولاء والمكافآت · HEALTH MATCH'
                : 'Loyalty & Rewards Program · HEALTH MATCH'}
            </span>
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#0F4C5C] dark:text-teal-50">
            {t.loyalty.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-teal-200/80 mt-1">
            {t.loyalty.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onNavigate('scanner');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:from-[#E64D0D] hover:to-[#F57C00] active:scale-[0.97] transition-all min-h-[44px] whitespace-nowrap"
          >
            <ScanLine className="w-4 h-4" />
            <span>{isAr ? 'امسح منتج (+15)' : `${t.nav.scanner} (+15)`}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onNavigate('wellness');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-teal-200 dark:border-teal-700 bg-white dark:bg-[#0B2832] px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0F4C5C] dark:text-teal-100 hover:border-[#137868] active:scale-[0.97] transition-all min-h-[44px] whitespace-nowrap"
          >
            <ChefHat className="w-4 h-4 text-[#137868] dark:text-emerald-300" />
            <span>{isAr ? 'وصفات صحية (+20)' : `${t.wellness.recipesTab} (+20)`}</span>
          </button>
        </div>
      </div>

      {/* Zero-start Earning Rules Strip */}
      <section
        aria-label={isAr ? 'طرق تجميع النقاط' : 'How to Earn Points'}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <div className="rounded-2xl border border-orange-200/80 dark:border-teal-800 bg-white dark:bg-[#081F26] p-4 flex items-start gap-3 hm-shadow-card">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF3E3] dark:bg-amber-950/50 text-[#FF5E1A] dark:text-amber-300 shrink-0">
            <Barcode className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-extrabold text-[#0F4C5C] dark:text-teal-50">
              {isAr ? '1. مسح أي منتج (+15 نقطة)' : '1. Scan Any Product (+15 pts)'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-teal-200/80 mt-0.5 leading-relaxed">
              {isAr
                ? 'افحص باركود أو مكونات أي منتج داخل أو خارج التطبيق من الماسح لتحصل على 15 نقطة فوراً.'
                : 'Scan any barcode or ingredients label in the Smart Scanner to earn 15 points instantly.'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200/80 dark:border-teal-800 bg-white dark:bg-[#081F26] p-4 flex items-start gap-3 hm-shadow-card">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 text-[#059669] dark:text-emerald-300 shrink-0">
            <ChefHat className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-extrabold text-[#0F4C5C] dark:text-teal-50">
              {isAr ? '2. إتمام وصفة صحية (+20 نقطة)' : '2. Complete a Safe Recipe (+20 pts)'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-teal-200/80 mt-0.5 leading-relaxed">
              {isAr
                ? 'حضّر أي وصفة آمنة في ركن الصحة واضغط «أتممت تحضير الوصفة» لإضافة 20 نقطة مباشرة.'
                : 'Prepare any allergy-safe recipe in Wellness Hub and mark it completed for +20 points.'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-teal-200/80 dark:border-teal-800 bg-white dark:bg-[#081F26] p-4 flex items-start gap-3 hm-shadow-card">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F0FDFA] dark:bg-teal-950/60 text-[#137868] dark:text-teal-300 shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-extrabold text-[#0F4C5C] dark:text-teal-50">
              {isAr
                ? `3. الشراء من فروعنا الـ ${BRANCH_SEEDS.length}`
                : `3. Shop at ${BRANCH_SEEDS.length} Branches`}
            </h2>
            <p className="text-xs text-slate-600 dark:text-teal-200/80 mt-0.5 leading-relaxed">
              {isAr
                ? 'اعرض باركود كرت النقاط عند الكاشير في أي فرع بالإسكندرية أو الساحل أو الدلتا أو القاهرة.'
                : 'Present your digital loyalty barcode at checkout across Alexandria, North Coast, Delta & Cairo.'}
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200/80 dark:border-teal-800 bg-white dark:bg-[#081F26] p-4 flex items-start gap-3 hm-shadow-card">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF7E6] dark:bg-amber-950/40 text-[#D97706] dark:text-amber-300 shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-extrabold text-[#0F4C5C] dark:text-teal-50">
              {isAr ? '4. طلبات الدليفري 15260' : '4. Express Orders 15260'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-teal-200/80 mt-0.5 leading-relaxed">
              {isAr
                ? 'مع كل طلب توصيل مؤكد عبر السلة أو 15260 تُضاف نقاط صحة جديدة تلقائياً إلى رصيدك.'
                : 'Every confirmed delivery order via the app or hotline 15260 automatically credits new points.'}
            </p>
          </div>
        </div>
      </section>

      {/* Main Loyalty Card + Barcode + Lucky Wheel */}
      <LoyaltyPointsCard
        profile={activeProfile}
        healthPoints={healthPoints}
        onScanLoyaltyCode={onScanLoyaltyCode}
        onPointsEarned={onPointsEarned}
        onAddToCart={onAddToCart}
      />

      {/* Rewards Catalog */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-extrabold text-[#0F4C5C] dark:text-teal-50 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#FF5E1A]" />
              <span>{t.loyalty.rewardsTitle}</span>
            </h2>
            <p className="text-xs text-slate-600 dark:text-teal-200/80 mt-0.5">
              {t.loyalty.currentPoints}:{' '}
              <strong className="text-[#FF5E1A] dark:text-amber-300 tabular-nums">
                {healthPoints} {t.common.points}
              </strong>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {LOYALTY_REWARDS.map((reward) => {
            const canAfford = healthPoints >= reward.pointsCost;
            const isApplied = activeReward?.id === reward.id;
            const couponCode = REWARD_COUPON_CODES[reward.id] || `HM-${reward.id.toUpperCase()}`;
            const localizedReward = translateLoyaltyReward(reward, language);
            return (
              <div
                key={reward.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between space-y-4 transition-all duration-200 hover:-translate-y-1 ${
                  isApplied
                    ? 'border-[#FF5E1A] bg-gradient-to-b from-[#FFF3E3] to-white dark:from-[#0E2E39] dark:to-[#081F26] hm-shadow-card-hover'
                    : 'border-orange-200/70 dark:border-teal-800 bg-white dark:bg-[#081F26] hm-shadow-card'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#FF5E1A] dark:text-amber-300 tabular-nums">
                      {reward.pointsCost} {t.common.points} ·{' '}
                      {isAr ? 'مكافأة حصرية' : 'Exclusive Reward'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyCoupon(couponCode)}
                      className="inline-flex items-center gap-1 rounded-lg border border-orange-200 dark:border-teal-700 bg-[#FFF8F0] dark:bg-[#0C2933] px-2 py-1 text-[10px] font-mono font-bold text-[#0F4C5C] dark:text-teal-200 hover:border-[#FF5E1A]"
                    >
                      {copiedCode === couponCode ? (
                        <Check className="w-3 h-3 text-[#059669]" />
                      ) : (
                        <Copy className="w-3 h-3 text-[#FF5E1A]" />
                      )}
                      <span>{couponCode}</span>
                    </button>
                  </div>
                  <h3 className="font-display text-base font-extrabold text-[#0F4C5C] dark:text-teal-50">
                    {localizedReward.title}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-teal-200/80 leading-relaxed">
                    {localizedReward.description}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={!canAfford && !isApplied}
                  onClick={() => {
                    playHapticFeedback('success');
                    onRedeemReward(reward);
                  }}
                  className={`w-full rounded-xl px-4 py-2.5 text-xs font-bold transition-all min-h-[42px] active:scale-[0.97] ${
                    isApplied
                      ? 'bg-gradient-to-l from-[#0F4C5C] to-[#13697A] text-white'
                      : canAfford
                        ? 'bg-gradient-to-l from-[#FF5E1A] via-[#FF7715] to-[#FF9800] text-white shadow-[0_8px_18px_-6px_rgba(255,94,26,0.42)] hover:from-[#E64D0D] hover:to-[#F57C00]'
                        : 'bg-orange-50 dark:bg-[#0C252E] text-slate-400 dark:text-slate-500 cursor-not-allowed'
                  }`}
                >
                  {isApplied
                    ? `${t.loyalty.redeemedBtn} (${t.common.cancel})`
                    : canAfford
                      ? t.loyalty.redeemBtn
                      : isAr
                        ? `تحتاج ${reward.pointsCost - healthPoints} نقطة إضافية`
                        : `Need ${reward.pointsCost - healthPoints} more ${t.common.points}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Points Activity History */}
      <section className="rounded-3xl border border-orange-200/80 dark:border-teal-800 bg-white dark:bg-[#081F26] p-5 sm:p-6 space-y-4 hm-shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-extrabold text-[#0F4C5C] dark:text-teal-50 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#059669] dark:text-emerald-300" />
            <span>{t.loyalty.historyTitle}</span>
          </h2>
          <span className="text-[11px] text-slate-500 dark:text-teal-300/80">
            {isAr ? 'آخر تحديث:' : 'Last updated:'} {PRODUCT_DATA_LAST_UPDATED}
          </span>
        </div>

        {pointsHistory.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-orange-200 dark:border-teal-700 bg-[#FFFBF5] dark:bg-[#0B262F] p-6 text-center space-y-2">
            <p className="text-sm font-bold text-[#0F4C5C] dark:text-teal-50">
              {t.loyalty.noHistory}
            </p>
            <p className="text-xs text-slate-600 dark:text-teal-200/80">
              {isAr
                ? 'امسح باركود أي منتج في خانة الماسح أو أتمم تحضير وصفة في ركن الصحة ليظهر رصيدك وسجل نقاطك هنا فوراً.'
                : 'Scan any barcode or complete a safe recipe in Wellness Hub to earn points instantly.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {pointsHistory.slice(0, 12).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between rounded-xl bg-[#FFFDF9] dark:bg-[#0B262F] border border-orange-100 dark:border-teal-800 px-3.5 py-2.5 text-xs"
              >
                <span className="text-slate-700 dark:text-teal-100 truncate pe-2">{entry.label}</span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    entry.delta >= 0 ? 'text-[#059669] dark:text-emerald-300' : 'text-[#FF5E1A] dark:text-amber-300'
                  }`}
                >
                  {entry.delta >= 0 ? `+${entry.delta}` : entry.delta}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="pt-2 border-t border-orange-100 dark:border-teal-800/70 flex items-center gap-2 text-xs text-slate-600 dark:text-teal-200/80">
          <Lock className="w-3.5 h-3.5 text-[#0F4C5C] dark:text-teal-300 shrink-0" />
          <span>
            {isAr
              ? 'يُحفظ رصيدك محلياً للعمل أوفلاين، ويُزامن تلقائياً مع قاعدة بيانات HEALTH MATCH السحابية فور توفر الاتصال.'
              : 'Your balance is saved locally for offline reliability and syncs automatically when online.'}
          </span>
        </div>
      </section>
    </div>
  );
}

