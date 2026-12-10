import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Sparkles,
  Store,
} from 'lucide-react';
import { STAGES } from '../data/curriculum';
import { PHRASES_BANK } from '../data/phrases';
import type { AccentType, ConversationTopic, PlaybackSpeed, StageId } from '../types/learning';
import { useCardSwipe } from '../hooks/useCardSwipe';
import { prefetchEnglishAudio, speakEnglishText, type SpeechController } from '../utils/speech';
import { SpeakerWaveIndicator } from './MotionPrimitives';

interface PhrasesViewProps {
  masteredPhraseIds: string[];
  accent: AccentType;
  speed: PlaybackSpeed;
  onToggleMastered: (phraseId: string) => void;
}

const TOPIC_TABS: { id: ConversationTopic; label: string }[] = [
  { id: 'all', label: '全部情境' },
  { id: 'chat', label: '日常聊天' },
  { id: 'sales', label: '銷售成交' },
];

export function PhrasesView({
  masteredPhraseIds,
  accent,
  speed,
  onToggleMastered,
}: PhrasesViewProps) {
  const [topicFilter, setTopicFilter] = useState<ConversationTopic>('all');
  const [stageFilter, setStageFilter] = useState<'ALL' | StageId>('ALL');
  const [viewMode, setViewMode] = useState<'flashcard' | 'list'>('flashcard');
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [activeSpeechId, setActiveSpeechId] = useState<string | null>(null);
  const [slidePhase, setSlidePhase] = useState<'idle' | 'out-left' | 'out-right' | 'in-right' | 'in-left'>('idle');
  const slideTimerRef = useRef<number | null>(null);
  const speechCtrlRef = useRef<SpeechController | null>(null);

  useEffect(() => {
    return () => {
      if (slideTimerRef.current !== null) {
        window.clearTimeout(slideTimerRef.current);
      }
      speechCtrlRef.current?.stop();
    };
  }, []);

  const filteredPhrases = useMemo(() => {
    return PHRASES_BANK.filter((item) => {
      if (topicFilter !== 'all' && item.topic !== topicFilter) return false;
      if (stageFilter !== 'ALL' && item.stageId !== stageFilter) return false;
      return true;
    });
  }, [stageFilter, topicFilter]);

  const safeCardIndex =
    filteredPhrases.length > 0 ? Math.min(cardIndex, filteredPhrases.length - 1) : 0;
  const activeCard = filteredPhrases[safeCardIndex];

  // Proactively prefetch natural Gemini audio for the active flashcard phrase
  useEffect(() => {
    if (viewMode === 'flashcard' && activeCard) {
      prefetchEnglishAudio(activeCard.phrase);
    }
  }, [activeCard, viewMode]);

  const handlePlay = (id: string, text: string) => {
    speechCtrlRef.current?.stop();
    setActiveSpeechId(id);
    speechCtrlRef.current = speakEnglishText(text, {
      speed: Math.min(1.0, speed) as PlaybackSpeed,
      accent,
      onEnd: () => {
        setActiveSpeechId((prev) => (prev === id ? null : prev));
      },
    });
  };

  const handleSelectTopic = (topic: ConversationTopic) => {
    speechCtrlRef.current?.stop();
    setActiveSpeechId(null);
    setTopicFilter(topic);
    setCardIndex(0);
    setIsFlipped(false);
    setSlidePhase('idle');
  };

  const handleSelectStage = (stage: 'ALL' | StageId) => {
    speechCtrlRef.current?.stop();
    setActiveSpeechId(null);
    setStageFilter(stage);
    setCardIndex(0);
    setIsFlipped(false);
    setSlidePhase('idle');
  };

  const handleStepCard = (delta: number) => {
    if (filteredPhrases.length === 0 || slidePhase === 'out-left' || slidePhase === 'out-right') {
      return;
    }
    speechCtrlRef.current?.stop();
    setActiveSpeechId(null);
    const isForward = delta > 0;
    const nextIndex = (safeCardIndex + delta + filteredPhrases.length) % filteredPhrases.length;
    const nextCard = filteredPhrases[nextIndex];
    setSlidePhase(isForward ? 'out-left' : 'out-right');
    if (slideTimerRef.current !== null) {
      window.clearTimeout(slideTimerRef.current);
    }
    slideTimerRef.current = window.setTimeout(() => {
      setCardIndex(nextIndex);
      setIsFlipped(false);
      setSlidePhase(isForward ? 'in-right' : 'in-left');
      if (nextCard) {
        handlePlay(nextCard.id, nextCard.phrase);
      }
    }, 170);
  };

  const handleToggleFlip = () => {
    if (!activeCard || cardSwipe.shouldSuppressClick()) return;
    const nextFlipped = !isFlipped;
    setIsFlipped(nextFlipped);
    if (nextFlipped) {
      handlePlay(`${activeCard.id}-ex`, activeCard.exampleEn);
    } else {
      speechCtrlRef.current?.stop();
      setActiveSpeechId(null);
    }
  };

  const cardSwipe = useCardSwipe({
    onSwipeNext: () => handleStepCard(1),
    onSwipePrev: () => handleStepCard(-1),
    disabled: filteredPhrases.length <= 1,
  });

  const activeTopicIndex = Math.max(
    0,
    TOPIC_TABS.findIndex((t) => t.id === topicFilter)
  );

  const slideClass =
    slidePhase === 'out-left'
      ? 'ef-slide-out-left'
      : slidePhase === 'out-right'
      ? 'ef-slide-out-right'
      : slidePhase === 'in-right'
      ? 'ef-slide-in-right'
      : slidePhase === 'in-left'
      ? 'ef-slide-in-left'
      : '';

  return (
    <div className="ef-view-enter flex-1 flex flex-col justify-between min-h-0">
      <main className="px-4 py-4 space-y-4">
        <div
          style={{ '--stagger-index': 0 } as CSSProperties}
          className="ef-stagger-item flex items-start justify-between gap-3 px-0.5"
        >
          <div>
            <h1 className="font-display text-xl font-bold text-[#132238]">
              實戰英文片語庫
            </h1>
            <p className="mt-0.5 text-xs text-[#526885] font-mono tabular-nums">
              已掌握 {masteredPhraseIds.length} / {PHRASES_BANK.length} 個高頻片語
            </p>
          </div>

          <div className="ef-segmented-track relative grid grid-cols-2 p-1 rounded-full shrink-0">
            <div
              aria-hidden="true"
              style={{ transform: `translate3d(${viewMode === 'flashcard' ? 0 : 100}%, 0, 0)` }}
              className="ef-spring-slider absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/2)] bg-white rounded-full shadow-[0_3px_10px_-3px_rgba(37,99,235,0.2)] pointer-events-none"
            />
            <button
              type="button"
              onClick={() => setViewMode('flashcard')}
              className={`ef-pressable relative z-10 min-h-[34px] px-3.5 text-xs font-medium rounded-full ${
                viewMode === 'flashcard'
                  ? 'text-[#132238] font-semibold'
                  : 'text-[#526885] hover:text-[#132238]'
              }`}
            >
              翻卡
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`ef-pressable relative z-10 min-h-[34px] px-3.5 text-xs font-medium rounded-full ${
                viewMode === 'list'
                  ? 'text-[#132238] font-semibold'
                  : 'text-[#526885] hover:text-[#132238]'
              }`}
            >
              列表
            </button>
          </div>
        </div>

        {/* Topic & Stage Filters */}
        <div
          style={{ '--stagger-index': 1 } as CSSProperties}
          className="ef-stagger-item space-y-2.5"
        >
          {/* Topic Filter Segmented Control */}
          <div
            role="tablist"
            aria-label="篩選片語情境"
            className="ef-segmented-track relative grid grid-cols-3 p-1 rounded-full"
          >
            <div
              aria-hidden="true"
              style={{ transform: `translate3d(${activeTopicIndex * 100}%, 0, 0)` }}
              className="ef-spring-slider absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] bg-white rounded-full shadow-[0_3px_10px_-3px_rgba(37,99,235,0.2)] pointer-events-none"
            />
            {TOPIC_TABS.map((tab) => {
              const selected = topicFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => handleSelectTopic(tab.id)}
                  className={`ef-pressable relative z-10 min-h-[36px] inline-flex items-center justify-center gap-1 px-2 text-xs font-medium rounded-full whitespace-nowrap ${
                    selected
                      ? 'text-[#132238] font-semibold'
                      : 'text-[#526885] hover:text-[#132238]'
                  }`}
                >
                  {tab.id === 'chat' && <MessageCircle className="w-3.5 h-3.5 text-[#2B6CE6] shrink-0" />}
                  {tab.id === 'sales' && <Store className="w-3.5 h-3.5 text-[#2B6CE6] shrink-0" />}
                  {tab.id === 'all' && <Sparkles className="w-3.5 h-3.5 text-[#2B6CE6] shrink-0" />}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="ef-segmented-track flex items-center gap-1 p-1 rounded-full">
            <button
              type="button"
              onClick={() => handleSelectStage('ALL')}
              className={`ef-pressable min-h-[34px] px-3 text-xs font-medium rounded-full whitespace-nowrap shrink-0 ${
                stageFilter === 'ALL'
                  ? 'bg-white text-[#132238] font-semibold shadow-[0_3px_10px_-3px_rgba(37,99,235,0.2)]'
                  : 'text-[#526885] hover:text-[#132238]'
              }`}
            >
              全部 ({filteredPhrases.length})
            </button>
            {STAGES.map((stage) => (
              <button
                key={stage.id}
                type="button"
                onClick={() => handleSelectStage(stage.id)}
                className={`ef-pressable flex-1 min-h-[34px] px-1 text-xs font-medium rounded-full whitespace-nowrap ${
                  stageFilter === stage.id
                    ? 'bg-white text-[#132238] font-semibold shadow-[0_3px_10px_-3px_rgba(37,99,235,0.2)]'
                    : 'text-[#526885] hover:text-[#132238]'
                }`}
              >
                {stage.id}
              </button>
            ))}
          </div>
        </div>

        {/* Empty State */}
        {filteredPhrases.length === 0 ? (
          <div className="ef-stagger-item ef-glass-card rounded-[24px] p-10 text-center space-y-1.5">
            <p className="text-sm font-semibold text-[#132238]">找不到符合條件的片語</p>
            <p className="text-xs text-[#566D8A]">請嘗試切換其他情境或 CEFR 等級篩選。</p>
          </div>
        ) : viewMode === 'flashcard' && activeCard ? (
          <div
            style={{ '--stagger-index': 2 } as CSSProperties}
            className="ef-stagger-item space-y-3.5"
          >
            <div className="flex items-center justify-between text-xs text-[#526885] font-mono tabular-nums px-1">
              <span>
                {activeCard.stageId} · {activeCard.topic === 'sales' ? '銷售成交' : '日常聊天'}
                {activeCard.isSlang && (
                  <span className="font-sans font-semibold text-[#2563EB]"> · 美式口語</span>
                )}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleMastered(activeCard.id)}
                  aria-pressed={masteredPhraseIds.includes(activeCard.id)}
                  className={`ef-pressable inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-sans font-medium ${
                    masteredPhraseIds.includes(activeCard.id)
                      ? 'bg-[#ECFDF5] border-[#10B981] text-[#059669]'
                      : 'bg-white/85 border-white text-[#526885] hover:text-[#132238]'
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3" />
                  <span>{masteredPhraseIds.includes(activeCard.id) ? '已掌握' : '標記掌握'}</span>
                </button>
                <span className="px-2 py-0.5 rounded-full bg-white/75 border border-white">
                  {safeCardIndex + 1} / {filteredPhrases.length}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 -mx-1.5">
              <button
                type="button"
                onClick={() => handleStepCard(-1)}
                aria-label="上一張片語卡"
                className="ef-pressable ef-glass-icon-btn w-9 h-9 text-[#132238] rounded-full flex items-center justify-center shrink-0"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <div
                className={`flex-1 min-w-0 touch-pan-y select-none ${slideClass}`}
                {...cardSwipe.touchHandlers}
                onAnimationEnd={() => {
                  if (slidePhase === 'in-right' || slidePhase === 'in-left') {
                    setSlidePhase('idle');
                  }
                }}
              >
                <div style={cardSwipe.dragStyle}>
                  <button
                    key={activeCard.id}
                    type="button"
                    data-testid="phrase-flashcard"
                    aria-pressed={isFlipped}
                    onClick={handleToggleFlip}
                    className="ef-pressable ef-perspective w-full text-left rounded-[26px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                  >
                    <div
                      data-flipped={isFlipped ? 'true' : 'false'}
                      className="ef-flip-card w-full min-h-[232px]"
                    >
                      {/* Front Face */}
                      <div className="ef-flip-face ef-glass-card rounded-[26px] p-5 min-h-[232px] flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#566D8A]">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#EBF3FD] text-[#2563EB] font-medium shrink-0">
                            {activeCard.topic === 'sales' ? '銷售實戰片語' : '日常口語片語'}
                          </span>
                          <span className="truncate">點擊卡片翻面</span>
                        </div>

                        <div className="py-3 space-y-1.5">
                          <h2 className="font-display text-[25px] font-bold text-[#132238] leading-[1.2] break-words">
                            {activeCard.phrase}
                          </h2>
                          <div className="text-sm font-mono text-[#566D8A]">
                            {activeCard.phoneticHint}
                          </div>
                        </div>

                        <div className="pt-3 border-t border-dashed border-[#CBE0F8] text-xs text-[#566D8A] leading-relaxed">
                          左右滑動可切換片語卡，點擊卡片翻面查看中文、用法與實戰例句。
                        </div>
                      </div>

                      {/* Back Face */}
                      <div className="ef-flip-face ef-flip-back bg-gradient-to-br from-[#F0F7FF] via-white to-[#EDF5FF] border-2 border-[#60A5FA] shadow-[0_14px_30px_-14px_rgba(37,99,235,0.28)] rounded-[26px] p-5 min-h-[232px] flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#566D8A]">
                          <span className="font-semibold text-[#2563EB] truncate">{activeCard.phrase}</span>
                          <span className="shrink-0">點擊翻回正面</span>
                        </div>

                        <div className="py-2 space-y-2">
                          <p className="text-lg font-bold text-[#2563EB]">{activeCard.meaningZh}</p>
                          <p className="text-xs text-[#334B69] ef-inset-well rounded-[14px] px-3 py-2 leading-relaxed">
                            用法：{activeCard.usageNoteZh}
                          </p>
                          <div className="pt-2 border-t border-dashed border-[#CBE0F8] space-y-1">
                            <p className="text-sm font-semibold text-[#132238] leading-relaxed">
                              {activeCard.exampleEn}
                            </p>
                            <p className="text-[19px] text-[#526885] leading-relaxed">
                              {activeCard.exampleZh}
                            </p>
                          </div>
                        </div>

                        <div className="pt-2.5 border-t border-dashed border-[#CBE0F8] text-[11px] font-mono text-[#566D8A]">
                          {activeCard.phoneticHint} · {activeCard.stageId}
                        </div>
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleStepCard(1)}
                aria-label="下一張片語卡"
                className="ef-pressable ef-glass-icon-btn w-9 h-9 text-[#132238] rounded-full flex items-center justify-center shrink-0"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        ) : (
          /* Scrollable Phrase List Mode */
          <div className="space-y-3.5">
            {filteredPhrases.map((item, idx) => {
              const isMastered = masteredPhraseIds.includes(item.id);
              const isPlayingPhrase = activeSpeechId === item.id;
              const isPlayingExample = activeSpeechId === `${item.id}-ex`;

              return (
                <article
                  key={item.id}
                  style={{ '--stagger-index': idx + 2 } as CSSProperties}
                  className="ef-stagger-item ef-glass-card rounded-[24px] p-5 space-y-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#566D8A]">
                      <span>
                        {item.stageId} · {item.topic === 'sales' ? '銷售成交' : '日常聊天'}
                        {item.isSlang && (
                          <span className="font-semibold text-[#2563EB]"> · 美式口語</span>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleMastered(item.id)}
                        className={`ef-pressable inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-medium ${
                          isMastered
                            ? 'bg-[#ECFDF5] border-[#10B981] text-[#059669]'
                            : 'bg-[#EBF3FD] border-[#D4E4F8] text-[#526885]'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{isMastered ? '已掌握' : '標記掌握'}</span>
                      </button>
                    </div>

                    <h2 className="font-display text-[24px] font-bold text-[#132238] leading-tight">
                      {item.phrase}
                    </h2>
                    <div className="text-xs font-mono text-[#566D8A]">{item.phoneticHint}</div>
                    <p className="text-base font-semibold text-[#2563EB]">{item.meaningZh}</p>
                    <p className="text-xs text-[#334B69] ef-inset-well rounded-[14px] px-3 py-2 leading-relaxed">
                      用法：{item.usageNoteZh}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-dashed border-[#CBE0F8] space-y-1.5">
                    <p className="text-base font-semibold text-[#132238] leading-relaxed">
                      {item.exampleEn}
                    </p>
                    <p className="text-sm text-[#566D8A] leading-relaxed">{item.exampleZh}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handlePlay(item.id, item.phrase)}
                      aria-label={`朗讀片語 ${item.phrase}`}
                      className={`ef-pressable min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold border rounded-full ${
                        isPlayingPhrase
                          ? 'ef-primary-pill-cta border-transparent text-white'
                          : 'bg-[#EDF5FF] border-[#CBE0F8] text-[#132238] hover:bg-[#DCEBFC]'
                      }`}
                    >
                      <SpeakerWaveIndicator active={isPlayingPhrase} inverted={isPlayingPhrase} showBars />
                      <span>片語發音</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlay(`${item.id}-ex`, item.exampleEn)}
                      aria-label={`朗讀例句 ${item.exampleEn}`}
                      className={`ef-pressable min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold border rounded-full ${
                        isPlayingExample
                          ? 'ef-primary-pill-cta border-transparent text-white'
                          : 'bg-white/90 border-[#DCE9F9] text-[#132238] hover:bg-white'
                      }`}
                    >
                      <SpeakerWaveIndicator active={isPlayingExample} inverted={isPlayingExample} showBars />
                      <span>實戰例句</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Thumb Zone Controls for Flashcard Mode */}
      {viewMode === 'flashcard' && activeCard && (
        <div className="sticky bottom-0 z-30 bg-gradient-to-t from-[#F3F8FE] via-[#F3F8FE]/94 to-transparent px-4 pt-3 pb-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handlePlay(activeCard.id, activeCard.phrase)}
              className={`ef-pressable ef-primary-pill-cta min-h-[46px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold rounded-full ${
                activeSpeechId === activeCard.id ? 'ring-2 ring-[#93C5FD]' : ''
              }`}
            >
              <SpeakerWaveIndicator
                active={activeSpeechId === activeCard.id}
                inverted
                showBars
              />
              <span>播放片語發音</span>
            </button>

            <button
              type="button"
              onClick={() => handlePlay(`${activeCard.id}-ex`, activeCard.exampleEn)}
              className={`ef-pressable min-h-[46px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold border rounded-full ${
                activeSpeechId === `${activeCard.id}-ex`
                  ? 'ef-primary-pill-cta border-transparent text-white'
                  : 'ef-glass-icon-btn text-[#132238]'
              }`}
            >
              <SpeakerWaveIndicator
                active={activeSpeechId === `${activeCard.id}-ex`}
                inverted={activeSpeechId === `${activeCard.id}-ex`}
                showBars
              />
              <span>聽實戰例句</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
