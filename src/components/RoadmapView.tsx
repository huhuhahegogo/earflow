import { useState, type CSSProperties } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Info,
  Lock,
  MessageCircle,
  Play,
  Shuffle,
  Star,
  Store,
  Unlock,
} from 'lucide-react';
import { LESSONS, STAGES } from '../data/curriculum';
import type { ConversationTopic, Lesson, StageId, UserProgress } from '../types/learning';
import {
  formatQuestionBankTotal,
  formatSpeed,
  getNextRecommendedLesson,
  getPracticedUniqueQuestionCount,
  getStageCompletionStats,
} from '../utils/progression';
import { CountUpNumber } from './MotionPrimitives';

interface RoadmapViewProps {
  progress: UserProgress;
  selectedTopic: ConversationTopic;
  onTopicChange: (topic: ConversationTopic) => void;
  onStartLesson: (lesson: Lesson) => void;
  onStartRandomMix: (topic?: ConversationTopic) => void;
  onUnlockStage: (stageId: StageId) => void;
}

const TOPIC_OPTIONS: {
  id: ConversationTopic;
  labelZh: string;
  titleZh: string;
  titleEn: string;
  descZh: string;
}[] = [
  {
    id: 'all',
    labelZh: '綜合對話',
    titleZh: '實戰日常與銷售英語對話',
    titleEn: 'Daily Chat & Customer Sales',
    descZh: '結合聊天與銷售兩大情境，每次進入抽出全新題目，絕不重複。',
  },
  {
    id: 'chat',
    labelZh: '跟外國人聊天',
    titleZh: '跟外國人自然聊天實戰',
    titleEn: 'Chatting with Foreigners',
    descZh: '練習寒暄問候、台灣美食、興趣旅遊與交朋友的日常對話。',
  },
  {
    id: 'sales',
    labelZh: '賣東西給他',
    titleZh: '賣東西給外國人的銷售對話',
    titleEn: 'Selling to Foreign Customers',
    descZh: '練習介紹款式與價格、尺寸折扣、包裝寄送與專業成交話術。',
  },
];

