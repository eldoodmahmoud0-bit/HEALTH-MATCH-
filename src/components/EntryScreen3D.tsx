import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Lock,
  Moon,
  Pause,
  ScanLine,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { AppMaintenanceSettings } from '../types/healthMatch';
import { resolvePlayableAudioUrl } from '../utils/backgroundMusicPlayer';
import { playHapticFeedback } from '../utils/haptics';
import {
  DEFAULT_BRAND_NAME,
  DEFAULT_SLOGAN_AR,
  DEFAULT_SLOGAN_EN,
  HealthMatchLogo,
} from './Logo';

declare global {
  interface Window {
    HEALTH_MATCH_WELCOME_URL?: string;
  }
}

interface EntryScreen3DProps {
  appSettings: AppMaintenanceSettings;
  onEnter: () => void;
  onOpenAdmin?: () => void;
}

const DEFAULT_WELCOME_MP3_FALLBACK = '/assets/audio/app-promo-ar.mp3';

export function EntryScreen3D({
  appSettings,
  onEnter,
  onOpenAdmin,
}: EntryScreen3DProps) {
  const { lang, dir } = useI18n();
  const isAr = lang === 'ar';

  const cardRef = useRef<HTMLElement | null>(null);
  const welcomeAudioRef = useRef<HTMLAudioElement | null>(null);
  const allowMouseTiltRef = useRef(false);

  const [audioStatus, setAudioStatus] = useState<'idle' | 'playing' | 'paused' | 'error'>('idle');
  const [audioError, setAudioError] = useState<string | null>(null);

  const ramadanOn = appSettings.ramadan_section_enabled === true;
  const newYearOn = appSettings.new_year_section_enabled === true;

  const seasonMeta = useMemo(() => {
    if (ramadanOn && newYearOn) {
      return {
        label: isAr
          ? 'موسم عروض رمضان ورأس السنة مفعّل'
          : 'Ramadan & New Year Offers Active',
        tone: 'border-[#e7c267]/50 bg-[#e7c267]/15 text-[#ffe39b]',
        icon: 'both' as const,
      };
    }
    if (ramadanOn) {
      return {
        label: isAr
          ? 'عروض رمضان الصحية مفعّلة الآن'
          : 'Ramadan Healthy Offers Active',
        tone: 'border-[#e7c267]/55 bg-[#e7c267]/18 text-[#ffe39b]',
        icon: 'ramadan' as const,
      };
    }
    if (newYearOn) {
      return {
        label: isAr
          ? 'عروض رأس السنة والكريسماس مفعّلة الآن'
          : 'New Year & Holiday Offers Active',
        tone: 'border-sky-300/45 bg-sky-400/15 text-sky-100',
        icon: 'new_year' as const,
      };
    }
    return {
      label: isAr
        ? 'الوضع العادي — تسوق وفحص آمن يومياً'
        : 'Standard Mode — Daily Safe Scanning',
      tone: 'border-[#22d3ee]/45 bg-[#22d3ee]/15 text-emerald-100',
      icon: 'normal' as const,
    };
  }, [isAr, newYearOn, ramadanOn]);

  const welcomeAudioUrl = useMemo(() => {
    const candidates = [
      appSettings.welcome_audio_url,
      typeof window !== 'undefined' ? window.HEALTH_MATCH_WELCOME_URL : undefined,
      import.meta.env.VITE_WELCOME_AUDIO_URL as string | undefined,
      DEFAULT_WELCOME_MP3_FALLBACK,
    ];
    for (const raw of candidates) {
      if (typeof raw === 'string' && raw.trim()) {
        const resolved = resolvePlayableAudioUrl(raw.trim());
        if (resolved) return resolved;
      }
    }
    return null;
  }, [appSettings.welcome_audio_url]);

  const stopWelcomeAudio = useCallback(() => {
    const audio = welcomeAudioRef.current;
    if (audio) {
      try {
        audio.pause();
        audio.currentTime = 0;
      } catch {
        // Ignore pause/reset errors on detached media elements
      }
    }
    setAudioStatus('idle');
    setAudioError(null);
  }, []);

  // تمكين الإمالة فقط على أجهزة الماوس الدقيقة وبعيداً عن تفضيل تقليل الحركة لمنع أي اهتزاز على الموبايل
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const syncCapability = () => {
      allowMouseTiltRef.current = finePointer.matches && !reducedMotion.matches;
      if (!allowMouseTiltRef.current && cardRef.current) {
        cardRef.current.style.transform = 'rotateX(0deg) rotateY(0deg)';
      }
    };

    syncCapability();
    finePointer.addEventListener?.('change', syncCapability);
    reducedMotion.addEventListener?.('change', syncCapability);
    return () => {
      finePointer.removeEventListener?.('change', syncCapability);
      reducedMotion.removeEventListener?.('change', syncCapability);
    };
  }, []);

  // إيقاف الصوت الترحيبي تلقائياً عند الانتقال للخلفية أو مغادرة الشاشة
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) {
        stopWelcomeAudio();
      }
    };
    const handlePageHide = () => {
      stopWelcomeAudio();
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      if (welcomeAudioRef.current) {
        try {
          welcomeAudioRef.current.pause();
          welcomeAudioRef.current.currentTime = 0;
        } catch {
          // Ignore cleanup errors
        }
        welcomeAudioRef.current = null;
      }
    };
  }, [stopWelcomeAudio]);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse' || !allowMouseTiltRef.current || !cardRef.current) {
      return;
    }
    const rect = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    const rotateY = x * 16;
    const rotateX = -y * 16;
    cardRef.current.style.transform = `rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg)`;
  };

  const handlePointerLeave = () => {
    if (cardRef.current) {
      cardRef.current.style.transform = 'rotateX(0deg) rotateY(0deg)';
    }
  };

  const handleToggleWelcomeSound = async () => {
    playHapticFeedback('tap');
    setAudioError(null);

    if (!welcomeAudioUrl) {
      setAudioStatus('error');
      setAudioError(
        isAr
          ? 'لا يوجد رابط ملف صوت ترحيبي (MP3) مهيأ حالياً.'
          : 'No welcome MP3 URL is configured right now.'
      );
      return;
    }

    let audio = welcomeAudioRef.current;
    if (!audio) {
      audio = new Audio();
      audio.preload = 'none';
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      audio.addEventListener('ended', () => {
        setAudioStatus('idle');
      });
      audio.addEventListener('pause', () => {
        if (!audio?.ended) {
          setAudioStatus((prev) => (prev === 'playing' ? 'paused' : prev));
        }
      });
      audio.addEventListener('error', () => {
        const code = audio?.error?.code;
        setAudioStatus('error');
        setAudioError(
          code === 4
            ? isAr
              ? 'تعذر تحميل ملف الترحيب الصوتي — تأكد من رابط HTTPS عام من Supabase Storage.'
              : 'Could not load welcome MP3 file.'
            : isAr
              ? 'حدث خطأ أثناء تشغيل الترحيب الصوتي.'
              : 'Error playing welcome audio.'
        );
      });
      welcomeAudioRef.current = audio;
    }

    if (!audio.paused && audioStatus === 'playing') {
      audio.pause();
      setAudioStatus('paused');
      return;
    }

    if (audio.src !== welcomeAudioUrl) {
      audio.src = welcomeAudioUrl;
    }

    try {
      await audio.play();
      setAudioStatus('playing');
    } catch {
      setAudioStatus('error');
      setAudioError(
        isAr
          ? 'اضغط مرة أخرى للسماح بتشغيل الترحيب الصوتي على المتصفح.'
          : 'Tap again to allow audio playback.'
      );
    }
  };

  const handleEnterApp = () => {
    playHapticFeedback('success');
    stopWelcomeAudio();
    window.dispatchEvent(new CustomEvent('healthmatch:enter'));
    onEnter();
  };

  return (
    <div
      dir={dir}
      className="relative min-h-[100dvh] w-full overflow-hidden text-white flex items-center justify-center p-5 bg-[radial-gradient(circle_at_15%_18%,#06b6d4_0%,#0891b2_40%,#0f2f4f_100%)]"
    >
      {/* طبقات خلفية ثلاثية الأبعاد مبهجة وخفيفة */}
      <div
        aria-hidden="true"
        className="hm-entry-orb pointer-events-none fixed -top-20 -right-16 h-80 w-80 rounded-full bg-[#34d399] opacity-55 blur-[65px]"
      />
      <div
        aria-hidden="true"
        className="hm-entry-orb-delayed pointer-events-none fixed -bottom-24 -left-16 h-80 w-80 rounded-full bg-[#fbbf24] opacity-40 blur-[65px]"
      />

      {onOpenAdmin && (
        <button
          type="button"
          onClick={() => {
            playHapticFeedback('tap');
            stopWelcomeAudio();
            onOpenAdmin();
          }}
          aria-label={isAr ? 'لوحة الإدارة' : 'Admin Panel'}
          className="fixed top-4 left-4 z-20 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/12 px-3.5 py-2 text-xs font-bold text-white/95 backdrop-blur-md hover:bg-white/22 transition-colors min-h-[38px]"
        >
          <Lock className="w-3.5 h-3.5" />
          <span>{isAr ? 'الإدارة' : 'Admin'}</span>
        </button>
      )}

      <main className="hm-entry-scene relative z-10 w-full max-w-[440px]">
        <section
          ref={cardRef}
          id="card3d"
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="hm-entry-card rounded-[28px] border border-white/25 bg-white/[0.11] px-6 py-9 text-center backdrop-blur-[18px]"
        >
          <div className="hm-entry-z-badge mx-auto mb-5 grid h-32 w-32 place-items-center rounded-[30px] bg-white p-1.5 shadow-[0_22px_42px_rgba(6,182,212,0.45),0_0_0_1px_rgba(255,255,255,0.75)]">
            <HealthMatchLogo
              className="w-[7.25rem] h-[7.25rem] border-0 shadow-none"
              srcOverride={appSettings.logo_url}
              altOverride={appSettings.brand_name || DEFAULT_BRAND_NAME}
            />
          </div>

          <h1 className="hm-entry-z-title font-display text-[1.9rem] font-extrabold tracking-wide text-white">
            {appSettings.brand_name?.trim() || DEFAULT_BRAND_NAME}
          </h1>

          <p className="hm-entry-z-subtitle mt-2 text-[0.98rem] text-white/90 leading-relaxed">
            {isAr
              ? appSettings.app_slogan_ar?.trim() || DEFAULT_SLOGAN_AR
              : appSettings.app_slogan_en?.trim() || DEFAULT_SLOGAN_EN}
          </p>

          <div
            id="seasonBadge"
            className={`hm-entry-z-season mt-4 inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-[0.82rem] font-bold ${seasonMeta.tone}`}
          >
            {seasonMeta.icon === 'ramadan' ? (
              <Moon className="w-3.5 h-3.5 shrink-0" />
            ) : seasonMeta.icon === 'new_year' ? (
              <Snowflake className="w-3.5 h-3.5 shrink-0" />
            ) : seasonMeta.icon === 'both' ? (
              <>
                <Moon className="w-3.5 h-3.5 shrink-0" />
                <Snowflake className="w-3.5 h-3.5 shrink-0" />
              </>
            ) : (
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>{seasonMeta.label}</span>
          </div>

          <div className="hm-entry-z-actions mt-7 grid gap-3">
            <button
              id="enterBtn"
              type="button"
              onClick={handleEnterApp}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-br from-[#34d399] via-[#22d3ee] to-[#38bdf8] px-5 py-3.5 text-base font-extrabold text-[#062630] shadow-[0_12px_28px_rgba(52,211,153,0.42)] transition-transform duration-150 hover:brightness-105 active:scale-[0.98] min-h-[52px]"
            >
              <ScanLine className="w-5 h-5 shrink-0" />
              <span>
                {isAr
                  ? 'التالي: تسجيل الدخول واختيار الحساسية'
                  : 'Next: Sign In & Choose Allergies'}
              </span>
            </button>

            <button
              id="soundBtn"
              type="button"
              onClick={() => void handleToggleWelcomeSound()}
              className={`inline-flex w-full items-center justify-center gap-2 rounded-2xl border px-5 py-3.5 text-[0.95rem] font-bold transition-all duration-150 active:scale-[0.98] min-h-[50px] ${
                audioStatus === 'playing'
                  ? 'border-[#38BDF8]/65 bg-[#38BDF8]/25 text-sky-50'
                  : audioStatus === 'error'
                    ? 'border-amber-300/50 bg-amber-500/20 text-amber-100'
                    : 'border-white/20 bg-white/10 text-white hover:bg-white/15'
              }`}
            >
              {audioStatus === 'playing' ? (
                <>
                  <Pause className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'إيقاف الترحيب الصوتي' : 'Pause Welcome Audio'}</span>
                </>
              ) : audioStatus === 'error' ? (
                <>
                  <VolumeX className="w-4 h-4 shrink-0" />
                  <span>{isAr ? 'إعادة تشغيل الترحيب الصوتي' : 'Retry Welcome Audio'}</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 shrink-0" />
                  <span>
                    {audioStatus === 'paused'
                      ? isAr
                        ? 'استكمال الترحيب الصوتي'
                        : 'Resume Welcome Audio'
                      : isAr
                        ? 'تفعيل الترحيب الصوتي'
                        : 'Play Welcome Audio'}
                  </span>
                </>
              )}
            </button>
          </div>

          {audioError && (
            <div
              role="alert"
              className="hm-entry-z-meta mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-amber-300/35 bg-amber-950/40 px-3 py-2 text-xs font-semibold text-amber-100"
            >
              <AlertCircle className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              <span>{audioError}</span>
            </div>
          )}

          <p className="hm-entry-z-meta mt-5 text-[0.78rem] text-white/65">
            {isAr
              ? 'مجموعة 13 — دفعة 2027 • دعم رسمي لغزة وفلسطين'
              : 'Group 13 — Class of 2027 • Official Support for Gaza & Palestine'}
          </p>
        </section>
      </main>
    </div>
  );
}
