import { useEffect, useState } from 'react';
import type { AppMaintenanceSettings, BackgroundMusicTrack } from '../types/healthMatch';
import { DEFAULT_BACKGROUND_MUSIC_TRACKS, normalizeBackgroundMusicTracks } from './supabaseClient';

/**
 * وحدة التحكم في موسيقى الخلفية المتتابعة (Sequential Playlist) لتطبيق HEALTH MATCH:
 * - تقرأ قائمة المقاطع والإعدادات من لوحة الإدارة (Supabase app_settings).
 * - تشغّل جميع المقاطع المضافة وراء بعضها تلقائياً (عند انتهاء مقطع ينتقل تلقائياً للتالي في القائمة).
 * - تحترم سياسات التشغيل التلقائي على الهواتف الذكية (iOS Safari / Android Chrome / Capacitor)
 *   فتبدأ التشغيل فور أول نقرة أو لمسة موثوقة من المستخدم، أو عند الضغط المباشر على زر الموسيقى.
 * - تتوقف تلقائياً أثناء تشغيل أي إعلان صوتي بشري (MP3 Audio Ad) وتستأنف بعد انتهائه.
 * - تتوقف تلقائياً عند انتقال التطبيق إلى الخلفية (visibilitychange / pagehide).
 */

const USER_MUTE_STORAGE_KEY = 'health_match_bg_music_user_muted_v1';

export interface BackgroundMusicState {
  adminEnabled: boolean;
  adminVolume: number; // 0 to 100
  activeTrackId: string;
  activeTrackTitle: string;
  activeTrackIndex: number;
  tracks: BackgroundMusicTrack[];
  userMuted: boolean;
  isPlaying: boolean;
  pausedByAd: boolean;
  awaitingGesture: boolean;
  error: string | null;
}

function readInitialUserMuted(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(USER_MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

let state: BackgroundMusicState = {
  adminEnabled: true,
  adminVolume: 55,
  activeTrackId: DEFAULT_BACKGROUND_MUSIC_TRACKS[0].id,
  activeTrackTitle: DEFAULT_BACKGROUND_MUSIC_TRACKS[0].title,
  activeTrackIndex: 0,
  tracks: DEFAULT_BACKGROUND_MUSIC_TRACKS,
  userMuted: readInitialUserMuted(),
  isPlaying: false,
  pausedByAd: false,
  awaitingGesture: false,
  error: null,
};

const listeners = new Set<(s: BackgroundMusicState) => void>();
let bgAudioEl: HTMLAudioElement | null = null;
let loadedTrackUrl = '';
let lastSyncedAdminActiveId: string | null = null;
let listenersAttached = false;
let adIsCurrentlyActive = false;
let playbackAllowed = false;
let startingPlaybackPromise: Promise<boolean> | null = null;
let advancingToNextTrack = false;

function notify() {
  const snapshot = { ...state };
  listeners.forEach((cb) => cb(snapshot));
}

function updateState(partial: Partial<BackgroundMusicState>) {
  state = { ...state, ...partial };
  notify();
}

function getActiveTrack(): BackgroundMusicTrack {
  return (
    state.tracks.find((track) => track.id === state.activeTrackId) ||
    state.tracks[0] ||
    DEFAULT_BACKGROUND_MUSIC_TRACKS[0]
  );
}

function clampVolume(raw: number): number {
  if (!Number.isFinite(raw)) return 55;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

function isAllowedAudioUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/assets/audio/') || trimmed.startsWith('/api/media/music/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function triggerSequentialAdvance() {
  if (advancingToNextTrack) return;
  if (!playbackAllowed || !state.adminEnabled || state.userMuted || adIsCurrentlyActive) {
    updateState({ isPlaying: false });
    return;
  }
  advancingToNextTrack = true;
  if (state.tracks.length > 1) {
    void playNextBackgroundTrack(true).finally(() => {
      advancingToNextTrack = false;
    });
  } else {
    void tryStartPlayback().finally(() => {
      advancingToNextTrack = false;
    });
  }
}

function getOrCreateBgAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return null;
  }
  ensureGlobalListeners();

  if (!bgAudioEl) {
    bgAudioEl = new Audio();
    // إذا كان هناك أكثر من أغنية، نوقف التكرار المفرد لكي ينتقل للأغنية التالية تلقائياً وراء بعضها عند الانتهاء
    bgAudioEl.loop = state.tracks.length <= 1;
    bgAudioEl.preload = 'auto';
    bgAudioEl.setAttribute('playsinline', 'true');
    bgAudioEl.dataset.hmRole = 'background-music';

    bgAudioEl.addEventListener('playing', () => {
      advancingToNextTrack = false;
      updateState({ isPlaying: true, awaitingGesture: false, error: null });
    });

    bgAudioEl.addEventListener('pause', () => {
      if (!bgAudioEl?.ended && !advancingToNextTrack) {
        updateState({ isPlaying: false });
      }
    });

    // الانتقال التلقائي للأغنية التالية وراء بعضها فور انتهاء المقطع الحالي دون الضغط على أي زر
    bgAudioEl.addEventListener('ended', () => {
      triggerSequentialAdvance();
    });

    // حماية إضافية على بعض متصفحات الموبايل إذا تأخر حدث ended لحظة الوصول لنهاية الملف
    bgAudioEl.addEventListener('timeupdate', () => {
      if (
        bgAudioEl &&
        !bgAudioEl.loop &&
        state.tracks.length > 1 &&
        Number.isFinite(bgAudioEl.duration) &&
        bgAudioEl.duration > 1 &&
        bgAudioEl.currentTime >= bgAudioEl.duration - 0.12
      ) {
        triggerSequentialAdvance();
      }
    });

    bgAudioEl.addEventListener('error', () => {
      // في حال تعذر تشغيل مقطع معين وكان هناك غيره، نحاول الانتقال تلقائياً للتالي
      if (playbackAllowed && state.tracks.length > 1 && state.adminEnabled && !state.userMuted) {
        const currentIdx = Math.max(
          0,
          state.tracks.findIndex((t) => t.id === state.activeTrackId)
        );
        const nextTrack = state.tracks[(currentIdx + 1) % state.tracks.length];
        if (nextTrack && nextTrack.id !== state.activeTrackId) {
          void playBackgroundTrackById(nextTrack.id, true);
          return;
        }
      }
      updateState({
        isPlaying: false,
        error: 'تعذر تحميل مقطع موسيقى الخلفية المحدد.',
      });
    });
  }

  return bgAudioEl;
}

async function attemptPlayWithCanPlayRetry(audio: HTMLAudioElement): Promise<void> {
  try {
    await audio.play();
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      await new Promise<void>((resolve, reject) => {
        let settled = false;
        const cleanup = () => {
          audio.removeEventListener('canplay', onCanPlay);
          window.clearTimeout(timer);
        };
        const onCanPlay = () => {
          if (settled) return;
          settled = true;
          cleanup();
          audio.play().then(resolve).catch(reject);
        };
        const timer = window.setTimeout(() => {
          if (settled) return;
          settled = true;
          cleanup();
          audio.play().then(resolve).catch(reject);
        }, 650);
        audio.addEventListener('canplay', onCanPlay, { once: true });
      });
      return;
    }
    throw err;
  }
}

