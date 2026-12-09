import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { AccentType, PlaybackSpeed } from '../types/learning';
import { estimateSpeechDurationMs, speakEnglishText, type SpeechController } from '../utils/speech';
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
      className={`bg-white rounded-[16px] p-4 border transition-colors duration-200 ${
        isPlaying
          ? 'border-[#2563EB] shadow-sm shadow-blue-600/10'
          : needsFirstPlay
          ? 'border-[#BFDBFE] shadow-sm shadow-blue-600/5'
          : 'border-[#E5E7EB]'
      }`}
    >
      <div className="flex items-center gap-3.5">
        {/* Prominent Hero Play / Pause Button */}
        <button
          type="button"
          onClick={onTogglePlay}
          data-testid="hero-play-button"
          aria-label={isPlaying ? '暫停播放題目音檔' : '播放題目音檔'}
          className={`ef-pressable relative w-14 h-14 rounded-full flex items-center justify-center shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
            isPlaying
              ? 'bg-[#1D4ED8] text-white shadow-lg shadow-blue-600/35 ring-4 ring-[#DBEAFE]'
              : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white shadow-lg shadow-blue-600/30'
          }`}
        >
          {needsFirstPlay && (
            <span
              aria-hidden="true"
              className="ef-play-pulse absolute inset-0 rounded-full bg-[#2563EB] pointer-events-none"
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
                isPlaying ? 'text-[#2563EB]' : 'text-[#111827]'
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
            <span className="text-[11px] font-mono text-[#6B7280] tabular-nums shrink-0">
              {estimatedSeconds}s · {playCount} 次
            </span>
          </div>

          <div
            data-testid="waveform-bars"
            className="h-9 flex items-center gap-1 px-2.5 bg-[#F8FAFC] border border-[#E5E7EB] rounded-[10px]"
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
                    }${isFilled ? 'bg-[#2563EB]' : activePulse ? 'bg-[#93C5FD]' : 'bg-[#D1D5DB]'}`}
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
        className={`ef-pressable flex-1 min-h-[46px] px-3.5 inline-flex items-center justify-center gap-2 text-sm font-bold rounded-[12px] border whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
          isPlaying
            ? 'bg-[#1E40AF] border-[#1E40AF] text-white shadow-md shadow-blue-900/25 ring-2 ring-[#93C5FD]'
            : 'bg-[#2563EB] border-[#2563EB] text-white hover:bg-[#1D4ED8] shadow-md shadow-blue-600/25'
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
        className="ef-pressable w-[46px] h-[46px] inline-flex items-center justify-center text-[#111827] bg-white border border-[#E5E7EB] hover:bg-[#F9FAFB] rounded-[12px] shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
      >
        <RotateCcw className="w-4 h-4 text-[#374151] shrink-0" />
      </button>

      <div
        role="group"
        aria-label="語速調整"
        className="relative grid grid-cols-4 p-0.5 bg-[#F3F4F6] border border-[#E5E7EB] rounded-[12px] shrink-0"
      >
        <div
          aria-hidden="true"
          style={{ transform: `translate3d(${activeSpeedIndex * 100}%, 0, 0)` }}
          className="ef-spring-slider absolute top-0.5 bottom-0.5 left-0.5 w-[calc((100%-4px)/4)] bg-white border border-[#E5E7EB] rounded-[10px] pointer-events-none"
        />
        {SPEED_OPTIONS.map((opt) => {
          const active = speed === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSpeedChange(opt.value)}
              className={`ef-pressable relative z-10 min-h-[40px] px-1.5 text-[11px] font-mono rounded-[10px] whitespace-nowrap ${
                active
                  ? 'text-[#2563EB] font-semibold'
                  : 'font-medium text-[#6B7280] hover:text-[#111827]'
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
