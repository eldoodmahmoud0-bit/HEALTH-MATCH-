import { useEffect, useState } from 'react';
import { notifyAdAudioActive } from './backgroundMusicPlayer';

/**
 * تعريف مسارات الإعلانات الصوتية البشرية المسجلة مسبقاً بصيغة MP3.
 * يتم تحميل جميع الملفات محلياً من مجلد /assets/audio/ لضمان التوافق التام
 * مع متصفحات الهواتف الذكية (iOS Safari و Android Chrome) وحزمة Capacitor دون أي توليد آلي.
 */
export interface AudioAdTrack {
  id: 'app-promo' | 'gaza-support' | 'branch-promo';
  audioSrc: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
}

export const AUDIO_AD_TRACKS: AudioAdTrack[] = [
  {
    id: 'app-promo',
    audioSrc: '/assets/audio/app-promo-ar.mp3',
    titleAr: 'إعلان HEALTH MATCH الرسمي',
    titleEn: 'HEALTH MATCH Official Promo',
    descriptionAr: 'دليلك الآمن لفحص المكونات والبدائل الغذائية المعتمدة لملفك الصحي.',
    descriptionEn: 'Your trusted guide to safe ingredient scanning and certified alternatives.',
  },
  {
    id: 'gaza-support',
    audioSrc: '/assets/audio/gaza-support-ar.mp3',
    titleAr: 'دعم أهل غزة وفلسطين',
    titleEn: 'Gaza & Palestine Humanitarian Support',
    descriptionAr: 'رسالة تضامن ودعوة للتبرع عبر القنوات المصرية والفلسطينية الرسمية المعتمدة.',
    descriptionEn: 'Humanitarian solidarity message linking directly to verified relief channels.',
  },
  {
    id: 'branch-promo',
    audioSrc: '/assets/audio/branch-promo-ar.mp3',
    titleAr: 'فروع وعروض HEALTH MATCH',
    titleEn: 'HEALTH MATCH Branches & Partner Offers',
    descriptionAr: 'عروض الشركات المعتمدة وفروع التوصيل السريع لمنتجات الحساسية الآمنة.',
    descriptionEn: 'Certified brand partner campaigns and allergy-safe delivery branches.',
  },
];

export type AudioAdStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export interface AdVoiceState {
  activeAdId: string | null;
  trackId: AudioAdTrack['id'];
  audioSrc: string;
  title: string;
  description: string;
  status: AudioAdStatus;
  isMuted: boolean;
  currentTime: number;
  duration: number;
  error: string | null;
  lastScript: string | null;
  isPlayerVisible: boolean;
}

const DEFAULT_TRACK = AUDIO_AD_TRACKS[0];

let state: AdVoiceState = {
  activeAdId: null,
  trackId: DEFAULT_TRACK.id,
  audioSrc: DEFAULT_TRACK.audioSrc,
  title: DEFAULT_TRACK.titleAr,
  description: DEFAULT_TRACK.descriptionAr,
  status: 'idle',
  isMuted: false,
  currentTime: 0,
  duration: 0,
  error: null,
  lastScript: null,
  isPlayerVisible: false,
};

const listeners = new Set<(s: AdVoiceState) => void>();

/** عنصر صوتي مفرد لإدارة تشغيل ملفات MP3 بشكل منظم وآمن */
let audioEl: HTMLAudioElement | null = null;
let lifecycleListenersRegistered = false;

function notify() {
  const snapshot = { ...state };
  listeners.forEach((cb) => cb(snapshot));
}

/**
 * ربط أي معرف إعلان (adId) بأحد مسارات الـ MP3 المحلية الثلاثة،
 * مع دعم تمرير مسار مخصص أو عنوان ووصف باللغة العربية عند الحاجة.
 */
function resolveTrackForAd(adId: string): AudioAdTrack {
  const normalized = adId.toLowerCase();
  if (normalized.includes('gaza') || normalized.includes('palestine')) {
    return AUDIO_AD_TRACKS[1];
  }
  if (
    normalized.includes('branch') ||
    normalized.includes('fixed-') ||
    normalized.includes('cat-brand-') ||
    normalized.includes('partner-')
  ) {
    return AUDIO_AD_TRACKS[2];
  }
  return AUDIO_AD_TRACKS[0];
}