async function tryStartPlayback(): Promise<boolean> {
  if (startingPlaybackPromise) {
    return startingPlaybackPromise;
  }

  startingPlaybackPromise = (async () => {
    if (!playbackAllowed || !state.adminEnabled || state.userMuted || adIsCurrentlyActive) {
      return false;
    }
    if (typeof document !== 'undefined' && document.hidden) {
      return false;
    }

    const audio = getOrCreateBgAudio();
    if (!audio) return false;

    audio.loop = state.tracks.length <= 1;
    const track = getActiveTrack();
    if (!isAllowedAudioUrl(track.url)) return false;

    const targetVol = clampVolume(state.adminVolume) / 100;
    audio.volume = targetVol;
    audio.muted = state.userMuted || targetVol <= 0;

    if (loadedTrackUrl !== track.url) {
      loadedTrackUrl = track.url;
      audio.src = track.url;
    }

    if (!audio.paused) {
      updateState({ isPlaying: true, awaitingGesture: false, error: null });
      return true;
    }

    try {
      await attemptPlayWithCanPlayRetry(audio);
      updateState({ isPlaying: true, awaitingGesture: false, error: null });
      return true;
    } catch (err) {
      if (err instanceof Error && err.name === 'NotAllowedError') {
        updateState({ isPlaying: false, awaitingGesture: true });
      } else {
        updateState({
          isPlaying: false,
          error: 'تعذر تشغيل مقطع موسيقى الخلفية.',
        });
      }
      return false;
    }
  })().finally(() => {
    startingPlaybackPromise = null;
  });

  return startingPlaybackPromise;
}

function pauseInternal(reason: 'ad' | 'background' | 'disabled' | 'user') {
  if (bgAudioEl && !bgAudioEl.paused) {
    bgAudioEl.pause();
  }
  updateState({
    isPlaying: false,
    pausedByAd:
      reason === 'ad'
        ? true
        : reason === 'disabled' || reason === 'user'
          ? false
          : state.pausedByAd,
  });
}

