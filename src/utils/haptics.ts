// Web Audio API subtle tactile click synthesizer + device vibration

let audioCtx: AudioContext | null = null;
let soundEnabled = true;

export function setHapticSoundEnabled(enabled: boolean): void {
  soundEnabled = enabled;
}

export function isHapticSoundEnabled(): boolean {
  return soundEnabled;
}

export function playHapticFeedback(kind: 'tap' | 'success' | 'alert' = 'tap'): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      if (kind === 'alert') {
        // Urgent triple warning buzz for allergens/hazards
        navigator.vibrate([70, 45, 70, 45, 100]);
      } else if (kind === 'success') {
        // Reassuring crisp double pulse for safe scan / confirmed action
        navigator.vibrate([18, 35, 26]);
      } else {
        navigator.vibrate(10);
      }
    } catch {
      // Ignore vibration errors on restricted devices
    }
  }

  if (!soundEnabled || typeof window === 'undefined') {
    return;
  }

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    const now = audioCtx.currentTime;

    if (kind === 'tap') {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(580, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.032);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.038);
    } else if (kind === 'success') {
      // Warm reassuring ascending major chime (C5 -> E5 -> G5)
      const notes = [523.25, 659.25, 783.99];
      notes.forEach((freq, idx) => {
        if (!audioCtx) return;
        const startAt = now + idx * 0.055;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, startAt);
        gain.gain.setValueAtTime(0.001, startAt);
        gain.gain.linearRampToValueAtTime(0.07, startAt + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.16);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(startAt);
        osc.stop(startAt + 0.17);
      });
    } else {
      // Clear descending two-pulse warning chime for unsafe products
      const pulses = [
        { start: 0, freqStart: 420, freqEnd: 280 },
        { start: 0.13, freqStart: 380, freqEnd: 230 },
      ];
      pulses.forEach((pulse) => {
        if (!audioCtx) return;
        const startAt = now + pulse.start;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(pulse.freqStart, startAt);
        osc.frequency.exponentialRampToValueAtTime(pulse.freqEnd, startAt + 0.1);
        gain.gain.setValueAtTime(0.09, startAt);
        gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.11);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(startAt);
        osc.stop(startAt + 0.12);
      });
    }
  } catch {
    // Ignore audio context restrictions before user gesture
  }
}
