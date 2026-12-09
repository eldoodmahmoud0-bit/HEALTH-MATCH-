import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Loader2,
  ShieldCheck,
  Square,
  Volume2,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { HERO_BANNERS } from '../data/catalog';
import type {
  AppTab,
  FamilyProfile,
  SeasonalBannerSlide,
} from '../types/healthMatch';
import {
  buildAdVoiceScript,
  clearAdVoiceError,
  playBrowserSpeechFallback,
  toggleAdVoicePlayback,
  useAdVoicePlayer,
} from '../utils/adVoicePlayer';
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

function LiveEqualizerBars() {
  return (
    <span className="inline-flex items-end gap-0.5 h-3.5" aria-hidden="true">
      <span className="w-0.5 h-3.5 rounded-full bg-current hm-eq-bar" />
      <span className="w-0.5 h-2.5 rounded-full bg-current hm-eq-bar hm-eq-bar-delay-1" />
      <span className="w-0.5 h-3.5 rounded-full bg-current hm-eq-bar hm-eq-bar-delay-2" />
      <span className="w-0.5 h-2 rounded-full bg-current hm-eq-bar hm-eq-bar-delay-3" />
    </span>
  );
}

export function PromotionalBanner({
  fallbackSlides = HERO_BANNERS,
  refreshKey = 0,
  activeProfile,
  onSelectBrand,
  onNavigate,
}: PromotionalBannerProps) {
  const { t, isRtl } = useI18n();
  const isAr = isRtl && t.common.close === 'إغلاق';
  const [slides, setSlides] = useState<SeasonalBannerSlide[]>(fallbackSlides);
  const [loading, setLoading] = useState(true);
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [autoVoiceOnSlide, setAutoVoiceOnSlide] = useState(false);

  const voiceState = useAdVoicePlayer();
  const prevSlideIdRef = useRef<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const PROMO_CACHE_KEY = 'health_match_promotions_cache_v1';

    const readCachedPromotions = (): SeasonalBannerSlide[] | null => {
      try {
        const raw = window.localStorage.getItem(PROMO_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as SeasonalBannerSlide[];
        return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
      } catch {
        return null;
      }
    };

    const cached = readCachedPromotions();
    if (cached) {
      setSlides(cached);
    }

    const loadPromotions = async () => {
      try {
        const res = await fetch('/api/promotions', {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error('Failed to load promotions');
        const data = (await res.json()) as {
          promotions?: SeasonalBannerSlide[];
          offline?: boolean;
        };
        if (active && Array.isArray(data.promotions) && data.promotions.length > 0) {
          setSlides(data.promotions);
          setActiveIdx(0);
          try {
            window.localStorage.setItem(PROMO_CACHE_KEY, JSON.stringify(data.promotions));
          } catch {
            // Ignore storage quota errors
          }
        } else if (active && data.offline) {
          setSlides(cached || fallbackSlides);
        }
      } catch (err) {
        if (active && (err as Error).name !== 'AbortError') {
          setSlides(readCachedPromotions() || fallbackSlides);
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

  const safeIdx = slides.length > 0 ? activeIdx % slides.length : 0;
  const currentSlide = slides[safeIdx];
  const heroAdVoiceKey = currentSlide ? `hero-${currentSlide.id}` : '';
  const isHeroPlaying =
    Boolean(currentSlide) &&
    voiceState.activeAdId === heroAdVoiceKey &&
    voiceState.status === 'playing';
  const isHeroLoading =
    Boolean(currentSlide) &&
    voiceState.activeAdId === heroAdVoiceKey &&
    voiceState.status === 'loading';

  useEffect(() => {
    if (isPaused || slides.length <= 1 || isHeroPlaying || isHeroLoading) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isPaused, slides.length, isHeroPlaying, isHeroLoading]);

  useEffect(() => {
    if (!currentSlide) return;
    if (!autoVoiceOnSlide) {
      prevSlideIdRef.current = currentSlide.id;
      return;
    }
    if (prevSlideIdRef.current !== currentSlide.id) {
      prevSlideIdRef.current = currentSlide.id;
      const script = buildAdVoiceScript({
        sponsor: currentSlide.sponsorLabel,
        headline: currentSlide.headline,
        promoCode: currentSlide.promoCode,
        discountPercent: currentSlide.discountPercent,
        voiceScript: currentSlide.voiceScript,
      });
      void toggleAdVoicePlayback({
        adId: `hero-${currentSlide.id}`,
        script,
        voiceName: 'Kore',
      });
    }
  }, [autoVoiceOnSlide, currentSlide]);

  if (slides.length === 0 || !currentSlide) return null;

  const isSafeForProfile =
    activeProfile.allergies.length > 0 &&
    activeProfile.allergies.every((a) => currentSlide.safeForAllergies.includes(a));

  const currentScript = buildAdVoiceScript({
    sponsor: currentSlide.sponsorLabel,
    headline: currentSlide.headline,
    promoCode: currentSlide.promoCode,
    discountPercent: currentSlide.discountPercent,
    voiceScript: currentSlide.voiceScript,
  });

  const handleToggleHeroVoice = () => {
    playHapticFeedback('tap');
    void toggleAdVoicePlayback({
      adId: heroAdVoiceKey,
      script: currentScript,
      voiceName: 'Kore',
    });
  };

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
      className="relative overflow-hidden rounded-3xl bg-[#0B3D4B] border border-orange-200/70 hm-shadow-hero"
    >
      <div className="relative min-h-[400px] md:min-h-[460px] w-full">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentSlide.id}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0"
          >
            <img
              src={isSafeImageSrc(currentSlide.image)}
              alt={currentSlide.alt}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover hm-live-photo-a"
            />
            <div
              className="absolute inset-0 bg-gradient-to-l from-[#093642]/92 via-[#0F4C5C]/72 to-[#FF5E1A]/28"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_15%_85%,rgba(255,148,54,0.28),transparent_48%),radial-gradient(circle_at_85%_15%,rgba(16,185,129,0.22),transparent_44%)]"
              aria-hidden="true"
            />
          </motion.div>
        </AnimatePresence>

        <div className="relative z-10 flex min-h-[400px] md:min-h-[460px] flex-col justify-between p-6 md:p-12 text-white">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${currentSlide.id}-copy`}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-2xl space-y-4 pt-1"
            >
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
                    <span className="text-teal-200 font-normal">{t.common.loading}</span>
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
                  <span>
                    {isAr
                      ? `خيارات هذا العرض آمنة لملف حساسية ${activeProfile.name}`
                      : `${t.common.safe} — ${activeProfile.name}`}
                  </span>
                </div>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="flex flex-col gap-4 pt-6">
            {voiceState.error && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300/40 bg-[#093642]/90 px-3.5 py-2 text-xs text-amber-100 backdrop-blur-md">
                <span>{voiceState.error}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      clearAdVoiceError();
                      playBrowserSpeechFallback(heroAdVoiceKey, currentScript);
                    }}
                    className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-[#093642] hover:bg-amber-300"
                  >
                    {isAr ? 'تشغيل بصوت الجهاز' : 'Play with Device Voice'}
                  </button>
                  <button
                    type="button"
                    onClick={clearAdVoiceError}
                    className="text-white/75 hover:text-white underline text-[11px]"
                  >
                    {t.common.close}
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={handlePrimaryAction}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#FF5E1A] via-[#FF7715] to-[#FF9800] px-6 py-3.5 text-sm font-bold text-white shadow-[0_12px_26px_-8px_rgba(255,94,26,0.55)] hover:-translate-y-0.5 hover:shadow-[0_16px_32px_-8px_rgba(255,94,26,0.65)] active:scale-[0.97] transition-all whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  <span>{currentSlide.ctaLabel}</span>
                  {isRtl ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={handleToggleHeroVoice}
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-xs sm:text-sm font-bold backdrop-blur-md transition-all whitespace-nowrap shrink-0 min-h-[44px] active:scale-[0.97] ${
                    isHeroPlaying
                      ? 'border-emerald-300 bg-emerald-500/30 text-white shadow-[0_8px_20px_-6px_rgba(16,185,129,0.5)]'
                      : 'border-amber-200/50 bg-white/15 text-amber-100 hover:bg-white/25'
                  }`}
                >
                  {isHeroLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
                      <span>{t.common.loading}</span>
                    </>
                  ) : isHeroPlaying ? (
                    <>
                      <LiveEqualizerBars />
                      <span>{isAr ? 'إيقاف صوت الإعلان' : 'Stop Ad Audio'}</span>
                      <Square className="w-3.5 h-3.5 fill-current" />
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-4 h-4 text-amber-300" />
                      <span>{isAr ? 'اسمع الإعلان بالصوت' : 'Listen to Ad'}</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyCode(currentSlide.id, currentSlide.promoCode)}
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-200/45 bg-white/15 backdrop-blur-md px-4 py-3 text-xs sm:text-sm font-mono font-bold text-white shadow-[0_8px_20px_-8px_rgba(0,0,0,0.3)] hover:bg-white/25 active:scale-[0.97] transition-all whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  {copiedId === currentSlide.id ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-300" />
                      <span>{t.common.copied} {currentSlide.promoCode}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-amber-300" />
                      <span>{isAr ? `كود الخصم: ${currentSlide.promoCode}` : `Code: ${currentSlide.promoCode}`}</span>
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    const next = !autoVoiceOnSlide;
                    setAutoVoiceOnSlide(next);
                    if (next && !isHeroPlaying && !isHeroLoading) {
                      void toggleAdVoicePlayback({
                        adId: heroAdVoiceKey,
                        script: currentScript,
                        voiceName: 'Kore',
                      });
                    }
                  }}
                  aria-pressed={autoVoiceOnSlide}
                  className={`hidden sm:inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold backdrop-blur-md transition-all min-h-[44px] ${
                    autoVoiceOnSlide
                      ? 'bg-emerald-500/30 border border-emerald-300/60 text-white'
                      : 'bg-white/15 border border-white/20 text-white/85 hover:bg-white/25'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>
                    {autoVoiceOnSlide
                      ? isAr
                        ? 'صوت الشرائح: مفعل'
                        : 'Auto Voice: ON'
                      : isAr
                        ? 'صوت تلقائي'
                        : 'Auto Voice'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setActiveIdx((prev) => (prev - 1 + slides.length) % slides.length);
                  }}
                  aria-label={t.common.back}
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20 text-white backdrop-blur-md hover:bg-white/30 active:scale-[0.95] transition-all"
                >
                  {isRtl ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playHapticFeedback('tap');
                    setActiveIdx((prev) => (prev + 1) % slides.length);
                  }}
                  aria-label={t.common.next}
                  className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20 text-white backdrop-blur-md hover:bg-white/30 active:scale-[0.95] transition-all"
                >
                  {isRtl ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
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
                      isSelected
                        ? 'w-11 bg-gradient-to-l from-[#FF5E1A] to-[#FFC145]'
                        : 'w-4 bg-white/40 hover:bg-white/75'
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