function ensureGlobalListeners() {
  if (listenersAttached || typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  listenersAttached = true;

  // إيقاف موسيقى الخلفية عند انتقال التطبيق إلى الخلفية واستئنافها عند العودة
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pauseInternal('background');
    } else if (playbackAllowed && state.adminEnabled && !state.userMuted && !adIsCurrentlyActive) {
      void tryStartPlayback();
    }
  });

  window.addEventListener('pagehide', () => {
    pauseInternal('background');
  });

  // استخدام أول لمسة أو نقرة بعد دخول صفحة المنتجات لتفعيل التشغيل المتتابع تلقائياً
  const handleUserActivation = () => {
    if (
      playbackAllowed &&
      state.adminEnabled &&
      !state.userMuted &&
      !adIsCurrentlyActive &&
      !state.isPlaying
    ) {
      void tryStartPlayback();
    }
  };
  document.addEventListener('pointerdown', handleUserActivation, { passive: true, capture: true });
  document.addEventListener('click', handleUserActivation, { passive: true, capture: true });
  document.addEventListener('touchend', handleUserActivation, { passive: true, capture: true });
  document.addEventListener('keydown', handleUserActivation, { passive: true, capture: true });
}

if (typeof window !== 'undefined') {
  ensureGlobalListeners();
}

/**
 * تشغيل مقطع محدد من قائمة التشغيل حسب المعرف (ID).
 */
export async function playBackgroundTrackById(
  trackId: string,
  forceRestart = true
): Promise<BackgroundMusicTrack | null> {
  const index = state.tracks.findIndex((t) => t.id === trackId);
  if (index === -1) return null;
  const track = state.tracks[index];

  updateState({
    activeTrackId: track.id,
    activeTrackTitle: track.title,
    activeTrackIndex: index,
    userMuted: false,
    error: null,
  });

  try {
    window.localStorage.setItem(USER_MUTE_STORAGE_KEY, '0');
  } catch {
    // Ignore storage errors
  }

  const audio = getOrCreateBgAudio();
  if (!audio) return track;

  audio.loop = state.tracks.length <= 1;
  if (forceRestart || loadedTrackUrl !== track.url) {
    loadedTrackUrl = track.url;
    audio.src = track.url;
  }

  if (playbackAllowed && state.adminEnabled && !adIsCurrentlyActive) {
    await tryStartPlayback();
  }
  return track;
}

/**
 * السماح أو منع تشغيل موسيقى الخلفية حسب الصفحة الحالية
 * (لا تعمل في صفحة التسجيل أو الصيانة أو الإدارة، وتبدأ فور التسجيل والدخول لأول صفحة المنتجات).
 */
export function setBackgroundMusicPlaybackAllowed(
  allowed: boolean,
  triggerImmediatePlay = true
): void {
  playbackAllowed = allowed;
  if (!allowed) {
    if (bgAudioEl && !bgAudioEl.paused) {
      pauseInternal('background');
    } else if (state.isPlaying) {
      updateState({ isPlaying: false });
    }
    return;
  }

  if (triggerImmediatePlay && state.adminEnabled && !state.userMuted && !adIsCurrentlyActive) {
    void tryStartPlayback();
  }
}

/**
 * الانتقال التلقائي إلى الأغنية التالية في قائمة التشغيل (أو العودة للأولى عند النهاية).
 */
export async function playNextBackgroundTrack(
  autoAdvance = false
): Promise<BackgroundMusicTrack | null> {
  if (state.tracks.length === 0) return null;
  const currentIdx = Math.max(
    0,
    state.tracks.findIndex((t) => t.id === state.activeTrackId)
  );
  const nextIdx = (currentIdx + 1) % state.tracks.length;
  const nextTrack = state.tracks[nextIdx];
  if (!nextTrack) return null;

  if (autoAdvance && state.userMuted) {
    return null;
  }
  return playBackgroundTrackById(nextTrack.id, true);
}

/**
 * العودة إلى الأغنية السابقة في قائمة التشغيل.
 */
export async function playPrevBackgroundTrack(): Promise<BackgroundMusicTrack | null> {
  if (state.tracks.length === 0) return null;
  const currentIdx = Math.max(
    0,
    state.tracks.findIndex((t) => t.id === state.activeTrackId)
  );
  const prevIdx = (currentIdx - 1 + state.tracks.length) % state.tracks.length;
  const prevTrack = state.tracks[prevIdx];
  if (!prevTrack) return null;
  return playBackgroundTrackById(prevTrack.id, true);
}

/**
 * تطبيق الإعدادات القادمة من Supabase / لوحة الإدارة لحظياً على مشغل موسيقى الخلفية.
 */
