import { useState, type CSSProperties } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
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
  formatSpeed,
  getNextRecommendedLesson,
  getPracticedUniqueQuestionCount,
  getStageCompletionStats,
  getTotalQuestionBankCount,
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
  const totalBankCount = getTotalQuestionBankCount();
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
      <main className="px-4 py-5 space-y-6">
        {/* Single Primary Focal Card */}
        <section
          style={{ '--stagger-index': 0 } as CSSProperties}
          className="ef-stagger-item bg-white border border-[#E5E7EB] rounded-[16px] p-5 space-y-5"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-[#6B7280] font-mono tabular-nums">
              <span className="text-[#2563EB] font-semibold">{recommendedStage.id}</span>
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span>{formatSpeed(progress.preferredSpeed)}</span>
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span>
                <CountUpNumber
                  value={practicedUniqueCount}
                  format={(v) => v.toLocaleString()}
                />{' '}
                / {totalBankCount.toLocaleString()} 題
              </span>
            </p>

            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              aria-expanded={showDetails}
              aria-label="展開或收合學習數據與說明"
              className="ef-pressable w-8 h-8 rounded-[10px] border border-[#E5E7EB] bg-[#FAFAFA] text-[#6B7280] hover:text-[#111827] flex items-center justify-center shrink-0"
            >
              <Info className="w-4 h-4" />
            </button>
          </div>

          {/* Topic Mode Selector with Sliding Pill */}
          <div
            role="tablist"
            aria-label="選擇對話練習目的"
            className="relative grid grid-cols-3 p-1 bg-[#F3F4F6] rounded-[12px]"
          >
            <div
              aria-hidden="true"
              style={{ transform: `translate3d(${activeTopicIndex * 100}%, 0, 0)` }}
              className="ef-spring-slider absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] bg-white border border-[#E5E7EB] rounded-[10px] pointer-events-none"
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
                  className={`ef-pressable relative z-10 min-h-[38px] inline-flex items-center justify-center gap-1 px-1.5 text-[11px] font-medium rounded-[10px] whitespace-nowrap ${
                    isSelected
                      ? 'text-[#111827] font-semibold'
                      : 'text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  {opt.id === 'chat' && <MessageCircle className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />}
                  {opt.id === 'sales' && <Store className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />}
                  {opt.id === 'all' && <Shuffle className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />}
                  <span>{opt.labelZh}</span>
                </button>
              );
            })}
          </div>

          <div key={activeTopicInfo.id} className="ef-view-enter">
            <h1 className="font-display text-[22px] font-bold tracking-tight text-[#111827] leading-snug">
              {activeTopicInfo.titleZh}
            </h1>
            <p className="mt-0.5 text-xs font-medium text-[#6B7280]">
              {activeTopicInfo.titleEn}
            </p>
            <p className="mt-2.5 text-sm text-[#6B7280] leading-relaxed">
              {activeTopicInfo.descZh}
            </p>
          </div>

          {/* Collapsible Secondary Metrics & Rules Drawer */}
          {showDetails && (
            <div className="ef-feedback-enter pt-4 border-t border-[#E5E7EB] space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-[#FAFAFA] border border-[#E5E7EB] rounded-[12px] p-3">
                  <div className="text-[11px] text-[#6B7280]">已練不重複題數</div>
                  <div className="mt-0.5 text-base font-bold text-[#2563EB] font-mono tabular-nums">
                    <CountUpNumber
                      value={practicedUniqueCount}
                      format={(v) => v.toLocaleString()}
                    />{' '}
                    / {totalBankCount.toLocaleString()}
                  </div>
                </div>
                <div className="bg-[#FAFAFA] border border-[#E5E7EB] rounded-[12px] p-3">
                  <div className="text-[11px] text-[#6B7280]">累積經驗值</div>
                  <div className="mt-0.5 text-base font-bold text-[#111827] font-mono tabular-nums">
                    <CountUpNumber value={progress.xp} format={(v) => `${v} XP`} />
                  </div>
                </div>
                <div className="bg-[#FAFAFA] border border-[#E5E7EB] rounded-[12px] p-3">
                  <div className="text-[11px] text-[#6B7280]">連續練習</div>
                  <div className="mt-0.5 text-base font-bold text-[#111827] font-mono tabular-nums">
                    <CountUpNumber value={progress.streakDays} format={(v) => `${v} 天`} />
                  </div>
                </div>
                <div className="bg-[#FAFAFA] border border-[#E5E7EB] rounded-[12px] p-3">
                  <div className="text-[11px] text-[#6B7280]">完成課程</div>
                  <div className="mt-0.5 text-base font-bold text-[#111827] font-mono tabular-nums">
                    <CountUpNumber value={completedLessonCount} /> / {totalLessonCount}
                  </div>
                </div>
              </div>
              <p className="text-xs text-[#6B7280] leading-relaxed">
                每課每次進入皆自動抽出全新不重複題目，完成任一課即解鎖下一難度，亦可手動提前解鎖。
              </p>
            </div>
          )}

          {/* Secondary Action: Recommended Lesson + Collapse Toggle */}
          <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onStartLesson(recommendedLesson)}
              className="ef-pressable flex-1 min-h-[44px] px-3.5 py-2 text-xs font-medium text-[#111827] bg-[#FAFAFA] border border-[#E5E7EB] hover:bg-[#F3F4F6] rounded-[12px] text-left truncate"
            >
              推薦單元：{recommendedLesson.titleZh}
            </button>
            <button
              type="button"
              onClick={() => setShowDetails((v) => !v)}
              className="ef-pressable min-h-[44px] px-3 inline-flex items-center gap-1 text-xs font-medium text-[#6B7280] hover:text-[#111827] bg-white border border-[#E5E7EB] rounded-[12px] shrink-0"
            >
              <span>進度</span>
              {showDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>
        </section>

        {/* Stage Filter & Curriculum List */}
        <section aria-label="分級課程路線" className="space-y-4">
          <div
            style={{ '--stagger-index': 1 } as CSSProperties}
            className="ef-stagger-item flex items-center justify-between gap-2 px-0.5"
          >
            <h2 className="font-display text-base font-bold text-[#111827]">
              漸進式五階路線（A1–C1）
            </h2>
            <span className="text-xs font-mono text-[#6B7280] tabular-nums">
              <CountUpNumber value={completedLessonCount} />/{totalLessonCount} 課
            </span>
          </div>

          <div
            role="tablist"
            aria-label="篩選學習階段"
            style={{ '--stagger-index': 2 } as CSSProperties}
            className="ef-stagger-item flex items-center gap-1 p-1 bg-[#F3F4F6] rounded-[12px] overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedStageFilter === 'ALL'}
              onClick={() => setSelectedStageFilter('ALL')}
              className={`ef-pressable min-h-[34px] px-3 text-xs font-medium rounded-[10px] whitespace-nowrap shrink-0 ${
                selectedStageFilter === 'ALL'
                  ? 'bg-white text-[#111827] border border-[#E5E7EB]'
                  : 'text-[#6B7280] hover:text-[#111827]'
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
                className={`ef-pressable min-h-[34px] px-3 text-xs font-medium rounded-[10px] whitespace-nowrap shrink-0 ${
                  selectedStageFilter === stage.id
                    ? 'bg-white text-[#111827] border border-[#E5E7EB]'
                    : 'text-[#6B7280] hover:text-[#111827]'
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
                  className={`ef-stagger-item border rounded-[16px] p-4 space-y-3.5 ${
                    isUnlocked
                      ? 'bg-white border-[#E5E7EB]'
                      : 'bg-[#FAFAFA] border-[#E5E7EB]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-[#6B7280]">
                        <span className="font-semibold text-[#2563EB]">{stage.cefrLabel}</span>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span className="font-mono tabular-nums">{formatSpeed(stage.defaultSpeed)}</span>
                      </div>
                      <h3 className="mt-0.5 font-display text-base font-bold text-[#111827]">
                        0{stage.order}. {stage.titleZh}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#6B7280] leading-relaxed">
                        {stage.subtitleZh}
                      </p>
                    </div>

                    <div className="shrink-0">
                      {isUnlocked ? (
                        <span className="text-[11px] font-mono tabular-nums text-[#6B7280]">
                          {stats.completedCount}/{stats.totalCount}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onUnlockStage(stage.id)}
                          className="ef-pressable min-h-[36px] inline-flex items-center gap-1 px-2.5 text-[11px] font-medium text-[#111827] bg-white border border-[#E5E7EB] hover:bg-[#F3F4F6] rounded-[10px] whitespace-nowrap"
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
                            className={`ef-pressable w-full text-left rounded-[12px] border p-3.5 flex items-center justify-between gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                              isRecommended
                                ? 'bg-[#FAFAFA] border-[#2563EB]'
                                : 'bg-white border-[#E5E7EB] hover:bg-[#FAFAFA]'
                            }`}
                          >
                            <div className="flex items-start gap-3 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-[10px] flex items-center justify-center font-mono text-xs font-bold shrink-0 ${
                                  record
                                    ? 'bg-[#FAFAFA] border border-[#059669] text-[#059669]'
                                    : isRecommended
                                    ? 'bg-[#2563EB] text-white'
                                    : 'bg-[#F3F4F6] text-[#111827]'
                                }`}
                              >
                                {record ? <CheckCircle2 className="w-4 h-4" /> : `0${lesson.orderInStage}`}
                              </div>

                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#6B7280]">
                                  <span className="font-medium text-[#2563EB]">{topicLabel}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{lesson.exercises.length} 題不重複</span>
                                  {record && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-mono text-[#059669] font-medium tabular-nums">
                                        {record.bestAccuracy}%
                                      </span>
                                    </>
                                  )}
                                </div>
                                <h4 className="mt-0.5 font-display text-sm font-bold text-[#111827]">
                                  {lesson.titleZh}
                                </h4>
                                <p className="text-xs text-[#6B7280] truncate">{lesson.titleEn}</p>
                                {record && (
                                  <div className="mt-1 flex items-center gap-0.5" aria-label={`獲得 ${record.stars} 顆星`}>
                                    {[1, 2, 3].map((starIdx) => (
                                      <Star
                                        key={starIdx}
                                        className={`w-3 h-3 ${
                                          starIdx <= record.stars ? 'fill-amber-400 text-amber-500' : 'text-[#E5E7EB]'
                                        }`}
                                      />
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>

                            <ChevronRight className="w-4 h-4 text-[#6B7280] shrink-0" />
                          </button>
                        );
                      }

                      return (
                        <div
                          key={lesson.id}
                          className="rounded-[12px] border border-[#E5E7EB] bg-[#F3F4F6]/60 p-3.5 flex items-center gap-3 opacity-75"
                        >
                          <div className="w-9 h-9 rounded-[10px] bg-[#E5E7EB] text-[#6B7280] flex items-center justify-center shrink-0">
                            <Lock className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[11px] text-[#6B7280]">
                              {topicLabel} · {lesson.exercises.length} 題不重複
                            </div>
                            <h4 className="mt-0.5 font-display text-sm font-semibold text-[#111827]">
                              {lesson.titleZh}
                            </h4>
                            <p className="text-[11px] text-[#6B7280]">完成前一階段即可解鎖</p>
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
      <div className="sticky bottom-0 z-30 bg-[#FAFAFA]/95 backdrop-blur-md border-t border-[#E5E7EB] px-4 py-3">
        <button
          type="button"
          onClick={() => onStartRandomMix(selectedTopic)}
          className="ef-pressable w-full h-12 inline-flex items-center justify-center gap-2 px-5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-[12px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
        >
          <Play className="w-4 h-4" />
          <span>開始「{activeTopicInfo.labelZh}」練習</span>
        </button>
      </div>
    </div>
  );
}
