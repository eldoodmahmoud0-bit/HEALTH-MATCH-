import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Barcode,
  MapPin,
  Megaphone,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ALLERGY_CATEGORIES,
  BRANDS_DIRECTORY,
  HERO_BANNERS,
  PARTNER_AD_CAMPAIGNS,
  PRODUCTS_CATALOG,
  formatAllergyLabel,
} from '../data/catalog';
import type {
  AllergyKey,
  AppTab,
  FamilyProfile,
  Product,
} from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';
import { buildNonRepeatingMediaMap } from '../utils/productVisuals';
import { EmergencyAllergyCard } from './EmergencyAllergyCard';
import { ProductStudioImage } from './ProductStudioImage';
import { PromotionalBanner } from './PromotionalBanner';

interface HomeViewProps {
  activeProfile: FamilyProfile;
  refreshKey?: number;
  onNavigate: (tab: AppTab) => void;
  onAddToCart: (product: Product) => void;
  onQuickScanProduct: (product: Product) => void;
  onScanEmergencyCode?: (barcode: string) => void;
}

function CategoryArtwork({ categoryId }: { categoryId: AllergyKey }) {
  if (categoryId === 'soy') {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#F6F8F4] text-[#2F4F2F]">
        <svg viewBox="0 0 120 90" className="w-24 h-20" fill="none" aria-hidden="true">
          <circle cx="60" cy="45" r="32" fill="#E8EFE4" />
          <path
            d="M44 52C44 37 56 26 74 26C74 44 62 56 44 56V52Z"
            stroke="#2F4F2F"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M35 63L85 27" stroke="#E04F00" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      </div>
    );
  }
  return (
    <div className="w-full h-full flex items-center justify-center bg-[#FFF8F2] text-[#7A3408]">
      <svg viewBox="0 0 120 90" className="w-24 h-20" fill="none" aria-hidden="true">
        <circle cx="60" cy="45" r="32" fill="#FDECE1" />
        <path
          d="M60 22C50 22 43 37 43 50C43 60 50.6 67 60 67C69.4 67 77 60 77 50C77 37 70 22 60 22Z"
          stroke="#7A3408"
          strokeWidth="2.4"
        />
        <path d="M35 63L85 27" stroke="#E04F00" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    </div>
  );
}

const PAGE_SIZE = 24;

