import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  BellRing,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Plus,
  Trash2,
} from 'lucide-react';
import { ALLERGY_CATEGORIES, BRANDS_DIRECTORY } from '../data/catalog';
import type {
  AllergyKey,
  AppTab,
  SeasonalBannerSlide,
} from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';

interface AdminDashboardViewProps {
  adminToken: string | null;
  onSetAdminToken: (token: string | null) => void;
  onPromotionsUpdated: () => void;
  onNavigate: (tab: AppTab) => void;
}

interface AdminStatusResponse {
  configured: boolean;
  envConfigured: boolean;
  authenticated: boolean;
}

const CURATED_ASSET_IMAGES = [
  {
    label: 'أخصائية تغذية (عرض حي 25%)',
    url: '/src/assets/images/ad_spokesperson_offer_hero_1795980837644.jpg',
  },
  {
    label: 'متسوقة بسلة عروض 25%',
    url: '/src/assets/images/ad_shopper_limited_basket_1795980837311.jpg',
  },
  {
    label: 'صيدلانية العناية بالبشرة',
    url: '/src/assets/images/ad_derma_specialist_25_1795980890808.jpg',
  },
  {
    label: 'مخبوزات وبدائل جلوتين وألبان',
    url: '/src/assets/images/banner_safe_pantry_1795973251599.jpg',
  },
  {
    label: 'باقة التوصيل والمنتجات العضوية',
    url: '/src/assets/images/banner_wellness_delivery_1795973251952.jpg',
  },
  {
    label: 'حليب الشوفان والبدائل النباتية',
    url: '/src/assets/images/category_dairy_gluten_free_1795973252665.jpg',
  },
];

