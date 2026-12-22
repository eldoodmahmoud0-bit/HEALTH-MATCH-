import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  MoonStar,
  Plus,
  RefreshCw,
  Save,
  Snowflake,
  Trash2,
  X,
} from 'lucide-react';
import { ALLERGY_CATEGORIES, BRANCH_SEEDS, formatAllergyLabel } from '../data/catalog';
import {
  NEW_YEAR_CATEGORIES,
  RAMADAN_CATEGORIES,
  SEASONAL_CATEGORY_LABELS,
  SEASONAL_IMAGE_PRESETS,
} from '../data/seasonalOffers';
import type {
  AllergyKey,
  SeasonalOffer,
  SeasonalOfferType,
} from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';

interface AdminSeasonalOffersSectionProps {
  seasonType: SeasonalOfferType;
  adminToken: string;
  sectionEnabled: boolean;
  onToggleSectionEnabled: (nextEnabled: boolean) => Promise<void>;
  onOffersChanged: () => void;
  onAuthExpired: () => void;
}

export function AdminSeasonalOffersSection({
  seasonType,
  adminToken,
  sectionEnabled,
  onToggleSectionEnabled,
  onOffersChanged,
  onAuthExpired,
}: AdminSeasonalOffersSectionProps) {
  const isRamadan = seasonType === 'ramadan';
  const categories = useMemo(
    () =>
      (isRamadan ? RAMADAN_CATEGORIES : NEW_YEAR_CATEGORIES).filter(
        (cat) => cat.id !== 'all'
      ),
    [isRamadan]
  );
  const imagePresets = SEASONAL_IMAGE_PRESETS[seasonType];

  const [offers, setOffers] = useState<SeasonalOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingSection, setTogglingSection] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showOfferPreview, setShowOfferPreview] = useState(false);
  const [confirmDeleteOfferId, setConfirmDeleteOfferId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(categories[0].id);
  const [originalPrice, setOriginalPrice] = useState<number>(220);
  const [discountedPrice, setDiscountedPrice] = useState<number>(165);
  const [unit, setUnit] = useState('عبوة 500 جم');
  const [sugarFree, setSugarFree] = useState(true);
  const [isBundle, setIsBundle] = useState(false);
  const [bundleItemsText, setBundleItemsText] = useState('');
  const [allergens, setAllergens] = useState<AllergyKey[]>([]);
  const [availableBranches, setAvailableBranches] = useState<string[]>(['جميع الفروع الـ 24']);
  const [imageMode, setImageMode] = useState<'preset' | 'custom'>('preset');
  const [presetImage, setPresetImage] = useState(imagePresets[0].url);
  const [customImageUrl, setCustomImageUrl] = useState('');

  const resetForm = useCallback(() => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setCategory(categories[0].id);
    setOriginalPrice(220);
    setDiscountedPrice(165);
    setUnit('عبوة 500 جم');
    setSugarFree(true);
    setIsBundle(false);
    setBundleItemsText('');
    setAllergens([]);
    setAvailableBranches(['جميع الفروع الـ 24']);
    setImageMode('preset');
    setPresetImage(imagePresets[0].url);
    setCustomImageUrl('');
  }, [categories, imagePresets]);

  useEffect(() => {
    resetForm();
  }, [seasonType, resetForm]);

  const fetchSeasonOffers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/seasonal-offers?season=${seasonType}&includeInactive=1&_t=${Date.now()}`,
        { cache: 'no-store' }
      );
      if (!res.ok) return;
      const data = (await res.json()) as { offers?: SeasonalOffer[] };
      if (Array.isArray(data.offers)) {
        setOffers(data.offers);
      }
    } catch {
      // Keep current list on transient offline error
    } finally {
      setLoading(false);
    }
  }, [seasonType]);

  useEffect(() => {
    void fetchSeasonOffers();
  }, [fetchSeasonOffers]);

  const calculatedDiscount = useMemo(() => {
    const orig = Number(originalPrice) || 0;
    const disc = Number(discountedPrice) || 0;
    if (orig <= 0 || disc >= orig) return 0;
    return Math.max(0, Math.min(95, Math.round(((orig - disc) / orig) * 100)));
  }, [originalPrice, discountedPrice]);

  const toggleAllergen = (key: AllergyKey) => {
    playHapticFeedback('tap');
    setAllergens((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  const toggleBranch = (branchName: string) => {
    playHapticFeedback('tap');
    if (branchName === 'جميع الفروع الـ 24') {
      setAvailableBranches(['جميع الفروع الـ 24']);
      return;
    }
    setAvailableBranches((prev) => {
      const withoutAll = prev.filter((b) => b !== 'جميع الفروع الـ 24');
      const exists = withoutAll.includes(branchName);
      const next = exists
        ? withoutAll.filter((b) => b !== branchName)
        : [...withoutAll, branchName];
      return next.length > 0 ? next : ['جميع الفروع الـ 24'];
    });
  };

  const handleToggleSection = async () => {
    playHapticFeedback('tap');
    setTogglingSection(true);
    setNotice(null);
    try {
      await onToggleSectionEnabled(!sectionEnabled);
      setNotice({
        type: 'ok',
        text: !sectionEnabled
          ? isRamadan
            ? 'تم تفعيل ظهور قسم عروض رمضان في التطبيق بنجاح.'
            : 'تم تفعيل ظهور قسم عروض رأس السنة والكريسماس في التطبيق بنجاح.'
          : isRamadan
            ? 'تم إخفاء قسم عروض رمضان من واجهة المستخدم مؤقتاً.'
            : 'تم إخفاء قسم عروض رأس السنة والكريسماس من واجهة المستخدم مؤقتاً.',
      });
    } catch {
      setNotice({ type: 'err', text: 'تعذر تحديث حالة إظهار القسم حالياً.' });
    } finally {
      setTogglingSection(false);
    }
  };

  const handleStartEdit = (offer: SeasonalOffer) => {
    playHapticFeedback('tap');
    setEditingId(offer.id);
    setTitle(offer.title);
    setDescription(offer.description);
    setCategory(offer.category);
    setOriginalPrice(offer.original_price);
    setDiscountedPrice(offer.discounted_price);
    setUnit(offer.unit || '');
    setSugarFree(Boolean(offer.sugar_free));
    setIsBundle(Boolean(offer.is_bundle));
    setBundleItemsText((offer.bundle_items || []).join('\n'));
    setAllergens(offer.allergens || []);
    setAvailableBranches(
      offer.available_branches.length > 0 ? offer.available_branches : ['جميع الفروع الـ 24']
    );
    const matchingPreset = imagePresets.find((p) => p.url === offer.image_url);
    if (matchingPreset) {
      setImageMode('preset');
      setPresetImage(matchingPreset.url);
    } else {
      setImageMode('custom');
      setCustomImageUrl(offer.image_url);
    }
    setNotice(null);
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setNotice({ type: 'err', text: 'يرجى إدخال اسم المنتج أولاً.' });
      return;
    }
    playHapticFeedback('tap');
    setSaving(true);
    setNotice(null);

    const bundleItems = isBundle
      ? bundleItemsText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean)
      : undefined;

    const payload = {
      season_type: seasonType,
      title: title.trim(),
      description:
        description.trim() ||
        (isRamadan
          ? 'عرض رمضاني صحي ومفحوص لملفات الحساسية الغذائية.'
          : 'عرض موسمي لاحتفالات رأس السنة والكريسماس مع فحص الحساسية.'),
      category,
      category_label: SEASONAL_CATEGORY_LABELS[category] || category,
      original_price: Math.max(1, Number(originalPrice) || 100),
      discounted_price: Math.max(1, Number(discountedPrice) || 100),
      allergens,
      sugar_free: sugarFree,
      diabetic_friendly: sugarFree,
      available_branches: availableBranches,
      image_url: imageMode === 'custom' && customImageUrl.trim() ? customImageUrl.trim() : presetImage,
      is_bundle: isBundle,
      bundle_items: bundleItems,
      unit: unit.trim() || undefined,
      active: true,
    };

    try {
      const endpoint = editingId
        ? `/api/admin/seasonal-offers/${encodeURIComponent(editingId)}`
        : '/api/admin/seasonal-offers';
      const method = editingId ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(payload),
      });

      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'تعذر حفظ العرض الموسمي.');
      }

      playHapticFeedback('success');
      setNotice({
        type: 'ok',
        text: editingId
          ? 'تم تحديث بيانات العرض وحفظه في seasonal_offers بنجاح.'
          : 'تمت إضافة العرض الجديد ونشره في التطبيق بنجاح.',
      });
      resetForm();
      await fetchSeasonOffers();
      onOffersChanged();
    } catch (err) {
      setNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'حدث خطأ أثناء حفظ العرض.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleOfferActive = async (offer: SeasonalOffer) => {
    playHapticFeedback('tap');
    try {
      const res = await fetch(
        `/api/admin/seasonal-offers/${encodeURIComponent(offer.id)}`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${adminToken}`,
          },
          body: JSON.stringify({ active: offer.active === false }),
        }
      );
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      if (!res.ok) return;
      await fetchSeasonOffers();
      onOffersChanged();
    } catch {
      // Ignore transient network errors
    }
  };

  const handleDeleteOffer = async (offerId: string) => {
    playHapticFeedback('tap');
    try {
      const res = await fetch(
        `/api/admin/seasonal-offers/${encodeURIComponent(offerId)}`,
        {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${adminToken}` },
        }
      );
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      if (!res.ok) return;
      if (editingId === offerId) {
        resetForm();
      }
      setNotice({ type: 'ok', text: 'تم حذف العرض من القائمة.' });
      await fetchSeasonOffers();
      onOffersChanged();
    } catch {
      setNotice({ type: 'err', text: 'تعذر حذف العرض حالياً.' });
    }
  };

  const branchChoices = ['جميع الفروع الـ 24', ...BRANCH_SEEDS.slice(0, 10).map((b) => b.name)];

  return (
    <div dir="rtl" className="space-y-6">
      {/* Season Visibility Toggle Header */}
      <div
        className={`rounded-3xl border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hm-shadow-card ${
          isRamadan
            ? 'border-[#D4AF37]/50 bg-gradient-to-l from-[#f0f9ff] via-white to-[#ecfeff] dark:from-[#0C2B33] dark:via-[#0f172a] dark:to-[#10253d]'
            : 'border-sky-300/70 bg-gradient-to-l from-[#f0fdfa] via-white to-[#ECFDF5] dark:from-[#0B2835] dark:via-[#0f172a] dark:to-[#10253d]'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`flex h-11 w-11 items-center justify-center rounded-2xl text-white shrink-0 ${
              isRamadan
                ? 'bg-gradient-to-br from-[#0f2f4f] to-[#D4AF37]'
                : 'bg-gradient-to-br from-[#0f2f4f] to-[#10b981]'
            }`}
          >
            {isRamadan ? <MoonStar className="w-5 h-5" /> : <Snowflake className="w-5 h-5" />}
          </div>
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#0f2f4f] dark:text-sky-50">
              {isRamadan
                ? 'إدارة عروض رمضان وكرتونة رمضان الصحية'
                : 'إدارة عروض رأس السنة والكريسماس وبوكس الاحتفالات'}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300/85 mt-0.5">
              متصل بجدول{' '}
              <span dir="ltr" className="font-mono font-bold">
                seasonal_offers (season_type = &apos;{seasonType}&apos;)
              </span>{' '}
              على Supabase · التغييرات تنعكس لحظياً في التطبيق.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 self-start sm:self-center">
          <span
            className={`text-xs font-extrabold whitespace-nowrap ${
              sectionEnabled ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-500'
            }`}
          >
            {sectionEnabled ? 'ظاهر في الصفحة الرئيسية' : 'مخفي من التطبيق'}
          </span>
          <button
            type="button"
            role="switch"
            disabled={togglingSection}
            aria-checked={sectionEnabled}
            aria-label={
              isRamadan
                ? 'تفعيل أو إيقاف قسم عروض رمضان'
                : 'تفعيل أو إيقاف قسم عروض رأس السنة'
            }
            onClick={() => void handleToggleSection()}
            className={`relative inline-flex h-8 w-16 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent p-0.5 transition-colors duration-200 disabled:opacity-60 ${
              sectionEnabled ? 'bg-emerald-600' : 'bg-slate-400'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition-transform duration-200 ${
                sectionEnabled ? '-translate-x-8' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-3 text-xs sm:text-sm font-bold flex items-center gap-2 ${
            notice.type === 'ok'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border border-rose-200 text-rose-800'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Add / Edit Offer Form */}
        <form
          onSubmit={handleSubmitOffer}
          className="lg:col-span-5 rounded-3xl border border-sky-200/80 dark:border-slate-700 bg-white dark:bg-[#0f172a] p-5 sm:p-6 space-y-4 hm-shadow-card"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-700/70 pb-3">
            <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0f2f4f] dark:text-sky-50">
              {editingId
                ? 'تعديل عرض موسمي'
                : isRamadan
                  ? 'إضافة عرض رمضاني جديد'
                  : 'إضافة عرض رأس السنة والكريسماس'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 hover:underline"
              >
                <X className="w-3.5 h-3.5" />
                <span>إلغاء</span>
              </button>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0f2f4f] dark:text-slate-100 mb-1.5">
              اسم المنتج
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                isRamadan
                  ? 'مثال: تمر مجدول فاخر خالٍ من الإضافات'
                  : 'مثال: شوكولاتة داكنة 75% خالية من السكر واللاكتوز'
              }
              className="w-full rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-3.5 py-2.5 text-sm text-[#0f2f4f] dark:text-sky-50 min-h-[44px]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#0f2f4f] dark:text-slate-100 mb-1.5">
                الفئة الموسمية
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-3 py-2.5 text-xs sm:text-sm text-[#0f2f4f] dark:text-sky-50 min-h-[44px]"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0f2f4f] dark:text-slate-100 mb-1.5">
                الوزن / الوحدة
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="مثال: عبوة 500 جم"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-3.5 py-2.5 text-sm text-[#0f2f4f] dark:text-sky-50 min-h-[44px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 items-end">
            <div>
              <label className="block text-xs font-bold text-[#0f2f4f] dark:text-slate-100 mb-1.5">
                السعر قبل (ج.م)
              </label>
              <input
                type="number"
                min={1}
                required
                value={originalPrice}
                onChange={(e) => setOriginalPrice(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-3 py-2.5 text-sm font-mono tabular-nums min-h-[44px]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0f2f4f] dark:text-slate-100 mb-1.5">
                السعر بعد (ج.م)
              </label>
              <input
                type="number"
                min={1}
                required
                value={discountedPrice}
                onChange={(e) => setDiscountedPrice(Math.max(1, Number(e.target.value) || 1))}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-3 py-2.5 text-sm font-mono tabular-nums min-h-[44px]"
              />
            </div>

            <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/35 px-3 py-2.5 text-center min-h-[44px] flex flex-col justify-center">
              <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                نسبة التوفير
              </span>
              <span className="font-mono text-sm font-extrabold text-[#10b981] dark:text-emerald-200 tabular-nums">
                {calculatedDiscount}%
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#0f2f4f] dark:text-slate-100 mb-1.5">
              وصف المنتج
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="اكتب وصفاً مختصراً للمكونات والفوائد الصحية..."
              className="w-full rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-3.5 py-2.5 text-xs sm:text-sm text-[#0f2f4f] dark:text-sky-50"
            />
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0f2f4f] dark:text-slate-100 cursor-pointer">
              <input
                type="checkbox"
                checked={sugarFree}
                onChange={(e) => setSugarFree(e.target.checked)}
                className="h-4 w-4 accent-[#10b981]"
              />
              <span>خالي من السكر ومناسب لمرضى السكري</span>
            </label>

            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0f2f4f] dark:text-slate-100 cursor-pointer">
              <input
                type="checkbox"
                checked={isBundle}
                onChange={(e) => setIsBundle(e.target.checked)}
                className="h-4 w-4 accent-[#D4AF37]"
              />
              <span>{isRamadan ? 'كرتونة رمضان الصحية' : 'بوكس احتفالات رأس السنة'}</span>
            </label>
          </div>

          {isBundle && (
            <div>
              <label className="block text-xs font-bold text-[#0f2f4f] dark:text-slate-100 mb-1.5">
                مكونات البوكس / الكرتونة (صنف في كل سطر)
              </label>
              <textarea
                rows={3}
                value={bundleItemsText}
                onChange={(e) => setBundleItemsText(e.target.value)}
                placeholder={'تمر سيوة طبيعي (750 جم)\nشوفان عضوي بدون جلوتين'}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-3.5 py-2 text-xs text-[#0f2f4f] dark:text-sky-50"
              />
            </div>
          )}

          {/* Allergens Present in Product */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#0f2f4f] dark:text-slate-100">
              مسببات الحساسية الموجودة بهذا المنتج (اتركها فارغة إذا كان آمناً للجميع)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ALLERGY_CATEGORIES.map((cat) => {
                const selected = allergens.includes(cat.id);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => toggleAllergen(cat.id)}
                    className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                      selected
                        ? 'bg-rose-600 text-white'
                        : 'border border-slate-200 dark:border-slate-600 bg-white dark:bg-[#15223e] text-[#0f2f4f] dark:text-slate-100'
                    }`}
                  >
                    {cat.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Available Branches */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-[#0f2f4f] dark:text-slate-100">
              الفروع المتاحة
            </label>
            <div className="flex flex-wrap gap-1.5">
              {branchChoices.map((branchName) => {
                const selected = availableBranches.includes(branchName);
                return (
                  <button
                    key={branchName}
                    type="button"
                    onClick={() => toggleBranch(branchName)}
                    className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                      selected
                        ? 'bg-[#0f2f4f] text-white'
                        : 'border border-slate-200 dark:border-slate-600 bg-white dark:bg-[#15223e] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {branchName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Product Image Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#0f2f4f] dark:text-slate-100">
                صورة المنتج
              </label>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setImageMode('preset')}
                  className={imageMode === 'preset' ? 'font-bold text-[#0891b2] underline' : 'text-slate-500'}
                >
                  صور المعرض
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setImageMode('custom')}
                  className={imageMode === 'custom' ? 'font-bold text-[#0891b2] underline' : 'text-slate-500'}
                >
                  رابط صورة HTTPS
                </button>
              </div>
            </div>

            {imageMode === 'preset' ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {imagePresets.map((img) => {
                  const selected = presetImage === img.url;
                  return (
                    <button
                      key={img.url}
                      type="button"
                      onClick={() => setPresetImage(img.url)}
                      className={`rounded-xl overflow-hidden border text-right ${
                        selected
                          ? 'border-[#0891b2] ring-2 ring-[#0891b2]/25'
                          : 'border-slate-200 dark:border-slate-600'
                      }`}
                    >
                      <img src={img.url} alt={img.label} className="w-full h-14 object-cover" />
                      <span className="block p-1 text-[10px] font-semibold text-[#0f2f4f] dark:text-slate-100 truncate">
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
                placeholder="https://example.com/product.jpg"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-3.5 py-2.5 text-xs font-mono min-h-[42px]"
              />
            )}
          </div>

          {/* Preview before Publish */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setShowOfferPreview((v) => !v)}
              className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0f2f4f]/25 bg-[#ecfeff] dark:bg-[#1e293b] py-2.5 text-xs font-extrabold text-[#0f2f4f] dark:text-slate-100 hover:border-[#0f2f4f] min-h-[40px]"
            >
              <Eye className="w-4 h-4" />
              <span>{showOfferPreview ? 'إخفاء المعاينة' : 'معاينة العرض قبل النشر'}</span>
            </button>

            {showOfferPreview && (
              <div className="rounded-2xl border-2 border-dashed border-amber-300 bg-[#f0f9ff]/80 dark:bg-[#10262B] p-3.5 flex gap-3 items-start">
                <img
                  src={imageMode === 'custom' ? customImageUrl.trim() || presetImage : presetImage}
                  alt="معاينة العرض الموسمي"
                  className="w-16 h-16 rounded-xl object-cover shrink-0 bg-white"
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    <span className="rounded bg-amber-200/80 px-1.5 py-0.5 text-amber-950">
                      معاينة قبل النشر
                    </span>
                    {calculatedDiscount > 0 && (
                      <span className="text-rose-700 dark:text-rose-300">خصم {calculatedDiscount}%</span>
                    )}
                  </div>
                  <p className="font-display text-sm font-extrabold text-[#0f2f4f] dark:text-white truncate">
                    {title.trim() || 'عنوان العرض الموسمي'}
                  </p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300/80 line-clamp-2">
                    {description.trim() || 'وصف المنتج ومميزاته الصحية سيظهر هنا.'}
                  </p>
                  <p className="text-xs font-bold text-[#0891b2] dark:text-emerald-300 tabular-nums">
                    {discountedPrice} ج.م{' '}
                    {originalPrice > discountedPrice && (
                      <span className="line-through text-slate-400 font-normal ms-1">
                        {originalPrice} ج.م
                      </span>
                    )}
                  </p>
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#0f2f4f] to-[#0e7490] py-3 text-sm font-extrabold text-white shadow-sm hover:opacity-95 min-h-[46px] disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : editingId ? (
              <Save className="w-4 h-4" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            <span>
              {saving
                ? 'جاري الحفظ...'
                : editingId
                  ? 'حفظ تعديلات العرض'
                  : 'إضافة العرض إلى القائمة'}
            </span>
          </button>
        </form>

        {/* Stored Seasonal Offers List */}
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0f2f4f] dark:text-sky-50">
              {isRamadan
                ? `عروض رمضان المسجلة (${offers.length})`
                : `عروض رأس السنة المسجلة (${offers.length})`}
            </h3>
            <button
              type="button"
              onClick={() => void fetchSeasonOffers()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-3 py-1.5 text-xs font-bold text-[#0f2f4f] dark:text-slate-100"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
          </div>

          {loading ? (
            <div className="rounded-2xl border border-slate-200 bg-white dark:bg-[#0f172a] p-8 text-center text-xs text-slate-500">
              جاري تحميل العروض...
            </div>
          ) : offers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white dark:bg-[#0f172a] p-8 text-center text-xs text-slate-500">
              لا توجد عروض مسجلة لهذا الموسم بعد.
            </div>
          ) : (
            <div className="space-y-3">
              {offers.map((offer) => {
                const isActive = offer.active !== false;
                return (
                  <article
                    key={offer.id}
                    className={`rounded-2xl border p-4 bg-white dark:bg-[#0f172a] flex flex-col sm:flex-row gap-4 justify-between ${
                      isActive
                        ? 'border-slate-200 dark:border-slate-700'
                        : 'border-slate-200 dark:border-slate-800 opacity-70'
                    }`}
                  >
                    <div className="flex gap-3.5 min-w-0 flex-1">
                      <img
                        src={offer.image_url}
                        alt={offer.title}
                        referrerPolicy="no-referrer"
                        className="w-20 h-20 rounded-xl object-cover shrink-0 bg-slate-100"
                      />
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                          <span className="text-[#0f2f4f] dark:text-amber-300">
                            {offer.category_label}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className={isActive ? 'text-emerald-700' : 'text-slate-500'}>
                            {isActive ? 'نشط' : 'متوقف'}
                          </span>
                          {offer.is_bundle && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span className="text-[#B45309] dark:text-amber-200">
                                {isRamadan ? 'كرتونة صحية' : 'بوكس احتفالات'}
                              </span>
                            </>
                          )}
                        </div>

                        <h4 className="font-display text-sm font-extrabold text-[#0f2f4f] dark:text-sky-50">
                          {offer.title}
                        </h4>

                        <div className="flex flex-wrap items-baseline gap-2 text-xs tabular-nums">
                          <span className="font-extrabold text-[#10b981]">
                            {offer.discounted_price} ج.م
                          </span>
                          <span className="text-slate-400 line-through">
                            {offer.original_price} ج.م
                          </span>
                          <span className="text-[#0891b2] font-bold">
                            وفر {offer.discount_percent}%
                          </span>
                        </div>

                        <p className="text-[11px] text-slate-500 dark:text-slate-300/75 truncate">
                          الفروع: {offer.available_branches.join('، ')}
                        </p>

                        <p className="text-[11px] font-semibold">
                          {offer.allergens.length > 0 ? (
                            <span className="text-rose-700 dark:text-rose-300">
                              مسببات الحساسية: {offer.allergens.map(formatAllergyLabel).join('، ')}
                            </span>
                          ) : (
                            <span className="text-emerald-700 dark:text-emerald-300">
                              آمن لجميع الحساسيات المحددة
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center justify-end gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(offer)}
                        className="inline-flex items-center gap-1 rounded-xl border border-sky-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-3 py-1.5 text-xs font-bold text-[#0f2f4f] dark:text-slate-100 hover:border-[#0f2f4f] min-h-[36px]"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>تعديل</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleToggleOfferActive(offer)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 min-h-[36px]"
                      >
                        {isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{isActive ? 'إيقاف' : 'تفعيل'}</span>
                      </button>

                      {confirmDeleteOfferId === offer.id ? (
                        <div className="inline-flex items-center gap-1 rounded-xl border border-rose-300 bg-rose-50 px-2 py-1 min-h-[36px]">
                          <span className="text-[11px] font-bold text-rose-800">حذف؟</span>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmDeleteOfferId(null);
                              void handleDeleteOffer(offer.id);
                            }}
                            className="rounded-lg bg-rose-600 px-2 py-1 text-[10px] font-extrabold text-white hover:bg-rose-700"
                          >
                            نعم
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOfferId(null)}
                            className="rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-slate-600 hover:bg-slate-100"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOfferId(offer.id)}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 min-h-[36px]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>حذف</span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
