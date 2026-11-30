import { useEffect, useState } from 'react';

export interface AdVoiceState {
  activeAdId: string | null;
  status: 'idle' | 'loading' | 'playing';
  error: string | null;
  lastScript: string | null;
}

let state: AdVoiceState = {
  activeAdId: null,
  status: 'idle',
  error: null,
  lastScript: null,
};

const listeners = new Set<(s: AdVoiceState) => void>();
const memoryAudioCache = new Map<string, string>();
let currentAudio: HTMLAudioElement | null = null;
let chimeCtx: AudioContext | null = null;

function notify() {
  const snapshot = { ...state };
  listeners.forEach((cb) => cb(snapshot));
}

function playCommercialChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!chimeCtx) {
      chimeCtx = new AudioCtx();
    }
    if (chimeCtx.state === 'suspended') {
      void chimeCtx.resume();
    }
    const now = chimeCtx.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      if (!chimeCtx) return;
      const osc = chimeCtx.createOscillator();
      const gain = chimeCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.065);
      gain.gain.setValueAtTime(0.045, now + idx * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.14);
      osc.connect(gain);
      gain.connect(chimeCtx.destination);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.15);
    });
  } catch {
    // Ignore autoplay restriction
  }
}

export function stopAdVoice() {
  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
    currentAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
  state = {
    activeAdId: null,
    status: 'idle',
    error: null,
    lastScript: state.lastScript,
  };
  notify();
}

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
  const sponsorPart = input.sponsor ? `إعلان ${input.sponsor}. ` : '';
  if (input.discountPercent && input.discountPercent > 0) {
    return `أهلاً بكم في هيلث ماتش! ${sponsorPart}${input.headline}. استفد من خصم ${input.discountPercent} في المية باستخدام كود ${input.promoCode}.`;
  }
  return `أهلاً بكم في هيلث ماتش! ${sponsorPart}${input.headline}. استخدم كود ${input.promoCode} عند الطلب.`;
}

export async function toggleAdVoicePlayback(options: {
  adId: string;
  script: string;
  voiceName?: 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';
}): Promise<void> {
  const safeId = options.adId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'promo_ad';
  const wasSameAd = state.activeAdId === options.adId && state.status !== 'idle';

  stopAdVoice();
  if (wasSameAd) {
    return;
  }

  playCommercialChime();
  state = {
    activeAdId: options.adId,
    status: 'loading',
    error: null,
    lastScript: options.script,
  };
  notify();

  const cacheKey = `${safeId}:${options.voiceName || 'Kore'}:${options.script}`;

  try {
    let dataUrl = memoryAudioCache.get(cacheKey);
    if (!dataUrl) {
      const res = await fetch('/api/ads/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          adId: safeId,
          script: options.script,
          voiceName: options.voiceName || 'Kore',
        }),
      });
      const data = (await res.json()) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'تعذر تشغيل الصوت الإعلاني الآن.');
      }
      dataUrl = `data:${data.mimeType || 'audio/wav'};base64,${data.audioBase64}`;
      memoryAudioCache.set(cacheKey, dataUrl);
    }

    // Check if user cancelled while loading
    if (state.activeAdId !== options.adId) {
      return;
    }

    const audio = new Audio(dataUrl);
    currentAudio = audio;
    audio.onended = () => {
      if (currentAudio === audio) {
        currentAudio = null;
        state = { activeAdId: null, status: 'idle', error: null, lastScript: options.script };
        notify();
      }
    };
    audio.onerror = () => {
      if (currentAudio === audio) {
        currentAudio = null;
        state = {
          activeAdId: null,
          status: 'idle',
          error: 'تعذر تشغيل ملف الصوت في المتصفح.',
          lastScript: options.script,
        };
        notify();
      }
    };

    state = {
      activeAdId: options.adId,
      status: 'playing',
      error: null,
      lastScript: options.script,
    };
    notify();

    await audio.play();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'تعذر تشغيل الصوت الإعلاني.';
    state = {
      activeAdId: null,
      status: 'idle',
      error: message,
      lastScript: options.script,
    };
    notify();
  }
}

export function playBrowserSpeechFallback(adId: string, script: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }
  stopAdVoice();
  playCommercialChime();
  try {
    const utterance = new SpeechSynthesisUtterance(script);
    utterance.lang = 'ar-EG';
    utterance.rate = 1.02;
    const voices = window.speechSynthesis.getVoices();
    const arabicVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
    if (arabicVoice) {
      utterance.voice = arabicVoice;
    }
    state = { activeAdId: adId, status: 'playing', error: null, lastScript: script };
    notify();
    utterance.onend = () => {
      state = { activeAdId: null, status: 'idle', error: null, lastScript: script };
      notify();
    };
    utterance.onerror = () => {
      state = { activeAdId: null, status: 'idle', error: null, lastScript: script };
      notify();
    };
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}

export function clearAdVoiceError() {
  if (!state.error) return;
  state = { ...state, error: null };
  notify();
}

export function useAdVoicePlayer() {
  const [snapshot, setSnapshot] = useState<AdVoiceState>(() => ({ ...state }));

  useEffect(() => {
    listeners.add(setSnapshot);
    return () => {
      listeners.delete(setSnapshot);
    };
  }, []);

  return snapshot;
}