export function AdminDashboardView({
  adminToken,
  onSetAdminToken,
  onPromotionsUpdated,
  onNavigate,
}: AdminDashboardViewProps) {
  const [status, setStatus] = useState<AdminStatusResponse | null>(null);
  const [statusLoading, setStatusLoading] = useState(true);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  const [promotions, setPromotions] = useState<SeasonalBannerSlide[]>([]);
  const [loadingPromos, setLoadingPromos] = useState(false);

  // Add Promotion Form State
  const [selectedBrandId, setSelectedBrandId] = useState<string>(BRANDS_DIRECTORY[0].id);
  const [customCompanyName, setCustomCompanyName] = useState('');
  const [discountPercent, setDiscountPercent] = useState<number>(25);
  const [seasonLabel, setSeasonLabel] = useState('عرض حصري · خصم 25% قبل نفاذ الكمية');
  const [headline, setHeadline] = useState('');
  const [subtext, setSubtext] = useState('');
  const [voiceScript, setVoiceScript] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [ctaLabel, setCtaLabel] = useState('اشتري قبل نفاذ الكمية');
  const [targetTab, setTargetTab] = useState<AppTab>('home');
  const [imageMode, setImageMode] = useState<'preset' | 'custom'>('preset');
  const [selectedPresetImage, setSelectedPresetImage] = useState(CURATED_ASSET_IMAGES[0].url);
  const [customImageUrl, setCustomImageUrl] = useState('');
  const [safeAllergies, setSafeAllergies] = useState<AllergyKey[]>(['lactose', 'gluten']);
  const [saving, setSaving] = useState(false);
  const [notifyingId, setNotifyingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const fetchAdminStatus = useCallback(async (token: string | null) => {
    setStatusLoading(true);
    try {
      const res = await fetch('/api/admin/status', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      const data = (await res.json()) as AdminStatusResponse;
      setStatus(data);
      if (token && !data.authenticated) {
        onSetAdminToken(null);
      }
    } catch {
      setStatus({ configured: false, envConfigured: false, authenticated: false });
    } finally {
      setStatusLoading(false);
    }
  }, [onSetAdminToken]);

  const fetchPromotions = useCallback(async (token: string) => {
    setLoadingPromos(true);
    try {
      const res = await fetch('/api/promotions?all=1', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('تعذر تحميل العروض');
      const data = (await res.json()) as { promotions?: SeasonalBannerSlide[] };
      setPromotions(Array.isArray(data.promotions) ? data.promotions : []);
    } catch {
      setPromotions([]);
    } finally {
      setLoadingPromos(false);
    }
  }, []);

  useEffect(() => {
    fetchAdminStatus(adminToken);
  }, [adminToken, fetchAdminStatus]);

  useEffect(() => {
    if (adminToken && status?.authenticated) {
      fetchPromotions(adminToken);
    }
  }, [adminToken, status?.authenticated, fetchPromotions]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcodeInput.trim()) return;
    playHapticFeedback('tap');
    setAuthError(null);
    setAuthSubmitting(true);
    const endpoint = status?.configured ? '/api/admin/login' : '/api/admin/claim';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !data.token) {
        setAuthError(data.error || 'تعذر التحقق من رمز المرور.');
        return;
      }
      playHapticFeedback('success');
      onSetAdminToken(data.token);
      setPasscodeInput('');
      setStatus((prev) => ({
        configured: true,
        envConfigured: prev?.envConfigured || false,
        authenticated: true,
      }));
    } catch {
      setAuthError('حدث خطأ في الاتصال بالخادم.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const toggleAllergy = (key: AllergyKey) => {
    playHapticFeedback('tap');
    setSafeAllergies((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const handleCreatePromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setFeedback(null);

    const matchedBrand = BRANDS_DIRECTORY.find((b) => b.id === selectedBrandId);
    const sponsorLabel =
      selectedBrandId === 'custom'
        ? customCompanyName.trim()
        : matchedBrand
          ? `عرض رسمي · ${matchedBrand.name}`
          : '';

    if (!sponsorLabel || !headline.trim() || !subtext.trim() || !promoCode.trim()) {
      setFeedback({ type: 'err', text: 'يرجى استكمال اسم الشركة وعنوان العرض والوصف وكود الخصم.' });
      return;
    }

    const image =
      imageMode === 'custom' && customImageUrl.trim()
        ? customImageUrl.trim()
        : selectedPresetImage;

    setSaving(true);
    try {
      const res = await fetch('/api/promotions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          sponsorLabel,
          seasonLabel: seasonLabel.trim() || `عرض حصري · خصم ${discountPercent}%`,
          headline: headline.trim(),
          subtext: subtext.trim(),
          promoCode: promoCode.trim().toUpperCase(),
          discountPercent,
          voiceScript: voiceScript.trim() || undefined,
          ctaLabel: ctaLabel.trim() || 'تسوق العرض الآن',
          brandId: selectedBrandId === 'custom' ? 'all' : selectedBrandId,
          targetTab,
          safeForAllergies: safeAllergies,
          image,
          alt: headline.trim(),
          active: true,
        }),
      });
      const data = (await res.json()) as {
        promotion?: SeasonalBannerSlide;
        pushNotificationSent?: boolean;
        pushStats?: { sseDelivered: number; webPushSent: number; webPushTotal: number } | null;
        error?: string;
      };
      if (!res.ok || !data.promotion) {
        if (res.status === 401) {
          onSetAdminToken(null);
        }
        setFeedback({ type: 'err', text: data.error || 'تعذر حفظ العرض الترويجي.' });
        return;
      }

      playHapticFeedback('success');
      setPromotions((prev) => [data.promotion!, ...prev]);
      setHeadline('');
      setSubtext('');
      setVoiceScript('');
      setPromoCode('');
      setCustomCompanyName('');
      setFeedback({
        type: 'ok',
        text: data.pushNotificationSent
          ? `تم نشر العرض الترويجي بنجاح وإرسال إشعار دفع (Push Notification) فوري بخصم ${discountPercent}% للمستخدمين.`
          : 'تم نشر العرض الترويجي بنجاح وسيظهر فوراً في الصفحة الرئيسية.',
      });
      onPromotionsUpdated();
    } catch {
      setFeedback({ type: 'err', text: 'حدث خطأ أثناء الاتصال بالخادم.' });
    } finally {
      setSaving(false);
    }
  };

  const handleSendPushForPromotion = async (promo: SeasonalBannerSlide) => {
    if (!adminToken) return;
    playHapticFeedback('tap');
    setNotifyingId(promo.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/promotions/${promo.id}/notify`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        pushStats?: { sseDelivered: number; webPushSent: number; webPushTotal: number };
      };
      if (!res.ok) {
        setFeedback({ type: 'err', text: data.error || 'تعذر إرسال إشعار الدفع.' });
        return;
      }
      playHapticFeedback('success');
      const totalReach = (data.pushStats?.sseDelivered || 0) + (data.pushStats?.webPushSent || 0);
      setFeedback({
        type: 'ok',
        text: `تم إرسال إشعار الدفع لعرض ${promo.promoCode} بنجاح (${totalReach} تنبيه فوري مُرسل).`,
      });
    } catch {
      setFeedback({ type: 'err', text: 'تعذر الاتصال بالخادم لإرسال الإشعار.' });
    } finally {
      setNotifyingId(null);
    }
  };

  const handleToggleActive = async (promo: SeasonalBannerSlide) => {
    if (!adminToken) return;
    playHapticFeedback('tap');
    const nextActive = promo.active === false;
    try {
      const res = await fetch(`/api/promotions/${promo.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ active: nextActive }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { promotion: SeasonalBannerSlide };
      setPromotions((prev) => prev.map((item) => (item.id === promo.id ? data.promotion : item)));
      onPromotionsUpdated();
    } catch {
      // Ignore transient network errors
    }
  };

  const handleDeletePromotion = async (promoId: string) => {
    if (!adminToken) return;
    playHapticFeedback('tap');
    try {
      const res = await fetch(`/api/promotions/${promoId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (!res.ok) return;
      setPromotions((prev) => prev.filter((item) => item.id !== promoId));
      onPromotionsUpdated();
    } catch {
      // Ignore transient network errors
    }
  };

  if (statusLoading) {
    return (
      <div className="rounded-3xl border border-neutral-200 bg-white p-10 text-center text-sm text-neutral-600">
        جاري التحقق من صلاحية لوحة تحكم الإدارة...
      </div>
    );
  }

  if (!adminToken || !status?.authenticated) {
    const isClaimSetup = !status?.configured;
    return (
      <div className="mx-auto max-w-lg py-6 space-y-6">
        <div className="rounded-3xl border border-orange-200/70 bg-white p-6 md:p-8 shadow-[0_8px_28px_-12px_rgba(255,94,26,0.14)] space-y-6">
          <div className="flex items-start gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF5E1A] to-[#FF8A00] text-white shrink-0">
              {isClaimSetup ? <KeyRound className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
            </div>
            <div>
              <h1 className="font-display text-xl md:text-2xl font-extrabold text-[#0F4C5C]">
                {isClaimSetup ? 'إعداد رمز مرور الإدارة لأول مرة' : 'تسجيل دخول لوحة تحكم الإدارة'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                {isClaimSetup
                  ? 'عيّن رمز مرور خاصاً بالإدارة لحماية إضافة وتعديل العروض الترويجية للشركات.'
                  : 'أدخل رمز مرور الإدارة لإضافة عروض ترويجية جديدة وإدارة الإعلانات المعروضة في الصفحة الرئيسية.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                رمز مرور الإدارة (6 أحرف على الأقل)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="أدخل رمز المرور..."
                className="w-full rounded-xl border border-orange-200 bg-white px-4 py-3 text-sm text-[#17252A] focus:border-[#FF5E1A] focus:outline-none min-h-[46px]"
              />
            </div>

            {authError && (
              <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] py-3 text-sm font-bold text-white shadow-sm hover:from-[#E64D0D] hover:to-[#F57C00] transition-all min-h-[46px] disabled:opacity-60"
            >
              {authSubmitting
                ? 'جاري التحقق...'
                : isClaimSetup
                  ? 'حفظ رمز المرور والدخول للوحة الإدارة'
                  : 'دخول للوحة التحكم'}
            </button>
          </form>

          {!status?.envConfigured && (
            <p className="text-xs text-slate-500 border-t border-orange-100 pt-4 leading-relaxed">
              ملاحظة للأمان: يُنصح أيضاً بتعيين المتغير <span className="font-mono">ADMIN_PASSCODE</span> في إعدادات الأسرار قبل مشاركة التطبيق أو نشره.
            </p>
          )}
        </div>
      </div>
    );
  }

  const activeCount = promotions.filter((p) => p.active !== false).length;

  return (
    <div className="space-y-10 pb-16">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-orange-200/70 pb-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#FF5E1A]">
            <LayoutDashboard className="w-4 h-4" />
            <span>لوحة تحكم الإدارة · إدارة الإعلانات والشركات</span>
          </div>
          <h1 className="font-display text-2xl md:text-3xl font-extrabold text-[#0F4C5C]">
            إضافة وإدارة العروض الترويجية للشركات
          </h1>
          <p className="text-sm text-slate-600">
            أي عرض يتم نشره أو تحديثه هنا يظهر بشكل ديناميكي ومباشر في شريط العروض الترويجية بالصفحة الرئيسية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onNavigate('home');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:from-[#E64D0D] hover:to-[#F57C00] transition-all min-h-[44px]"
          >
            <span>معاينة في الصفحة الرئيسية</span>
            <ArrowLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onSetAdminToken(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-[#0F4C5C] hover:border-red-400 hover:text-red-700 min-h-[44px]"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل خروج</span>
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-orange-200/70 bg-gradient-to-l from-[#FFF3E3] to-white p-5">
          <p className="text-xs font-semibold text-slate-600">العروض النشطة في الرئيسية</p>
          <p className="font-display text-3xl font-extrabold text-[#FF5E1A] tabular-nums mt-1">
            {activeCount}
          </p>
        </div>
        <div className="rounded-2xl border border-teal-200/70 bg-gradient-to-l from-[#ECFDF5] to-white p-5">
          <p className="text-xs font-semibold text-slate-600">إجمالي العروض المسجلة</p>
          <p className="font-display text-3xl font-extrabold text-[#0F4C5C] tabular-nums mt-1">
            {promotions.length}
          </p>
        </div>
        <div className="rounded-2xl border border-orange-200/70 bg-white p-5">
          <p className="text-xs font-semibold text-slate-600">الشركات الشريكة المعتمدة</p>
          <p className="font-display text-3xl font-extrabold text-[#059669] tabular-nums mt-1">
            {BRANDS_DIRECTORY.length}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Form: Add Company Promotional Offer */}
        <form
          onSubmit={handleCreatePromotion}
          className="lg:col-span-6 rounded-3xl border border-orange-200/70 bg-white p-6 md:p-8 space-y-5 shadow-[0_8px_28px_-12px_rgba(255,94,26,0.12)]"
        >
          <div className="flex items-center gap-2 border-b border-orange-100 pb-4">
            <Megaphone className="w-5 h-5 text-[#FF5E1A]" />
            <h2 className="font-display text-lg font-extrabold text-[#0F4C5C]">
              إضافة عرض ترويجي جديد لشركة
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                الشركة المعلنة
              </label>
              <select
                value={selectedBrandId}
                onChange={(e) => setSelectedBrandId(e.target.value)}
                className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
              >
                {BRANDS_DIRECTORY.map((brand) => (
                  <option key={brand.id} value={brand.id}>
                    {brand.name}
                  </option>
                ))}
                <option value="custom">شركة أخرى (اسم مخصص)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                كود الخصم الترويجي
              </label>
              <input
                type="text"
                required
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="مثال: WINTER25"
                className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm font-mono uppercase min-h-[44px]"
              />
            </div>
          </div>

          {selectedBrandId === 'custom' && (
            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                اسم الشركة المخصص
              </label>
              <input
                type="text"
                required
                value={customCompanyName}
                onChange={(e) => setCustomCompanyName(e.target.value)}
                placeholder="مثال: شركة النيل للأغذية الصحية"
                className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>
          )}

          <div className="space-y-2 rounded-2xl border border-orange-200/80 bg-gradient-to-l from-[#FFF5EA] to-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-extrabold text-[#0F4C5C]">
                نسبة الخصم (%)
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {[15, 20, 25, 30, 40].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      setDiscountPercent(pct);
                      setSeasonLabel(
                        pct >= 25
                          ? `كمية محدودة · خصم ${pct}% اشتري قبل نفاذ الكمية`
                          : `عرض موسمي حصري · خصم ${pct}%`
                      );
                    }}
                    className={`rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums transition-all ${
                      discountPercent === pct
                        ? 'bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white'
                        : 'border border-orange-200 bg-white text-[#0F4C5C] hover:border-[#FF5E1A]'
                    }`}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="number"
                min={0}
                max={90}
                value={discountPercent}
                onChange={(e) => {
                  const val = Math.max(0, Math.min(90, Number(e.target.value) || 0));
                  setDiscountPercent(val);
                }}
                className="w-24 rounded-xl border border-orange-200 bg-white px-3 py-2 text-sm font-mono font-bold tabular-nums min-h-[42px]"
              />
              <p className="text-xs font-semibold leading-relaxed text-slate-700">
                {discountPercent >= 25 ? (
                  <span className="text-[#059669] font-bold">
                    سيتم إرسال إشعار دفع (Push Notification) فوري لجميع المستخدمين تلقائياً فور نشر العرض.
                  </span>
                ) : (
                  <span>
                    إشعارات الدفع الفورية تُرسل تلقائياً عند ضبط الخصم على 25% أو أكثر.
                  </span>
                )}
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
              وسم الموسم / نسبة الخصم
            </label>
            <input
              type="text"
              value={seasonLabel}
              onChange={(e) => setSeasonLabel(e.target.value)}
              placeholder="مثال: عروض الشتاء · خصم 25%"
              className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
              العنوان الرئيسي للبنر
            </label>
            <input
              type="text"
              required
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="مثال: خصم 25% على جميع منتجات بيوديرما للبشرة الحساسة"
              className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
              وصف العرض وتفاصيله
            </label>
            <textarea
              required
              rows={3}
              value={subtext}
              onChange={(e) => setSubtext(e.target.value)}
              placeholder="اكتب تفاصيل العرض والشروط وميزة التوصيل السريع من الفروع..."
              className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm leading-relaxed"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
              نص الإعلان الصوتي (اختياري — يُولّد تلقائياً إذا تُرك فارغاً)
            </label>
            <input
              type="text"
              value={voiceScript}
              onChange={(e) => setVoiceScript(e.target.value)}
              placeholder="مثال: عرض عليه خصم 25% لفترة محدودة — اشتري قبل نفاذ الكمية!"
              className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                نص زر الإجراء
              </label>
              <input
                type="text"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="تسوق العرض الآن"
                className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0F4C5C] mb-1.5">
                وجهة الزر عند الضغط
              </label>
              <select
                value={targetTab}
                onChange={(e) => setTargetTab(e.target.value as AppTab)}
                className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm min-h-[44px]"
              >
                <option value="home">تصفية منتجات الشركة بالرئيسية</option>
                <option value="branches">خريطة الفروع السبعة</option>
                <option value="scanner">الماسح الضوئي للمكونات</option>
                <option value="wellness">ركن الصحة والوصفات</option>
              </select>
            </div>
          </div>

          {/* Image Selection */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#0F4C5C]">صورة البنر الإعلاني</label>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setImageMode('preset')}
                  className={`font-semibold ${
                    imageMode === 'preset' ? 'text-[#FF5E1A] underline' : 'text-slate-500'
                  }`}
                >
                  صور المعرض المعتمدة
                </button>
                <span className="text-orange-200">|</span>
                <button
                  type="button"
                  onClick={() => setImageMode('custom')}
                  className={`font-semibold ${
                    imageMode === 'custom' ? 'text-[#FF5E1A] underline' : 'text-slate-500'
                  }`}
                >
                  رابط صورة HTTPS
                </button>
              </div>
            </div>

            {imageMode === 'preset' ? (
              <div className="grid grid-cols-3 gap-2.5">
                {CURATED_ASSET_IMAGES.map((img) => {
                  const selected = selectedPresetImage === img.url;
                  return (
                    <button
                      key={img.url}
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        setSelectedPresetImage(img.url);
                      }}
                      className={`rounded-xl overflow-hidden border text-right transition-all ${
                        selected
                          ? 'border-[#FF5E1A] ring-2 ring-[#FF5E1A]/25'
                          : 'border-orange-200/70 hover:border-[#FF8A00]'
                      }`}
                    >
                      <img
                        src={img.url}
                        alt={img.label}
                        className="w-full h-16 object-cover"
                      />
                      <span className="block p-1.5 text-[10px] font-medium text-[#0F4C5C] truncate">
                        {img.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <input
                type="url"
                value={customImageUrl}
                onChange={(e) => setCustomImageUrl(e.target.value)}
                placeholder="https://example.com/banner.jpg"
                className="w-full rounded-xl border border-orange-200 bg-white px-3.5 py-2.5 text-sm font-mono min-h-[44px]"
              />
            )}
          </div>

          {/* Safe Allergies Tags */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#0F4C5C]">
              آمن لملفات الحساسية التالية
            </label>
            <div className="flex flex-wrap gap-2">
              {ALLERGY_CATEGORIES.map((cat) => {
                const active = safeAllergies.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleAllergy(cat.id)}
                    className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-bold min-h-[36px] ${
                      active
                        ? 'bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white'
                        : 'border border-orange-200 bg-white text-[#0F4C5C]'
                    }`}
                  >
                    {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>{cat.shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {feedback && (
            <div
              className={`rounded-xl px-4 py-3 text-xs font-semibold ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border border-red-200 text-red-800'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] py-3.5 text-sm font-bold text-white shadow-sm hover:from-[#E64D0D] hover:to-[#F57C00] transition-all min-h-[48px] disabled:opacity-60"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'جاري النشر...' : 'نشر العرض في الصفحة الرئيسية'}</span>
          </button>
        </form>

        {/* Active & Stored Promotions List */}
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-neutral-900">
              العروض الترويجية المحفوظة ({promotions.length})
            </h2>
            {loadingPromos && (
              <span className="text-xs text-neutral-500">جاري التحديث...</span>
            )}
          </div>

          <div className="space-y-3">
            {promotions.map((promo) => {
              const isActive = promo.active !== false;
              const promoDiscount = promo.discountPercent || 0;
              return (
                <article
                  key={promo.id}
                  className={`rounded-2xl border p-4 bg-white flex flex-col sm:flex-row gap-4 justify-between ${
                    isActive ? 'border-neutral-200' : 'border-neutral-200 bg-neutral-50 opacity-75'
                  }`}
                >
                  <div className="flex gap-3.5 min-w-0 flex-1">
                    <img
                      src={promo.image}
                      alt={promo.alt}
                      className="w-20 h-20 rounded-xl object-cover shrink-0 bg-neutral-100"
                    />
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold text-[#E04F00]">{promo.sponsorLabel}</span>
                        <span className="text-neutral-300">·</span>
                        <span className={isActive ? 'text-emerald-700 font-semibold' : 'text-neutral-500'}>
                          {isActive ? 'نشط في الرئيسية' : 'متوقف مؤقتاً'}
                        </span>
                        {promoDiscount >= 25 && (
                          <>
                            <span className="text-neutral-300">·</span>
                            <span className="font-bold text-[#FF5E1A]">خصم {promoDiscount}% (مؤهل للإشعار)</span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-sm font-bold text-neutral-900 line-clamp-2">
                        {promo.headline}
                      </h3>
                      <p className="text-xs text-neutral-600 font-mono">
                        كود: {promo.promoCode} · {promo.seasonLabel}
                      </p>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center justify-end gap-2 shrink-0">
                    {isActive && promoDiscount >= 25 && (
                      <button
                        type="button"
                        disabled={notifyingId === promo.id}
                        onClick={() => handleSendPushForPromotion(promo)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-3 py-2 text-xs font-bold text-white shadow-xs hover:from-[#E64D0D] hover:to-[#F57C00] min-h-[38px] disabled:opacity-60"
                      >
                        <BellRing className="w-3.5 h-3.5" />
                        <span>{notifyingId === promo.id ? 'جاري الإرسال...' : 'إرسال إشعار'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleToggleActive(promo)}
                      aria-label={isActive ? 'إيقاف العرض مؤقتاً' : 'تفعيل العرض'}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-neutral-700 hover:border-[#E04F00] min-h-[38px]"
                    >
                      {isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{isActive ? 'إخفاء' : 'تفعيل'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDeletePromotion(promo.id)}
                      aria-label={`حذف عرض ${promo.headline}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-neutral-200 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 min-h-[38px]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
