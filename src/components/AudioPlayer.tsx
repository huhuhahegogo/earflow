import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { AccentType, PlaybackSpeed } from '../types/learning';
import {
  estimateSpeechDurationMs,
  speakEnglishText,
  type SpeechController,
} from '../utils/speech';
import { SpeakerWaveIndicator } from './MotionPrimitives';

export interface UseAudioPlaybackOptions {
  text: string;
  speed: PlaybackSpeed;
  accent: AccentType;
  onClipPlayed?: () => void;
}

const SPEED_OPTIONS: { value: PlaybackSpeed; label: string }[] = [
  { value: 0.7, label: '0.7x' },
  { value: 0.85, label: '0.85x' },
  { value: 1.0, label: '1.0x' },
  { value: 1.2, label: '1.2x' },
];

const BAR_HEIGHTS = [
  0.35, 0.55, 0.8, 0.45, 0.92, 0.65, 0.4, 0.75, 0.95, 0.55, 0.7, 0.85, 0.5, 0.6,
  0.9, 0.72, 0.42, 0.78, 0.96, 0.62, 0.48, 0.84, 0.68, 0.52,
];

export function useAudioPlayback({
  text,
  speed,
  accent,
  onClipPlayed,
}: UseAudioPlaybackOptions) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [playCount, setPlayCount] = useState(0);
  const controllerRef = useRef<SpeechController | null>(null);

  const stopPlayback = useCallback(() => {
    controllerRef.current?.stop();
    controllerRef.current = null;
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    stopPlayback();
    setProgress(0);
    setPlayCount(0);
    return () => {
      controllerRef.current?.stop();
    };
  }, [text, stopPlayback]);

  const startPlayback = useCallback(() => {
    stopPlayback();
    setIsPlaying(true);
    setProgress(0);
    setPlayCount((c) => c + 1);
    onClipPlayed?.();

    controllerRef.current = speakEnglishText(text, {
      speed,
      accent,
      onProgress: (ratio) => setProgress(ratio),
      onEnd: () => {
        setIsPlaying(false);
        setProgress(1);
        controllerRef.current = null;
      },
    });
  }, [accent, onClipPlayed, speed, stopPlayback, text]);

  const togglePlay = useCallback(() => {
    if (isPlaying) {
      stopPlayback();
    } else {
      startPlayback();
    }
  }, [isPlaying, startPlayback, stopPlayback]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlay]);

  const estimatedSeconds = (estimateSpeechDurationMs(text, speed) / 1000).toFixed(1);

  return {
    isPlaying,
    progress,
    playCount,
    estimatedSeconds,
    startPlayback,
    stopPlayback,
    togglePlay,
  };
}

interface AudioWaveformCardProps {
  isPlaying: boolean;
  progress: number;
  playCount: number;
  estimatedSeconds: string;
  onTogglePlay: () => void;
}

