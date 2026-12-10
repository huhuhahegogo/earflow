import { ChevronLeft, Settings2 } from 'lucide-react';
import type { AppView, PlaybackSpeed } from '../types/learning';
import { formatSpeed } from '../utils/progression';
import { CountUpNumber } from './MotionPrimitives';
import { PWAInstallButton } from './PWAInstallButton';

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
    <header className="shrink-0 z-30 bg-white/30 backdrop-blur-xl border-b border-white/55 pt-[env(safe-area-inset-top)]">
      {inLesson && (
        <div className="px-4 sm:px-5 pt-2.5">
          <div
            data-testid="lesson-progress-bar"
            aria-label="課程完成進度"
            className="h-1.5 w-full bg-white/65 border border-white/80 rounded-full overflow-hidden"
          >
            <div
              className="h-full w-full bg-gradient-to-r from-[#4B8DF8] to-[#2563EB] rounded-full origin-left transition-transform duration-500 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] ef-progress-shimmer"
              style={{ transform: `scaleX(${clampedScale})` }}
            />
          </div>
        </div>
      )}

      <div className="h-[60px] px-4 flex items-center justify-between gap-2">
        {inLesson ? (
          <>
            <button
              type="button"
              onClick={onExitLesson}
              className="ef-pressable ef-glass-icon-btn min-h-[40px] pl-2 pr-3 inline-flex items-center gap-0.5 text-xs font-semibold text-[#132238] hover:text-[#2563EB] rounded-full shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>離開</span>
            </button>

            <div className="min-w-0 text-center">
              <div className="text-sm font-semibold text-[#132238] truncate">
                {lessonTitle ?? '聽力練習'}
              </div>
              {lessonStepLabel && (
                <div className="text-[11px] font-mono text-[#516784] tabular-nums">
                  {lessonStepLabel}
                </div>
              )}
            </div>

            <div className="min-w-[54px] h-9 px-2.5 rounded-full ef-glass-icon-btn inline-flex items-center justify-center text-xs font-mono font-semibold text-[#2563EB] tabular-nums shrink-0">
              {formatSpeed(currentSpeed ?? 1.0)}
            </div>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => onNavigate('roadmap')}
              className="ef-pressable inline-flex items-center gap-2 rounded-full px-1 -ml-1 whitespace-nowrap shrink-0"
            >
              <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#4D90F7] to-[#2563EB] text-white inline-flex items-center justify-center text-xs font-display font-bold shadow-[0_6px_14px_-4px_rgba(37,99,235,0.45)]">
                EF
              </span>
              <span className="font-display text-[17px] font-bold tracking-tight text-[#132238]">
                EarFlow
              </span>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <div className="h-9 px-3 rounded-full ef-glass-icon-btn flex items-center gap-1.5 text-xs text-[#516784] font-mono tabular-nums whitespace-nowrap">
                <CountUpNumber value={streakDays} format={(v) => `${v} 天`} />
                <span aria-hidden="true" className="text-[#C5D8F0]">·</span>
                <CountUpNumber
                  value={xp}
                  format={(v) => `${v} XP`}
                  className="font-semibold text-[#2563EB]"
                />
              </div>

              <PWAInstallButton variant="icon" />

              <button
                type="button"
                onClick={() => onNavigate('stats')}
                aria-label="前往偏好設定與統計"
                className={`ef-pressable w-9 h-9 rounded-full flex items-center justify-center ${
                  activeView === 'stats'
                    ? 'bg-gradient-to-br from-[#478CF7] to-[#2563EB] text-white shadow-[0_6px_16px_-4px_rgba(37,99,235,0.45)] border border-white/40'
                    : 'ef-glass-icon-btn text-[#4F6480] hover:text-[#132238]'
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
