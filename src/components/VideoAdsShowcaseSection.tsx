import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Film,
  Pause,
  Play,
  ShieldCheck,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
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

function resolvePlayableVideoUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (
    (trimmed.startsWith('/api/media/videos/') || trimmed.startsWith('/assets/videos/')) &&
    typeof window !== 'undefined'
  ) {
    const protocol = window.location.protocol;
    const configuredBase = (
      (import.meta.env.VITE_API_BASE_URL as string | undefined) || ''
    )
      .trim()
      .replace(/\/+$/, '');
    if ((protocol === 'capacitor:' || protocol === 'file:') && configuredBase) {
      return `${configuredBase}${trimmed}`;
    }
    if (window.location.origin && window.location.origin !== 'null') {
      return `${window.location.origin}${trimmed}`;
    }
  }
  return trimmed;
}

export function VideoAdsShowcaseSection({
  videoAds,
  activeProfile,
  onSelectBrand,
}: VideoAdsShowcaseSectionProps) {
  const { lang, dir, isRtl } = useI18n();
  const isAr = lang === 'ar';
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [playingIds, setPlayingIds] = useState<Record<string, boolean>>({});
  const [mutedIds, setMutedIds] = useState<Record<string, boolean>>({});
  const [failedIds, setFailedIds] = useState<Record<string, boolean>>({});
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map());

  const pauseAllVideos = useCallback(() => {
    videoRefs.current.forEach((videoEl) => {
      if (!videoEl.paused) {
        try {
          videoEl.pause();
        } catch {
          // Ignore pause errors
        }
      }
    });
    setPlayingIds({});
    notifyAdAudioActive(false, 'video-ads-showcase');
    notifyAdAudioActive(false, 'video-ads-youtube');
  }, []);

  // إيقاف جميع فيديوهات الإعلانات تلقائياً عند مغادرة الصفحة أو انتقال التطبيق للخلفية
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        pauseAllVideos();
      }
    };
    const handleBackground = () => {
      pauseAllVideos();
    };
    const handleWindowBlur = () => {
      if (document.activeElement?.tagName === 'IFRAME') {
        notifyAdAudioActive(true, 'video-ads-youtube');
      } else {
        pauseAllVideos();
      }
    };
    const handleYouTubeMessage = (event: MessageEvent) => {
      if (typeof event.data !== 'string' || !event.data.includes('infoDelivery')) return;
      try {
        const payload = JSON.parse(event.data) as {
          event?: string;
          info?: { playerState?: number };
        };
        const stateCode = payload?.info?.playerState;
        if (stateCode === 1) {
          notifyAdAudioActive(true, 'video-ads-youtube');
        } else if (stateCode === 0 || stateCode === 2) {
          notifyAdAudioActive(false, 'video-ads-youtube');
        }
      } catch {
        // Ignore unrelated postMessage payloads
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handleBackground);
    window.addEventListener('blur', handleWindowBlur);
    window.addEventListener('message', handleYouTubeMessage);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handleBackground);
      window.removeEventListener('blur', handleWindowBlur);
      window.removeEventListener('message', handleYouTubeMessage);
      pauseAllVideos();
    };
  }, [pauseAllVideos]);

  const activeAds = videoAds.filter((ad) => ad.active !== false && !dismissedIds[ad.id]);
  if (activeAds.length === 0) return null;

  const syncBackgroundMusicForVideos = () => {
    const anyPlaying = Array.from(videoRefs.current.values()).some(
      (v) => !v.paused && !v.ended
    );
    notifyAdAudioActive(anyPlaying, 'video-ads-showcase');
  };

  const handleVideoPlay = (playingId: string) => {
    notifyAdAudioActive(true, 'video-ads-showcase');
    videoRefs.current.forEach((videoEl, id) => {
      if (id !== playingId && !videoEl.paused) {
        videoEl.pause();
      }
    });
    setPlayingIds({ [playingId]: true });
    syncBackgroundMusicForVideos();
  };

  const handleVideoStop = (adId: string) => {
    setPlayingIds((prev) => ({ ...prev, [adId]: false }));
    syncBackgroundMusicForVideos();
  };

  const handleTogglePlay = async (adId: string) => {
    playHapticFeedback('tap');
    const videoEl = videoRefs.current.get(adId);
    if (!videoEl) return;

    if (videoEl.paused || videoEl.ended) {
      notifyAdAudioActive(true, 'video-ads-showcase');
      try {
        await videoEl.play();
        handleVideoPlay(adId);
      } catch {
        // على الهاتف إذا منع التشغيل بالصوت نبدأ مكتوماً ثم نتيح التشغيل بضغطة واحدة
        videoEl.muted = true;
        setMutedIds((prev) => ({ ...prev, [adId]: true }));
        try {
          await videoEl.play();
          handleVideoPlay(adId);
        } catch {
          handleVideoStop(adId);
        }
      }
    } else {
      videoEl.pause();
      handleVideoStop(adId);
    }
  };

  const handleToggleMute = async (adId: string) => {
    playHapticFeedback('tap');
    const videoEl = videoRefs.current.get(adId);
    if (!videoEl) return;

    const nextMuted = !videoEl.muted;
    videoEl.muted = nextMuted;
    setMutedIds((prev) => ({ ...prev, [adId]: nextMuted }));
    if (!nextMuted && videoEl.paused) {
      notifyAdAudioActive(true, 'video-ads-showcase');
      try {
        await videoEl.play();
        handleVideoPlay(adId);
      } catch {
        // Keep current play state
      }
    }
    syncBackgroundMusicForVideos();
  };

  const handleDismissAd = (adId: string) => {
    playHapticFeedback('tap');
    const videoEl = videoRefs.current.get(adId);
    if (videoEl && !videoEl.paused) {
      videoEl.pause();
    }
    setPlayingIds((prev) => ({ ...prev, [adId]: false }));
    setDismissedIds((prev) => ({ ...prev, [adId]: true }));
    notifyAdAudioActive(false, 'video-ads-youtube');
    syncBackgroundMusicForVideos();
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
            ? 'تتوقف موسيقى الخلفية تلقائياً بمجرد تشغيل أي فيديو إعلاني، وتعود عند إيقافه أو انتهائه.'
            : 'Background music pauses automatically whenever any video ad plays and resumes afterwards.'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {activeAds.map((ad) => {
          const ytUrl = extractYouTubeEmbedUrl(ad.videoUrl);
          const playableVideoUrl = !ytUrl ? resolvePlayableVideoUrl(ad.videoUrl) : null;
          const hasFailed = Boolean(failedIds[ad.id]);
          const isPlaying = Boolean(playingIds[ad.id]);
          const isMuted = Boolean(mutedIds[ad.id]);
          const isSafe =
            activeProfile.allergies.length > 0 &&
            activeProfile.allergies.every((a) => ad.safeForAllergies.includes(a));

          return (
            <article
              key={ad.id}
              data-hm-ad-player="true"
              className="rounded-3xl border border-orange-200/80 dark:border-teal-800 bg-white dark:bg-[#081F26] overflow-hidden flex flex-col justify-between hm-shadow-card transition-all hover:-translate-y-1"
            >
              <div>
                <div className="relative aspect-video w-full bg-[#07242C] overflow-hidden">
                  {ytUrl ? (
                    <iframe
                      src={ytUrl}
                      title={ad.title}
                      onLoad={(e) => {
                        try {
                          e.currentTarget.contentWindow?.postMessage(
                            JSON.stringify({ event: 'listening', id: ad.id }),
                            '*'
                          );
                        } catch {
                          // Ignore iframe postMessage issues
                        }
                      }}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : hasFailed ? (
                    ad.posterUrl ? (
                      <div className="relative w-full h-full">
                        <img
                          src={ad.posterUrl}
                          alt={ad.title}
                          className="w-full h-full object-cover opacity-85"
                        />
                        <div className="absolute inset-x-0 bottom-0 bg-black/75 px-3 py-1.5 text-[11px] font-bold text-amber-200">
                          {isAr
                            ? 'تعذر تحميل الفيديو — عرض صورة الغلاف البديلة'
                            : 'Video failed to load — showing fallback poster'}
                        </div>
                      </div>
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-xs text-teal-100 gap-1.5">
                        <Film className="w-6 h-6 text-amber-300" />
                        <span>{isAr ? 'تعذر تشغيل ملف الفيديو حالياً.' : 'Video unavailable.'}</span>
                      </div>
                    )
                  ) : (
                    <video
                      ref={(el) => {
                        if (el) {
                          videoRefs.current.set(ad.id, el);
                        } else {
                          videoRefs.current.delete(ad.id);
                        }
                      }}
                      data-hm-ad-media="true"
                      src={playableVideoUrl || ad.videoUrl}
                      poster={ad.posterUrl}
                      controls
                      playsInline
                      preload="metadata"
                      onPlay={() => handleVideoPlay(ad.id)}
                      onPause={() => handleVideoStop(ad.id)}
                      onEnded={() => handleVideoStop(ad.id)}
                      onError={() => {
                        setFailedIds((prev) => ({ ...prev, [ad.id]: true }));
                        handleVideoStop(ad.id);
                      }}
                      className="w-full h-full object-cover"
                    />
                  )}

                  <button
                    type="button"
                    onClick={() => handleDismissAd(ad.id)}
                    aria-label={isAr ? 'إغلاق الإعلان' : 'Close ad'}
                    title={isAr ? 'تخطي / إغلاق الإعلان' : 'Dismiss Ad'}
                    className="absolute top-2.5 left-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/85 backdrop-blur-sm transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* أزرار تحكم سريعة واضحة متوافقة مع RTL والموبايل */}
                {!ytUrl && !hasFailed && (
                  <div className="px-4 pt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTogglePlay(ad.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 dark:border-teal-700 bg-[#F0FDFA] dark:bg-[#0B2832] px-3 py-1.5 text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] min-h-[36px]"
                    >
                      {isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5 text-[#FF5E1A]" />
                          <span>{isAr ? 'إيقاف' : 'Pause'}</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 text-[#059669]" />
                          <span>{isAr ? 'تشغيل' : 'Play'}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleToggleMute(ad.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-orange-200 dark:border-teal-700 bg-[#FFF8EE] dark:bg-[#0B2832] px-3 py-1.5 text-xs font-extrabold text-[#0F4C5C] dark:text-teal-100 hover:border-[#FF5E1A] min-h-[36px]"
                    >
                      {isMuted ? (
                        <>
                          <VolumeX className="w-3.5 h-3.5 text-amber-600" />
                          <span>{isAr ? 'تشغيل الصوت' : 'Unmute'}</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-3.5 h-3.5 text-[#059669]" />
                          <span>{isAr ? 'كتم الصوت' : 'Mute'}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDismissAd(ad.id)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-teal-800 px-3 py-1.5 text-xs font-bold text-slate-600 dark:text-teal-200 hover:text-red-600 min-h-[36px]"
                    >
                      <span>{isAr ? 'تخطي' : 'Skip'}</span>
                    </button>
                  </div>
                )}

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
                    onClick={() => {
                      pauseAllVideos();
                      onSelectBrand(ad.brandId!);
                    }}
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