function isSafeLocalAudioSrc(src: string): boolean {
  const trimmed = src.trim();
  return trimmed.startsWith('/assets/audio/') && !trimmed.includes('..') && trimmed.endsWith('.mp3');
}

function updateState(partial: Partial<AdVoiceState>) {
  const prevStatus = state.status;
  state = { ...state, ...partial };
  if (partial.status && partial.status !== prevStatus) {
    const active = partial.status === 'playing' || partial.status === 'loading';
    notifyAdAudioActive(active, 'ad-voice-player');
  }
  notify();
}

/**
 * تهيئة مستمعات دورة الحياة الخاصة بالهواتف الذكية (iOS Safari / Android Chrome / Capacitor):
 * - إيقاف الصوت تلقائياً عند انتقال التطبيق للخلفية أو إخفاء التبويب.
 * - إيقاف الصوت تلقائياً إذا بدأ أي عنصر صوت أو فيديو آخر في التشغيل.
 */
function ensureLifecycleListeners() {
  if (lifecycleListenersRegistered || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  lifecycleListenersRegistered = true;

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && audioEl && !audioEl.paused) {
      audioEl.pause();
      updateState({ status: 'paused' });
    }
  });

  window.addEventListener('pagehide', () => {
    if (audioEl && !audioEl.paused) {
      audioEl.pause();
      updateState({ status: 'paused' });
    }
  });

  // إيقاف الإعلان الصوتي تلقائياً عند تشغيل أي صوت آخر داخل الصفحة (باستثناء عنصر موسيقى الخلفية)
  document.addEventListener(
    'play',
    (event) => {
      const target = event.target;
      if (
        target instanceof HTMLMediaElement &&
        target !== audioEl &&
        target.dataset?.hmRole !== 'background-music' &&
        audioEl &&
        !audioEl.paused
      ) {
        audioEl.pause();
        updateState({ status: 'paused' });
      }
    },
    true
  );
}

function getOrCreateAudioElement(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return null;
  }
  ensureLifecycleListeners();

  if (!audioEl) {
    audioEl = new Audio();
    audioEl.preload = 'metadata';
    // تفعيل التشغيل المضمن على متصفح iOS Safari وحزمة Capacitor
    audioEl.setAttribute('playsinline', 'true');
    audioEl.muted = state.isMuted;

    audioEl.addEventListener('loadedmetadata', () => {
      if (!audioEl) return;
      const validDuration = Number.isFinite(audioEl.duration) ? audioEl.duration : 0;
      updateState({ duration: validDuration });
    });

    audioEl.addEventListener('durationchange', () => {
      if (!audioEl) return;
      const validDuration = Number.isFinite(audioEl.duration) ? audioEl.duration : 0;
      updateState({ duration: validDuration });
    });

    audioEl.addEventListener('timeupdate', () => {
      if (!audioEl) return;
      updateState({ currentTime: audioEl.currentTime || 0 });
    });

    audioEl.addEventListener('playing', () => {
      updateState({ status: 'playing', error: null });
    });

    audioEl.addEventListener('pause', () => {
      if (!audioEl) return;
      if (audioEl.ended) return;
      if (state.status === 'playing' || state.status === 'loading') {
        updateState({ status: 'paused' });
      }
    });

    audioEl.addEventListener('ended', () => {
      if (!audioEl) return;
      audioEl.currentTime = 0;
      updateState({
        status: 'idle',
        currentTime: 0,
      });
    });

    audioEl.addEventListener('error', () => {
      updateState({
        status: 'error',
        error: 'تعذر تحميل ملف الإعلان الصوتي (MP3). يرجى التأكد من توفر الملف.',
      });
    });
  }

  return audioEl;
}

/**
 * تنسيق نص وصفي مختصر للإعلان ليظهر داخل شريط مشغل الإعلانات الصوتية.
 */
