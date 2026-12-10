import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ALL_VOCABULARY, STAGES } from '../data/curriculum';
import type { AccentType, PlaybackSpeed, StageId } from '../types/learning';
import { useCardSwipe } from '../hooks/useCardSwipe';
import { speakEnglishText, type SpeechController } from '../utils/speech';
import { SpeakerWaveIndicator } from './MotionPrimitives';

interface VocabularyViewProps {
  masteredVocabIds: string[];
  accent: AccentType;
  speed: PlaybackSpeed;
}

export function VocabularyView({ masteredVocabIds, accent, speed }: VocabularyViewProps) {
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

  const filteredVocab = useMemo(() => {
    return ALL_VOCABULARY.filter((item) => {
      if (stageFilter !== 'ALL' && item.stageId !== stageFilter) return false;
      return true;
    });
  }, [stageFilter]);

  const safeCardIndex =
    filteredVocab.length > 0 ? Math.min(cardIndex, filteredVocab.length - 1) : 0;
  const activeCard = filteredVocab[safeCardIndex];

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

  const handleSelectStage = (stage: 'ALL' | StageId) => {
    speechCtrlRef.current?.stop();
    setActiveSpeechId(null);
    setStageFilter(stage);
    setCardIndex(0);
    setIsFlipped(false);
    setSlidePhase('idle');
  };

  const handleStepCard = (delta: number) => {
    if (filteredVocab.length === 0 || slidePhase === 'out-left' || slidePhase === 'out-right') return;
    speechCtrlRef.current?.stop();
    setActiveSpeechId(null);
    const isForward = delta > 0;
    const nextIndex = (safeCardIndex + delta + filteredVocab.length) % filteredVocab.length;
    const nextCard = filteredVocab[nextIndex];
    setSlidePhase(isForward ? 'out-left' : 'out-right');
    if (slideTimerRef.current !== null) {
      window.clearTimeout(slideTimerRef.current);
    }
    slideTimerRef.current = window.setTimeout(() => {
      setCardIndex(nextIndex);
      setIsFlipped(false);
      setSlidePhase(isForward ? 'in-right' : 'in-left');
      if (nextCard) {
        handlePlay(nextCard.id, nextCard.word);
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
    disabled: filteredVocab.length <= 1,
  });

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
              單字與片語筆記
            </h1>
            <p className="mt-0.5 text-xs text-[#526885] font-mono tabular-nums">
              已練習 {masteredVocabIds.length} / {ALL_VOCABULARY.length} 個詞彙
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

        {/* Stage Filter */}
        <div
          style={{ '--stagger-index': 1 } as CSSProperties}
          className="ef-stagger-item"
        >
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
              全部 ({ALL_VOCABULARY.length})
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
        {filteredVocab.length === 0 ? (
          <div className="ef-stagger-item ef-glass-card rounded-[24px] p-10 text-center space-y-1.5">
            <p className="text-sm font-semibold text-[#132238]">找不到符合條件的單字</p>
            <p className="text-xs text-[#566D8A]">請嘗試切換其他階段篩選。</p>
          </div>
        ) : viewMode === 'flashcard' && activeCard ? (
          /* Real 3D Flashcard Study Mode */
          <div
            style={{ '--stagger-index': 2 } as CSSProperties}
            className="ef-stagger-item space-y-3.5"
          >
            <div className="flex items-center justify-between text-xs text-[#526885] font-mono tabular-nums px-1">
              <span>
                {activeCard.stageId} · {activeCard.partOfSpeech}
                {activeCard.isSlang && (
                  <span className="font-sans font-semibold text-[#2563EB]"> · 美式俚語</span>
                )}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/75 border border-white">
                {safeCardIndex + 1} / {filteredVocab.length}
              </span>
            </div>

            <div className="flex items-center gap-1.5 -mx-1.5">
              <button
                type="button"
                onClick={() => handleStepCard(-1)}
                aria-label="上一張單字卡"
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
                    data-testid="vocab-flashcard"
                    aria-pressed={isFlipped}
                    onClick={handleToggleFlip}
                    className="ef-pressable ef-perspective w-full text-left rounded-[26px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
                  >
                    <div
                      data-flipped={isFlipped ? 'true' : 'false'}
                      className="ef-flip-card w-full min-h-[260px]"
                    >
                      {/* Front Face */}
                      <div className="ef-flip-face ef-glass-card rounded-[26px] p-5 min-h-[260px] flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#566D8A]">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#EBF3FD] text-[#2563EB] font-medium shrink-0">
                            {masteredVocabIds.includes(activeCard.id) ? '已練習' : '待練習'}
                          </span>
                          <span className="truncate">點擊卡片翻面</span>
                        </div>

                        <div className="py-5 space-y-2">
                          <h2 className="font-display text-[28px] font-bold text-[#132238] leading-[1.2] break-words">
                            {activeCard.word}
                          </h2>
                          <div className="text-sm font-mono text-[#566D8A]">{activeCard.phonetic}</div>
                        </div>

                        <div className="pt-4 border-t border-dashed border-[#CBE0F8] text-xs text-[#566D8A] leading-relaxed">
                          左右滑動可切換單字卡，點擊卡片翻面顯示中文與例句。
                        </div>
                      </div>

                      {/* Back Face (180deg) */}
                      <div className="ef-flip-face ef-flip-back bg-gradient-to-br from-[#F0F7FF] via-white to-[#EDF5FF] border-2 border-[#60A5FA] shadow-[0_14px_30px_-14px_rgba(37,99,235,0.28)] rounded-[26px] p-5 min-h-[260px] flex flex-col justify-between">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#566D8A]">
                          <span className="font-semibold text-[#2563EB] truncate">{activeCard.word}</span>
                          <span className="shrink-0">點擊翻回正面</span>
                        </div>

                        <div className="py-3 space-y-2.5">
                          <p className="text-xl font-bold text-[#2563EB]">{activeCard.meaningZh}</p>
                          <div className="pt-2.5 border-t border-dashed border-[#CBE0F8] space-y-1.5">
                            <p className="text-base font-semibold text-[#132238] leading-relaxed">
                              {activeCard.exampleEn}
                            </p>
                            <p className="text-[19px] text-[#526885] leading-relaxed">{activeCard.exampleZh}</p>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-dashed border-[#CBE0F8] text-[11px] font-mono text-[#566D8A]">
                          {activeCard.phonetic} · {activeCard.partOfSpeech}
                        </div>
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleStepCard(1)}
                aria-label="下一張單字卡"
                className="ef-pressable ef-glass-icon-btn w-9 h-9 text-[#132238] rounded-full flex items-center justify-center shrink-0"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        ) : (
          /* Clean Scrollable List Mode with Staggered Entrance */
          <div className="space-y-3.5">
            {filteredVocab.map((item, idx) => {
              const isMastered = masteredVocabIds.includes(item.id);
              const isPlayingWord = activeSpeechId === item.id;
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
                        {item.stageId} · {item.partOfSpeech}
                        {item.isSlang && (
                          <span className="font-semibold text-[#2563EB]"> · 美式俚語</span>
                        )}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                          isMastered
                            ? 'bg-[#ECFDF5] text-[#059669]'
                            : 'bg-[#EBF3FD] text-[#566D8A]'
                        }`}
                      >
                        {isMastered ? '已練習' : '待練習'}
                      </span>
                    </div>

                    <h2 className="font-display text-[26px] font-bold text-[#132238] leading-tight">
                      {item.word}
                    </h2>
                    <div className="text-xs font-mono text-[#566D8A]">{item.phonetic}</div>
                    <p className="text-sm font-medium text-[#4E6480]">{item.meaningZh}</p>
                  </div>

                  <div className="pt-3 border-t border-dashed border-[#CBE0F8] space-y-1.5">
                    <p className="text-base font-semibold text-[#132238] leading-relaxed">
                      {item.exampleEn}
                    </p>
                    <p className="text-xs text-[#566D8A]">{item.exampleZh}</p>
                  </div>

                  {/* Bottom-aligned Thumb Controls */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handlePlay(item.id, item.word)}
                      aria-label={`朗讀單字 ${item.word}`}
                      className={`ef-pressable min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold border rounded-full ${
                        isPlayingWord
                          ? 'ef-primary-pill-cta border-transparent text-white'
                          : 'bg-[#EDF5FF] border-[#CBE0F8] text-[#132238] hover:bg-[#DCEBFC]'
                      }`}
                    >
                      <SpeakerWaveIndicator active={isPlayingWord} inverted={isPlayingWord} showBars />
                      <span>單字發音</span>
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
                      <span>例句朗讀</span>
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
              onClick={() => handlePlay(activeCard.id, activeCard.word)}
              className={`ef-pressable ef-primary-pill-cta min-h-[46px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold rounded-full ${
                activeSpeechId === activeCard.id ? 'ring-2 ring-[#93C5FD]' : ''
              }`}
            >
              <SpeakerWaveIndicator
                active={activeSpeechId === activeCard.id}
                inverted
                showBars
              />
              <span>播放單字發音</span>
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
              <span>聽例句</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
