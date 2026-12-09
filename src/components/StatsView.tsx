import { useState, type CSSProperties } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { LESSONS, STAGES } from '../data/curriculum';
import type { PlaybackSpeed, UserProgress } from '../types/learning';
import {
  getPracticedUniqueQuestionCount,
  getStageCompletionStats,
  getTotalQuestionBankCount,
} from '../utils/progression';
import { CountUpNumber } from './MotionPrimitives';

interface StatsViewProps {
  progress: UserProgress;
  onUpdatePreferences: (patch: Partial<Pick<UserProgress, 'preferredSpeed' | 'soundEffectsEnabled'>>) => void;
  onResetProgress: () => void;
}

const SPEEDS: { value: PlaybackSpeed; label: string }[] = [
  { value: 0.7, label: '0.7x 慢速' },
  { value: 0.85, label: '0.85x 清晰' },
  { value: 1.0, label: '1.0x 標準' },
  { value: 1.2, label: '1.2x 進階' },
];

export function StatsView({
  progress,
  onUpdatePreferences,
  onResetProgress,
}: StatsViewProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [showAdvancedSettings, setShowAdvancedSettings] = useState(true);

  const completedCount = Object.keys(progress.completedLessons).length;
  const practicedUniqueCount = getPracticedUniqueQuestionCount(progress);
  const totalBankCount = getTotalQuestionBankCount();
  const averageAccuracy =
    completedCount > 0
      ? Math.round(
          Object.values(progress.completedLessons).reduce((sum, r) => sum + r.bestAccuracy, 0) /
            completedCount
        )
      : 0;

  return (
    <main className="ef-view-enter px-4 py-5 space-y-5">
      <div
        style={{ '--stagger-index': 0 } as CSSProperties}
        className="ef-stagger-item pb-4 border-b border-[#E5E7EB]"
      >
        <h1 className="font-display text-xl font-bold text-[#111827]">
          學習統計與偏好設定
        </h1>
        <p className="mt-1 text-xs text-[#6B7280] leading-relaxed">
          累積進度與 {totalBankCount.toLocaleString()} 題不重複題庫紀錄。
        </p>
      </div>

      {/* Summary metrics with staggered entrance & count-up animation */}
      <section className="grid grid-cols-2 gap-3">
        <div
          style={{ '--stagger-index': 1 } as CSSProperties}
          className="ef-stagger-item bg-white border border-[#E5E7EB] rounded-[16px] p-4"
        >
          <div className="text-xs text-[#6B7280]">已練不重複題數</div>
          <div className="mt-1 text-lg font-bold text-[#2563EB] font-mono tabular-nums">
            <CountUpNumber
              value={practicedUniqueCount}
              format={(v) => v.toLocaleString()}
            />{' '}
            / {totalBankCount.toLocaleString()}
          </div>
        </div>
        <div
          style={{ '--stagger-index': 2 } as CSSProperties}
          className="ef-stagger-item bg-white border border-[#E5E7EB] rounded-[16px] p-4"
        >
          <div className="text-xs text-[#6B7280]">累積經驗值</div>
          <div className="mt-1 text-lg font-bold text-[#111827] font-mono tabular-nums">
            <CountUpNumber value={progress.xp} format={(v) => `${v} XP`} />
          </div>
        </div>
        <div
          style={{ '--stagger-index': 3 } as CSSProperties}
          className="ef-stagger-item bg-white border border-[#E5E7EB] rounded-[16px] p-4"
        >
          <div className="text-xs text-[#6B7280]">平均正確率</div>
          <div className="mt-1 text-lg font-bold text-[#111827] font-mono tabular-nums">
            <CountUpNumber value={averageAccuracy} format={(v) => `${v}%`} />
          </div>
        </div>
        <div
          style={{ '--stagger-index': 4 } as CSSProperties}
          className="ef-stagger-item bg-white border border-[#E5E7EB] rounded-[16px] p-4"
        >
          <div className="text-xs text-[#6B7280]">累計播放音檔</div>
          <div className="mt-1 text-lg font-bold text-[#111827] font-mono tabular-nums">
            <CountUpNumber
              value={progress.totalListeningClipsPlayed}
              format={(v) => `${v} 次`}
            />
          </div>
        </div>
      </section>

      {/* Stage breakdown */}
      <section
        style={{ '--stagger-index': 5 } as CSSProperties}
        className="ef-stagger-item bg-white border border-[#E5E7EB] rounded-[16px] p-5 space-y-4"
      >
        <h2 className="font-display text-base font-bold text-[#111827]">
          各階段進度（A1 → C1）
        </h2>
        <div className="space-y-3.5">
          {STAGES.map((stage) => {
            const stats = getStageCompletionStats(stage.id, progress);
            const isUnlocked = progress.unlockedStages.includes(stage.id);
            const scaleRatio = Math.max(0, Math.min(1, stats.percent / 100));

            return (
              <div key={stage.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <div className="font-semibold text-[#111827]">
                    0{stage.order}. {stage.titleZh}
                    <span className="ml-1.5 text-[11px] text-[#6B7280] font-normal">
                      {stage.id}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#6B7280] font-mono tabular-nums">
                    {isUnlocked ? `${stats.completedCount}/${stats.totalCount} 課 (${stats.percent}%)` : '未解鎖'}
                  </div>
                </div>
                <div className="h-1.5 bg-[#F3F4F6] rounded-full overflow-hidden">
                  <div
                    className={`h-full w-full rounded-full origin-left transition-transform duration-500 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] ${
                      isUnlocked
                        ? `bg-[#2563EB] ${stats.percent > 0 ? 'ef-progress-shimmer' : ''}`
                        : 'bg-[#D1D5DB]'
                    }`}
                    style={{ transform: `scaleX(${scaleRatio})` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Collapsible Audio & Reset Settings */}
      <section
        style={{ '--stagger-index': 6 } as CSSProperties}
        className="ef-stagger-item bg-white border border-[#E5E7EB] rounded-[16px] p-5 space-y-4"
      >
        <button
          type="button"
          onClick={() => setShowAdvancedSettings((v) => !v)}
          aria-expanded={showAdvancedSettings}
          className="ef-pressable w-full flex items-center justify-between gap-2 text-left rounded-[10px]"
        >
          <h2 className="font-display text-base font-bold text-[#111827]">
            聽力偏好與紀錄管理
          </h2>
          {showAdvancedSettings ? (
            <ChevronUp className="w-4 h-4 text-[#6B7280]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#6B7280]" />
          )}
        </button>

        {showAdvancedSettings && (
          <div className="ef-feedback-enter pt-2 space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#6B7280]">預設語速</div>
              <div className="grid grid-cols-2 gap-2">
                {SPEEDS.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => onUpdatePreferences({ preferredSpeed: s.value })}
                    className={`ef-pressable min-h-[44px] px-3 text-xs font-medium border rounded-[12px] ${
                      progress.preferredSpeed === s.value
                        ? 'bg-[#2563EB] border-[#2563EB] text-white'
                        : 'bg-[#FAFAFA] border-[#E5E7EB] text-[#111827]'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-[#E5E7EB]">
              <div>
                <div className="text-sm font-medium text-[#111827]">答題提示音效</div>
                <div className="text-xs text-[#6B7280]">提交答案時播放簡短提示音</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={progress.soundEffectsEnabled}
                onClick={() =>
                  onUpdatePreferences({ soundEffectsEnabled: !progress.soundEffectsEnabled })
                }
                className={`ef-pressable min-h-[40px] px-3.5 text-xs font-semibold rounded-[12px] border ${
                  progress.soundEffectsEnabled
                    ? 'bg-white border-[#059669] text-[#059669]'
                    : 'bg-[#FAFAFA] border-[#E5E7EB] text-[#6B7280]'
                }`}
              >
                {progress.soundEffectsEnabled ? '已開啟' : '已關閉'}
              </button>
            </div>

            <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-[#111827]">重設所有學習紀錄</div>
                <div className="text-xs text-[#6B7280]">
                  已完成 {completedCount} / {LESSONS.length} 課
                </div>
              </div>
              {!confirmingReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmingReset(true)}
                  className="ef-pressable min-h-[40px] px-3.5 text-xs font-semibold text-[#DC2626] border border-[#E5E7EB] bg-white hover:bg-[#FAFAFA] rounded-[12px] shrink-0"
                >
                  重設進度
                </button>
              ) : (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="ef-pressable min-h-[40px] px-3 text-xs font-medium text-[#6B7280] bg-[#F3F4F6] rounded-[12px]"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmingReset(false);
                    }}
                    className="ef-pressable min-h-[40px] px-3 text-xs font-semibold text-white bg-[#DC2626] rounded-[12px]"
                  >
                    確認
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