export function buildAdVoiceScript(input: {
  sponsor?: string;
  headline: string;
  promoCode: string;
  discountPercent?: number;
  voiceScript?: string;
}): string {
  if (input.voiceScript && input.voiceScript.trim()) {
    return input.voiceScript.trim();
  }
  const sponsorPart = input.sponsor ? `${input.sponsor} — ` : '';
  if (input.discountPercent && input.discountPercent > 0) {
    return `${sponsorPart}${input.headline} (خصم ${input.discountPercent}% · كود ${input.promoCode})`;
  }
  return `${sponsorPart}${input.headline} (كود ${input.promoCode})`;
}

/**
 * بدء تشغيل ملف MP3 بناءً على تفاعل المستخدم المباشر، أو التبديل بين التشغيل والإيقاف المؤقت.
 */
export async function toggleAdVoicePlayback(options: {
  adId: string;
  script: string;
  title?: string;
  description?: string;
  audioSrc?: string;
}): Promise<void> {
  const player = getOrCreateAudioElement();
  if (!player) {
    updateState({
      status: 'error',
      isPlayerVisible: true,
      error: 'متصفحك الحالي لا يدعم تشغيل الملفات الصوتية.',
    });
    return;
  }

  const matchedTrack = resolveTrackForAd(options.adId);
  const resolvedSrc =
    options.audioSrc && isSafeLocalAudioSrc(options.audioSrc)
      ? options.audioSrc
      : matchedTrack.audioSrc;

  const isSameAd = state.activeAdId === options.adId && state.audioSrc === resolvedSrc;

  // في حال الضغط على نفس الإعلان أثناء تشغيله: يتم الإيقاف المؤقت فوراً
  if (isSameAd && state.status === 'playing') {
    player.pause();
    updateState({ status: 'paused' });
    return;
  }

  // في حال كان نفس الإعلان متوقفاً مؤقتاً: يتم استئناف التشغيل بنفس الجلسة
  if (isSameAd && state.status === 'paused') {
    try {
      updateState({ status: 'loading', error: null, isPlayerVisible: true });
      await player.play();
      updateState({ status: 'playing', error: null });
    } catch {
      updateState({
        status: 'error',
        isPlayerVisible: true,
        error: 'اضغط على زر التشغيل لبدء الإعلان الصوتي.',
      });
    }
    return;
  }

  // تحميل مسار MP3 الجديد وتشغيله من البداية استجابة لتفاعل المستخدم
  try {
    player.pause();
    const resolvedTitle = options.title?.trim() || matchedTrack.titleAr;
    const resolvedDescription =
      options.description?.trim() || options.script?.trim() || matchedTrack.descriptionAr;

    updateState({
      activeAdId: options.adId,
      trackId: matchedTrack.id,
      audioSrc: resolvedSrc,
      title: resolvedTitle,
      description: resolvedDescription,
      status: 'loading',
      currentTime: 0,
      duration: 0,
      error: null,
      lastScript: options.script,
      isPlayerVisible: true,
    });

    if (state.audioSrc !== resolvedSrc || !player.src) {
      player.src = resolvedSrc;
      player.load();
    } else {
      player.currentTime = 0;
    }

    player.muted = state.isMuted;
    await player.play();

    // التحقق من عدم إغلاق الشريط أثناء انتظار التحميل
    if (!state.isPlayerVisible || state.activeAdId !== options.adId) {
      player.pause();
      return;
    }

    updateState({
      status: 'playing',
      error: null,
    });
  } catch (err) {
    const isAutoplayBlock = err instanceof Error && err.name === 'NotAllowedError';
    updateState({
      status: isAutoplayBlock ? 'paused' : 'error',
      isPlayerVisible: true,
      error: isAutoplayBlock
        ? 'يتطلب المتصفح الضغط المباشر على زر التشغيل لبدء الصوت.'
        : 'تعذر تشغيل ملف الإعلان الصوتي (MP3) حالياً.',
    });
  }
}

/**
 * تشغيل أحد مسارات الإعلانات الصوتية المحلية الثلاثة مباشرة من شريط المشغل.
 */
