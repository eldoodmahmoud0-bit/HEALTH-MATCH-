import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Barcode,
  Camera,
  CheckCircle2,
  Clock,
  Flag,
  HeartPulse,
  Loader2,
  Megaphone,
  Phone,
  Plus,
  ScanBarcode,
  Search,
  ShieldAlert,
  ShieldCheck,
  Square,
  Star,
  Truck,
  UserCheck,
  Volume2,
  X,
} from 'lucide-react';
import {
  ALLERGY_CATEGORIES,
  BRANDS_DIRECTORY,
  CATEGORY_BRAND_ADS,
  CATEGORY_FIXED_ADS,
  HERO_BANNERS,
  PARTNER_AD_CAMPAIGNS,
  PRODUCTS_CATALOG,
  PRODUCT_DATA_LAST_UPDATED,
  formatAllergyLabel,
} from '../data/catalog';
import {
  getProductShelfLifeInfo,
  type ShelfLifeInfo,
  type ShelfLifeStatus,
} from '../utils/productDates';
import { ShelfLifeOverlayBadge, ShelfLifeTrackerBox } from './ShelfLifeBadge';
import type {
  AllergyKey,
  AppTab,
  CommunityReview,
  FamilyProfile,
  Product,
  SeasonalOffer,
  VideoAd,
} from '../types/healthMatch';
import { DEFAULT_SEASONAL_OFFERS } from '../data/seasonalOffers';
import {
  buildAdVoiceScript,
  toggleAdVoicePlayback,
  useAdVoicePlayer,
} from '../utils/adVoicePlayer';
import { playHapticFeedback } from '../utils/haptics';
import { useI18n } from '../i18n/I18nContext';
import {
  translateAllergyDesc,
  translateAllergyLabel,
  translateGender,
} from '../i18n/translations';
import type { ScanHistoryEntry } from '../utils/offlineSync';
import { buildNonRepeatingMediaMap } from '../utils/productVisuals';
import { EmergencyAllergyCard } from './EmergencyAllergyCard';
import { ProductReviewModal } from './ProductReviewModal';
import { ProductStudioImage } from './ProductStudioImage';
import { PromotionalBanner } from './PromotionalBanner';
import { ReportErrorModal } from './ReportErrorModal';
import { SeasonalOffersSection } from './SeasonalOffersSection';
import { VideoAdsShowcaseSection } from './VideoAdsShowcaseSection';

interface HomeViewProps {
  activeProfile: FamilyProfile;
  reviews?: CommunityReview[];
  scanHistory?: ScanHistoryEntry[];
  seasonalOffers?: SeasonalOffer[];
  videoAds?: VideoAd[];
  ramadanSectionEnabled?: boolean;
  newYearSectionEnabled?: boolean;
  refreshKey?: number;
  focusAllergySignal?: number;
  onNavigate: (tab: AppTab) => void;
  onAddToCart: (product: Product) => void;
  onQuickScanProduct: (product: Product) => void;
  onScanEmergencyCode?: (barcode: string) => void;
  onOpenSOS?: () => void;
  onUpdateEmergencyPhone?: (phone: string) => void;
  onAddReview?: (review: CommunityReview) => void;
}

function CategoryArtwork({ categoryId }: { categoryId: AllergyKey }) {
  if (categoryId === 'soy') {
    return (
      <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#EDF9F1] via-[#F7FCF8] to-[#FFF6EA] text-[#0f2f4f]">
        <svg viewBox="0 0 120 90" className="w-24 h-20 hm-float-slow" fill="none" aria-hidden="true">
          <circle cx="60" cy="45" r="32" fill="#D9F4E5" />
          <path
            d="M44 52C44 37 56 26 74 26C74 44 62 56 44 56V52Z"
            stroke="#0f2f4f"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M35 63L85 27" stroke="#0891b2" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      </div>
    );
  }
  return (
    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#e0f7fa] via-[#f0fdfa] to-[#ECFDF5] text-[#0f2f4f]">
      <svg viewBox="0 0 120 90" className="w-24 h-20 hm-float-slow" fill="none" aria-hidden="true">
        <circle cx="60" cy="45" r="32" fill="#FFE3C8" />
        <path
          d="M60 22C50 22 43 37 43 50C43 60 50.6 67 60 67C69.4 67 77 60 77 50C77 37 70 22 60 22Z"
          stroke="#0f2f4f"
          strokeWidth="2.4"
        />
        <path d="M35 63L85 27" stroke="#0891b2" strokeWidth="2.6" strokeLinecap="round" />
      </svg>
    </div>
  );
}

const PAGE_SIZE = 24;

