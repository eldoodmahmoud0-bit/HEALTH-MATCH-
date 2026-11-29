import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  ShieldCheck,
} from 'lucide-react';
import { HERO_BANNERS } from '../data/catalog';
import type {
  AppTab,
  FamilyProfile,
  SeasonalBannerSlide,
} from '../types/healthMatch';
import { playHapticFeedback } from '../utils/haptics';

interface PromotionalBannerProps {
  fallbackSlides?: SeasonalBannerSlide[];
  refreshKey?: number;
  activeProfile: FamilyProfile;
  onSelectBrand: (brandId: string) => void;
  onNavigate: (tab: AppTab) => void;
}

function isSafeImageSrc(src: string | undefined): string {
  if (!src) return '/src/assets/images/banner_safe_pantry_1795973251599.jpg';
  const trimmed = src.trim();
  if (trimmed.startsWith('/src/assets/images/') && !trimmed.includes('..')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    // Fallback below
  }
  return '/src/assets/images/banner_safe_pantry_1795973251599.jpg';
}

export function PromotionalBanner({
  fallbackSlides = HERO_BANNERS,
  refreshKey = 0,
  activeProfile,
  onSelectBrand,
  onNavigate,
}: PromotionalBannerProps) {
  const [slides, setSlides] = useState<SeasonalBannerSlide[]>(fallbackSlides);
  const [loading, setLoading] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const loadPromotions = async () => {
      try {
        const res = await fetch('/api/promotions', {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Failed to load promotions');
        const data = (await res.json()) as { promotions?: SeasonalBannerSlide[] };
        if (active && Array.isArray(data.promotions) && data.promotions.length > 0) {
          setSlides(data.promotions);
          setActiveIdx(0);
        }
      } catch (err) {
        if (active && (err as Error).name !== 'AbortError') {
          setSlides(fallbackSlides);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadPromotions();
    return () => {
      active = false;
      controller.abort();
    };
  }, [refreshKey, fallbackSlides]);

  useEffect(() => {
    if (isPaused || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isPaused, slides.length]);

  if (slides.length === 0) return null;

  const safeIdx = activeIdx % slides.length;
  const currentSlide = slides[safeIdx];
  const isSafeForProfile =
    activeProfile.allergies.length > 0 &&
    activeProfile.allergies.every((a) => currentSlide.safeForAllergies.includes(a));

  const handleCopyCode = async (slideId: string, code: string) => {
    playHapticFeedback('success');
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(code);
      }
    } catch {
      // Fallback silently when clipboard API is restricted
    }
    setCopiedId(slideId);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === slideId ? null : prev));
    }, 2000);
  };

  const handlePrimaryAction = () => {
    if (currentSlide.targetTab === 'home') {
      onSelectBrand(currentSlide.brandId);
    } else {
      playHapticFeedback('tap');
      onNavigate(currentSlide.targetTab);
    }
  };

  return (
    <section
      aria-label="إعلانات وعروض الشركات الموسمية"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className="relative overflow-hidden rounded-3xl bg-[#0F4C5C] border border-orange-200/60 shadow-[0_18px_40px_-14px_rgba(15,76,92,0.35)]"
    >
      <div className="relative min-h-[400px] md:min-h-[460px] w-full">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSlide.id}
            initial={{ opacity: 0, scale: 1.015 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0"
          >
            <img
              src={isSafeImageSrc(currentSlide.image)}
              alt={currentSlide.alt}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
            <div
              className="absolute inset-0 bg-gradient-to-l from-[#0B3B49]/92 via-[#0F4C5C]/70 to-[#FF5E1A]/20"
              aria-hidden="true"
            />
          </motion.div>
        </AnimatePresence>

        <div className="relative z-10 flex min-h-[400px] md:min-h-[460px] flex-col justify-between p-6 md:p-12 text-white">
          <div className="max-w-2xl space-y-4 pt-1">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-bold">
              <span className="text-amber-300">{currentSlide.sponsorLabel}</span>
              <span className="text-white/50" aria-hidden="true">
                ·
              </span>
              <span className="text-teal-100">{currentSlide.seasonLabel}</span>
              {loading && (
                <>
                  <span className="text-white/50" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-teal-200 font-normal">جاري تحديث العروض...</span>
                </>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-extrabold leading-[1.2] text-balance drop-shadow-xs">
              {currentSlide.headline}
            </h1>

            <p className="text-sm md:text-base text-teal-50/95 max-w-xl leading-relaxed">
              {currentSlide.subtext}
            </p>

            {isSafeForProfile && (
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300 pt-1">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>خيارات هذا العرض آمنة لملف حساسية {activeProfile.name}</span>
              </div>
            )}
          </div>

          <div className="flex flex-col gap-5 pt-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-6 py-3.5 text-sm font-bold text-white shadow-md shadow-orange-950/25 hover:from-[#E64D0D] hover:to-[#F57C00] transition-all whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <span>{currentSlide.ctaLabel}</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyCode(currentSlide.id, currentSlide.promoCode)}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-200/40 bg-white/15 backdrop-blur-md px-4 py-3 text-xs sm:text-sm font-mono font-bold text-white hover:bg-white/25 transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  {copiedId === currentSlide.id ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-300" />
                      <span>تم نسخ {currentSlide.promoCode}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-amber-300" />
                      <span>كود الخصم: {currentSlide.promoCode}</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setActiveIdx((prev) => (prev - 1 + slides.length) % slides.length);
                  }}
                  aria-label="الإعلان السابق"
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20 text-white backdrop-blur-md hover:bg-white/30 transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setActiveIdx((prev) => (prev + 1) % slides.length);
                  }}
                  aria-label="الإعلان التالي"
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20 text-white backdrop-blur-md hover:bg-white/30 transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Slide Progress Indicators */}
            <div className="flex items-center gap-2" role="tablist" aria-label="شرائح العروض">
              {slides.map((slide, idx) => {
                const isSelected = idx === safeIdx;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-label={slide.sponsorLabel}
                    onClick={() => {
                      playHapticFeedback('tap');
                      setActiveIdx(idx);
                    }}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      isSelected ? 'w-10 bg-[#FF8A00]' : 'w-4 bg-white/40 hover:bg-white/70'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
