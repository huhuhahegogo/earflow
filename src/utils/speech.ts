import type { AccentType, PlaybackSpeed } from '../types/learning';

export interface SpeechController {
  stop: () => void;
}

export function estimateSpeechDurationMs(text: string, speed: PlaybackSpeed): number {
  const wordCount = Math.max(1, text.trim().split(/\s+/).length);
  const wordsPerSecond = 2.4 * speed;
  return Math.max(1200, Math.round((wordCount / wordsPerSecond) * 1000) + 450);
}

/**
 * Returns true when an option label is English (contains Latin letters and no CJK characters)
 * so tapping the option directly reads it aloud with the English TTS voice.
 */
export function shouldSpeakOptionText(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const hasLatin = /[A-Za-z]/.test(trimmed);
  const hasCjk = /[\u3400-\u9FFF\uF900-\uFAFF]/.test(trimmed);
  return hasLatin && !hasCjk;
}

function selectPreferredVoice(accent: AccentType): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  const exactMatch = voices.find((v) => v.lang.toLowerCase() === accent.toLowerCase());
  if (exactMatch) return exactMatch;

  const prefix = accent.split('-')[0].toLowerCase();
  const langMatch = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  return langMatch ?? null;
}

export function speakEnglishText(
  text: string,
  options: {
    speed: PlaybackSpeed;
    accent: AccentType;
    onProgress?: (ratio: number) => void;
    onEnd?: () => void;
  }
): SpeechController {
  const { speed, accent, onProgress, onEnd } = options;
  const estimatedMs = estimateSpeechDurationMs(text, speed);
  const startedAt = performance.now();

  let stopped = false;
  let rafId = 0;
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  let finished = false;

  const finish = () => {
    if (finished || stopped) return;
    finished = true;
    if (rafId) cancelAnimationFrame(rafId);
    if (fallbackTimer) clearTimeout(fallbackTimer);
    onProgress?.(1);
    onEnd?.();
  };

  const tick = () => {
    if (stopped || finished) return;
    const elapsed = performance.now() - startedAt;
    const ratio = Math.min(0.96, elapsed / estimatedMs);
    onProgress?.(ratio);
    rafId = requestAnimationFrame(tick);
  };

  rafId = requestAnimationFrame(tick);

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = accent;
      utterance.rate = speed;
      utterance.pitch = 1.0;

      const voice = selectPreferredVoice(accent);
      if (voice) {
        utterance.voice = voice;
      }

      utterance.onend = () => finish();
      utterance.onerror = () => finish();

      window.speechSynthesis.speak(utterance);
    } catch {
      // Fall back to deterministic timer progression
    }
  }

  // Deterministic safeguard so UI playback state never hangs in headless browsers or muted systems
  fallbackTimer = setTimeout(() => {
    finish();
  }, estimatedMs + 600);

  return {
    stop: () => {
      stopped = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (fallbackTimer) clearTimeout(fallbackTimer);
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // Ignore
        }
      }
    },
  };
}

let sharedAudioCtx: AudioContext | null = null;

export function playFeedbackTone(kind: 'correct' | 'wrong' | 'complete', enabled: boolean): void {
  if (!enabled || typeof window === 'undefined') return;
  const AudioContextCtor =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextCtor) return;

  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioContextCtor();
    }
    const ctx = sharedAudioCtx;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const scheduleNote = (freq: number, startOffset: number, duration: number, type: OscillatorType, gainPeak: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration + 0.02);
    };

    if (kind === 'correct') {
      scheduleNote(523.25, 0, 0.14, 'sine', 0.08);
      scheduleNote(659.25, 0.08, 0.22, 'sine', 0.09);
    } else if (kind === 'wrong') {
      scheduleNote(260, 0, 0.16, 'triangle', 0.06);
      scheduleNote(210, 0.1, 0.22, 'triangle', 0.05);
    } else {
      scheduleNote(523.25, 0, 0.18, 'sine', 0.08);
      scheduleNote(659.25, 0.09, 0.18, 'sine', 0.08);
      scheduleNote(783.99, 0.18, 0.34, 'sine', 0.09);
    }
  } catch {
    // Ignore audio context autoplay errors
  }
}