export function HomeView({
  activeProfile,
  reviews = [],
  scanHistory = [],
  seasonalOffers = DEFAULT_SEASONAL_OFFERS,
  videoAds = [],
  ramadanSectionEnabled = false,
  newYearSectionEnabled = true,
  refreshKey = 0,
  focusAllergySignal = 0,
  onNavigate,
  onAddToCart,
  onQuickScanProduct,
  onScanEmergencyCode,
  onOpenSOS,
  onUpdateEmergencyPhone,
  onAddReview,
}: HomeViewProps) {
  const { language, t, dir } = useI18n();
  const isAr = language === 'ar';
  const [selectedCategory, setSelectedCategory] = useState<AllergyKey | 'my_allergies' | 'all'>(() =>
    activeProfile.allergies.length === 1
      ? activeProfile.allergies[0]
      : activeProfile.allergies.length > 1
        ? 'my_allergies'
        : 'all'
  );
  const [selectedBrandId, setSelectedBrandId] = useState<string>('all');
  const [shelfFilter, setShelfFilter] = useState<'all' | ShelfLifeStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [emergencyModalOpen, setEmergencyModalOpen] = useState(false);
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const [reportProduct, setReportProduct] = useState<Product | null>(null);
  const [reviewProduct, setReviewProduct] = useState<Product | null>(null);
  const catalogSectionRef = useRef<HTMLElement | null>(null);
  const adsSectionRef = useRef<HTMLElement | null>(null);
  const voiceState = useAdVoicePlayer();

  const activeAllergiesKey = activeProfile.allergies.join(',');

  useEffect(() => {
    if (activeProfile.allergies.length === 1) {
      setSelectedCategory(activeProfile.allergies[0]);
    } else if (activeProfile.allergies.length > 1) {
      setSelectedCategory('my_allergies');
    } else {
      setSelectedCategory('all');
    }
    setSelectedBrandId('all');
    setShelfFilter('all');
    setSearchQuery('');
    setVisibleCount(PAGE_SIZE);
    if (focusAllergySignal > 0) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [focusAllergySignal, activeProfile.id, activeAllergiesKey, activeProfile.allergies.length, activeProfile.allergies]);

  const handleBrandAdClick = (brandId: string) => {
    playHapticFeedback('tap');
    setSelectedBrandId(brandId);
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
      if (p.category !== 'all' && !p.contains.includes(p.category)) {
        counts[p.category] += 1;
      }
    }
    return counts;
  }, []);

  const baseFilteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PRODUCTS_CATALOG.filter((p) => {
      if (selectedCategory === 'my_allergies') {
        const matchesAnyUserCat =
          p.category !== 'all' && activeProfile.allergies.includes(p.category);
        const safeForAllUserAllergies = activeProfile.allergies.every(
          (a) => !p.contains.includes(a) && !(p.mayContain || []).includes(a)
        );
        if (!matchesAnyUserCat || !safeForAllUserAllergies) return false;
      } else if (selectedCategory !== 'all') {
        if (p.category !== selectedCategory || p.contains.includes(selectedCategory)) {
          return false;
        }
      }
      if (selectedBrandId !== 'all' && p.brandId !== selectedBrandId) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brandName.toLowerCase().includes(q) ||
        p.barcode.includes(q) ||
        p.ingredients.some((i) => i.toLowerCase().includes(q))
      );
    });
  }, [selectedCategory, selectedBrandId, searchQuery, activeProfile.allergies]);

  const { shelfLifeMap, shelfCounts } = useMemo(() => {
    const map = new Map<string, ShelfLifeInfo>();
    const counts = { all: baseFilteredProducts.length, fresh: 0, soon: 0, expired: 0 };
    for (const p of baseFilteredProducts) {
      const info = getProductShelfLifeInfo({
        idOrBarcode: p.barcode || p.id,
        name: p.name,
        category: p.category,
        productionDate: p.productionDate,
        expiryDate: p.expiryDate,
      });
      map.set(p.id, info);
      counts[info.status] += 1;
    }
    return { shelfLifeMap: map, shelfCounts: counts };
  }, [baseFilteredProducts]);

  const filteredProducts = useMemo(() => {
    if (shelfFilter === 'all') return baseFilteredProducts;
    return baseFilteredProducts.filter((p) => shelfLifeMap.get(p.id)?.status === shelfFilter);
  }, [baseFilteredProducts, shelfFilter, shelfLifeMap]);

  const activeCategoryFixedAd =
    selectedCategory !== 'all' && selectedCategory !== 'my_allergies'
      ? CATEGORY_FIXED_ADS[selectedCategory]
      : selectedCategory === 'my_allergies' && activeProfile.allergies.length > 0
        ? CATEGORY_FIXED_ADS[activeProfile.allergies[0]]
        : null;

  const activeCategoryBrandAds = useMemo(() => {
    if (selectedCategory !== 'all' && selectedCategory !== 'my_allergies') {
      return CATEGORY_BRAND_ADS[selectedCategory] || [];
    }
    if (selectedCategory === 'my_allergies' && activeProfile.allergies.length > 0) {
      const seenBrands = new Set<string>();
      const combined = [];
      for (const allergyKey of activeProfile.allergies) {
        for (const ad of CATEGORY_BRAND_ADS[allergyKey] || []) {
          if (!seenBrands.has(ad.brandId)) {
            seenBrands.add(ad.brandId);
            combined.push(ad);
          }
        }
      }
      return combined.slice(0, 6);
    }
    return [];
  }, [selectedCategory, activeProfile.allergies]);

  const displayedProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const resolvedMediaMap = useMemo(
    () => buildNonRepeatingMediaMap(displayedProducts, 8),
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

  const isFocusedAllergyMode = selectedCategory !== 'all';

  const totalScannedCount = scanHistory.length;
  const hazardsAvoidedCount = useMemo(
    () =>
      scanHistory.filter(
        (entry) =>
          entry.result.alertLevel === 'red' || entry.result.alertLevel === 'orange'
      ).length,
    [scanHistory]
  );
  const safeScannedCount = Math.max(0, totalScannedCount - hazardsAvoidedCount);

  const protectionStatsSection = (
    <section
      aria-label="إحصائيات الحماية الذكية"
      className="relative overflow-hidden rounded-3xl border border-sky-200/80 dark:border-[#D4AF37]/30 bg-gradient-to-l from-[#0b2440] via-[#163557] to-[#0f2f4f] text-white p-5 md:p-6 hm-shadow-hero"
    >
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_15%,rgba(212,175,55,0.22),transparent_45%),radial-gradient(circle_at_85%_85%,rgba(16,185,129,0.22),transparent_45%)]"
        aria-hidden="true"
      />
      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#F4D06F]">
            <ShieldCheck className="w-4 h-4 shrink-0" />
            <span>{t.hero.kicker}</span>
          </div>
          <h2 className="font-display text-lg md:text-xl font-extrabold text-white">
            {isAr
              ? `إحصائيات الحماية الشخصية لـ ${activeProfile.name}`
              : `${t.header.safetyTitle} — ${activeProfile.name}`}
          </h2>
          <p className="text-xs text-slate-100/90">
            {t.hero.subtitle}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-3.5 shrink-0">
          <div className="rounded-2xl border border-white/15 bg-white/10 backdrop-blur-xs px-3.5 py-2.5 text-center min-w-[92px]">
            <p className="text-[11px] font-bold text-slate-100">{isAr ? 'منتجات مفحوصة' : 'Scanned'}</p>
            <p className="font-display text-2xl font-extrabold text-white tabular-nums mt-0.5">
              {totalScannedCount}
            </p>
          </div>
          <div className="rounded-2xl border border-rose-300/35 bg-rose-500/20 backdrop-blur-xs px-3.5 py-2.5 text-center min-w-[92px]">
            <p className="text-[11px] font-bold text-rose-100">{isAr ? 'مخاطر تم تجنبها' : 'Avoided'}</p>
            <p className="font-display text-2xl font-extrabold text-[#FDE047] tabular-nums mt-0.5">
              {hazardsAvoidedCount}
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-300/35 bg-emerald-500/20 backdrop-blur-xs px-3.5 py-2.5 text-center min-w-[92px]">
            <p className="text-[11px] font-bold text-emerald-100">{isAr ? 'نتائج آمنة' : 'Safe Scans'}</p>
            <p className="font-display text-2xl font-extrabold text-emerald-300 tabular-nums mt-0.5">
              {safeScannedCount}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onNavigate('scanner');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0891b2] to-[#0d9488] px-4 py-2.5 text-xs font-extrabold text-white shadow-md hover:-translate-y-0.5 active:scale-[0.97] transition-all min-h-[42px] whitespace-nowrap"
          >
            <Camera className="w-4 h-4" />
            <span>{t.hero.scanCta}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('alert');
              if (onOpenSOS) {
                onOpenSOS();
              } else {
                setEmergencyModalOpen(true);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-300/60 bg-red-600/90 px-4 py-2.5 text-xs font-extrabold text-white shadow-md hover:bg-red-600 active:scale-[0.97] transition-all min-h-[42px] whitespace-nowrap"
          >
            <HeartPulse className="w-4 h-4" />
            <span>{t.header.sosBtn}</span>
          </button>
        </div>
      </div>
    </section>
  );

  const profileStripSection = (
    <section
      aria-label={t.header.safetyTitle}
      className="rounded-3xl border border-sky-200/80 dark:border-slate-700/60 bg-gradient-to-l from-[#bae6fd] via-[#f0fdfa] to-[#ccfbf1] dark:from-[#162544] dark:via-[#101b33] dark:to-[#12223d] p-5 md:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 hm-shadow-card"
    >
      <div className="space-y-1">
        <div className="flex items-center gap-2 text-xs font-extrabold text-[#0891b2]">
          <UserCheck className="w-4 h-4" />
          <span>{t.header.safetyTitle}</span>
        </div>
        <h2 className="font-display text-lg md:text-xl font-extrabold text-[#0f2f4f] dark:text-slate-100">
          {activeProfile.name} · {activeProfile.age} {isAr ? 'سنة' : 'yrs'} · {translateGender(activeProfile.gender, language)}
        </h2>
        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
          {activeProfile.allergies.length > 0
            ? `${t.home.showingSafeFor} ${activeProfile.allergies
                .map((a) => translateAllergyLabel(a, language, formatAllergyLabel(a)))
                .join(' · ')}`
            : isAr
              ? 'لم يتم تحديد حساسيات — يمكنك التخصيص من صفحة الملف الشخصي.'
              : 'No allergies selected yet — customize in Profile.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
        <button
          type="button"
          onClick={() => {
            playHapticFeedback('tap');
            onNavigate('delivery');
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#0891b2] via-[#0ea5e9] to-[#38bdf8] px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-[0_10px_22px_-8px_rgba(8,145,178,0.48)] hover:-translate-y-0.5 active:scale-[0.97] transition-all min-h-[44px] whitespace-nowrap shrink-0"
        >
          <Truck className="w-4 h-4 shrink-0" />
          <span>{t.nav.delivery} · 15260</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playHapticFeedback('tap');
            if (onOpenSOS) {
              onOpenSOS();
            } else {
              setEmergencyModalOpen(true);
            }
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-rose-300 dark:border-rose-500/50 bg-gradient-to-l from-white to-rose-50 dark:from-[#0D252C] dark:to-rose-950/40 px-4 py-2.5 text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-200 shadow-xs hover:-translate-y-0.5 hover:border-rose-400 active:scale-[0.97] transition-all min-h-[44px] whitespace-nowrap shrink-0"
        >
          <Barcode className="w-4 h-4 shrink-0" />
          <span>{t.header.sosBtn}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            playHapticFeedback('tap');
            onNavigate('profile');
          }}
          className="rounded-xl bg-gradient-to-l from-[#0f2f4f] to-[#0891b2] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-[0_8px_20px_-8px_rgba(15,47,79,0.4)] hover:-translate-y-0.5 active:scale-[0.97] transition-all min-h-[44px] whitespace-nowrap shrink-0"
        >
          {t.nav.profile}
        </button>
      </div>
    </section>
  );

  const promotionalSection = (
    <PromotionalBanner
      fallbackSlides={HERO_BANNERS}
      refreshKey={refreshKey}
      activeProfile={activeProfile}
      onSelectBrand={handleBrandAdClick}
      onNavigate={onNavigate}
    />
  );

  const partnerAdsSection = (
      <section
        ref={adsSectionRef}
        aria-label="إعلانات الشركات والعلامات التجارية"
        className="space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#0891b2]">
              <Megaphone className="w-4 h-4" />
              <span>حملات وإعلانات الشركات المعتمدة</span>
            </div>
            <h2 className="font-display text-2xl md:text-3xl font-extrabold text-[#0f2f4f] mt-0.5">
              إعلانات كبرى الشركات المصرية والعالمية
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs text-slate-600">
              جلاكسي · المراعي · لبنيتا · مكرونة حواء · شاي ليبتون · جهينة · دومتي · بيتي
            </p>
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                onNavigate('admin');
              }}
              className="rounded-xl border border-sky-200 bg-white px-3.5 py-2 text-xs font-bold text-[#0f2f4f] shadow-xs hover:border-[#0891b2] hover:text-[#0891b2] active:scale-[0.97] transition-all min-h-[38px] whitespace-nowrap"
            >
              إدارة الإعلانات (الإدارة)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {PARTNER_AD_CAMPAIGNS.map((ad, adIdx) => {
            const cardVoiceKey = `partner-${ad.id}`;
            const isPlaying =
              voiceState.activeAdId === cardVoiceKey && voiceState.status === 'playing';
            const isLoading =
              voiceState.activeAdId === cardVoiceKey && voiceState.status === 'loading';
            const adScript = buildAdVoiceScript({
              sponsor: ad.companyName,
              headline: ad.headline,
              promoCode: ad.promoCode,
              discountPercent: ad.discountPercent,
              voiceScript: ad.voiceScript,
            });

            return (
              <article
                key={ad.id}
                className="group rounded-2xl border border-sky-200/70 bg-gradient-to-b from-white via-white to-[#f0fdfa] overflow-hidden flex flex-col justify-between hm-shadow-card transition-all duration-300 hover:-translate-y-1.5 hover:border-sky-300 hover:hm-shadow-card-hover"
              >
                <div>
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-[#cffafe] to-[#ECFDF5]">
                    <img
                      src={ad.image}
                      alt={ad.companyName}
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover ${
                        adIdx % 2 === 0 ? 'hm-live-photo-a' : 'hm-live-photo-b'
                      }`}
                    />
                    <div
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0f2f4f]/60 to-transparent"
                      aria-hidden="true"
                    />
                    <span className="pointer-events-none absolute bottom-2.5 right-3 text-[11px] font-extrabold text-amber-200 drop-shadow-xs">
                      {ad.discountPercent && ad.discountPercent > 0
                        ? `خصم ${ad.discountPercent}% · ${ad.sponsorTag}`
                        : ad.sponsorTag}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        void toggleAdVoicePlayback({
                          adId: cardVoiceKey,
                          audioSrc: '/assets/audio/branch-promo-ar.mp3',
                          title: ad.companyName,
                          description: adScript,
                          script: adScript,
                        });
                      }}
                      aria-label={isPlaying ? `إيقاف صوت إعلان ${ad.companyName}` : `تشغيل صوت إعلان ${ad.companyName}`}
                      className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-bold backdrop-blur-md transition-all shadow-sm ${
                        isPlaying
                          ? 'bg-[#10b981] text-white'
                          : 'bg-[#0f2f4f]/75 text-amber-100 hover:bg-[#0891b2] hover:text-white'
                      }`}
                    >
                      {isLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : isPlaying ? (
                        <Square className="w-3 h-3 fill-current" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      <span>{isLoading ? 'جاري...' : isPlaying ? 'إيقاف' : 'صوت'}</span>
                    </button>
                  </div>
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-extrabold text-[#0891b2]">{ad.companyName}</span>
                      <span className="text-slate-400">{ad.sponsorTag}</span>
                    </div>
                    <h3 className="font-display text-base font-extrabold text-[#0f2f4f] leading-snug">
                      {ad.headline}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{ad.offerText}</p>
                    <p className="text-xs font-mono font-bold text-[#10b981] pt-1">
                      كود العرض: {ad.promoCode}
                    </p>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 border-t border-sky-100/80 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleBrandAdClick(ad.brandId)}
                    className="flex-1 rounded-xl bg-gradient-to-l from-[#cffafe] to-[#f0fdfa] border border-sky-300/70 py-2.5 text-xs font-bold text-[#0891b2] hover:from-[#0891b2] hover:to-[#0d9488] hover:text-white hover:border-transparent active:scale-[0.97] transition-all min-h-[40px]"
                  >
                    {ad.ctaText}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      void toggleAdVoicePlayback({
                        adId: cardVoiceKey,
                        audioSrc: '/assets/audio/branch-promo-ar.mp3',
                        title: ad.companyName,
                        description: adScript,
                        script: adScript,
                      });
                    }}
                    aria-label={isPlaying ? 'إيقاف الصوت' : 'استمع للإعلان'}
                    className={`inline-flex items-center justify-center rounded-xl border px-3 py-2.5 text-xs font-bold transition-all min-h-[40px] shrink-0 ${
                      isPlaying
                        ? 'border-[#10b981] bg-[#ECFDF5] text-[#10b981]'
                        : 'border-sky-200 bg-white text-[#0f2f4f] hover:border-[#0891b2] hover:text-[#0891b2]'
                    }`}
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : isPlaying ? (
                      <span className="inline-flex items-end gap-0.5 h-3.5" aria-hidden="true">
                        <span className="w-0.5 h-3.5 rounded-full bg-current hm-eq-bar" />
                        <span className="w-0.5 h-2.5 rounded-full bg-current hm-eq-bar hm-eq-bar-delay-1" />
                        <span className="w-0.5 h-3.5 rounded-full bg-current hm-eq-bar hm-eq-bar-delay-2" />
                      </span>
                    ) : (
                      <Volume2 className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
  );

  const allergyCategoriesSection = (
      <section aria-label={t.home.allCategories} className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl md:text-3xl font-extrabold text-[#0f2f4f] dark:text-slate-100">
              {isAr ? 'تصفح حسب نوع الحساسية' : 'Browse by Allergy Type'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
              {isAr
                ? 'اضغط على أي قسم لعرض المنتجات الغذائية والعناية الشخصية الخالية من مسببه.'
                : 'Select an allergy category to view certified food and skin-care safe alternatives.'}
            </p>
          </div>

          {selectedCategory !== 'all' && (
            <button
              type="button"
              onClick={() => {
                playHapticFeedback('tap');
                setSelectedCategory('all');
              }}
              className="text-sm font-bold text-[#0891b2] hover:underline whitespace-nowrap self-start sm:self-auto min-h-[44px] flex items-center"
            >
              {t.home.allCategories}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {ALLERGY_CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            const isUserAllergy = activeProfile.allergies.includes(cat.id);
            const catCount = categoryCounts[cat.id];
            const catAd = CATEGORY_FIXED_ADS[cat.id];
            const localizedLabel = translateAllergyLabel(cat.id, language, cat.label);
            const localizedDesc = translateAllergyDesc(cat.id, language, cat.description);
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  const nextCat = selectedCategory === cat.id ? 'all' : cat.id;
                  setSelectedCategory(nextCat);
                  setSelectedBrandId('all');
                  setVisibleCount(PAGE_SIZE);
                  if (nextCat !== 'all') {
                    window.setTimeout(() => {
                      catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                    }, 80);
                  }
                }}
                style={{
                  backgroundImage: `linear-gradient(155deg, ${cat.accentTint} 0%, #FFFFFF 100%)`,
                }}
                className={`group text-start rounded-2xl overflow-hidden border transition-all duration-300 flex flex-col active:scale-[0.98] ${
                  isSelected
                    ? 'border-[#0891b2] ring-2 ring-[#0891b2]/30 -translate-y-1.5 hm-shadow-card-hover'
                    : 'border-white/90 hm-shadow-card hover:border-[#0891b2]/60 hover:-translate-y-1.5 hover:hm-shadow-card-hover'
                }`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-white/70">
                  {cat.image ? (
                    <img
                      src={cat.image}
                      alt={localizedLabel}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
                    />
                  ) : (
                    <CategoryArtwork categoryId={cat.id} />
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-base font-extrabold text-[#0f2f4f]">
                        {localizedLabel}
                      </h3>
                      {isUserAllergy && (
                        <span className="text-xs font-extrabold text-[#0891b2]">
                          {isAr ? 'يطابق ملفك' : 'Matches Profile'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 mt-1 line-clamp-2 leading-relaxed">
                      {localizedDesc}
                    </p>
                    <p className="text-[11px] font-bold text-[#0891b2] mt-2 truncate">
                      {isAr ? `إعلان ثابت: ${catAd.companyName}` : `Featured: ${catAd.companyName}`}
                    </p>
                    <p className="text-xs font-extrabold text-[#10b981] mt-0.5 tabular-nums">
                      {isAr ? `${catCount} منتج بالصور جاهز فوراً` : `${catCount} verified items`}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>
  );

  const brandsDirectoryBlock = (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {BRANDS_DIRECTORY.map((brand) => {
            const active = selectedBrandId === brand.id;
            return (
              <button
                key={brand.id}
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setSelectedBrandId((prev) => (prev === brand.id ? 'all' : brand.id));
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`text-right rounded-2xl border p-5 transition-all duration-200 active:scale-[0.98] ${
                  active
                    ? 'border-[#0891b2] bg-gradient-to-l from-[#bae6fd] via-[#f0fdfa] to-[#d1fae5] hm-shadow-card-hover'
                    : 'border-sky-100 bg-gradient-to-br from-white to-[#f8fcff] hm-shadow-card hover:border-sky-300 hover:-translate-y-1'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-extrabold text-[#0f2f4f]">
                      {brand.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      {brand.origin} · تقييم {brand.rating.toFixed(1)} ({brand.reviewCount} تقييم)
                    </p>
                  </div>
                  <span className="text-xs font-extrabold text-[#0891b2] whitespace-nowrap">
                    {active ? 'منتجات الشركة' : 'عرض المنتجات'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-3 leading-relaxed">
                  {brand.specialty}
                </p>
                <p className="text-xs text-[#10b981] font-semibold mt-3">
                  خالي من: {brand.certifications.map(formatAllergyLabel).join(' · ')}
                </p>
              </button>
            );
          })}
        </div>
  );

  const catalogSection = (
      <section
        ref={catalogSectionRef}
        aria-label="المنتجات والإعلانات الثابتة لكل فئة حساسية"
        className="space-y-6"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-sky-200/70 pb-5">
          <div className="space-y-2">
            <h2 className="font-display text-2xl md:text-3xl font-extrabold text-[#0f2f4f] dark:text-slate-100">
              {selectedCategory === 'all'
                ? t.home.productsHeading
                : selectedCategory === 'my_allergies'
                  ? `${t.home.safeOnlyToggle} (${activeProfile.allergies
                      .map((a) => translateAllergyLabel(a, language, formatAllergyLabel(a)))
                      .join(' · ')})`
                  : `${translateAllergyLabel(
                      selectedCategory,
                      language,
                      ALLERGY_CATEGORIES.find((c) => c.id === selectedCategory)?.label || ''
                    )}`}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {isFocusedAllergyMode
                ? isAr
                  ? 'تظهر لك الآن منتجات حساسيتك المختارة بالصور فقط — ويمكنك التبديل لأي قسم آخر بالأسفل.'
                  : 'Showing safe products matching your selected allergy filter — switch categories anytime below.'
                : isAr
                  ? 'اختاري أي حساسية بالأعلى لعرض إعلانها الثابت ومنتجاتها المصوّرة مباشرة.'
                  : 'Select an allergy above to view verified brands and safe products immediately.'}
            </p>
            {activeProfile.allergies.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {activeProfile.allergies.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      setSelectedCategory('my_allergies');
                      setSelectedBrandId('all');
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all min-h-[34px] ${
                      selectedCategory === 'my_allergies'
                        ? 'bg-[#0891b2] text-white'
                        : 'border border-sky-200 bg-white text-[#0f2f4f] hover:border-[#0891b2]'
                    }`}
                  >
                    {t.home.safeOnlyToggle}
                  </button>
                )}
                {activeProfile.allergies.map((allergyKey) => (
                  <button
                    key={allergyKey}
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      setSelectedCategory(allergyKey);
                      setSelectedBrandId('all');
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-all min-h-[34px] ${
                      selectedCategory === allergyKey
                        ? 'bg-[#0f2f4f] text-white'
                        : 'border border-sky-200 bg-white text-[#0f2f4f] hover:border-[#0f2f4f]'
                    }`}
                  >
                    {translateAllergyLabel(allergyKey, language, formatAllergyLabel(allergyKey))}
                  </button>
                ))}
                {isFocusedAllergyMode && (
                  <button
                    type="button"
                    onClick={() => {
                      playHapticFeedback('tap');
                      setSelectedCategory('all');
                      setSelectedBrandId('all');
                      setVisibleCount(PAGE_SIZE);
                    }}
                    className="text-xs font-bold text-[#0891b2] hover:underline px-2 py-1.5"
                  >
                    {t.home.allCategories}
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-sky-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setVisibleCount(PAGE_SIZE);
              }}
              placeholder={t.home.searchPlaceholder}
              className="w-full rounded-xl border border-sky-200 dark:border-slate-600/70 bg-white dark:bg-[#0a1122] dark:text-white ps-10 pe-4 py-2.5 text-sm text-slate-900 focus:border-[#0891b2] focus:outline-none min-h-[44px]"
            />
          </div>
        </div>

        {/* Fixed Ad for Selected Allergy Category OR All-Categories Fixed Ads Strip */}
        {activeCategoryFixedAd ? (
          <div className="rounded-3xl overflow-hidden border border-sky-300/80 bg-gradient-to-l from-[#0b2440] via-[#0f2f4f] to-[#0ea5e9] text-white grid grid-cols-1 md:grid-cols-12 items-center hm-shadow-hero">
            <div className="md:col-span-5 aspect-[16/10] md:aspect-auto md:h-full overflow-hidden bg-[#0f2f4f]">
              <img
                src={activeCategoryFixedAd.image}
                alt={activeCategoryFixedAd.companyName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover hm-live-photo-a"
              />
            </div>
            <div className="md:col-span-7 p-6 sm:p-8 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-extrabold text-amber-300">
                <span className="inline-flex items-center gap-1.5">
                  <Megaphone className="w-4 h-4" />
                  <span>{activeCategoryFixedAd.sponsorTag}</span>
                </span>
                <span className="font-mono text-slate-100">كود: {activeCategoryFixedAd.promoCode}</span>
              </div>
              <p className="text-xs font-bold text-slate-100">{activeCategoryFixedAd.companyName}</p>
              <h3 className="font-display text-xl sm:text-2xl font-extrabold leading-snug">
                {activeCategoryFixedAd.headline}
              </h3>
              <p className="text-xs sm:text-sm text-sky-50/95 leading-relaxed">
                {activeCategoryFixedAd.offerText}
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                {(() => {
                  const fixedKey = `fixed-${activeCategoryFixedAd.categoryId}`;
                  const isPlaying =
                    voiceState.activeAdId === fixedKey && voiceState.status === 'playing';
                  const isLoading =
                    voiceState.activeAdId === fixedKey && voiceState.status === 'loading';
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        void toggleAdVoicePlayback({
                          adId: fixedKey,
                          audioSrc: '/assets/audio/branch-promo-ar.mp3',
                          title: activeCategoryFixedAd.companyName,
                          description: activeCategoryFixedAd.headline,
                          script: activeCategoryFixedAd.voiceScript,
                        });
                      }}
                      className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all min-h-[40px] ${
                        isPlaying
                          ? 'bg-[#10b981] text-white'
                          : 'bg-white text-[#0f2f4f] hover:bg-amber-100'
                      }`}
                    >
                      {isLoading ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : isPlaying ? (
                        <Square className="w-3.5 h-3.5 fill-current" />
                      ) : (
                        <Volume2 className="w-4 h-4 text-[#0891b2]" />
                      )}
                      <span>{isLoading ? 'جاري التحميل...' : isPlaying ? 'إيقاف الصوت' : 'اسمع إعلان القسم'}</span>
                    </button>
                  );
                })()}
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#0891b2]">
              <Megaphone className="w-4 h-4" />
              <span>إعلانات ثابتة لكل فئة حساسية</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {ALLERGY_CATEGORIES.map((cat) => {
                const fixedAd = CATEGORY_FIXED_ADS[cat.id];
                const fixedKey = `fixed-strip-${cat.id}`;
                const isPlaying =
                  voiceState.activeAdId === fixedKey && voiceState.status === 'playing';
                const isLoading =
                  voiceState.activeAdId === fixedKey && voiceState.status === 'loading';
                return (
                  <div
                    key={cat.id}
                    className="rounded-2xl border border-sky-200/80 bg-white overflow-hidden flex flex-col justify-between hm-shadow-card"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        setSelectedCategory(cat.id);
                        setSelectedBrandId('all');
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className="text-right block w-full group"
                    >
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-sky-50">
                        <img
                          src={fixedAd.image}
                          alt={fixedAd.companyName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#0f2f4f]/75 to-transparent" />
                        <span className="pointer-events-none absolute bottom-2 right-2.5 text-[11px] font-extrabold text-amber-200">
                          {fixedAd.sponsorTag}
                        </span>
                      </div>
                      <div className="p-3.5 space-y-1">
                        <p className="text-[11px] font-extrabold text-[#0891b2] truncate">
                          {fixedAd.companyName}
                        </p>
                        <h3 className="font-display text-xs font-extrabold text-[#0f2f4f] line-clamp-2 leading-snug">
                          {fixedAd.headline}
                        </h3>
                      </div>
                    </button>
                    <div className="px-3.5 pb-3 pt-2 border-t border-sky-100 flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-bold text-[#10b981]">
                        {fixedAd.promoCode}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          playHapticFeedback('tap');
                          void toggleAdVoicePlayback({
                            adId: fixedKey,
                            audioSrc: '/assets/audio/branch-promo-ar.mp3',
                            title: fixedAd.companyName,
                            description: fixedAd.headline,
                            script: fixedAd.voiceScript,
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-[#ecfeff] px-2.5 py-1 text-[11px] font-bold text-[#0f2f4f] hover:border-[#0891b2]"
                      >
                        {isLoading ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : isPlaying ? (
                          <Square className="w-3 h-3 fill-current text-[#10b981]" />
                        ) : (
                          <Volume2 className="w-3 h-3 text-[#0891b2]" />
                        )}
                        <span>{isPlaying ? 'إيقاف' : 'صوت'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Professional Ads Showcase for Companies Available Inside This Allergy Section */}
        {activeCategoryBrandAds.length > 0 && (
          <div className="space-y-4 rounded-3xl border border-sky-200/80 bg-gradient-to-br from-[#f0fdfa] via-white to-[#ecfdf9] p-5 sm:p-6 hm-shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#0891b2]">
                  <Megaphone className="w-4 h-4" />
                  <span>إعلانات الشركات الموجودة داخل القسم</span>
                </div>
                <h3 className="font-display text-lg sm:text-xl font-extrabold text-[#0f2f4f] mt-0.5">
                  عروض وحملات الشركات المعتمدة في هذا القسم
                </h3>
              </div>
              {selectedBrandId !== 'all' && (
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setSelectedBrandId('all');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="rounded-xl border border-sky-200 bg-white px-3.5 py-2 text-xs font-bold text-[#0891b2] hover:border-[#0891b2] transition-colors min-h-[38px]"
                >
                  عرض كل شركات القسم
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeCategoryBrandAds.map((brandAd) => {
                const isBrandActive = selectedBrandId === brandAd.brandId;
                const voiceKey = `cat-brand-${brandAd.id}`;
                const isPlaying =
                  voiceState.activeAdId === voiceKey && voiceState.status === 'playing';
                const isLoading =
                  voiceState.activeAdId === voiceKey && voiceState.status === 'loading';

                return (
                  <article
                    key={brandAd.id}
                    className={`group rounded-2xl border overflow-hidden flex flex-col justify-between bg-white transition-all duration-300 ${
                      isBrandActive
                        ? 'border-[#0891b2] ring-2 ring-[#0891b2]/25 hm-shadow-card-hover'
                        : 'border-sky-100/90 hm-shadow-card hover:-translate-y-1 hover:border-sky-300'
                    }`}
                  >
                    <div>
                      <div className="relative aspect-[16/10] w-full overflow-hidden bg-sky-50">
                        <img
                          src={brandAd.image}
                          alt={brandAd.companyName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0f2f4f]/80 to-transparent" />
                        <span className="pointer-events-none absolute bottom-2.5 right-3 text-[11px] font-extrabold text-amber-200">
                          {brandAd.sponsorTag}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            void toggleAdVoicePlayback({
                              adId: voiceKey,
                              audioSrc: '/assets/audio/branch-promo-ar.mp3',
                              title: brandAd.companyName,
                              description: brandAd.headline,
                              script: brandAd.voiceScript,
                            });
                          }}
                          aria-label={isPlaying ? `إيقاف صوت إعلان ${brandAd.companyName}` : `استمع لإعلان ${brandAd.companyName}`}
                          className={`absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-bold backdrop-blur-md transition-all shadow-sm ${
                            isPlaying
                              ? 'bg-[#10b981] text-white'
                              : 'bg-[#0f2f4f]/75 text-amber-100 hover:bg-[#0891b2] hover:text-white'
                          }`}
                        >
                          {isLoading ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : isPlaying ? (
                            <Square className="w-3 h-3 fill-current" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                          <span>{isLoading ? 'جاري...' : isPlaying ? 'إيقاف' : 'صوت'}</span>
                        </button>
                      </div>

                      <div className="p-4 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-extrabold text-[#0891b2] truncate">
                            {brandAd.companyName}
                          </span>
                          <span className="font-mono font-bold text-[#10b981] shrink-0">
                            {brandAd.promoCode}
                          </span>
                        </div>
                        <h4 className="font-display text-sm font-extrabold text-[#0f2f4f] leading-snug line-clamp-2">
                          {brandAd.headline}
                        </h4>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-2">
                          {brandAd.offerText}
                        </p>
                      </div>
                    </div>

                    <div className="px-4 pb-3.5 pt-2 border-t border-sky-50">
                      <button
                        type="button"
                        onClick={() => {
                          playHapticFeedback('tap');
                          setSelectedBrandId((prev) =>
                            prev === brandAd.brandId ? 'all' : brandAd.brandId
                          );
                          setVisibleCount(PAGE_SIZE);
                        }}
                        className={`w-full rounded-xl py-2 text-xs font-bold transition-all min-h-[38px] ${
                          isBrandActive
                            ? 'bg-[#0891b2] text-white'
                            : 'bg-[#ecfeff] border border-sky-200 text-[#0f2f4f] hover:bg-[#0f2f4f] hover:text-white hover:border-transparent'
                        }`}
                      >
                        {isBrandActive ? 'عرض كل منتجات القسم' : 'عرض منتجات هذه الشركة'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {/* Brands Directory stays above products only when browsing all */}
        {!isFocusedAllergyMode && brandsDirectoryBlock}

        {/* Medical Guidance, Packaging Check & Scanner Callout Banner */}
        <div className="rounded-2xl border border-amber-300 bg-gradient-to-l from-amber-50 via-[#f8fafc] to-[#ecfeff] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs font-bold text-amber-950">
          <div className="space-y-1.5">
            <div className="flex items-start sm:items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-[#0891b2] shrink-0 mt-0.5 sm:mt-0" />
              <span>
                النتيجة دي إرشاد بس، اقري العبوة واسألي دكتور · أي منتج مكتوب «خالي من المكسرات مثلاً» لازم تتأكدي من العبوة بنفسك.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[#0f2f4f]">
              <span className="inline-flex items-center gap-1.5 font-extrabold">
                <ScanBarcode className="w-4 h-4 text-[#10b981] shrink-0" />
                <span>لو مش متأكد من المنتج افحص بالاسكنر قبل الشراء أو الاستخدام.</span>
              </span>
              <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                آخر تحديث للبيانات: {PRODUCT_DATA_LAST_UPDATED}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onNavigate('scanner');
            }}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#0f2f4f] to-[#10b981] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:-translate-y-0.5 active:scale-[0.97] transition-all min-h-[40px] whitespace-nowrap shrink-0 self-start lg:self-auto"
          >
            <ScanBarcode className="w-4 h-4" />
            <span>افحص بالاسكنر الآن</span>
          </button>
        </div>

        {/* Product Grid */}
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-lg font-extrabold text-[#0f2f4f] dark:text-slate-100">
              {t.home.productsHeading}
              <span className="ms-2 text-sm font-normal text-slate-500 tabular-nums">
                ({displayedProducts.length} / {filteredProducts.length})
              </span>
            </h3>
            {(selectedBrandId !== 'all' || selectedCategory !== 'all' || shelfFilter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setSelectedBrandId('all');
                  setSelectedCategory('all');
                  setShelfFilter('all');
                  setVisibleCount(PAGE_SIZE);
                }}
                className="text-xs font-bold text-[#0891b2] hover:underline"
              >
                {t.common.viewAll}
              </button>
            )}
          </div>

          {/* Shelf-Life Expiry Alert Banner & Filter Strip */}
          {shelfCounts.all > 0 && (
            <div
              className={`rounded-2xl border p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                shelfCounts.expired > 0
                  ? 'border-rose-300 dark:border-rose-500/45 bg-gradient-to-l from-rose-50 via-white to-amber-50/60 dark:from-rose-950/35 dark:via-[#101b33] dark:to-amber-950/25'
                  : shelfCounts.soon > 0
                    ? 'border-amber-300 dark:border-amber-500/45 bg-gradient-to-l from-amber-50 via-white to-[#f0fdfa] dark:from-amber-950/35 dark:via-[#101b33] dark:to-[#0f243a]'
                    : 'border-emerald-200 dark:border-emerald-700/50 bg-gradient-to-l from-emerald-50 via-white to-[#f0fdfa] dark:from-emerald-950/30 dark:via-[#101b33] dark:to-[#0f243a]'
              }`}
            >
              <div className="flex items-start sm:items-center gap-2.5 text-xs font-bold text-[#0f2f4f] dark:text-slate-100">
                {shelfCounts.expired > 0 ? (
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5 sm:mt-0" />
                ) : shelfCounts.soon > 0 ? (
                  <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 sm:mt-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
                )}
                <div className="leading-relaxed">
                  {shelfCounts.expired > 0 ? (
                    <span>
                      {isAr
                        ? `تنبيه صلاحية: يوجد ${shelfCounts.expired} منتج منتهي الصلاحية و${shelfCounts.soon} قارب على الانتهاء (خلال 30 يوم).`
                        : `Shelf-life alert: ${shelfCounts.expired} expired and ${shelfCounts.soon} expiring within 30 days.`}
                    </span>
                  ) : shelfCounts.soon > 0 ? (
                    <span>
                      {isAr
                        ? `متابعة الصلاحية: ${shelfCounts.soon} منتج قارب على الانتهاء (خلال 30 يوم) — راجع تاريخ العبوة.`
                        : `Shelf-life tracker: ${shelfCounts.soon} catalog item${shelfCounts.soon === 1 ? '' : 's'} expiring within 30 days.`}
                    </span>
                  ) : (
                    <span>
                      {isAr
                        ? 'كل المنتجات المعروضة حالياً بصلاحية سارية.'
                        : 'All displayed catalog items are within fresh shelf life.'}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {(
                  [
                    {
                      key: 'all' as const,
                      label: isAr ? 'الكل' : 'All',
                      count: shelfCounts.all,
                      activeCls: 'bg-[#0f2f4f] text-white border-[#0f2f4f] dark:bg-cyan-600 dark:border-cyan-500',
                      idleCls: 'bg-white dark:bg-[#0b1326] text-slate-700 dark:text-slate-200 border-sky-200 dark:border-slate-600 hover:border-[#0891b2]',
                    },
                    {
                      key: 'soon' as const,
                      label: isAr ? 'قارب على الانتهاء' : 'Expiring Soon',
                      count: shelfCounts.soon,
                      activeCls: 'bg-amber-600 text-white border-amber-600',
                      idleCls: 'bg-amber-50/80 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200 border-amber-300/80 dark:border-amber-600/50 hover:bg-amber-100',
                    },
                    {
                      key: 'expired' as const,
                      label: isAr ? 'منتهي' : 'Expired',
                      count: shelfCounts.expired,
                      activeCls: 'bg-rose-600 text-white border-rose-600',
                      idleCls: 'bg-rose-50/80 dark:bg-rose-950/35 text-rose-800 dark:text-rose-200 border-rose-300/80 dark:border-rose-600/50 hover:bg-rose-100',
                    },
                    {
                      key: 'fresh' as const,
                      label: isAr ? 'ساري' : 'Fresh',
                      count: shelfCounts.fresh,
                      activeCls: 'bg-emerald-600 text-white border-emerald-600',
                      idleCls: 'bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200 border-emerald-300/80 dark:border-emerald-600/50 hover:bg-emerald-100',
                    },
                  ] as const
                ).map((item) => {
                  const active = shelfFilter === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        setShelfFilter(item.key);
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold transition-all min-h-[34px] whitespace-nowrap ${
                        active ? item.activeCls : item.idleCls
                      }`}
                    >
                      <span>{item.label}</span>
                      <span className="font-mono tabular-nums opacity-85">({item.count})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-sky-200/80 dark:border-slate-700 bg-gradient-to-br from-[#ecfeff] via-white to-[#ECFDF5] dark:from-[#0f243a] dark:via-[#101b33] dark:to-[#0f243a] p-10 text-center space-y-3 hm-shadow-card">
              <p className="text-sm font-bold text-[#0f2f4f] dark:text-slate-100">
                {t.home.noProductsFound}
              </p>
              <button
                type="button"
                onClick={() => {
                  playHapticFeedback('tap');
                  setSearchQuery('');
                  setSelectedBrandId('all');
                  setSelectedCategory('all');
                  setShelfFilter('all');
                  setVisibleCount(PAGE_SIZE);
                }}
                className="rounded-xl bg-gradient-to-l from-[#0891b2] to-[#0d9488] px-5 py-2.5 text-xs font-bold text-white shadow-sm hover:from-[#0e7490] hover:to-[#0891b2] active:scale-[0.97] transition-all"
              >
                {t.common.viewAll}
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {displayedProducts.map((product, idx) => {
                const safety = getProductSafety(product);
                const shelf =
                  shelfLifeMap.get(product.id) ||
                  getProductShelfLifeInfo({
                    idOrBarcode: product.barcode || product.id,
                    name: product.name,
                    category: product.category,
                    productionDate: product.productionDate,
                    expiryDate: product.expiryDate,
                  });
                const updatedDate = product.lastUpdated || PRODUCT_DATA_LAST_UPDATED;
                const matchedReviews = reviews.filter(
                  (r) =>
                    r.productName.trim().toLowerCase() === product.name.trim().toLowerCase() ||
                    r.productName.includes(product.name)
                );
                const avgRating =
                  matchedReviews.length > 0
                    ? (
                        matchedReviews.reduce((sum, r) => sum + r.rating, 0) / matchedReviews.length
                      ).toFixed(1)
                    : null;
                return (
                  <article
                    key={product.id}
                    className={`group rounded-2xl border bg-white dark:bg-[#101b33] overflow-hidden flex flex-col justify-between hm-shadow-card transition-all duration-300 hover:-translate-y-1.5 hover:hm-shadow-card-hover ${
                      shelf.status === 'expired'
                        ? 'border-rose-300 dark:border-rose-500/60 hover:border-rose-400'
                        : shelf.status === 'soon'
                          ? 'border-amber-300 dark:border-amber-500/55 hover:border-amber-400'
                          : 'border-sky-100/90 dark:border-slate-700/60 hover:border-sky-300 dark:hover:border-amber-400/50'
                    }`}
                  >
                    <div>
                      <div className="relative">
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
                        <div className="pointer-events-none absolute top-2.5 start-2.5 z-10">
                          <ShelfLifeOverlayBadge shelf={shelf} isAr={isAr} />
                        </div>
                      </div>

                      <div className="p-5 space-y-2.5">
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {product.brandName}
                          {product.isEgyptian ? (isAr ? ' · صنع في مصر' : ' · Made in Egypt') : ''} · {product.unit}
                        </div>
                        <h4 className="font-display text-lg font-extrabold text-[#0f2f4f] dark:text-slate-100 leading-snug">
                          {product.name}
                        </h4>

                        {safety.status === 'red' ? (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-700">
                            <ShieldAlert className="w-4 h-4 shrink-0" />
                            <span>
                              {t.common.danger} —{' '}
                              {safety.hits
                                .map((a) => translateAllergyLabel(a, language, formatAllergyLabel(a)))
                                .join(' · ')}
                            </span>
                          </div>
                        ) : safety.status === 'orange' ? (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700">
                            <AlertTriangle className="w-4 h-4 shrink-0" />
                            <span>
                              {t.common.warning} —{' '}
                              {safety.hits
                                .map((a) => translateAllergyLabel(a, language, formatAllergyLabel(a)))
                                .join(' · ')}
                            </span>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700">
                            <ShieldCheck className="w-4 h-4 shrink-0" />
                            <span>{t.common.safe} · {activeProfile.name}</span>
                          </div>
                        )}

                        <p className="text-xs text-slate-600 leading-relaxed">
                          {product.benefits[0]}
                        </p>

                        <div className="pt-1 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 border-t border-sky-50">
                          <span>{isAr ? `تأكدي من العبوة بنفسك · ${updatedDate}` : `Verify pack label · ${updatedDate}`}</span>
                          <div className="flex items-center gap-2.5 shrink-0">
                            {onAddReview && (
                              <button
                                type="button"
                                onClick={() => {
                                  playHapticFeedback('tap');
                                  setReviewProduct(product);
                                }}
                                className="inline-flex items-center gap-1 font-bold text-[#0f2f4f] hover:text-[#0891b2] transition-colors active:scale-[0.96]"
                              >
                                <Star className="w-3 h-3 text-[#0d9488] fill-[#0d9488]" />
                                <span className="tabular-nums">
                                  {avgRating
                                    ? `${avgRating} (${matchedReviews.length}) · ${t.home.reviewsBtn}`
                                    : t.home.reviewsBtn}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                playHapticFeedback('tap');
                                setReportProduct(product);
                              }}
                              className="inline-flex items-center gap-1 font-bold text-rose-700 hover:text-rose-900 hover:underline shrink-0"
                            >
                              <Flag className="w-3 h-3" />
                              <span>{isAr ? 'بلّغ عن غلط' : 'Report'}</span>
                            </button>
                          </div>
                        </div>

                        <ShelfLifeTrackerBox shelf={shelf} isAr={isAr} compact />
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-3 flex items-center justify-between gap-3 border-t border-sky-100/80 dark:border-slate-700/60 bg-gradient-to-l from-[#e6f9f8] via-[#f8fcff] to-[#ecfdf9] dark:from-[#0C262F] dark:via-[#101b33] dark:to-[#0A2624]">
                      <span className="text-xs font-bold text-[#0f2f4f] dark:text-slate-300 truncate">
                        {product.unit}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            playHapticFeedback('tap');
                            onQuickScanProduct(product);
                          }}
                          className="rounded-xl border border-sky-200 dark:border-slate-600/70 bg-white dark:bg-[#142645] px-3 py-2 text-xs font-bold text-[#0f2f4f] dark:text-slate-100 hover:border-sky-400 hover:bg-[#ecfeff] dark:hover:bg-[#113540] active:scale-[0.97] transition-all min-h-[40px]"
                        >
                          {t.common.scanNow}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            playHapticFeedback(safety.status === 'red' ? 'alert' : 'success');
                            onAddToCart(product);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0891b2] via-[#0ea5e9] to-[#38bdf8] px-4 py-2 text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(8,145,178,0.42)] hover:from-[#0e7490] hover:to-[#0891b2] active:scale-[0.96] transition-all min-h-[40px] whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{t.common.addToCart}</span>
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
                    className="rounded-xl border border-[#0891b2]/60 bg-gradient-to-l from-white to-[#ecfeff] px-7 py-3 text-sm font-bold text-[#0891b2] hm-shadow-card hover:from-[#0891b2] hover:to-[#0d9488] hover:text-white active:scale-[0.97] transition-all min-h-[44px]"
                  >
                    {t.common.viewAll} ({filteredProducts.length - displayedProducts.length})
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>
  );

  const seasonalSectionsBlock = (
    <>
      {ramadanSectionEnabled && (
        <SeasonalOffersSection
          seasonType="ramadan"
          offers={seasonalOffers}
          activeProfile={activeProfile}
          onAddToCart={onAddToCart}
          onQuickScanProduct={onQuickScanProduct}
          onOpenAdmin={() => onNavigate('admin')}
        />
      )}
      {newYearSectionEnabled && (
        <SeasonalOffersSection
          seasonType="new_year"
          offers={seasonalOffers}
          activeProfile={activeProfile}
          onAddToCart={onAddToCart}
          onQuickScanProduct={onQuickScanProduct}
          onOpenAdmin={() => onNavigate('admin')}
        />
      )}
    </>
  );

  const videoAdsSection =
    videoAds.length > 0 ? (
      <VideoAdsShowcaseSection
        videoAds={videoAds}
        activeProfile={activeProfile}
        onSelectBrand={handleBrandAdClick}
      />
    ) : null;

  return (
    <div className="space-y-10 pb-16">
      {isFocusedAllergyMode ? (
        <>
          {protectionStatsSection}
          {profileStripSection}
          {videoAdsSection}
          {seasonalSectionsBlock}
          {catalogSection}
          {allergyCategoriesSection}
          {promotionalSection}
          {partnerAdsSection}
          <section aria-label="دليل الشركات المعتمدة" className="space-y-4">
            <h3 className="font-display text-xl font-extrabold text-[#0f2f4f] dark:text-slate-100">
              دليل الشركات المصرية والعالمية المعتمدة
            </h3>
            {brandsDirectoryBlock}
          </section>
        </>
      ) : (
        <>
          {protectionStatsSection}
          {promotionalSection}
          {videoAdsSection}
          {profileStripSection}
          {seasonalSectionsBlock}
          {partnerAdsSection}
          {allergyCategoriesSection}
          {catalogSection}
        </>
      )}

      {/* Direct Hotline 15260 Strip */}
      <section className="relative overflow-hidden rounded-3xl bg-[#072B34] text-white p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 hm-shadow-hero">
        {/* Warm Healthy Egyptian Feast Background (cover + center) */}
        <div
          className="pointer-events-none absolute inset-0 bg-[url('/src/assets/images/eg_healthy_feast_banner_1796568507279.jpg')] bg-cover bg-center transition-transform duration-700"
          aria-hidden="true"
        />
        {/* RTL Dark Overlay Scrim for High White-Text Contrast */}
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-l from-[#091124]/92 via-[#101e3b]/78 to-[#101e3b]/40"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#091124]/55 via-transparent to-[#091124]/30"
          aria-hidden="true"
        />

        <div className="relative z-10 space-y-1.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
          <p className="text-xs font-extrabold text-amber-300">
            {t.hero.branchesStat} · 15260
          </p>
          <h3 className="font-display text-xl md:text-2xl font-extrabold text-white">
            {t.delivery.title}
          </h3>
          <p className="text-sm text-sky-50/95">
            {t.delivery.subtitle}
          </p>
        </div>

        <div className="relative z-10 flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onNavigate('delivery');
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#0891b2] via-[#0ea5e9] to-[#38bdf8] px-5 py-3 text-sm font-bold text-white shadow-[0_10px_24px_-8px_rgba(8,145,178,0.55)] hover:-translate-y-0.5 active:scale-[0.97] transition-all min-h-[44px] whitespace-nowrap"
          >
            <Truck className="w-4 h-4" />
            <span>{t.nav.delivery}</span>
          </button>
          <a
            href="tel:15260"
            onClick={() => playHapticFeedback('tap')}
            className="inline-flex items-center gap-2 rounded-xl bg-white/15 backdrop-blur-sm border border-white/25 px-5 py-3 text-sm font-bold text-white hover:-translate-y-0.5 hover:bg-white/25 active:scale-[0.97] transition-all min-h-[44px] font-mono tabular-nums whitespace-nowrap"
          >
            <Phone className="w-4 h-4" />
            <span>{t.common.call15260}</span>
          </a>
          <button
            type="button"
            onClick={() => {
              playHapticFeedback('tap');
              onNavigate('branches');
            }}
            className="rounded-xl bg-white/15 backdrop-blur-sm border border-white/25 px-5 py-3 text-sm font-semibold text-white hover:-translate-y-0.5 hover:bg-white/25 active:scale-[0.97] transition-all min-h-[44px] whitespace-nowrap"
          >
            {t.common.branchCountLabel}
          </button>
        </div>
      </section>

      <AnimatePresence>
        {emergencyModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f2f4f]/55 backdrop-blur-xs p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label="بطاقة الطوارئ الطبية بالباركود"
            onClick={() => setEmergencyModalOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl bg-white rounded-3xl hm-shadow-hero relative my-auto max-h-[92vh] overflow-y-auto p-4 sm:p-6 space-y-4 border border-sky-200/70"
            >
              <div className="flex items-center justify-between gap-4 border-b border-sky-100 pb-3">
                <span className="font-display text-sm font-extrabold text-[#0f2f4f]">
                  بطاقة الطوارئ الرقمية · {activeProfile.name}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setEmergencyModalOpen(false);
                  }}
                  aria-label="إغلاق بطاقة الطوارئ"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-200 text-[#0f2f4f] hover:bg-[#ecfeff] active:scale-[0.95]"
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
                onUpdateEmergencyPhone={onUpdateEmergencyPhone}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {previewProduct && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f2f4f]/60 backdrop-blur-xs p-4 overflow-y-auto"
            role="dialog"
            aria-modal="true"
            aria-label={`معاينة ${previewProduct.name}`}
            onClick={() => setPreviewProduct(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="w-full max-w-xl bg-white rounded-3xl hm-shadow-hero relative my-auto max-h-[92vh] overflow-y-auto overflow-hidden border border-sky-200/70"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-4 border-b border-sky-100 bg-gradient-to-l from-[#e6f9f8] to-white px-5 py-3.5">
                <span className="font-display text-sm font-extrabold text-[#0f2f4f] truncate">
                  {previewProduct.brandName}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setPreviewProduct(null);
                  }}
                  aria-label="إغلاق معاينة المنتج"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-200 text-[#0f2f4f] hover:bg-[#ecfeff] active:scale-[0.95] shrink-0"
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
                    <p className="text-xs text-slate-500">
                      {previewProduct.isEgyptian ? 'منتج مصري · ' : ''}
                      {previewProduct.unit} · باركود{' '}
                      <span dir="ltr" className="font-mono tabular-nums">
                        {previewProduct.barcode}
                      </span>
                    </p>
                    <h3 className="font-display text-xl font-extrabold text-[#0f2f4f] mt-1">
                      {previewProduct.name}
                    </h3>
                  </div>
                </div>

                {previewProduct.ingredients.length > 0 && (
                  <div className="border-t border-sky-100 pt-3 space-y-1">
                    <p className="text-xs font-bold text-[#0f2f4f]">{t.wellness.ingredientsLabel}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {previewProduct.ingredients.join(' · ')}
                    </p>
                  </div>
                )}

                {previewProduct.benefits.length > 0 && (
                  <div className="border-t border-sky-100 pt-3 space-y-1">
                    <p className="text-xs font-bold text-[#0f2f4f]">{isAr ? 'المزايا والفوائد' : 'Benefits & Highlights'}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {previewProduct.benefits.join(' · ')}
                    </p>
                  </div>
                )}

                <ShelfLifeTrackerBox
                  shelf={getProductShelfLifeInfo({
                    idOrBarcode: previewProduct.barcode || previewProduct.id,
                    name: previewProduct.name,
                    category: previewProduct.category,
                    productionDate: previewProduct.productionDate,
                    expiryDate: previewProduct.expiryDate,
                  })}
                  isAr={isAr}
                  titleAr="متابعة الصلاحية وتواريخ الإنتاج والانتهاء"
                  titleEn="Shelf-Life & MFG/EXP Tracking"
                />

                <div className="rounded-2xl border border-amber-300 dark:border-amber-600/50 bg-amber-50/85 dark:bg-amber-950/35 px-3.5 py-2.5 text-[11px] font-bold text-amber-950 dark:text-amber-100 leading-relaxed space-y-1">
                  <p>
                    {isAr
                      ? 'النتيجة دي إرشاد بس، اقري العبوة واسألي دكتور · لازم تتأكدي من العبوة بنفسك قبل الاستخدام · آخر تحديث:'
                      : 'Guidance only — always inspect product packaging & consult your physician · Last updated:'}{' '}
                    <span className="text-[#0f2f4f] dark:text-white">{previewProduct.lastUpdated || PRODUCT_DATA_LAST_UPDATED}</span>
                  </p>
                </div>

                <div className="border-t border-sky-100 pt-4 flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {onAddReview && (
                      <button
                        type="button"
                        onClick={() => {
                          playHapticFeedback('tap');
                          const target = previewProduct;
                          setPreviewProduct(null);
                          setReviewProduct(target);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-[#0f2f4f] hover:border-[#0891b2] hover:bg-[#ecfeff] active:scale-[0.97] transition-all min-h-[42px] whitespace-nowrap"
                      >
                        <Star className="w-3.5 h-3.5 text-[#0d9488] fill-[#0d9488]" />
                        <span>{t.home.reviewsBtn}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        const target = previewProduct;
                        setPreviewProduct(null);
                        setReportProduct(target);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800 hover:bg-rose-600 hover:text-white transition-colors min-h-[42px] whitespace-nowrap"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{isAr ? 'بلّغ عن غلط' : 'Report Issue'}</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('tap');
                        const target = previewProduct;
                        setPreviewProduct(null);
                        onQuickScanProduct(target);
                      }}
                      className="rounded-xl border border-sky-200 bg-[#ecfeff] px-4 py-2.5 text-xs font-bold text-[#0f2f4f] hover:border-sky-400 active:scale-[0.97] transition-all min-h-[42px] whitespace-nowrap"
                    >
                      {t.common.scanNow}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playHapticFeedback('success');
                        onAddToCart(previewProduct);
                        setPreviewProduct(null);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#0891b2] to-[#0d9488] px-5 py-2.5 text-xs font-bold text-white shadow-[0_8px_18px_-6px_rgba(8,145,178,0.42)] hover:from-[#0e7490] hover:to-[#0891b2] active:scale-[0.97] transition-all min-h-[42px] whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{t.common.addToCart}</span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <ReportErrorModal
        open={Boolean(reportProduct)}
        itemName={reportProduct?.name || ''}
        barcode={reportProduct?.barcode}
        onClose={() => setReportProduct(null)}
      />

      {onAddReview && (
        <ProductReviewModal
          open={Boolean(reviewProduct)}
          product={reviewProduct}
          activeProfile={activeProfile}
          existingReviews={reviews}
          onClose={() => setReviewProduct(null)}
          onSubmitReview={onAddReview}
        />
      )}
    </div>
  );
}