export function syncBackgroundMusicSettings(settings: Partial<AppMaintenanceSettings>): void {
  const prevTrackUrl = getActiveTrack().url;

  const nextTracks = settings.bg_music_tracks
    ? normalizeBackgroundMusicTracks(settings.bg_music_tracks)
    : state.tracks;

  const nextEnabled =
    typeof settings.bg_music_enabled === 'boolean'
      ? settings.bg_music_enabled
      : state.adminEnabled;

  const nextVolume =
    typeof settings.bg_music_volume === 'number'
      ? clampVolume(settings.bg_music_volume)
      : state.adminVolume;

  const adminSelectedId =
    typeof settings.bg_music_active_id === 'string' && settings.bg_music_active_id.trim()
      ? settings.bg_music_active_id.trim()
      : null;

  // لا نعيد ضبط الأغنية الحالية إذا كانت قائمة التشغيل تتقدم تلقائياً، إلا إذا غيّر الأدمن الاختيار أو حُذفت الأغنية
  const adminChangedStartTrack =
    Boolean(adminSelectedId) && adminSelectedId !== lastSyncedAdminActiveId;
  if (adminSelectedId) {
    lastSyncedAdminActiveId = adminSelectedId;
  }

  const desiredTrackId = adminChangedStartTrack
    ? adminSelectedId!
    : nextTracks.some((t) => t.id === state.activeTrackId)
      ? state.activeTrackId
      : adminSelectedId || nextTracks[0].id;

  const resolvedIndex = Math.max(
    0,
    nextTracks.findIndex((t) => t.id === desiredTrackId)
  );
  const resolvedTrack = nextTracks[resolvedIndex] || DEFAULT_BACKGROUND_MUSIC_TRACKS[0];
  const trackChanged = resolvedTrack.url !== prevTrackUrl;

  state = {
    ...state,
    adminEnabled: nextEnabled,
    adminVolume: nextVolume,
    activeTrackId: resolvedTrack.id,
    activeTrackTitle: resolvedTrack.title,
    activeTrackIndex: resolvedIndex,
    tracks: nextTracks,
    error: null,
  };
  notify();

  const audio = getOrCreateBgAudio();
  if (!audio) return;

  audio.loop = nextTracks.length <= 1;
  audio.volume = nextVolume / 100;

  if (!playbackAllowed || !nextEnabled || state.userMuted) {
    pauseInternal(!nextEnabled ? 'disabled' : playbackAllowed ? 'user' : 'background');
    return;
  }

  if (trackChanged && isAllowedAudioUrl(resolvedTrack.url)) {
    const wasPlaying = !audio.paused;
    loadedTrackUrl = resolvedTrack.url;
    audio.src = resolvedTrack.url;
    if ((wasPlaying || state.adminEnabled) && !adIsCurrentlyActive) {
      void tryStartPlayback();
    }
    return;
  }

  if (!adIsCurrentlyActive && audio.paused) {
    void tryStartPlayback();
  }
}

/**
 * يتم استدعاؤها من مشغل الإعلانات الصوتية (MP3 Audio Ad) لإيقاف موسيقى الخلفية
 * مؤقتاً أثناء بث الإعلان الصوتي البشري ثم استئنافها فور انتهائه.
 */
export function notifyAdAudioActive(active: boolean): void {
  adIsCurrentlyActive = active;
  if (active) {
    if (bgAudioEl && !bgAudioEl.paused) {
      pauseInternal('ad');
    } else if (state.pausedByAd) {
      updateState({ pausedByAd: true });
    }
    return;
  }

  const shouldResume = state.pausedByAd || (state.adminEnabled && !state.userMuted);
  updateState({ pausedByAd: false });
  if (shouldResume && playbackAllowed && state.adminEnabled && !state.userMuted) {
    void tryStartPlayback();
  }
}

/**
 * زر المستخدم لكتم أو تشغيل موسيقى الخلفية.
 */
export function toggleUserBackgroundMusicMute(): 'playing' | 'muted' {
  if (!state.userMuted && !state.isPlaying && playbackAllowed && state.adminEnabled && !adIsCurrentlyActive) {
    void tryStartPlayback();
    return 'playing';
  }

  const nextMuted = !state.userMuted;
  try {
    window.localStorage.setItem(USER_MUTE_STORAGE_KEY, nextMuted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }

  updateState({ userMuted: nextMuted });

  if (nextMuted) {
    pauseInternal('user');
    return 'muted';
  }

  if (playbackAllowed && state.adminEnabled && !adIsCurrentlyActive) {
    void tryStartPlayback();
  }
  return 'playing';
}

export function useBackgroundMusic(): BackgroundMusicState {
  const [snapshot, setSnapshot] = useState<BackgroundMusicState>(() => ({ ...state }));

  useEffect(() => {
    listeners.add(setSnapshot);
    return () => {
      listeners.delete(setSnapshot);
    };
  }, []);

  return snapshot;
}
