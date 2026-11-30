import {
  Award,
  Barcode,
  CheckCircle2,
  Lock,
  ScanLine,
  ShoppingBag,
  Sparkles,
  Truck,
} from 'lucide-react';
import { LOYALTY_REWARDS, PRODUCT_DATA_LAST_UPDATED } from '../data/catalog';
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
  return (
    <div className="space-y-8 pb-16">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-orange-200/70 pb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FF5E1A] mb-1">
            <Award className="w-4 h-4" />
            <span>برنامج الولاء والمكافآت · HEALTH MATCH</span>
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#0F4C5C]">
            كرت النقاط وعجلة الحظ
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            يبدأ رصيد كل عميل جديد بـ <strong className="text-[#0F4C5C]">0 نقطة</strong> — وتبدأ بتجميع النقاط تلقائياً عند مسح المنتجات بالماسح، أو الشراء من الفروع، أو طلب الدليفري.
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
            <span>امسح منتج واكسب +15 نقطة</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onNavigate('delivery');
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-teal-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0F4C5C] hover:border-[#FF5E1A] hover:text-[#FF5E1A] active:scale-[0.97] transition-all min-h-[44px] whitespace-nowrap"
          >
            <Truck className="w-4 h-4 text-[#FF5E1A]" />
            <span>اطلب دليفري</span>
          </button>
        </div>
      </div>

      {/* Zero-start Earning Rules Strip */}
      <section
        aria-label="طرق تجميع النقاط"
        className="grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        <div className="rounded-2xl border border-orange-200/80 bg-white p-4 flex items-start gap-3 hm-shadow-card">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF3E3] text-[#FF5E1A] shrink-0">
            <Barcode className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-extrabold text-[#0F4C5C]">
              1. مسح أي منتج (+15 نقطة)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              افحص باركود أو مكونات أي منتج داخل أو خارج التطبيق من خانة الماسح لتحصل على 15 نقطة فوراً.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-teal-200/80 bg-white p-4 flex items-start gap-3 hm-shadow-card">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#059669] shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-extrabold text-[#0F4C5C]">
              2. الشراء من الفروع السبعة
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              اعرض باركود كرت النقاط عند الكاشير في فلمنج أو ستانلي أو أمواج لإضافة نقاط مشترياتك.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-white p-4 flex items-start gap-3 hm-shadow-card">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFF7E6] text-[#D97706] shrink-0">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-display text-sm font-extrabold text-[#0F4C5C]">
              3. طلبات الدليفري 15260
            </h2>
            <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
              مع كل طلب توصيل مؤكد عبر السلة أو 15260 تُضاف نقاط صحة جديدة تلقائياً إلى رصيدك.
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
            <h2 className="font-display text-xl font-extrabold text-[#0F4C5C] flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#FF5E1A]" />
              <span>استبدال النقاط بمكافآت وخصومات</span>
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              رصيدك الحالي: <strong className="text-[#FF5E1A] tabular-nums">{healthPoints} نقطة</strong>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {LOYALTY_REWARDS.map((reward) => {
            const canAfford = healthPoints >= reward.pointsCost;
            const isApplied = activeReward?.id === reward.id;
            return (
              <div
                key={reward.id}
                className={`rounded-2xl border p-5 flex flex-col justify-between space-y-4 transition-all duration-200 hover:-translate-y-1 ${
                  isApplied
                    ? 'border-[#FF5E1A] bg-gradient-to-b from-[#FFF3E3] to-white hm-shadow-card-hover'
                    : 'border-orange-200/70 bg-white hm-shadow-card'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#FF5E1A] tabular-nums">
                    {reward.pointsCost} نقطة · وفر {reward.discountEgp} ج.م
                  </div>
                  <h3 className="font-display text-base font-extrabold text-[#0F4C5C]">
                    {reward.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{reward.description}</p>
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
                        : 'bg-orange-50 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {isApplied
                    ? 'مفعلة على الطلب القادم'
                    : canAfford
                      ? 'استبدال للطلب الحالي'
                      : `تحتاج ${reward.pointsCost - healthPoints} نقطة إضافية`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Points Activity History */}
      <section className="rounded-3xl border border-orange-200/80 bg-white p-5 sm:p-6 space-y-4 hm-shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-extrabold text-[#0F4C5C] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#059669]" />
            <span>سجل حركات النقاط</span>
          </h2>
          <span className="text-[11px] text-slate-500">
            آخر تحديث: {PRODUCT_DATA_LAST_UPDATED}
          </span>
        </div>

        {pointsHistory.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-orange-200 bg-[#FFFBF5] p-6 text-center space-y-2">
            <p className="text-sm font-bold text-[#0F4C5C]">
              رصيدك الآن 0 نقطة — لم تبدأ تجميع النقاط بعد
            </p>
            <p className="text-xs text-slate-600">
              امسح باركود أي منتج في خانة الماسح أو اطلب دليفري ليظهر رصيدك وسجل نقاطك هنا فوراً.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {pointsHistory.slice(0, 12).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between rounded-xl bg-[#FFFDF9] border border-orange-100 px-3.5 py-2.5 text-xs"
              >
                <span className="text-slate-700 truncate pl-2">{entry.label}</span>
                <span
                  className={`font-mono font-bold tabular-nums ${
                    entry.delta >= 0 ? 'text-[#059669]' : 'text-[#FF5E1A]'
                  }`}
                >
                  {entry.delta >= 0 ? `+${entry.delta}` : entry.delta}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="pt-2 border-t border-orange-100 flex items-center gap-2 text-xs text-slate-600">
          <Lock className="w-3.5 h-3.5 text-[#0F4C5C] shrink-0" />
          <span>بياناتك على موبايلك بس، ولا نشاركها مع أي جهة — يمكنك مسحها في أي وقت من صفحة حسابي.</span>
        </div>
      </section>
    </div>
  );
}
