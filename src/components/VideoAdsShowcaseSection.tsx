import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, Film, ShieldCheck } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { FamilyProfile, VideoAd } from '../types/healthMatch';
import { notifyAdAudioActive } from '../utils/backgroundMusicPlayer';
import { playHapticFeedback } from '../utils/haptics';
import { extractYouTubeEmbedUrl } from './AdminVideoAdsSection';

interface VideoAdsShowcaseSectionProps {
  videoAds: VideoAd[];
  activeProfile: FamilyProfile;
  onSelectBrand: (brandId: string) => void;
}

export function VideoAdsShowcaseSection({
  videoAds,
  activeProfile,
  onSelectBrand,
}: VideoAdsShowcaseSectionProps) {
  const { lang, dir, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());

  const activeAds = videoAds.filter((ad) => ad.active !== false);
  if (activeAds.length === 0) return null;

  const handleVideoPlay = (playingId: string) => {
    notifyAdAudioActive(true);
    videoRefs.current.forEach((videoEl, id) => {
      if (id !== playingId && !videoEl.paused) {
        videoEl.pause();
      }
    });
  };

  const handleVideoStop = () => {
    const anyPlaying = Array.from(videoRefs.current.values()).some((v) => !v.paused && !v.ended);
    if (!anyPlaying) {
      notifyAdAudioActive(false);
    }
  };

  const handleCopyCode = async (adId: string, code: string) => {
    playHapticFeedback('success');
    try {
      await navigator.clipboard?.writeText(code);
    } catch {
      // Ignore clipboard restriction
    }
    setCopiedId(adId);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === adId ? null : prev));
    }, 2000);
  };

  return (
    <section
      dir={dir}
      aria-label={isAr ? 'فيديوهات إعلانات الشركات' : 'Sponsored Video Ads'}
      className="space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-extrabold text-[#FF5E1A]">
            <Film className="w-4 h-4" />
            <span>{isAr ? 'إعلانات فيديو حصرية من الإدارة' : 'Featured Video Campaigns'}</span>
          </div>
          <h2 className="font-display text-2xl md:text-3xl font-extrabold text-[#0F4C5C] dark:text-teal-50 mt-0.5">
            {isAr ? 'شاهد فيديوهات إعلانات الشركات' : 'Watch Partner Video Ads'}
          </h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-teal-200/80">
          {isAr
            ? 'يتم كتم موسيقى الخلفية تلقائياً أثناء تشغيل أي فيديو إعلاني.'
            : 'Background music pauses automatically while watching video ads.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {activeAds.map((ad) => {
          const ytUrl = extractYouTubeEmbedUrl(ad.videoUrl);
          const isSafe =
            activeProfile.allergies.length > 0 &&
            activeProfile.allergies.every((a) => ad.safeForAllergies.includes(a));

          return (
            <article
              key={ad.id}
              className="rounded-3xl border border-orange-200/80 dark:border-teal-800 bg-white dark:bg-[#081F26] overflow-hidden flex flex-col justify-between hm-shadow-card transition-all hover:-translate-y-1"
            >
              <div>
                <div className="relative aspect-video w-full bg-[#07242C] overflow-hidden">
                  {ytUrl ? (
                    <iframe
                      src={ytUrl}
                      title={ad.title}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : (
                    <video
                      ref={(el) => {
                        if (el) {
                          videoRefs.current.set(ad.id, el);
                        } else {
                          videoRefs.current.delete(ad.id);
                        }
                      }}
                      src={ad.videoUrl}
                      poster={ad.posterUrl}
                      controls
                      playsInline
                      preload="metadata"
                      onPlay={() => handleVideoPlay(ad.id)}
                      onPause={handleVideoStop}
                      onEnded={handleVideoStop}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>

                <div className="p-4 sm:p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-extrabold text-[#FF5E1A]">{ad.sponsorName}</span>
                    {isSafe && (
                      <span className="inline-flex items-center gap-1 font-bold text-[#059669] dark:text-emerald-300">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>{isAr ? `آمن لـ ${activeProfile.name}` : 'Safe for you'}</span>
                      </span>
                    )}
                  </div>

                  <h3 className="font-display text-base sm:text-lg font-extrabold text-[#0F4C5C] dark:text-teal-50 leading-snug">
                    {ad.title}
                  </h3>

                  {ad.description && (
                    <p className="text-xs text-slate-600 dark:text-teal-200/80 leading-relaxed line-clamp-2">
                      {ad.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="px-4 sm:px-5 pb-4 pt-3 border-t border-orange-100/80 dark:border-teal-800/70 flex flex-wrap items-center gap-2">
                {ad.brandId && ad.brandId !== 'all' && (
                  <button
                    type="button"
                    onClick={() => onSelectBrand(ad.brandId!)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-l from-[#FF5E1A] to-[#FF8A00] px-4 py-2.5 text-xs font-extrabold text-white shadow-xs hover:brightness-105 min-h-[40px]"
                  >
                    <span>{isAr ? 'تسوق منتجات الشركة' : 'Shop Brand'}</span>
                    {isRtl ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
                  </button>
                )}

                {ad.promoCode && (
                  <button
                    type="button"
                    onClick={() => void handleCopyCode(ad.id, ad.promoCode!)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-teal-200 dark:border-teal-700 bg-[#F0FDFA] dark:bg-[#0B2832] px-3.5 py-2.5 text-xs font-mono font-bold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] min-h-[40px]"
                  >
                    {copiedId === ad.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#059669]" />
                        <span>{ad.promoCode}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#FF5E1A]" />
                        <span>{ad.promoCode}</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
