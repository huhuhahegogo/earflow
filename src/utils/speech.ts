import type { AccentType, PlaybackSpeed } from '../types/learning';

export interface SpeechController {
  stop: () => void;
}

export interface VoiceOptionInfo {
  voiceURI: string;
  name: string;
  lang: string;
  score: number;
  qualityLabel: string;
}

let activePreferredVoiceURI: string = '';

export function setPreferredVoiceURI(voiceURI?: string): void {
  activePreferredVoiceURI = (voiceURI ?? '').trim();
}

export function getPreferredVoiceURI(): string {
  return activePreferredVoiceURI;
}

export function estimateSpeechDurationMs(text: string, speed: PlaybackSpeed): number {
  const wordCount = Math.max(1, text.trim().split(/\s+/).length);
  const wordsPerSecond = 2.4 * speed;
  const clauses = splitIntoNaturalClauses(text);
  const pauseMs = Math.max(0, clauses.length - 1) * 190;
  return Math.max(1100, Math.round((wordCount / wordsPerSecond) * 1000) + pauseMs + 350);
}

/**
 * Returns true when an option label is English (contains Latin letters and no CJK characters)
 * so tapping the option directly reads it aloud with the English voice.
 */
export function shouldSpeakOptionText(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const hasLatin = /[A-Za-z]/.test(trimmed);
  const hasCjk = /[\u3400-\u9FFF\uF900-\uFAFF]/.test(trimmed);
  return hasLatin && !hasCjk;
}

const NOVELTY_OR_ROBOTIC_PATTERNS = [
  'albert',
  'bad news',
  'bahh',
  'bells',
  'boing',
  'bubbles',
  'cellos',
  'espeak',
  'fred',
  'good news',
  'hysterical',
  'jester',
  'junior',
  'kathy',
  'organ',
  'princess',
  'ralph',
  'superstar',
  'trinoids',
  'whisper',
  'wobble',
  'zarvox',
  'eloquence',
];

const PREMIUM_VOICE_PATTERNS = [
  'aria',
  'jenny',
  'guy',
  'andrew',
  'emma',
  'brian',
  'ava',
  'michelle',
  'christopher',
  'steffan',
  'roger',
  'eric',
  'ana',
  'samantha',
  'allison',
  'zoe',
  'evan',
  'nathan',
  'nicky',
  'google us english',
  'siri',
];

/**
 * Pure voice quality scorer: ranks Microsoft Natural Online, Apple Siri/Enhanced/Premium,
 * and Google US English voices highest while penalizing robotic or novelty voices.
 */
export function scoreEnglishVoice(
  voice: { name: string; lang: string; localService?: boolean },
  accent: AccentType = 'en-US'
): number {
  const lang = voice.lang.toLowerCase().replace('_', '-');
  const target = accent.toLowerCase();
  const name = voice.name.toLowerCase();

  if (!lang.startsWith('en')) return -1;

  for (const bad of NOVELTY_OR_ROBOTIC_PATTERNS) {
    if (name.includes(bad)) return -1;
  }

  let score = 10;
  if (lang === target) score += 45;
  else if (lang === 'en-ca' || lang === 'en-gb' || lang === 'en-au') score += 22;
  else score += 12;

  if (name.includes('natural') || name.includes('neural')) score += 65;
  if (name.includes('online')) score += 20;
  if (name.includes('enhanced') || name.includes('premium')) score += 40;
  if (name.includes('multilingual')) score += 18;

  for (const good of PREMIUM_VOICE_PATTERNS) {
    if (name.includes(good)) {
      score += 32;
      break;
    }
  }

  if (voice.localService === false) score += 14;
  if (name.includes('compact')) score -= 18;

  return score;
}

function getVoiceQualityLabel(score: number): string {
  if (score >= 120) return '自然神經人聲';
  if (score >= 85) return '高清晰人聲';
  return '系統語音';
}

/**
 * Returns ranked high-quality English voices currently available in the user's browser.
 */
export function getRankedEnglishVoices(accent: AccentType = 'en-US'): VoiceOptionInfo[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return [];

  const ranked: VoiceOptionInfo[] = [];
  for (const v of voices) {
    const score = scoreEnglishVoice(v, accent);
    if (score < 0) continue;
    ranked.push({
      voiceURI: v.voiceURI,
      name: v.name,
      lang: v.lang,
      score,
      qualityLabel: getVoiceQualityLabel(score),
    });
  }

  ranked.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return ranked;
}

/**
 * Splits longer spoken utterances into natural conversational clauses at strong punctuation
 * boundaries (. ! ? ; —) so playback breathes naturally instead of sounding flat or rushed.
 */
