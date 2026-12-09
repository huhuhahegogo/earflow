import { ChevronLeft, Settings2 } from 'lucide-react';
import type { AppView, PlaybackSpeed } from '../types/learning';
import { formatSpeed } from '../utils/progression';
import { CountUpNumber } from './MotionPrimitives';

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  inLesson: boolean;
  lessonTitle?: string;
  lessonProgressPercent?: number;
  lessonStepLabel?: string;
  currentSpeed?: PlaybackSpeed;
  xp: number;
  streakDays: number;
  onExitLesson: () => void;
}

export function TopBar({
  activeView,
  onNavigate,
  inLesson,
  lessonTitle,
  lessonProgressPercent = 0,
  lessonStepLabel,
  currentSpeed,
  xp,
  streakDays,
  onExitLesson,
}: TopBarProps) {
  const clampedScale = Math.max(0.04, Math.min(1, lessonProgressPercent / 100));

  return (
    <header className="shrink-0 z-30 bg-[#FAFAFA]/95 backdrop-blur-md border-b border-[#E5E7EB]">
      {inLesson && (
        <div className="px-4 sm:px-5 pt-2.5">
          <div
            data-testid="lesson-progress-bar"
            aria-label="課程完成進度"
            className="h-1 w-full bg-[#E5E7EB] rounded-full overflow-hidden"
          >
            <div
              className="h-full w-full bg-[#2563EB] rounded-full origin-left transition-transform duration-500 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] ef-progress-shimmer"
              style={{ transform: `scaleX(${clampedScale})` }}
            />
          </div>
        </div>
      )}

      <div className="h-14 px-4 flex items-center justify-between gap-2">
        {inLesson ? (
          <>
            <button
              type="button"
              onClick={onExitLesson}
              className="ef-pressable min-h-[44px] -ml-1 px-2 inline-flex items-center gap-0.5 text-sm font-medium text-[#111827] hover:text-[#2563EB] rounded-[12px] shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
              <span>離開</span>
            </button>

            <div className="min-w-0 text-center">
              <div className="text-sm font-semibold text-[#111827] truncate">
                {lessonTitle ?? '聽力練習'}
              </div>
              {lessonStepLabel && (
                <div className="text-[11px] font-mono text-[#6B7280] tabular-nums">
                  {lessonStepLabel}
                </div>
              )}
            </div>

            <div className="min-w-[44px] text-right text-xs font-mono font-semibold text-[#2563EB] tabular-nums shrink-0">
              {formatSpeed(currentSpeed ?? 1.0)}
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onNavigate('roadmap')}
              className="ef-pressable font-display text-lg font-bold tracking-tight text-[#111827] rounded-[10px] px-1 -ml-1 whitespace-nowrap shrink-0"
            >
              EarFlow
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-1.5 text-xs text-[#6B7280] font-mono tabular-nums whitespace-nowrap">
                <CountUpNumber value={streakDays} format={(v) => `${v} 天`} />
                <span aria-hidden="true" className="text-[#E5E7EB]">·</span>
                <CountUpNumber
                  value={xp}
                  format={(v) => `${v} XP`}
                  className="font-semibold text-[#2563EB]"
                />
              </div>

              <button
                type="button"
                onClick={() => onNavigate('stats')}
                aria-label="前往偏好設定與統計"
                className={`ef-pressable w-9 h-9 rounded-[12px] border flex items-center justify-center ${
                  activeView === 'stats'
                    ? 'bg-white border-[#2563EB] text-[#2563EB]'
                    : 'bg-white border-[#E5E7EB] text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                <Settings2 className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
