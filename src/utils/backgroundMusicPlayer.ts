import { useEffect, useState } from 'react';
import type { AppMaintenanceSettings, BackgroundMusicTrack } from '../types/healthMatch';
import { normalizeBackgroundMusicTracks } from './supabaseClient';

/**
 * وحدة التحكم في موسيقى الخلفية المتتابعة (Sequential Playlist) لتطبيق HEALTH MATCH:
 * - قاعدة بيانات Supabase (app_settings) هي مصدر الحقيقة الوحيد للقائمة (لا تعيد تعبئة أي أغاني محذوفة).
 * - تحل روابط الصوت لتعمل عبر HTTPS/مسار ويب صحيح على الهواتف (iOS Safari / Android Chrome / Capacitor).
 * - متوافقة مع قيود التشغيل التلقائي على الهاتف عبر ربط التشغيل بتفاعل المستخدم وزر تشغيل/كتم واضح.
 * - تتعامل مع أحداث الأخطاء (error event / MediaError) برسالة حالة واضحة بدلاً من الفشل الصامت.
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
  activeTrackId: '',
  activeTrackTitle: '',
  activeTrackIndex: 0,
  tracks: [],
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
const activeAdSources = new Set<string>();
let playbackAllowed = false;
let startingPlaybackPromise: Promise<boolean> | null = null;
let advancingToNextTrack = false;
let consecutiveErrors = 0;

function isAdActive(): boolean {
  if (activeAdSources.has('ad-media-element') && typeof document !== 'undefined') {
    const mediaEls = document.querySelectorAll<HTMLMediaElement>('[data-hm-ad-media="true"]');
    const anyPlaying = Array.from(mediaEls).some((el) => !el.paused && !el.ended);
    if (!anyPlaying) {
      activeAdSources.delete('ad-media-element');
    }
  }
  return activeAdSources.size > 0;
}

function notify() {
  const snapshot = { ...state };
  listeners.forEach((cb) => cb(snapshot));
}

function updateState(partial: Partial<BackgroundMusicState>) {
  state = { ...state, ...partial };
  notify();
}

function getActiveTrack(): BackgroundMusicTrack | null {
  if (state.tracks.length === 0) return null;
  return (
    state.tracks.find((track) => track.id === state.activeTrackId) ||
    state.tracks[0] ||
    null
  );
}

function clampVolume(raw: number): number {
  if (!Number.isFinite(raw)) return 55;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

export function resolvePlayableAudioUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.includes('..')) return null;

  if (trimmed.startsWith('/assets/audio/') || trimmed.startsWith('/api/media/music/')) {
    if (typeof window === 'undefined') return trimmed;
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
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function describeAudioError(audio: HTMLAudioElement | null, trackTitle?: string): string {
  const label = trackTitle ? ` (${trackTitle})` : '';
  const code = audio?.error?.code;
  switch (code) {
    case 1:
      return `تم إيقاف تحميل الملف الصوتي${label} قبل اكتماله.`;
    case 2:
      return `فشل تحميل الملف الصوتي${label} بسبب مشكلة في الشبكة أو انقطاع الاتصال.`;
    case 3:
      return `تعذر فك تشفير الملف الصوتي${label} — تأكد أن الملف بصيغة MP3 سليمة.`;
    case 4:
      return `تعذر تشغيل الملف الصوتي${label} على متصفح الهاتف (تأكد من وجود رابط HTTPS عام وصالح من Supabase Storage).`;
    default:
      return `تعذر تشغيل الملف الصوتي${label}. اضغط على زر الموسيقى لإعادة المحاولة.`;
  }
}

function triggerSequentialAdvance() {
  if (advancingToNextTrack) return;
  if (
    !playbackAllowed ||
    !state.adminEnabled ||
    state.userMuted ||
    isAdActive() ||
    state.tracks.length === 0
  ) {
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
    bgAudioEl.loop = state.tracks.length <= 1;
    bgAudioEl.preload = 'metadata';
    bgAudioEl.setAttribute('playsinline', 'true');
    bgAudioEl.setAttribute('webkit-playsinline', 'true');
    bgAudioEl.dataset.hmRole = 'background-music';

    bgAudioEl.addEventListener('playing', () => {
      if (isAdActive()) {
        bgAudioEl?.pause();
        updateState({ isPlaying: false, pausedByAd: true });
        return;
      }
      advancingToNextTrack = false;
      consecutiveErrors = 0;
      updateState({ isPlaying: true, awaitingGesture: false, error: null });
    });

    bgAudioEl.addEventListener('pause', () => {
      if (!bgAudioEl?.ended && !advancingToNextTrack) {
        updateState({ isPlaying: false });
      }
    });

    bgAudioEl.addEventListener('ended', () => {
      triggerSequentialAdvance();
    });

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
      const failedTrack = getActiveTrack();
      const failedUrl = failedTrack ? resolvePlayableAudioUrl(failedTrack.url) : null;
      const errMessage = describeAudioError(bgAudioEl, failedTrack?.title);
      consecutiveErrors += 1;

      if (
        playbackAllowed &&
        state.tracks.length > 1 &&
        consecutiveErrors < state.tracks.length &&
        state.adminEnabled &&
        !state.userMuted
      ) {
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
        awaitingGesture: false,
        error: errMessage,
      });

      if (failedUrl && typeof fetch !== 'undefined') {
        void fetch(failedUrl, { method: 'HEAD', cache: 'no-store' })
          .then((res) => {
            if (res.status === 404 && getActiveTrack()?.id === failedTrack?.id) {
              const label = failedTrack?.title ? ` (${failedTrack.title})` : '';
              updateState({
                isPlaying: false,
                awaitingGesture: false,
                error: `الملف الصوتي غير موجود على الخادم (404)${label} — أعد رفعه من لوحة الإدارة أو استخدم رابط HTTPS دائم.`,
              });
            }
          })
          .catch(() => {
            // Keep default media error message
          });
      }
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
        }, 700);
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
    if (
      !playbackAllowed ||
      !state.adminEnabled ||
      state.userMuted ||
      isAdActive() ||
      state.tracks.length === 0
    ) {
      return false;
    }
    if (typeof document !== 'undefined' && document.hidden) {
      return false;
    }

    const track = getActiveTrack();
    if (!track) {
      updateState({ isPlaying: false, awaitingGesture: false });
      return false;
    }

    const playableUrl = resolvePlayableAudioUrl(track.url);
    if (!playableUrl) {
      updateState({
        isPlaying: false,
        awaitingGesture: false,
        error: `رابط المقطع "${track.title}" غير صالح أو غير مدعوم.`,
      });
      return false;
    }

    const audio = getOrCreateBgAudio();
    if (!audio) return false;

    audio.loop = state.tracks.length <= 1;
    const targetVol = clampVolume(state.adminVolume) / 100;
    audio.volume = targetVol;
    audio.muted = state.userMuted || targetVol <= 0;

    if (loadedTrackUrl !== playableUrl) {
      loadedTrackUrl = playableUrl;
      audio.src = playableUrl;
      try {
        audio.load();
      } catch {
        // Ignore load errors on older browsers
      }
    }

    if (!audio.paused) {
      updateState({ isPlaying: true, awaitingGesture: false, error: null });
      return true;
    }

    try {
      await attemptPlayWithCanPlayRetry(audio);
      if (!playbackAllowed || !state.adminEnabled || state.userMuted || isAdActive()) {
        if (!audio.paused) {
          audio.pause();
        }
        updateState({
          isPlaying: false,
          pausedByAd: isAdActive() ? true : state.pausedByAd,
        });
        return false;
      }
      consecutiveErrors = 0;
      updateState({ isPlaying: true, awaitingGesture: false, error: null });
      return true;
    } catch (err) {
      if (err instanceof Error && err.name === 'NotAllowedError') {
        updateState({ isPlaying: false, awaitingGesture: true, error: null });
      } else {
        updateState({
          isPlaying: false,
          error: describeAudioError(audio, track.title),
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

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pauseInternal('background');
    } else if (
      playbackAllowed &&
      state.adminEnabled &&
      !state.userMuted &&
      !isAdActive() &&
      state.tracks.length > 0 &&
      !state.error
    ) {
      void tryStartPlayback();
    }
  });

  window.addEventListener('pagehide', () => {
    pauseInternal('background');
  });

  const syncDomAdMedia = () => {
    const mediaEls = document.querySelectorAll<HTMLMediaElement>('[data-hm-ad-media="true"]');
    const anyPlaying = Array.from(mediaEls).some((el) => !el.paused && !el.ended);
    notifyAdAudioActive(anyPlaying, 'ad-media-element');
  };

  document.addEventListener(
    'play',
    (event) => {
      const target = event.target;
      if (
        target instanceof HTMLMediaElement &&
        target !== bgAudioEl &&
        target.dataset?.hmRole !== 'background-music' &&
        target.dataset?.hmAdMedia === 'true'
      ) {
        notifyAdAudioActive(true, 'ad-media-element');
      }
    },
    true
  );

  document.addEventListener(
    'pause',
    (event) => {
      if (
        event.target instanceof HTMLMediaElement &&
        event.target.dataset?.hmAdMedia === 'true'
      ) {
        syncDomAdMedia();
      }
    },
    true
  );

  document.addEventListener(
    'ended',
    (event) => {
      if (
        event.target instanceof HTMLMediaElement &&
        event.target.dataset?.hmAdMedia === 'true'
      ) {
        syncDomAdMedia();
      }
    },
    true
  );

  const handleUserActivation = (event: Event) => {
    const targetEl = event.target instanceof Element ? event.target : null;
    if (targetEl && targetEl.closest('[data-hm-ad-player], [data-hm-ad-media]')) {
      return;
    }
    if (
      playbackAllowed &&
      state.adminEnabled &&
      !state.userMuted &&
      !isAdActive() &&
      state.tracks.length > 0 &&
      !state.isPlaying &&
      !state.error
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

export async function playBackgroundTrackById(
  trackId: string,
  forceRestart = true
): Promise<BackgroundMusicTrack | null> {
  const index = state.tracks.findIndex((t) => t.id === trackId);
  if (index === -1) return null;
  const track = state.tracks[index];
  const playableUrl = resolvePlayableAudioUrl(track.url);

  updateState({
    activeTrackId: track.id,
    activeTrackTitle: track.title,
    activeTrackIndex: index,
    userMuted: false,
    error: playableUrl ? null : `رابط المقطع "${track.title}" غير صالح.`,
  });

  try {
    window.localStorage.setItem(USER_MUTE_STORAGE_KEY, '0');
  } catch {
    // Ignore storage errors
  }

  if (!playableUrl) return track;

  const audio = getOrCreateBgAudio();
  if (!audio) return track;

  audio.loop = state.tracks.length <= 1;
  if (forceRestart || loadedTrackUrl !== playableUrl) {
    loadedTrackUrl = playableUrl;
    audio.src = playableUrl;
    try {
      audio.load();
    } catch {
      // Ignore load errors
    }
  }

  if (playbackAllowed && state.adminEnabled && !isAdActive()) {
    await tryStartPlayback();
  }
  return track;
}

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

  if (
    triggerImmediatePlay &&
    state.adminEnabled &&
    !state.userMuted &&
    !isAdActive() &&
    state.tracks.length > 0
  ) {
    void tryStartPlayback();
  }
}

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

export function syncBackgroundMusicSettings(settings: Partial<AppMaintenanceSettings>): void {
  const prevTrackUrl = getActiveTrack()?.url || '';

  const nextTracks = Array.isArray(settings.bg_music_tracks)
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

  if (nextTracks.length === 0) {
    lastSyncedAdminActiveId = null;
    loadedTrackUrl = '';
    consecutiveErrors = 0;
    if (bgAudioEl) {
      try {
        bgAudioEl.pause();
        bgAudioEl.removeAttribute('src');
        bgAudioEl.load();
      } catch {
        // Ignore cleanup errors
      }
    }
    state = {
      ...state,
      adminEnabled: nextEnabled,
      adminVolume: nextVolume,
      activeTrackId: '',
      activeTrackTitle: '',
      activeTrackIndex: 0,
      tracks: [],
      isPlaying: false,
      pausedByAd: false,
      awaitingGesture: false,
      error: null,
    };
    notify();
    return;
  }

  const adminSelectedId =
    typeof settings.bg_music_active_id === 'string' && settings.bg_music_active_id.trim()
      ? settings.bg_music_active_id.trim()
      : null;

  const adminChangedStartTrack =
    Boolean(adminSelectedId) && adminSelectedId !== lastSyncedAdminActiveId;
  if (adminSelectedId) {
    lastSyncedAdminActiveId = adminSelectedId;
  }

  const desiredTrackId =
    adminChangedStartTrack && nextTracks.some((t) => t.id === adminSelectedId)
      ? adminSelectedId!
      : nextTracks.some((t) => t.id === state.activeTrackId)
        ? state.activeTrackId
        : adminSelectedId && nextTracks.some((t) => t.id === adminSelectedId)
          ? adminSelectedId
          : nextTracks[0].id;

  const resolvedIndex = Math.max(
    0,
    nextTracks.findIndex((t) => t.id === desiredTrackId)
  );
  const resolvedTrack = nextTracks[resolvedIndex] || nextTracks[0];
  const trackChanged = resolvedTrack.url !== prevTrackUrl;

  state = {
    ...state,
    adminEnabled: nextEnabled,
    adminVolume: nextVolume,
    activeTrackId: resolvedTrack.id,
    activeTrackTitle: resolvedTrack.title,
    activeTrackIndex: resolvedIndex,
    tracks: nextTracks,
    error: trackChanged ? null : state.error,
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

  const playableUrl = resolvePlayableAudioUrl(resolvedTrack.url);
  if (trackChanged && playableUrl) {
    consecutiveErrors = 0;
    const wasPlaying = !audio.paused;
    loadedTrackUrl = playableUrl;
    audio.src = playableUrl;
    try {
      audio.load();
    } catch {
      // Ignore load errors
    }
    if ((wasPlaying || state.adminEnabled) && !isAdActive()) {
      void tryStartPlayback();
    }
    return;
  }

  if (!isAdActive() && audio.paused && !state.error) {
    void tryStartPlayback();
  }
}

export function notifyAdAudioActive(active: boolean, sourceId = 'default'): void {
  if (active) {
    activeAdSources.add(sourceId);
    if (bgAudioEl && !bgAudioEl.paused) {
      pauseInternal('ad');
    } else {
      updateState({ isPlaying: false, pausedByAd: true });
    }
    return;
  }

  activeAdSources.delete(sourceId);
  if (activeAdSources.size > 0) {
    return;
  }

  const shouldResume = state.pausedByAd || (state.adminEnabled && !state.userMuted);
  updateState({ pausedByAd: false });
  if (
    shouldResume &&
    playbackAllowed &&
    state.adminEnabled &&
    !state.userMuted &&
    state.tracks.length > 0 &&
    !state.error
  ) {
    void tryStartPlayback();
  }
}

export function clearBackgroundMusicError(): void {
  updateState({ error: null });
}

export function toggleUserBackgroundMusicMute():
  | 'playing'
  | 'muted'
  | 'empty'
  | 'paused_by_ad'
  | 'unavailable' {
  if (state.tracks.length === 0) {
    updateState({ isPlaying: false, awaitingGesture: false });
    return 'empty';
  }

  if (!state.userMuted && !state.isPlaying) {
    if (isAdActive()) {
      return 'paused_by_ad';
    }
    if (!playbackAllowed || !state.adminEnabled) {
      return 'unavailable';
    }
    const hadError = Boolean(state.error);
    consecutiveErrors = 0;
    if (hadError) {
      loadedTrackUrl = '';
    }
    updateState({ error: null, awaitingGesture: false });
    void tryStartPlayback();
    return 'playing';
  }

  const nextMuted = !state.userMuted;
  try {
    window.localStorage.setItem(USER_MUTE_STORAGE_KEY, nextMuted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }

  const hadError = Boolean(state.error);
  updateState({ userMuted: nextMuted, error: null });

  if (nextMuted) {
    pauseInternal('user');
    return 'muted';
  }

  if (isAdActive()) {
    updateState({ pausedByAd: true });
    return 'paused_by_ad';
  }

  if (!playbackAllowed || !state.adminEnabled) {
    return 'unavailable';
  }

  consecutiveErrors = 0;
  if (hadError) {
    loadedTrackUrl = '';
  }
  void tryStartPlayback();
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