export async function playTrackById(
  trackId: AudioAdTrack['id'],
  lang: 'ar' | 'en' = 'ar'
): Promise<void> {
  const track = AUDIO_AD_TRACKS.find((item) => item.id === trackId) || DEFAULT_TRACK;
  await toggleAdVoicePlayback({
    adId: `track-${track.id}`,
    audioSrc: track.audioSrc,
    title: lang === 'ar' ? track.titleAr : track.titleEn,
    description: lang === 'ar' ? track.descriptionAr : track.descriptionEn,
    script: lang === 'ar' ? track.descriptionAr : track.descriptionEn,
  });
}

/** التبديل بين التشغيل والإيقاف المؤقت للمسار النشط داخل شريط المشغل */
export async function toggleActiveAdPlayPause(): Promise<void> {
  const player = getOrCreateAudioElement();
  if (!player) return;

  if (state.status === 'playing') {
    player.pause();
    updateState({ status: 'paused' });
    return;
  }

  if (state.status === 'paused' && player.src) {
    try {
      updateState({ status: 'loading', error: null });
      await player.play();
      updateState({ status: 'playing', error: null });
    } catch {
      updateState({
        status: 'error',
        error: 'تعذر استئناف التشغيل. يرجى المحاولة مرة أخرى.',
      });
    }
    return;
  }

  // في حال كان المشغل في وضع الخمول أو الخطأ، يبدأ المسار المحدد من جديد
  const track = AUDIO_AD_TRACKS.find((item) => item.id === state.trackId) || DEFAULT_TRACK;
  await toggleAdVoicePlayback({
    adId: state.activeAdId || `track-${track.id}`,
    audioSrc: state.audioSrc || track.audioSrc,
    title: state.title || track.titleAr,
    description: state.description || track.descriptionAr,
    script: state.lastScript || track.descriptionAr,
  });
}

/** كتم أو تفعيل الصوت للمشغل الصوتي */
export function toggleAdMute(): void {
  const nextMuted = !state.isMuted;
  if (audioEl) {
    audioEl.muted = nextMuted;
  }
  updateState({ isMuted: nextMuted });
}

/** تقديم أو تأخير موضع التشغيل في المسار الصوتي (بالثواني) */
export function seekAdAudio(seconds: number): void {
  if (!audioEl) return;
  const maxDuration = Number.isFinite(audioEl.duration) ? audioEl.duration : state.duration;
  const clamped = Math.max(0, Math.min(seconds, maxDuration || 0));
  audioEl.currentTime = clamped;
  updateState({ currentTime: clamped });
}

/** فتح شريط مشغل الإعلانات الصوتية دون تشغيل تلقائي احتراماً لسياسات الموبايل */
export function openAudioAdBar(trackId: AudioAdTrack['id'] = 'app-promo', lang: 'ar' | 'en' = 'ar') {
  const track = AUDIO_AD_TRACKS.find((item) => item.id === trackId) || DEFAULT_TRACK;
  updateState({
    trackId: track.id,
    audioSrc: track.audioSrc,
    title: lang === 'ar' ? track.titleAr : track.titleEn,
    description: lang === 'ar' ? track.descriptionAr : track.descriptionEn,
    isPlayerVisible: true,
    error: null,
  });
}

/** إيقاف الصوت تماماً وإعادة التعيين */
export function stopAdVoice(): void {
  if (audioEl) {
    audioEl.pause();
    audioEl.currentTime = 0;
  }
  updateState({
    activeAdId: null,
    status: 'idle',
    currentTime: 0,
    error: null,
  });
}

/** إغلاق شريط مشغل الإعلانات الصوتية وإيقاف أي تشغيل حالي */
export function dismissAudioAdBar(): void {
  if (audioEl) {
    audioEl.pause();
    audioEl.currentTime = 0;
  }
  updateState({
    activeAdId: null,
    status: 'idle',
    currentTime: 0,
    error: null,
    isPlayerVisible: false,
  });
}

export function clearAdVoiceError(): void {
  if (!state.error) return;
  updateState({ error: null, status: state.status === 'error' ? 'idle' : state.status });
}

export function useAdVoicePlayer(): AdVoiceState {
  const [snapshot, setSnapshot] = useState<AdVoiceState>(() => ({ ...state }));

  useEffect(() => {
    listeners.add(setSnapshot);
    return () => {
      listeners.delete(setSnapshot);
    };
  }, []);

  return snapshot;
}