export function RoadmapView({
  progress,
  selectedTopic,
  onTopicChange,
  onStartLesson,
  onStartRandomMix,
  onUnlockStage,
}: RoadmapViewProps) {
  const [selectedStageFilter, setSelectedStageFilter] = useState<'ALL' | StageId>('ALL');
  const [showDetails, setShowDetails] = useState(false);

  const recommendedLesson = getNextRecommendedLesson(progress);
  const recommendedStage = STAGES.find((s) => s.id === recommendedLesson.stageId) ?? STAGES[0];
  const completedLessonCount = Object.keys(progress.completedLessons).length;
  const totalLessonCount = LESSONS.length;
  const totalBankLabel = formatQuestionBankTotal();
  const practicedUniqueCount = getPracticedUniqueQuestionCount(progress);
  const activeTopicInfo = TOPIC_OPTIONS.find((t) => t.id === selectedTopic) ?? TOPIC_OPTIONS[0];
  const activeTopicIndex = Math.max(
    0,
    TOPIC_OPTIONS.findIndex((t) => t.id === selectedTopic)
  );

  const visibleStages =
    selectedStageFilter === 'ALL'
      ? STAGES
      : STAGES.filter((stage) => stage.id === selectedStageFilter);

  return (
    <div className="ef-view-enter flex-1 flex flex-col justify-between min-h-0">
      <main className="px-4 py-4 space-y-5">
        {/* Single Primary Focal Glass Card */}
        <section
          style={{ '--stagger-index': 0 } as CSSProperties}
          className="ef-stagger-item ef-glass-card rounded-[26px] overflow-hidden"
        >
          {/* Luminous Cerulean Frosted Top Band */}
          <div className="bg-gradient-to-br from-[#3E84F4] via-[#2E70E8] to-[#569BF9] text-white px-5 pt-4 pb-5 relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-12 w-40 h-40 rounded-full bg-white/15 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-8 -bottom-14 w-36 h-36 rounded-full bg-[#93C5FD]/25 blur-2xl"
            />

            <div className="relative z-10 flex items-center justify-between gap-2 mb-3.5">
              <p className="text-[11.5px] font-medium text-white/90 font-mono tabular-nums tracking-tight">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-white/20 border border-white/30 text-white font-semibold mr-1.5">
                  {recommendedStage.id}
                </span>
                <span>{formatSpeed(progress.preferredSpeed)}</span>
                <span aria-hidden="true" className="mx-1.5 text-white/60">·</span>
                <span>
                  <CountUpNumber
                    value={practicedUniqueCount}
                    format={(v) => v.toLocaleString()}
                  />{' '}
                  / {totalBankLabel} 題
                </span>
              </p>

              <button
                type="button"
                onClick={() => setShowDetails((v) => !v)}
                aria-expanded={showDetails}
                aria-label="展開或收合學習數據與說明"
                className="ef-pressable w-8 h-8 rounded-full border border-white/35 bg-white/18 hover:bg-white/28 text-white flex items-center justify-center shrink-0"
              >
                <Info className="w-4 h-4" />
              </button>
            </div>

            <div key={activeTopicInfo.id} className="ef-view-enter relative z-10">
              <h1 className="font-display text-[21px] font-bold tracking-tight text-white leading-snug">
                {activeTopicInfo.titleZh}
              </h1>
              <p className="mt-0.5 text-xs font-medium text-white/85">
                {activeTopicInfo.titleEn}
              </p>
            </div>
          </div>

          {/* Airy Frosted White Lower Body */}
          <div className="px-4 py-4 space-y-3.5">
            {/* Topic Mode Selector with Sliding Pill */}
            <div
              role="tablist"
              aria-label="選擇對話練習目的"
              className="relative grid grid-cols-3 p-1 bg-[#EBF3FD] border border-[#D4E4F8] rounded-full w-full"
            >
              <div
                aria-hidden="true"
                style={{ transform: `translate3d(${activeTopicIndex * 100}%, 0, 0)` }}
                className="ef-spring-slider absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] bg-white rounded-full shadow-[0_3px_10px_-3px_rgba(37,99,235,0.22)] pointer-events-none"
              />
              {TOPIC_OPTIONS.map((opt) => {
                const isSelected = selectedTopic === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => onTopicChange(opt.id)}
                    className={`ef-pressable relative z-10 min-h-[38px] inline-flex items-center justify-center gap-1 px-1 text-[12px] font-medium rounded-full whitespace-nowrap ${
                      isSelected
                        ? 'text-[#132238] font-semibold'
                        : 'text-[#526885] hover:text-[#132238]'
                    }`}
                  >
                    {opt.id === 'chat' && <MessageCircle className="w-3.5 h-3.5 text-[#2B6CE6] shrink-0" />}
                    {opt.id === 'sales' && <Store className="w-3.5 h-3.5 text-[#2B6CE6] shrink-0" />}
                    {opt.id === 'all' && <Shuffle className="w-3.5 h-3.5 text-[#2B6CE6] shrink-0" />}
                    <span className="text-[12.5px]">{opt.labelZh}</span>
                  </button>
                );
              })}
            </div>

            <p className="text-[13px] text-[#4E6480] leading-relaxed px-1">
              {activeTopicInfo.descZh}
            </p>

            {/* Collapsible Secondary Metrics & Rules Drawer */}
            {showDetails && (
              <div className="ef-feedback-enter pt-3.5 border-t border-dashed border-[#C7DCF6] space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="ef-inset-well rounded-[16px] p-3">
                    <div className="text-[11px] text-[#566D8A]">已練不重複題數</div>
                    <div className="mt-0.5 text-base font-bold text-[#2563EB] font-mono tabular-nums">
                      <CountUpNumber
                        value={practicedUniqueCount}
                        format={(v) => v.toLocaleString()}
                      />{' '}
                      / {totalBankLabel}
                    </div>
                  </div>
                  <div className="ef-inset-well rounded-[16px] p-3">
                    <div className="text-[11px] text-[#566D8A]">累積經驗值</div>
                    <div className="mt-0.5 text-base font-bold text-[#132238] font-mono tabular-nums">
                      <CountUpNumber value={progress.xp} format={(v) => `${v} XP`} />
                    </div>
                  </div>
                  <div className="ef-inset-well rounded-[16px] p-3">
                    <div className="text-[11px] text-[#566D8A]">連續練習</div>
                    <div className="mt-0.5 text-base font-bold text-[#132238] font-mono tabular-nums">
                      <CountUpNumber value={progress.streakDays} format={(v) => `${v} 天`} />
                    </div>
                  </div>
                  <div className="ef-inset-well rounded-[16px] p-3">
                    <div className="text-[11px] text-[#566D8A]">完成課程</div>
                    <div className="mt-0.5 text-base font-bold text-[#132238] font-mono tabular-nums">
                      <CountUpNumber value={completedLessonCount} /> / {totalLessonCount}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-[#566D8A] leading-relaxed px-0.5">
                  內建無限即時生成題庫，每課每次進入皆自動抽出全新不重複對話；完成任一課即解鎖下一難度，亦可手動提前解鎖。
                </p>
              </div>
            )}
          </div>
        </section>

        {/* Stage Filter & Curriculum List */}
        <section aria-label="分級課程路線" className="space-y-3.5">
          <div
            style={{ '--stagger-index': 1 } as CSSProperties}
            className="ef-stagger-item flex items-center justify-between gap-2 px-1"
          >
            <h2 className="font-display text-[15px] font-bold text-[#132238]">
              漸進式五階路線（A1–C1）
            </h2>
            <span className="text-xs font-mono text-[#526885] tabular-nums">
              <CountUpNumber value={completedLessonCount} />/{totalLessonCount} 課
            </span>
          </div>

          <div
            role="tablist"
            aria-label="篩選學習階段"
            style={{ '--stagger-index': 2 } as CSSProperties}
            className="ef-stagger-item ef-segmented-track grid grid-cols-6 gap-1 p-1 rounded-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedStageFilter === 'ALL'}
              onClick={() => setSelectedStageFilter('ALL')}
              className={`ef-pressable min-h-[34px] px-1 text-xs font-medium rounded-full whitespace-nowrap ${
                selectedStageFilter === 'ALL'
                  ? 'bg-white text-[#132238] font-semibold shadow-[0_3px_10px_-3px_rgba(37,99,235,0.2)]'
                  : 'text-[#526885] hover:text-[#132238]'
              }`}
            >
              全部
            </button>
            {STAGES.map((stage) => (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={selectedStageFilter === stage.id}
                onClick={() => setSelectedStageFilter(stage.id)}
                className={`ef-pressable min-h-[34px] px-1 text-xs font-medium rounded-full whitespace-nowrap ${
                  selectedStageFilter === stage.id
                    ? 'bg-white text-[#132238] font-semibold shadow-[0_3px_10px_-3px_rgba(37,99,235,0.2)]'
                    : 'text-[#526885] hover:text-[#132238]'
                }`}
              >
                {stage.id}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            {visibleStages.map((stage, stageIdx) => {
              const isUnlocked = progress.unlockedStages.includes(stage.id);
              const stageLessons = LESSONS.filter((l) => l.stageId === stage.id);
              const stats = getStageCompletionStats(stage.id, progress);

              return (
                <div
                  key={`${selectedStageFilter}-${stage.id}`}
                  style={{ '--stagger-index': stageIdx + 3 } as CSSProperties}
                  className={`ef-stagger-item rounded-[24px] p-4 space-y-3.5 ${
                    isUnlocked
                      ? 'ef-glass-card'
                      : 'bg-white/58 backdrop-blur-md border border-white/80 shadow-[0_8px_22px_-14px_rgba(30,64,175,0.12)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-dashed border-[#CBE0F8]">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#566D8A]">
                        <span className="font-semibold text-[#2563EB]">{stage.cefrLabel}</span>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span className="font-mono tabular-nums">{formatSpeed(stage.defaultSpeed)}</span>
                      </div>
                      <h3 className="mt-0.5 font-display text-base font-bold text-[#132238]">
                        0{stage.order}. {stage.titleZh}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#566D8A] leading-relaxed">
                        {stage.subtitleZh}
                      </p>
                    </div>

                    <div className="shrink-0">
                      {isUnlocked ? (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#EBF3FD] text-[11px] font-mono font-semibold tabular-nums text-[#2563EB]">
                          {stats.completedCount}/{stats.totalCount}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onUnlockStage(stage.id)}
                          className="ef-pressable min-h-[34px] inline-flex items-center gap-1 px-3 text-[11px] font-semibold text-[#132238] bg-white/90 border border-[#CBE0F8] hover:bg-white rounded-full whitespace-nowrap shadow-[0_3px_10px_-4px_rgba(37,99,235,0.18)]"
                        >
                          <Unlock className="w-3 h-3 text-[#2563EB]" />
                          <span>解鎖 {stage.id}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2.5">
                    {stageLessons.map((lesson) => {
                      const record = progress.completedLessons[lesson.id];
                      const isRecommended = recommendedLesson.id === lesson.id;
                      const topicLabel = lesson.topic === 'sales' ? '銷售對話' : '日常聊天';

                      if (isUnlocked) {
                        return (
                          <button
                            key={lesson.id}
                            type="button"
                            onClick={() => onStartLesson(lesson)}
                            className={`ef-pressable w-full text-left rounded-[18px] border p-3.5 flex items-center justify-between gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                              isRecommended
                                ? 'bg-[#EDF5FF]/90 border-[#60A5FA] shadow-[0_6px_18px_-10px_rgba(37,99,235,0.28)]'
                                : 'bg-white/75 border-[#DCE9F9] hover:bg-white'
                            }`}
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <div
                                className={`w-10 h-10 rounded-full flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                                  record
                                    ? 'bg-[#ECFDF5] border border-[#10B981]/50 text-[#059669]'
                                    : isRecommended
                                    ? 'bg-gradient-to-br from-[#478CF7] to-[#2563EB] text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.45)]'
                                    : 'bg-[#EBF3FD] text-[#2B6CE6]'
                                }`}
                              >
                                {record ? <CheckCircle2 className="w-4 h-4" /> : `0${lesson.orderInStage}`}
                              </div>

                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#566D8A]">
                                  <span className="font-semibold text-[#2563EB]">{topicLabel}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{lesson.exercises.length} 題不重複</span>
                                  {record && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-mono text-[#059669] font-semibold tabular-nums">
                                        {record.bestAccuracy}%
                                      </span>
                                    </>
                                  )}
                                </div>
                                <h4 className="mt-0.5 font-display text-sm font-bold text-[#132238]">
                                  {lesson.titleZh}
                                </h4>
                                <p className="text-xs text-[#566D8A] truncate">{lesson.titleEn}</p>
                                {record && (
                                  <div className="mt-1 flex items-center gap-0.5" aria-label={`獲得 ${record.stars} 顆星`}>
                                    {[1, 2, 3].map((starIdx) => (
                                      <Star
                                        key={starIdx}
                                        className={`w-3 h-3 ${
                                          starIdx <= record.stars ? 'fill-amber-400 text-amber-500' : 'text-[#D4E4F7]'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>

                            <span className="w-7 h-7 rounded-full bg-[#EBF3FD]/80 text-[#3B82F6] flex items-center justify-center shrink-0">
                              <ChevronRight className="w-4 h-4" />
                            </span>
                          </button>
                        );
                      }

                      return (
                        <div
                          key={lesson.id}
                          className="rounded-[18px] border border-[#DCE9F8] bg-[#EFF5FC]/65 p-3.5 flex items-center gap-3 opacity-80"
                        >
                          <div className="w-10 h-10 rounded-full bg-[#DCE9F8] text-[#647D9C] flex items-center justify-center shrink-0">
                            <Lock className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] text-[#566D8A]">
                              {topicLabel} · {lesson.exercises.length} 題不重複
                            </div>
                            <h4 className="mt-0.5 font-display text-sm font-semibold text-[#132238]">
                              {lesson.titleZh}
                            </h4>
                            <p className="text-[11px] text-[#566D8A]">完成前一階段即可解鎖</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Thumb Zone Primary Launch CTA pinned right above BottomTabBar */}
      <div className="sticky bottom-0 z-30 bg-gradient-to-t from-[#F3F8FE] via-[#F3F8FE]/92 to-transparent px-4 pt-3 pb-2">
        <button
          type="button"
          onClick={() => onStartRandomMix(selectedTopic)}
          className="ef-pressable ef-primary-pill-cta w-full h-12 inline-flex items-center justify-center gap-2 px-5 text-sm font-semibold rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>開始「{activeTopicInfo.labelZh}」練習</span>
        </button>
      </div>
    </div>
  );
}