export function splitIntoNaturalClauses(text: string): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= 42) return [cleaned];

  // Split at sentence endings (? ! .) or semicolons/em-dashes while preserving punctuation
  const rawParts = cleaned
    .split(/(?<=[.!?])\s+|(?<=[;—])\s*/g)
    .map((p) => p.trim())
    .filter(Boolean);

  if (rawParts.length <= 1) return [cleaned];

  // Merge tiny fragments (<= 14 chars, e.g. "Oh no!" or "Yeah,") with their neighbor so speech stays fluid
  const merged: string[] = [];
  for (const part of rawParts) {
    if (merged.length > 0 && part.length <= 12) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${part}`;
    } else {
      merged.push(part);
    }
  }
  return merged;
}

function hashText(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function selectVoiceForText(
  text: string,
  accent: AccentType,
  preferredVoiceURI?: string
): { voice: SpeechSynthesisVoice | null; naturalPitch: number } {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { voice: null, naturalPitch: 1.0 };
  }
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return { voice: null, naturalPitch: 1.0 };

  const targetUri = (preferredVoiceURI ?? activePreferredVoiceURI).trim();
  if (targetUri) {
    const exact = voices.find((v) => v.voiceURI === targetUri);
    if (exact) {
      return { voice: exact, naturalPitch: 1.0 };
    }
  }

  const scored = voices
    .map((voice) => ({ voice, score: scoreEnglishVoice(voice, accent) }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) return { voice: null, naturalPitch: 1.0 };

  const topScore = scored[0].score;
  // Rotate across up to 4 top-tier natural voices within 22 pts of the best available voice
  const topPool = scored.filter((entry) => entry.score >= topScore - 22).slice(0, 4);
  const h = hashText(text);
  const chosen = topPool[h % topPool.length]?.voice ?? scored[0].voice;

  // Subtle conversational pitch nuance (0.98–1.03) so consecutive prompts feel like real speakers
  const pitchOffsets = [0.99, 1.0, 1.02, 0.98, 1.01];
  const naturalPitch = topPool.length > 1 ? 1.0 : pitchOffsets[h % pitchOffsets.length];

  return { voice: chosen, naturalPitch };
}

// Warm up browser voice list immediately when module loads
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices();
  } catch {
    // Ignore
  }
}

/**
 * Retained as a lightweight no-op so callers stay cleanly decoupled from network prefetching.
 */
export function prefetchEnglishAudio(_text: string): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.getVoices();
    } catch {
      // Ignore
    }
  }
}

export function speakEnglishText(
  text: string,
  options: {
    speed: PlaybackSpeed;
    accent: AccentType;
    preferredVoiceURI?: string;
    onProgress?: (ratio: number) => void;
    onEnd?: () => void;
  }
): SpeechController {
  const { speed, accent, preferredVoiceURI, onProgress, onEnd } = options;
  const trimmed = text.trim();
  const clauses = splitIntoNaturalClauses(trimmed);
  const estimatedMs = estimateSpeechDurationMs(trimmed, speed);

  let stopped = false;
  let finished = false;
  let rafId = 0;
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  let pauseTimer: ReturnType<typeof setTimeout> | null = null;

  const cleanupTimers = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
    if (pauseTimer) {
      clearTimeout(pauseTimer);
      pauseTimer = null;
    }
  };

  const finish = () => {
    if (finished || stopped) return;
    finished = true;
    cleanupTimers();
    onProgress?.(1);
    onEnd?.();
  };

  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const tick = () => {
    if (stopped || finished) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const elapsed = now - startedAt;
    const ratio = Math.min(0.96, elapsed / estimatedMs);
    onProgress?.(ratio);
    rafId = requestAnimationFrame(tick);
  };
  if (typeof requestAnimationFrame !== 'undefined') {
    rafId = requestAnimationFrame(tick);
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window && clauses.length > 0) {
    try {
      window.speechSynthesis.cancel();
      const { voice, naturalPitch } = selectVoiceForText(trimmed, accent, preferredVoiceURI);

      const speakClauseAt = (clauseIndex: number) => {
        if (stopped || finished) return;
        const chunk = clauses[clauseIndex];
        if (!chunk) {
          finish();
          return;
        }

        const utterance = new SpeechSynthesisUtterance(chunk);
        utterance.lang = voice?.lang || accent;
        utterance.rate = speed;
        utterance.pitch = naturalPitch;
        if (voice) {
          utterance.voice = voice;
        }

        utterance.onend = () => {
          if (stopped || finished) return;
          if (clauseIndex + 1 < clauses.length) {
            const pauseMs = Math.round(185 / Math.max(0.7, speed));
            pauseTimer = setTimeout(() => {
              speakClauseAt(clauseIndex + 1);
            }, pauseMs);
          } else {
            finish();
          }
        };

        utterance.onerror = () => {
          if (stopped || finished) return;
          finish();
        };

        window.speechSynthesis.speak(utterance);
      };

      speakClauseAt(0);
    } catch {
      // Fall through to deterministic timer
    }
  }

  fallbackTimer = setTimeout(() => {
    finish();
  }, estimatedMs + 1200);

  return {
    stop: () => {
      stopped = true;
      cleanupTimers();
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
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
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
    const scheduleNote = (
      freq: number,
      startOffset: number,
      duration: number,
      type: OscillatorType,
      gainPeak: number
    ) => {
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
      scheduleNote(783.99, 0.18, 0.28, 'sine', 0.1);
    }
  } catch {
    // Audio feedback is optional
  }
}
