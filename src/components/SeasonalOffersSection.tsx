import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Gift,
  MapPin,
  MoonStar,
  PackageCheck,
  Plus,
  ScanBarcode,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Sparkles,
} from 'lucide-react';
import { formatAllergyLabel } from '../data/catalog';
import {
  NEW_YEAR_CATEGORIES,
  RAMADAN_CATEGORIES,
  SEASON_HERO_IMAGES,
  evaluateOfferSafetyForProfile,
  seasonalOfferToCartProduct,
} from '../data/seasonalOffers';
import type {
  FamilyProfile,
  Product,
  SeasonalOffer,
  SeasonalOfferType,
} from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';

interface SeasonalOffersSectionProps {
  seasonType: SeasonalOfferType;
  offers: SeasonalOffer[];
  activeProfile: FamilyProfile;
  onAddToCart: (product: Product) => void;
  onQuickScanProduct: (product: Product) => void;
  onOpenAdmin?: () => void;
}

export function SeasonalOffersSection({
  seasonType,
  offers,
  activeProfile,
  onAddToCart,
  onQuickScanProduct,
  onOpenAdmin,
}: SeasonalOffersSectionProps) {
  const isRamadan = seasonType === 'ramadan';
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [safeOnly, setSafeOnly] = useState<boolean>(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const seasonOffers = useMemo(
    () => offers.filter((offer) => offer.season_type === seasonType && offer.active !== false),
    [offers, seasonType]
  );

  const bundleOffers = useMemo(
    () => seasonOffers.filter((offer) => offer.is_bundle),
    [seasonOffers]
  );

  const regularOffers = useMemo(
    () => seasonOffers.filter((offer) => !offer.is_bundle),
    [seasonOffers]
  );

  const safeRegularCount = useMemo(
    () =>
      regularOffers.filter(
        (offer) => evaluateOfferSafetyForProfile(offer, activeProfile.allergies).isSafe
      ).length,
    [regularOffers, activeProfile.allergies]
  );

  const categories = isRamadan
    ? RAMADAN_CATEGORIES.filter((c) => c.id !== 'healthy_basket')
    : NEW_YEAR_CATEGORIES.filter((c) => c.id !== 'healthy_box');

  const filteredOffers = useMemo(() => {
    return regularOffers.filter((offer) => {
      if (selectedCategory !== 'all' && offer.category !== selectedCategory) {
        return false;
      }
      if (safeOnly) {
        const { isSafe } = evaluateOfferSafetyForProfile(offer, activeProfile.allergies);
        if (!isSafe) return false;
      }
      return true;
    });
  }, [regularOffers, selectedCategory, safeOnly, activeProfile.allergies]);

  const filteredBundles = useMemo(() => {
    if (!safeOnly) return bundleOffers;
    return bundleOffers.filter(
      (offer) => evaluateOfferSafetyForProfile(offer, activeProfile.allergies).isSafe
    );
  }, [bundleOffers, safeOnly, activeProfile.allergies]);

  if (seasonOffers.length === 0) {
    return null;
  }

  const heroTitle = isRamadan
    ? 'عروض رمضان — تسوق آمن لصحتك'
    : 'عروض رأس السنة — احتفل بصحة وأمان';

  const heroSubtitle = isRamadan
    ? 'ياميش، تمور، عصائر طبيعية، ومنتجات سحور مخفضة مع فحص تلقائي لمسببات الحساسية لملفك الصحي.'
    : 'شوكولاتة داكنة، مخبوزات احتفالية، مشروبات دافئة، ومكسرات مع تنبيه فوري للحساسية وبدائل بدون سكر أو جلوتين.';

  const bundleSectionTitle = isRamadan
    ? 'كرتونة رمضان الصحية'
    : 'بوكس احتفالات رأس السنة الصحي';

  const bundleSectionDesc = isRamadan
    ? 'مكونات غذائية مختارة بعناية لتكون آمنة تماماً لمرضى الحساسية الغذائية والسكري طوال الشهر الكريم.'
    : 'صندوق ضيافة شتوي بمكونات مختارة خالية من المكسرات والجلوتين واللاكتوز والسكر المضاف.';

  return (
    <section
      dir="rtl"
      aria-label={heroTitle}
      className={`rounded-3xl border overflow-hidden p-5 sm:p-6 md:p-7 space-y-6 hm-shadow-card ${
        isRamadan
          ? 'border-[#D4AF37]/45 dark:border-[#D4AF37]/35 bg-gradient-to-b from-[#f8fafc] via-white to-[#F4FBF8] dark:from-[#111f3b] dark:via-[#0f172a] dark:to-[#10253d]'
          : 'border-sky-200/80 dark:border-slate-600/60 bg-gradient-to-b from-[#F5FAFC] via-white to-[#F9FCFA] dark:from-[#08222C] dark:via-[#0f172a] dark:to-[#0A2622]'
      }`}
    >
      {/* Seasonal Editorial Hero Banner */}
      <div
        className={`relative overflow-hidden rounded-2xl border p-5 sm:p-7 text-white ${
          isRamadan
            ? 'border-[#D4AF37]/45 bg-[#0b2440]'
            : 'border-sky-300/35 bg-[#082933]'
        }`}
      >
        {!failedImages[`hero-${seasonType}`] && (
          <img
            src={SEASON_HERO_IMAGES[seasonType]}
            alt={heroTitle}
            referrerPolicy="no-referrer"
            onError={() =>
              setFailedImages((prev) => ({ ...prev, [`hero-${seasonType}`]: true }))
            }
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-55"
          />
        )}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 ${
            isRamadan
              ? 'bg-gradient-to-l from-[#091124]/95 via-[#073038]/82 to-[#0A3E36]/45'
              : 'bg-gradient-to-l from-[#051F29]/95 via-[#09323E]/82 to-[#0f2f4f]/45'
          }`}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div
              className={`inline-flex items-center gap-2 text-xs font-extrabold ${
                isRamadan ? 'text-[#F4D06F]' : 'text-amber-200'
              }`}
            >
              {isRamadan ? (
                <MoonStar className="w-4 h-4 shrink-0" />
              ) : (
                <Snowflake className="w-4 h-4 shrink-0" />
              )}
              <span>
                {isRamadan
                  ? 'موسم رمضان المبارك · فحص الحساسية الفوري'
                  : 'موسم رأس السنة والكريسماس · احتفالات صحية'}
              </span>
            </div>

            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white leading-tight [text-wrap:balance]">
              {heroTitle}
            </h2>

            <p className="text-xs sm:text-sm text-sky-50/95 leading-relaxed">
              {heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-amber-100/95 pt-1">
              <span>الملف النشط: {activeProfile.name}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {safeRegularCount} من {regularOffers.length} عرض آمن لحساسيتك
              </span>
              {activeProfile.allergies.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    تجنب تلقائي لـ:{' '}
                    {activeProfile.allergies.map((a) => formatAllergyLabel(a)).join('، ')}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setSafeOnly((prev) => !prev);
              }}
              aria-pressed={safeOnly}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-3 text-xs sm:text-sm font-extrabold transition-all min-h-[44px] whitespace-nowrap shadow-sm ${
                safeOnly
                  ? 'bg-[#10b981] text-white border border-emerald-300/60'
                  : 'bg-white text-[#0b2440] border border-white/80 hover:bg-[#ECFDF5] hover:text-[#10b981]'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {safeOnly
                  ? 'يعرض الآمن لحساسيتي فقط (إلغاء الفلتر)'
                  : 'عرض العروض الآمنة لحساسيتي فقط'}
              </span>
            </button>

            {onOpenAdmin && (
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  onOpenAdmin();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/30 bg-white/10 backdrop-blur-xs px-3.5 py-2.5 text-xs font-bold text-white hover:bg-white/20 min-h-[44px] whitespace-nowrap"
              >
                <span>{isRamadan ? 'إدارة عروض رمضان' : 'إدارة عروض رأس السنة'}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Category Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {categories.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setSelectedCategory(cat.id);
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-extrabold transition-all min-h-[38px] whitespace-nowrap ${
                  active
                    ? isRamadan
                      ? 'bg-gradient-to-l from-[#0f2f4f] to-[#0e7490] text-white shadow-xs'
                      : 'bg-[#0f2f4f] text-white shadow-xs'
                    : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#15223e] text-[#0f2f4f] dark:text-slate-100 hover:border-[#D4AF37]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <p className="text-xs font-bold text-slate-600 dark:text-slate-300 tabular-nums">
          عرض {filteredOffers.length} منتج موسمي
        </p>
      </div>

      {/* Seasonal Product Offers Grid */}
      {filteredOffers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-600 bg-white/80 dark:bg-[#111e38] p-8 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-emerald-600 mx-auto" />
          <p className="font-display text-base font-extrabold text-[#0f2f4f] dark:text-slate-100">
            لا توجد عروض مطابقة لهذا التصنيف بعد تطبيق فلتر الحساسية
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-300/75">
            يمكنك عرض جميع الفئات أو إلغاء فلتر «الآمن لحساسيتي فقط» لمشاهدة بقية المنتجات مع مؤشرات التحذير.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-2">
            {selectedCategory !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className="rounded-xl border border-sky-200 bg-white px-4 py-2 text-xs font-bold text-[#0f2f4f]"
              >
                عرض كل الفئات
              </button>
            )}
            {safeOnly && (
              <button
                type="button"
                onClick={() => setSafeOnly(false)}
                className="rounded-xl bg-[#0f2f4f] px-4 py-2 text-xs font-bold text-white"
              >
                عرض كل المنتجات
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredOffers.map((offer) => {
            const safety = evaluateOfferSafetyForProfile(offer, activeProfile.allergies);
            const cartProduct = seasonalOfferToCartProduct(offer);
            const imageFailed = failedImages[offer.id];
            const branchPreview =
              offer.available_branches.slice(0, 2).join(' · ') +
              (offer.available_branches.length > 2
                ? ` (+${offer.available_branches.length - 2})`
                : '');

            return (
              <article
                key={offer.id}
                className={`group rounded-2xl border overflow-hidden flex flex-col justify-between transition-all duration-200 hover:-translate-y-0.5 ${
                  safety.isSafe
                    ? 'border-emerald-200/80 dark:border-emerald-800/60 bg-white dark:bg-[#12203b]'
                    : 'border-rose-200/90 dark:border-rose-800/60 bg-white dark:bg-[#12203b]'
                }`}
              >
                <div>
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-[#F7F3EA] to-[#EAF5F1] dark:from-[#0C2C35] dark:to-[#0f172a]">
                    {!imageFailed && offer.image_url ? (
                      <img
                        src={offer.image_url}
                        alt={offer.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [offer.id]: true }))
                        }
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="h-full w-full flex flex-col items-center justify-center p-4 text-center text-[#0f2f4f] dark:text-slate-100">
                        {isRamadan ? (
                          <MoonStar className="w-8 h-8 text-[#D4AF37] mb-2" />
                        ) : (
                          <Snowflake className="w-8 h-8 text-sky-600 mb-2" />
                        )}
                        <span className="text-xs font-extrabold">{offer.title}</span>
                      </div>
                    )}

                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/65 via-black/25 to-transparent"
                    />

                    <div className="absolute bottom-2.5 right-3 left-3 flex items-center justify-between gap-2 text-[11px] font-extrabold text-white">
                      <span className="tabular-nums text-[#FDE68A]">
                        وفر {offer.discount_percent}%
                      </span>
                      {offer.sugar_free && <span>خالي من السكر المضاف</span>}
                    </div>
                  </div>

                  <div className="p-4 sm:p-5 space-y-3">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-300/80">
                      <span className="text-[#0f2f4f] dark:text-amber-300 font-bold">
                        {offer.category_label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-[#D4AF37] shrink-0" />
                        <span>{branchPreview}</span>
                      </span>
                    </div>

                    <h3 className="font-display text-base font-extrabold text-[#0f2f4f] dark:text-sky-50 leading-snug">
                      {offer.title}
                    </h3>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                      {offer.description}
                    </p>

                    {/* Automatic Profile Allergy Safety Indicator */}
                    {safety.isSafe ? (
                      <div className="flex items-start gap-2 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-[#ECFDF5] dark:bg-emerald-950/35 px-3 py-2 text-xs font-bold text-[#047857] dark:text-emerald-300">
                        <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <span>آمن لك · مناسب لملف {activeProfile.name}</span>
                          {offer.allergens.length > 0 && (
                            <p className="text-[11px] font-medium text-emerald-800/80 dark:text-emerald-200/80">
                              يحتوي على: {offer.allergens.map(formatAllergyLabel).join('، ')} (غير مسجلة بحساسيتك)
                            </p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-start gap-2 rounded-xl border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/35 px-3 py-2 text-xs font-bold text-rose-700 dark:text-rose-300">
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                        <div className="space-y-0.5">
                          <span>تحذير: يحتوي على مسبب حساسية</span>
                          <p className="text-[11px] font-semibold">
                            المسببات المطابقة لملفك:{' '}
                            {safety.matchedAllergens.map(formatAllergyLabel).join('، ')}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Price Before / After & Savings */}
                    <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-700/60">
                      <div className="flex items-baseline gap-2 tabular-nums">
                        <span className="font-display text-xl font-extrabold text-[#0f2f4f] dark:text-amber-300">
                          {offer.discounted_price} ج.م
                        </span>
                        <span className="text-xs text-slate-400 line-through">
                          {offer.original_price} ج.م
                        </span>
                      </div>
                      <span className="text-xs font-extrabold text-[#10b981] dark:text-emerald-300 tabular-nums">
                        توفير {offer.original_price - offer.discounted_price} ج.م ({offer.discount_percent}%)
                      </span>
                    </div>
                  </div>
                </div>

                <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-slate-100 dark:border-slate-700/60 flex items-center gap-2 bg-[#FAFCFB] dark:bg-[#081D24]">
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      onQuickScanProduct(cartProduct);
                    }}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-sky-200 dark:border-slate-600 bg-white dark:bg-[#15223e] px-3 py-2 text-xs font-bold text-[#0f2f4f] dark:text-slate-100 hover:border-[#0f2f4f] min-h-[42px]"
                  >
                    <ScanBarcode className="w-3.5 h-3.5" />
                    <span>فحص</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback(safety.isSafe ? 'success' : 'alert');
                      onAddToCart(cartProduct);
                    }}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2 text-xs font-extrabold text-white transition-all min-h-[42px] ${
                      safety.isSafe
                        ? isRamadan
                          ? 'bg-gradient-to-l from-[#0f2f4f] to-[#0e7490] hover:opacity-95'
                          : 'bg-gradient-to-l from-[#0f2f4f] to-[#127285] hover:opacity-95'
                        : 'bg-gradient-to-l from-[#0891b2] to-[#0d9488] hover:opacity-95'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{safety.isSafe ? 'أضف للسلة' : 'أضف (تحقق من التحذير)'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Healthy Seasonal Basket / Box Sub-section */}
      {filteredBundles.length > 0 && (
        <div
          className={`rounded-2xl border p-5 sm:p-6 space-y-5 ${
            isRamadan
              ? 'border-[#D4AF37]/50 bg-gradient-to-l from-[#0b2440] via-[#163557] to-[#0E4A43] text-white'
              : 'border-sky-300/40 bg-gradient-to-l from-[#072530] via-[#0B3B48] to-[#114A47] text-white'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/15 pb-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#F4D06F]">
                <Gift className="w-4 h-4 shrink-0" />
                <span>باقة موسمية معتمدة · صديقة لمرضى الحساسية والسكري</span>
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-extrabold text-white">
                {bundleSectionTitle}
              </h3>
              <p className="text-xs sm:text-sm text-slate-100/90">{bundleSectionDesc}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5">
            {filteredBundles.map((bundle) => {
              const safety = evaluateOfferSafetyForProfile(bundle, activeProfile.allergies);
              const cartProduct = seasonalOfferToCartProduct(bundle);
              const imageFailed = failedImages[bundle.id];

              return (
                <div
                  key={bundle.id}
                  className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch rounded-2xl border border-white/15 bg-white/10 backdrop-blur-xs overflow-hidden"
                >
                  <div className="lg:col-span-5 relative aspect-[4/3] lg:aspect-auto lg:min-h-[250px] overflow-hidden bg-[#062027]">
                    {!imageFailed && bundle.image_url ? (
                      <img
                        src={bundle.image_url}
                        alt={bundle.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [bundle.id]: true }))
                        }
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center">
                        <PackageCheck className="w-10 h-10 text-[#F4D06F] mb-2" />
                        <span className="font-bold text-sm">{bundle.title}</span>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-7 p-4 sm:p-5 flex flex-col justify-between gap-4">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-amber-200 font-bold">
                        <span>{bundle.unit || bundleSectionTitle}</span>
                        <span aria-hidden="true">·</span>
                        <span>{bundle.available_branches.join(' · ')}</span>
                      </div>

                      <h4 className="font-display text-lg sm:text-xl font-extrabold text-white">
                        {bundle.title}
                      </h4>

                      <p className="text-xs sm:text-sm text-sky-50/90 leading-relaxed">
                        {bundle.description}
                      </p>

                      {bundle.bundle_items && bundle.bundle_items.length > 0 && (
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                          {bundle.bundle_items.map((item, idx) => (
                            <li
                              key={`${bundle.id}-item-${idx}`}
                              className="flex items-start gap-2 text-xs text-sky-50"
                            >
                              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/15 pt-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs font-extrabold">
                          {safety.isSafe ? (
                            <span className="inline-flex items-center gap-1.5 text-emerald-300">
                              <ShieldCheck className="w-4 h-4 shrink-0" />
                              <span>آمن لك ({activeProfile.name}) · مناسب لمرضى السكري</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-rose-300">
                              <ShieldAlert className="w-4 h-4 shrink-0" />
                              <span>
                                تحذير: يحتوي على{' '}
                                {safety.matchedAllergens.map(formatAllergyLabel).join('، ')}
                              </span>
                            </span>
                          )}
                        </div>
                        <div className="flex items-baseline gap-2.5 tabular-nums">
                          <span className="font-display text-2xl font-extrabold text-[#F4D06F]">
                            {bundle.discounted_price} ج.م
                          </span>
                          <span className="text-sm text-slate-300/70 line-through">
                            {bundle.original_price} ج.م
                          </span>
                          <span className="text-xs font-extrabold text-emerald-300">
                            وفر {bundle.discount_percent}%
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          playHapticFeedback('success');
                          onAddToCart(cartProduct);
                        }}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#D4AF37] to-[#F59E0B] px-5 py-3 text-xs sm:text-sm font-extrabold text-[#111f3b] shadow-md hover:opacity-95 active:scale-[0.97] transition-all min-h-[46px] whitespace-nowrap shrink-0"
                      >
                        <Sparkles className="w-4 h-4 shrink-0" />
                        <span>
                          {isRamadan ? 'أضف كرتونة رمضان للسلة' : 'أضف بوكس رأس السنة للسلة'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
