import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ChevronDown, ChevronUp, Volume2 } from 'lucide-react';
import { LESSONS, STAGES } from '../data/curriculum';
import type { PlaybackSpeed, UserProgress } from '../types/learning';
import {
  formatQuestionBankTotal,
  getPracticedUniqueQuestionCount,
  getStageCompletionStats,
} from '../utils/progression';
import {
  getRankedEnglishVoices,
  speakEnglishText,
  type SpeechController,
  type VoiceOptionInfo,
} from '../utils/speech';
import { CountUpNumber } from './MotionPrimitives';
import { PWAInstallButton } from './PWAInstallButton';

interface StatsViewProps {
  progress: UserProgress;
  onUpdatePreferences: (
    patch: Partial<Pick<UserProgress, 'preferredSpeed' | 'soundEffectsEnabled' | 'preferredVoiceURI'>>
  ) => void;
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
  const [availableVoices, setAvailableVoices] = useState<VoiceOptionInfo[]>(() =>
    getRankedEnglishVoices(progress.preferredAccent)
  );
  const [previewingVoice, setPreviewingVoice] = useState(false);
  const previewCtrlRef = useRef<SpeechController | null>(null);

  useEffect(() => {
    const refreshVoices = () => {
      setAvailableVoices(getRankedEnglishVoices(progress.preferredAccent));
    };
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener?.('voiceschanged', refreshVoices);
      return () => {
        window.speechSynthesis.removeEventListener?.('voiceschanged', refreshVoices);
        previewCtrlRef.current?.stop();
      };
    }
    return () => {
      previewCtrlRef.current?.stop();
    };
  }, [progress.preferredAccent]);

  const handlePreviewVoice = () => {
    previewCtrlRef.current?.stop();
    setPreviewingVoice(true);
    previewCtrlRef.current = speakEnglishText(
      "Hey there! Let's practice natural everyday English together—no rush, just follow the rhythm.",
      {
        speed: progress.preferredSpeed,
        accent: progress.preferredAccent,
        preferredVoiceURI: progress.preferredVoiceURI ?? '',
        onEnd: () => setPreviewingVoice(false),
      }
    );
  };

  const completedCount = Object.keys(progress.completedLessons).length;
  const practicedUniqueCount = getPracticedUniqueQuestionCount(progress);
  const totalBankLabel = formatQuestionBankTotal();
  const averageAccuracy =
    completedCount > 0
      ? Math.round(
          Object.values(progress.completedLessons).reduce((sum, r) => sum + r.bestAccuracy, 0) /
            completedCount
        )
      : 0;

  return (
    <main className="ef-view-enter px-4 py-4 space-y-4">
      <div
        style={{ '--stagger-index': 0 } as CSSProperties}
        className="ef-stagger-item mt-0 !mb-[2px] pb-3.5 border-b border-dashed border-[#CBE0F8] px-0.5"
      >
        <h1 className="font-display text-xl font-bold text-[#132238]">
          學習統計與偏好設定
        </h1>
        <p className="mt-1 text-xs text-[#526885] leading-relaxed">
          累積進度與無限即時不重複題庫紀錄。
        </p>
      </div>

      <div
        style={{ '--stagger-index': 1 } as CSSProperties}
        className="ef-stagger-item"
      >
        <PWAInstallButton variant="card" />
      </div>

      {/* Summary metrics with staggered entrance & count-up animation */}
      <section className="grid grid-cols-2 gap-3">
        <div
          style={{ '--stagger-index': 1 } as CSSProperties}
          className="ef-stagger-item ef-glass-card rounded-[22px] p-4"
        >
          <div className="text-xs text-[#566D8A]">已練不重複題數</div>
          <div className="mt-1 text-lg font-bold text-[#2563EB] font-mono tabular-nums">
            <CountUpNumber
              value={practicedUniqueCount}
              format={(v) => v.toLocaleString()}
            />{' '}
            / {totalBankLabel}
          </div>
        </div>
        <div
          style={{ '--stagger-index': 2 } as CSSProperties}
          className="ef-stagger-item ef-glass-card rounded-[22px] p-4"
        >
          <div className="text-xs text-[#566D8A]">累積經驗值</div>
          <div className="mt-1 text-lg font-bold text-[#132238] font-mono tabular-nums">
            <CountUpNumber value={progress.xp} format={(v) => `${v} XP`} />
          </div>
        </div>
        <div
          style={{ '--stagger-index': 3 } as CSSProperties}
          className="ef-stagger-item ef-glass-card rounded-[22px] p-4"
        >
          <div className="text-xs text-[#566D8A]">平均正確率</div>
          <div className="mt-1 text-lg font-bold text-[#132238] font-mono tabular-nums">
            <CountUpNumber value={averageAccuracy} format={(v) => `${v}%`} />
          </div>
        </div>
        <div
          style={{ '--stagger-index': 4 } as CSSProperties}
          className="ef-stagger-item ef-glass-card rounded-[22px] p-4"
        >
          <div className="text-xs text-[#566D8A]">累計播放音檔</div>
          <div className="mt-1 text-lg font-bold text-[#132238] font-mono tabular-nums">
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
        className="ef-stagger-item ef-glass-card rounded-[24px] p-5 space-y-4"
      >
        <h2 className="font-display text-base font-bold text-[#132238]">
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
                  <div className="font-semibold text-[#132238]">
                    0{stage.order}. {stage.titleZh}
                    <span className="ml-1.5 text-[11px] text-[#566D8A] font-normal">
                      {stage.id}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#566D8A] font-mono tabular-nums">
                    {isUnlocked ? `${stats.completedCount}/${stats.totalCount} 課 (${stats.percent}%)` : '未解鎖'}
                  </div>
                </div>
                <div className="h-2 bg-[#E3EEF9] rounded-full overflow-hidden">
                  <div
                    className={`h-full w-full rounded-full origin-left transition-transform duration-500 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] ${
                      isUnlocked
                        ? `bg-gradient-to-r from-[#478CF7] to-[#2563EB] ${stats.percent > 0 ? 'ef-progress-shimmer' : ''}`
                        : 'bg-[#C4D6EB]'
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
        className="ef-stagger-item ef-glass-card rounded-[24px] p-5 space-y-4"
      >
        <button
          type="button"
          onClick={() => setShowAdvancedSettings((v) => !v)}
          aria-expanded={showAdvancedSettings}
          className="ef-pressable w-full flex items-center justify-between gap-2 text-left rounded-[12px]"
        >
          <h2 className="font-display text-base font-bold text-[#132238]">
            聽力偏好與紀錄管理
          </h2>
          <span className="w-8 h-8 rounded-full bg-[#EBF3FD] text-[#4E6480] flex items-center justify-center shrink-0">
            {showAdvancedSettings ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </span>
        </button>

        {showAdvancedSettings && (
          <div className="ef-feedback-enter pt-2 space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-medium text-[#566D8A]">預設語速</div>
              <div className="grid grid-cols-2 gap-2">
                {SPEEDS.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => onUpdatePreferences({ preferredSpeed: s.value })}
                    className={`ef-pressable min-h-[44px] px-3 text-xs font-semibold border rounded-full ${
                      progress.preferredSpeed === s.value
                        ? 'ef-primary-pill-cta border-transparent text-white'
                        : 'bg-[#EDF5FF]/85 border-[#D4E4F8] text-[#132238] hover:bg-white'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Natural Browser Voice Preference */}
            <div className="pt-4 border-t border-dashed border-[#CBE0F8] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <label htmlFor="preferred-voice-select" className="text-sm font-semibold text-[#132238]">
                    英文朗讀人聲
                  </label>
                  <p className="text-xs text-[#566D8A]">
                    優先挑選裝置上的自然神經人聲並自動斷句停頓
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handlePreviewVoice}
                  className={`ef-pressable min-h-[36px] px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold rounded-full border shrink-0 ${
                    previewingVoice
                      ? 'ef-primary-pill-cta border-transparent text-white'
                      : 'bg-[#EDF5FF] border-[#CBE0F8] text-[#2563EB] hover:bg-[#DCEBFC]'
                  }`}
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>{previewingVoice ? '播放中' : '試聽'}</span>
                </button>
              </div>
              <select
                id="preferred-voice-select"
                value={progress.preferredVoiceURI ?? ''}
                onChange={(e) => onUpdatePreferences({ preferredVoiceURI: e.target.value })}
                className="w-full min-h-[44px] px-4 py-2 text-xs font-medium text-[#132238] bg-[#EDF5FF]/80 border border-[#CBE0F8] rounded-full focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#BFDBFE]"
              >
                <option value="">自動輪換最佳自然人聲（推薦）</option>
                {availableVoices.slice(0, 18).map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name}（{v.qualityLabel}）
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-dashed border-[#CBE0F8]">
              <div>
                <div className="text-sm font-semibold text-[#132238]">答題提示音效</div>
                <div className="text-xs text-[#566D8A]">提交答案時播放簡短提示音</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={progress.soundEffectsEnabled}
                onClick={() =>
                  onUpdatePreferences({ soundEffectsEnabled: !progress.soundEffectsEnabled })
                }
                className={`ef-pressable min-h-[38px] px-4 text-xs font-semibold rounded-full border ${
                  progress.soundEffectsEnabled
                    ? 'bg-[#ECFDF5] border-[#10B981] text-[#059669]'
                    : 'bg-[#EBF3FD] border-[#D4E4F8] text-[#526885]'
                }`}
              >
                {progress.soundEffectsEnabled ? '已開啟' : '已關閉'}
              </button>
            </div>

            <div className="pt-4 border-t border-dashed border-[#CBE0F8] flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-[#132238]">重設所有學習紀錄</div>
                <div className="text-xs text-[#566D8A]">
                  已完成 {completedCount} / {LESSONS.length} 課
                </div>
              </div>
              {!confirmingReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmingReset(true)}
                  className="ef-pressable min-h-[38px] px-4 text-xs font-semibold text-[#DC2626] border border-[#FECACA] bg-[#FEF2F2]/80 hover:bg-[#FEE2E2] rounded-full shrink-0"
                >
                  重設進度
                </button>
              ) : (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(false)}
                    className="ef-pressable min-h-[38px] px-3.5 text-xs font-medium text-[#526885] bg-[#EBF3FD] rounded-full"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetProgress();
                      setConfirmingReset(false);
                    }}
                    className="ef-pressable min-h-[38px] px-3.5 text-xs font-semibold text-white bg-[#DC2626] rounded-full"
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