export function HomeView({
  activeProfile,
  refreshKey = 0,
  onNavigate,
  onAddToCart,
  onQuickScanProduct,
  onScanEmergencyCode,
}: HomeViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<AllergyKey | 'all'>('all');
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [safeMatchOnly, setSafeMatchOnly] = useState(false);
  const [egyptianOnly, setEgyptianOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const catalogSectionRef = useRef<HTMLElement | null>(null);

  const handleBrandAdClick = (brandId: string) => {
    playHapticFeedback('tap');
    setBrandFilter(brandId);
    setEgyptianOnly(false);
    setSelectedCategory('all');
    setVisibleCount(PAGE_SIZE);
    catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<AllergyKey, number> = {
      lactose: 0,
      gluten: 0,
      nuts: 0,
      seafood: 0,
      soy: 0,
      eggs: 0,
      skin_allergies: 0,
    };
    for (const p of PRODUCTS_CATALOG) {
      if (p.category !== 'all') {
        counts[p.category] += 1;
      }
    }
    return counts;
  }, []);

  const visibleBrands = useMemo(
    () => (egyptianOnly ? BRANDS_DIRECTORY.filter((b) => b.isEgyptian) : BRANDS_DIRECTORY),
    [egyptianOnly]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PRODUCTS_CATALOG.filter((p) => {
      const matchesCat =
        selectedCategory === 'all' ||
        p.category === selectedCategory ||
        p.freeFrom.includes(selectedCategory);
      if (!matchesCat) return false;
      if (egyptianOnly && !p.isEgyptian) return false;
      if (brandFilter !== 'all' && p.brandId !== brandFilter) return false;
      if (safeMatchOnly && activeProfile.allergies.length > 0) {
        const hasAllergen = activeProfile.allergies.some(
          (a) => p.contains.includes(a) || (p.mayContain || []).includes(a) || !p.freeFrom.includes(a)
        );
        if (hasAllergen) return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brandName.toLowerCase().includes(q) ||
        p.barcode.includes(q) ||
        p.ingredients.some((i) => i.toLowerCase().includes(q))
      );
    });
  }, [selectedCategory, brandFilter, searchQuery, safeMatchOnly, egyptianOnly, activeProfile.allergies]);

  const displayedProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const resolvedMediaMap = useMemo(
    () => buildNonRepeatingMediaMap(displayedProducts, 2),
    [displayedProducts]
  );

  const getProductSafety = (product: Product) => {
    const directHits = product.contains.filter((a) => activeProfile.allergies.includes(a));
    if (directHits.length > 0) {
      return { status: 'red' as const, hits: directHits };
    }
    const traceHits = (product.mayContain || []).filter((a) =>
      activeProfile.allergies.includes(a)
    );
    if (traceHits.length > 0) {
      return { status: 'orange' as const, hits: traceHits };
    }
    if (
      activeProfile.allergies.length > 0 &&
      activeProfile.allergies.some((a) => !product.freeFrom.includes(a))
    ) {
      return {
        status: 'orange' as const,
        hits: activeProfile.allergies.filter((a) => !product.freeFrom.includes(a)),
      };
    }
    return { status: 'safe' as const, hits: [] };
  };

  return (
    <div className="space-y-12 pb-16">
      {/* Section 1: Curated Partner Brands Promotional Slider */}
      <PromotionalBanner
        fallbackSlides={HERO_BANNERS}
        refreshKey={refreshKey}
        activeProfile={activeProfile}
        onSelectBrand={handleBrandAdClick}
        onNavigate={onNavigate}
      />

      {/* Section 2: Active Allergy Profile Strip */}
      <section
        aria-label="ملف الحساسية النشط"
        className="rounded-3xl border border-orange-200/80 bg-gradient-to-l from-[#FFF2DF] via-[#FFF9F0] to-[#E6FBF3] p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-[0_10px_28px_-14px_rgba(255,94,26,0.22)]"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-extrabold text-[#FF5E1A]">
            <UserCheck className="w-4 h-4" />
            <span>ملف الحساسية النشط</span>
          </div>
          <h2 className="font-display text-lg md:text-xl font-extrabold text-[#0F4C5C]">
            {activeProfile.name} · {activeProfile.age} سنة · {activeProfile.gender}
          </h2>
          <p className="text-xs sm:text-sm text-slate-700">
            {activeProfile.allergies.length > 0
              ? `يتم الفحص والتنبيه لـ: ${activeProfile.allergies.map(formatAllergyLabel).join(' · ')}`
              : 'لم يتم تحديد حساسيات — يمكنك التخصيص من صفحة الملف الشخصي.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onNavigate('delivery');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm shadow-orange-500/25 hover:from-[#E64D0D] hover:to-[#F57C00] transition-all min-h-[44px] whitespace-nowrap shrink-0"
          >
            <Truck className="w-4 h-4 shrink-0" />
            <span>خانة الدليفري 15260</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              setEmergencyModalOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-500 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-rose-600 hover:bg-rose-50 transition-colors min-h-[44px] whitespace-nowrap shrink-0"
          >
            <Barcode className="w-4 h-4 shrink-0" />
            <span>كرت الطوارئ بالباركود</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onNavigate('profile');
            }}
            className="rounded-xl bg-[#0F4C5C] px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#0B3B49] transition-colors min-h-[44px] whitespace-nowrap shrink-0"
          >
            تعديل الحساسية · ملفات العائلة
          </button>
        </div>
      </section>

      {/* Section 3: Real Partner Company Advertisements */}
      <section aria-label="إعلانات وعروض الشركات الحقيقية" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-[#E04F00]">
              <Megaphone className="w-4 h-4" />
              <span>حملات ترويجية رسمية</span>
            </div>
            <h2 className="font-display text-2xl md:text-3xl font-bold text-neutral-900 mt-0.5">
              عروض وإعلانات الشركات المعتمدة
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs text-neutral-500">
              خصومات حصرية عبر فروع الإسكندرية والساحل
            </p>
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                onNavigate('admin');
              }}
              className="rounded-xl border border-neutral-300 bg-white px-3.5 py-2 text-xs font-bold text-neutral-800 hover:border-[#E04F00] hover:text-[#E04F00] transition-colors min-h-[38px] whitespace-nowrap"
            >
              إدارة العروض (الإدارة)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {PARTNER_AD_CAMPAIGNS.map((ad) => (
            <article
              key={ad.id}
              className="rounded-2xl border border-orange-200/60 bg-white overflow-hidden flex flex-col justify-between shadow-[0_6px_22px_-10px_rgba(255,94,26,0.14)] transition-all duration-200 hover:-translate-y-1 hover:border-orange-300 hover:shadow-[0_14px_30px_-12px_rgba(255,94,26,0.22)]"
            >
              <div>
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#FFF6EB]">
                  <img
                    src={ad.image}
                    alt={ad.companyName}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-[#FF5E1A]">{ad.companyName}</span>
                    <span className="text-slate-400">{ad.sponsorTag}</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#0F4C5C] leading-snug">
                    {ad.headline}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{ad.offerText}</p>
                  <p className="text-xs font-mono font-bold text-emerald-700 pt-1">
                    كود العرض: {ad.promoCode}
                  </p>
                </div>
              </div>

              <div className="px-4 pb-4 pt-2 border-t border-orange-100">
                <button
                  type="button"
                  onClick={() => handleBrandAdClick(ad.brandId)}
                  className="w-full rounded-xl bg-gradient-to-l from-[#FFF3E6] to-[#FFF9EE] border border-orange-300/60 py-2.5 text-xs font-bold text-[#FF5E1A] hover:from-[#FF5E1A] hover:to-[#FF8A00] hover:text-white hover:border-transparent transition-all min-h-[40px]"
                >
                  {ad.ctaText}
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Section 4: Allergy Categories with Images */}
      <section aria-label="أقسام الحساسية بالصور" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl md:text-3xl font-extrabold text-[#0F4C5C]">
              تصفح حسب نوع الحساسية
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              اضغط على أي قسم لعرض المنتجات الغذائية والعناية الشخصية الخالية من مسببه.
            </p>
          </div>

          {selectedCategory !== 'all' && (
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setSelectedCategory('all');
              }}
              className="text-sm font-bold text-[#FF5E1A] hover:underline whitespace-nowrap self-start sm:self-auto min-h-[44px] flex items-center"
            >
              عرض جميع الأقسام
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {ALLERGY_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            const isUserAllergy = activeProfile.allergies.includes(cat.id);
            const catCount = categoryCounts[cat.id];
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setSelectedCategory((prev) => (prev === cat.id ? 'all' : cat.id));
                  setVisibleCount(PAGE_SIZE);
                }}
                style={{ backgroundColor: cat.accentTint }}
                className={`group text-right rounded-2xl overflow-hidden border transition-all duration-200 flex flex-col shadow-[0_6px_20px_-10px_rgba(15,76,92,0.14)] ${
                  isSelected
                    ? 'border-[#FF5E1A] ring-2 ring-[#FF5E1A]/30 -translate-y-1'
                    : 'border-white/90 hover:border-[#FF5E1A]/50 hover:-translate-y-1'
                }`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-white/60">
                  {cat.image ? (
                    <img
                      src={cat.image}
                      alt={cat.label}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                    />
                  ) : (
                    <CategoryArtwork categoryId={cat.id} />
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-base font-extrabold text-[#0F4C5C]">
                        {cat.label}
                      </h3>
                      {isUserAllergy && (
                        <span className="text-xs font-extrabold text-[#FF5E1A]">
                          يطابق ملفك
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 mt-1 line-clamp-2 leading-relaxed">
                      {cat.description}
                    </p>
                    <p className="text-xs font-extrabold text-[#059669] mt-2 tabular-nums">
                      {catCount} صنف مصري ومعتمد
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 5: Real Brands Directory & Safe Product Shelf */}
      <section
        ref={catalogSectionRef}
        aria-label="دليل الشركات والمنتجات الآمنة"
        className="space-y-8"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-orange-200/70 pb-6">
          <div>
            <h2 className="font-display text-2xl md:text-3xl font-extrabold text-[#0F4C5C]">
              دليل الشركات والعلامات التجارية
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              شركات غذائية وطبية حقيقية متوفرة في فروع الإسكندرية والساحل الشمالي.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 w-full md:w-auto">
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                const next = !egyptianOnly;
                setEgyptianOnly(next);
                if (next && brandFilter !== 'all') {
                  const selectedBrand = BRANDS_DIRECTORY.find((b) => b.id === brandFilter);
                  if (selectedBrand && !selectedBrand.isEgyptian) {
                    setBrandFilter('all');
                  }
                }
                setVisibleCount(PAGE_SIZE);
              }}
              aria-pressed={egyptianOnly}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition-all min-h-[44px] whitespace-nowrap ${
                egyptianOnly
                  ? 'bg-gradient-to-l from-[#059669] to-[#10B981] text-white shadow-sm shadow-emerald-500/25'
                  : 'border border-emerald-300 bg-[#ECFDF5] text-emerald-800 hover:border-emerald-500'
              }`}
            >
              <MapPin className="w-4 h-4 shrink-0" />
              <span>المنتجات المصرية فقط</span>
            </button>

            {activeProfile.allergies.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setSafeMatchOnly((v) => !v);
                  setVisibleCount(PAGE_SIZE);
                }}
                aria-pressed={safeMatchOnly}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition-all min-h-[44px] whitespace-nowrap ${
                  safeMatchOnly
                    ? 'bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] text-white shadow-sm shadow-orange-500/25'
                    : 'border border-orange-200 bg-[#FFF5EA] text-[#FF5E1A] hover:border-[#FF5E1A]'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  {safeMatchOnly
                    ? `مطابق 100% لملف ${activeProfile.name}`
                    : 'تصفية: المطابق لحساسيتي فقط'}
                </span>
              </button>
            )}

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-orange-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                placeholder="ابحث باسم الشركة، المنتج، أو الباركود..."
                className="w-full rounded-xl border border-orange-200 bg-white pr-10 pl-4 py-2.5 text-sm text-slate-900 focus:border-[#FF5E1A] focus:outline-none min-h-[44px]"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleBrands.map((brand) => {
            const active = brandFilter === brand.id;
            return (
              <button
                key={brand.id}
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setBrandFilter((prev) => (prev === brand.id ? 'all' : brand.id));
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`text-right rounded-2xl border p-5 transition-all ${
                  active
                    ? 'border-[#FF5E1A] bg-gradient-to-l from-[#FFF2DF] to-[#FFFDF9] shadow-sm'
                    : 'border-orange-100 bg-white hover:border-orange-300 hover:-translate-y-0.5'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-extrabold text-[#0F4C5C]">
                      {brand.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {brand.origin} · تقييم {brand.rating.toFixed(1)} ({brand.reviewCount} تقييم)
                    </p>
                  </div>
                  <span className="text-xs font-extrabold text-[#FF5E1A] whitespace-nowrap">
                    {active ? 'مُصفّى' : 'تصفية'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-3 leading-relaxed">
                  {brand.specialty}
                </p>
                <p className="text-xs text-emerald-700 font-semibold mt-3">
                  خالي من: {brand.certifications.map(formatAllergyLabel).join(' · ')}
                </p>
              </button>
            );
          })}
        </div>

        {/* Product Grid */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-neutral-900">
              {selectedCategory === 'all'
                ? egyptianOnly
                  ? 'المنتجات المصرية المحلية المتوفرة'
                  : 'المنتجات الغذائية والطبية المصرية والمستوردة'
                : `منتجات قسم: ${ALLERGY_CATEGORIES.find((c) => c.id === selectedCategory)?.label}`}
              <span className="mr-2 text-sm font-normal text-neutral-500 tabular-nums">
                (عرض {displayedProducts.length} من أصل {filteredProducts.length} صنف)
              </span>
            </h3>
            {(brandFilter !== 'all' || selectedCategory !== 'all' || safeMatchOnly || egyptianOnly) && (
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setBrandFilter('all');
                  setSelectedCategory('all');
                  setSafeMatchOnly(false);
                  setEgyptianOnly(false);
                  setVisibleCount(PAGE_SIZE);
                }}
                className="text-xs font-bold text-[#E04F00] hover:underline"
              >
                إلغاء جميع الفلاتر
              </button>
            )}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-neutral-200 bg-neutral-50 p-10 text-center space-y-3">
              <p className="text-sm font-medium text-neutral-800">
                لا توجد منتجات مطابقة لبحثك الحالي.
              </p>
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setSearchQuery('');
                  setBrandFilter('all');
                  setSelectedCategory('all');
                  setSafeMatchOnly(false);
                  setEgyptianOnly(false);
                  setVisibleCount(PAGE_SIZE);
                }}
                className="rounded-xl bg-[#E04F00] px-4 py-2 text-xs font-bold text-white"
              >
                إعادة ضبط البحث
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {displayedProducts.map((product, idx) => {
                const safety = getProductSafety(product);
                return (
                  <article
                    key={product.id}
                    className="rounded-2xl border border-orange-100 bg-white overflow-hidden flex flex-col justify-between shadow-[0_6px_22px_-12px_rgba(255,94,26,0.16)] transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-1 hover:border-orange-300 hover:shadow-[0_14px_30px_-10px_rgba(255,94,26,0.22)]"
                  >
                    <div>
                      <ProductStudioImage
                        product={product}
                        listIndex={idx}
                        resolvedImageOverride={resolvedMediaMap.get(product.id)}
                        priority={idx < 3}
                        onPreviewClick={(p) => {
                          playHapticFeedback('tap');
                          setPreviewProduct(p);
                        }}
                      />

                      <div className="p-5 space-y-2.5">
                        <div className="text-xs text-slate-500">
                          {product.brandName}
                          {product.isEgyptian ? ' · صنع في مصر' : ''} · {product.unit}
                        </div>
                        <h4 className="font-display text-lg font-extrabold text-[#0F4C5C] leading-snug">
                          {product.name}
                        </h4>

                        {safety.status === 'red' ? (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700">
                            <ShieldAlert className="w-4 h-4 shrink-0" />
                            <span>
                              تنبيه أحمر — يحتوي على {safety.hits.map(formatAllergyLabel).join('، ')}
                            </span>
                          </div>
                        ) : safety.status === 'orange' ? (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>
                              تنبيه برتقالي — احتمال آثار: {safety.hits.map(formatAllergyLabel).join('، ')}
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                            <ShieldCheck className="w-4 h-4 shrink-0" />
                            <span>آمن ومطابق لملف {activeProfile.name}</span>
                          </div>
                        )}

                        <p className="text-xs text-slate-600 leading-relaxed">
                          {product.benefits[0]}
                        </p>
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 flex items-center justify-between gap-3 border-t border-orange-100/80 bg-[#FFFDF9]">
                      <span className="font-display text-base font-extrabold text-[#0F4C5C] tabular-nums">
                        {product.priceEgp} ج.م
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            onQuickScanProduct(product);
                          }}
                          className="rounded-xl border border-teal-200 bg-[#F0FDFA] px-3 py-2 text-xs font-bold text-[#0F4C5C] hover:border-teal-400 transition-colors min-h-[40px]"
                        >
                          فحص المكونات
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playHapticFeedback(safety.status === 'red' ? 'alert' : 'success');
                            onAddToCart(product);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2 text-xs font-bold text-white shadow-xs hover:from-[#E64D0D] hover:to-[#F57C00] transition-all min-h-[40px] whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>أضف للسلة</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
              </div>

              {displayedProducts.length < filteredProducts.length && (
                <div className="flex flex-col items-center gap-2 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      setVisibleCount((prev) => prev + PAGE_SIZE);
                    }}
                    className="rounded-xl border border-[#FF5E1A] bg-white px-6 py-3 text-sm font-bold text-[#FF5E1A] hover:bg-gradient-to-l hover:from-[#FF5E1A] hover:to-[#FF8A00] hover:text-white transition-all min-h-[44px]"
                  >
                    عرض المزيد من الأصناف المصرية ({filteredProducts.length - displayedProducts.length} متبقي)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* Section 6: Direct Hotline 15260 Strip */}
      <section className="rounded-3xl bg-gradient-to-l from-[#0F4C5C] via-[#136F7A] to-[#E65100] text-white p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-[0_18px_40px_-14px_rgba(15,76,92,0.35)]">
        <div className="space-y-1.5">
          <p className="text-xs font-extrabold text-amber-300">
            خدمة التوصيل السريع · الإسكندرية والساحل الشمالي
          </p>
          <h3 className="font-display text-xl md:text-2xl font-extrabold">
            اطلب منتجاتك الآمنة مباشرة من أقرب فرع عبر الخط الساخن 15260
          </h3>
          <p className="text-sm text-teal-50/95">
            توصيل فوري من فروع: فلمنج، طوسون، العجمي، أبو يوسف، الإبراهيمية، ستانلي، وأمواج.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onNavigate('delivery');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-5 py-3 text-sm font-bold text-white shadow-md hover:from-[#E64D0D] hover:to-[#F57C00] transition-all min-h-[44px] whitespace-nowrap"
          >
            <Truck className="w-4 h-4" />
            <span>طلب دليفري أونلاين</span>
          </button>
          <a
            href="tel:15260"
            onClick={() => playHapticFeedback('tap')}
            className="inline-flex items-center gap-2 rounded-xl bg-white/15 backdrop-blur-sm border border-white/25 px-5 py-3 text-sm font-bold text-white hover:bg-white/25 transition-colors min-h-[44px] font-mono tabular-nums"
          >
            <Phone className="w-4 h-4" />
            <span>اتصل 15260</span>
          </a>
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onNavigate('branches');
            }}
            className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/25 px-5 py-3 text-sm font-semibold text-white hover:bg-white/25 transition-colors min-h-[44px]"
          >
            استعراض الفروع السبعة
          </button>
        </div>
      </section>

      {emergencyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="بطاقة الطوارئ الطبية بالباركود"
        >
          <div className="w-full max-w-2xl bg-white rounded-2xl shadow-xl relative my-auto max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-4 border-b border-neutral-100 pb-3">
              <span className="font-display text-sm font-bold text-neutral-900">
                بطاقة الطوارئ الرقمية · {activeProfile.name}
              </span>
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setEmergencyModalOpen(false);
                }}
                aria-label="إغلاق بطاقة الطوارئ"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 hover:bg-neutral-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <EmergencyAllergyCard
              profile={activeProfile}
              onScanEmergencyCode={
                onScanEmergencyCode
                  ? (barcode) => {
                      setEmergencyModalOpen(false);
                      onScanEmergencyCode(barcode);
                    }
                  : undefined
              }
            />
          </div>
        </div>
      )}

      {previewProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={`معاينة ${previewProduct.name}`}
          onClick={() => setPreviewProduct(null)}
        >
          <div
            className="w-full max-w-xl bg-white rounded-2xl shadow-xl relative my-auto max-h-[92vh] overflow-y-auto overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-neutral-100 px-5 py-3.5">
              <span className="font-display text-sm font-bold text-neutral-900 truncate">
                {previewProduct.brandName}
              </span>
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setPreviewProduct(null);
                }}
                aria-label="إغلاق معاينة المنتج"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-200 text-neutral-600 hover:bg-neutral-50 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ProductStudioImage
              product={previewProduct}
              resolvedImageOverride={resolvedMediaMap.get(previewProduct.id)}
              priority
            />

            <div className="p-5 sm:p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-neutral-500">
                    {previewProduct.isEgyptian ? 'منتج مصري · ' : ''}
                    {previewProduct.unit} · باركود{' '}
                    <span dir="ltr" className="font-mono tabular-nums">
                      {previewProduct.barcode}
                    </span>
                  </p>
                  <h3 className="font-display text-xl font-bold text-neutral-900 mt-1">
                    {previewProduct.name}
                  </h3>
                </div>
                <span className="font-display text-lg font-bold text-[#E04F00] tabular-nums whitespace-nowrap shrink-0">
                  {previewProduct.priceEgp} ج.م
                </span>
              </div>

              {previewProduct.ingredients.length > 0 && (
                <div className="border-t border-neutral-100 pt-3 space-y-1">
                  <p className="text-xs font-bold text-neutral-800">المكونات</p>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    {previewProduct.ingredients.join(' · ')}
                  </p>
                </div>
              )}

              {previewProduct.benefits.length > 0 && (
                <div className="border-t border-neutral-100 pt-3 space-y-1">
                  <p className="text-xs font-bold text-neutral-800">المزايا والفوائد</p>
                  <p className="text-xs text-neutral-600 leading-relaxed">
                    {previewProduct.benefits.join(' · ')}
                  </p>
                </div>
              )}

              <div className="border-t border-neutral-100 pt-4 flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    const target = previewProduct;
                    setPreviewProduct(null);
                    onQuickScanProduct(target);
                  }}
                  className="rounded-xl border border-neutral-300 px-4 py-2.5 text-xs font-semibold text-neutral-800 hover:border-neutral-400 transition-colors min-h-[42px] whitespace-nowrap"
                >
                  فحص المكونات
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('success');
                    onAddToCart(previewProduct);
                    setPreviewProduct(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#E04F00] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#C44400] transition-colors min-h-[42px] whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>أضف للسلة</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