export function AudioWaveformCard({
  isPlaying,
  progress,
  playCount,
  estimatedSeconds,
  onTogglePlay,
}: AudioWaveformCardProps) {
  const needsFirstPlay = playCount === 0 && !isPlaying;

  return (
    <div
      className={`ef-glass-card rounded-[22px] p-4 transition-all duration-200 ${
        isPlaying
          ? 'ring-2 ring-[#3B82F6]/45 shadow-[0_12px_28px_-12px_rgba(37,99,235,0.28)]'
          : needsFirstPlay
          ? 'ring-1 ring-[#93C5FD]/60'
          : ''
      }`}
    >
      <div className="flex items-center gap-3.5">
        {/* Prominent Hero Play / Pause Button */}
        <button
          type="button"
          onClick={onTogglePlay}
          data-testid="hero-play-button"
          aria-label={isPlaying ? '暫停播放題目音檔' : '播放題目音檔'}
          className={`ef-pressable ef-primary-pill-cta relative w-14 h-14 rounded-full flex items-center justify-center shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
            isPlaying ? 'ring-4 ring-[#BFDBFE]/80' : ''
          }`}
        >
          {needsFirstPlay && (
            <span
              aria-hidden="true"
              className="ef-play-pulse absolute inset-0 rounded-full bg-[#3B82F6] pointer-events-none"
            />
          )}
          {isPlaying ? (
            <Pause className="relative z-10 w-6 h-6 fill-current" />
          ) : (
            <Play className="relative z-10 w-6 h-6 fill-current ml-0.5" />
          )}
        </button>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div
              className={`flex items-center gap-1.5 text-xs font-semibold transition-colors duration-200 min-w-0 ${
                isPlaying ? 'text-[#2563EB]' : 'text-[#132238]'
              }`}
            >
              <SpeakerWaveIndicator active={isPlaying} showBars iconClassName="w-3.5 h-3.5" />
              <span className="truncate">
                {isPlaying
                  ? '正在播放題目語音...'
                  : playCount > 0
                  ? '點擊播放鍵再次重聽'
                  : '點擊播放題目語音'}
              </span>
            </div>
            <span className="text-[11px] font-mono text-[#526885] tabular-nums shrink-0">
              {estimatedSeconds}s · {playCount} 次
            </span>
          </div>

          <div
            data-testid="waveform-bars"
            className="ef-inset-well h-10 flex items-center gap-1 px-3 rounded-[14px]"
            aria-hidden="true"
          >
            {BAR_HEIGHTS.map((baseHeight, idx) => {
              const barPosition = (idx + 1) / BAR_HEIGHTS.length;
              const isFilled = progress >= barPosition;
              const activePulse = isPlaying && Math.abs(progress - barPosition) < 0.16;
              const scale = activePulse ? Math.min(1, baseHeight + 0.24) : baseHeight;

              return (
                <div key={idx} className="flex-1 h-5 flex items-center justify-center">
                  <div
                    style={{
                      transform: `scaleY(${scale})`,
                      animationDelay: isPlaying ? `${(idx % 5) * 90}ms` : undefined,
                    }}
                    className={`w-full h-full rounded-full transition-transform duration-200 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] origin-center ${
                      activePulse ? 'ef-waveform-dance ' : ''
                    }${isFilled ? 'bg-[#2B6CE6]' : activePulse ? 'bg-[#60A5FA]' : 'bg-[#C4D8F2]'}`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

interface AudioThumbControlsProps {
  isPlaying: boolean;
  speed: PlaybackSpeed;
  onTogglePlay: () => void;
  onReplay: () => void;
  onSpeedChange: (speed: PlaybackSpeed) => void;
}

export function AudioThumbControls({
  isPlaying,
  speed,
  onTogglePlay,
  onReplay,
  onSpeedChange,
}: AudioThumbControlsProps) {
  const activeSpeedIndex = Math.max(
    0,
    SPEED_OPTIONS.findIndex((opt) => opt.value === speed)
  );

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={onTogglePlay}
        data-testid="dock-play-button"
        aria-label={isPlaying ? '暫停播放英文音檔' : '播放英文音檔'}
        className={`ef-pressable ef-primary-pill-cta flex-1 min-h-[46px] px-3.5 inline-flex items-center justify-center gap-2 text-sm font-semibold rounded-full whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
          isPlaying ? 'ring-2 ring-[#93C5FD]' : ''
        }`}
      >
        {isPlaying ? (
          <Pause className="w-4 h-4 fill-current shrink-0" />
        ) : (
          <Play className="w-4 h-4 fill-current shrink-0" />
        )}
        <span>{isPlaying ? '暫停播放' : '播放音檔'}</span>
      </button>

      <button
        type="button"
        onClick={onReplay}
        aria-label="重新播放"
        title="重新播放"
        className="ef-pressable ef-glass-icon-btn w-[46px] h-[46px] inline-flex items-center justify-center text-[#132238] hover:text-[#2563EB] rounded-full shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
      >
        <RotateCcw className="w-4 h-4 shrink-0" />
      </button>

      <div
        role="group"
        aria-label="語速調整"
        className="relative grid grid-cols-4 p-0.5 bg-[#EBF3FD] border border-[#D4E4F8] rounded-full shrink-0"
      >
        <div
          aria-hidden="true"
          style={{ transform: `translate3d(${activeSpeedIndex * 100}%, 0, 0)` }}
          className="ef-spring-slider absolute top-0.5 bottom-0.5 left-0.5 w-[calc((100%-4px)/4)] bg-white rounded-full shadow-[0_2px_8px_-2px_rgba(37,99,235,0.22)] pointer-events-none"
        />
        {SPEED_OPTIONS.map((opt) => {
          const active = speed === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSpeedChange(opt.value)}
              className={`ef-pressable relative z-10 min-h-[40px] px-1.5 text-[11px] font-mono rounded-full whitespace-nowrap ${
                active
                  ? 'text-[#2563EB] font-semibold'
                  : 'font-medium text-[#526885] hover:text-[#132238]'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
