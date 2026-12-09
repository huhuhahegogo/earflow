import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { ChevronLeft, ChevronRight, RotateCw, Search } from 'lucide-react';
import { ALL_VOCABULARY, STAGES } from '../data/curriculum';
import type { AccentType, PlaybackSpeed, StageId } from '../types/learning';
import { speakEnglishText } from '../utils/speech';
import { SpeakerWaveIndicator } from './MotionPrimitives';

interface VocabularyViewProps {
  masteredVocabIds: string[];
  accent: AccentType;
  speed: PlaybackSpeed;
}

export function VocabularyView({ masteredVocabIds, accent, speed }: VocabularyViewProps) {
  const [query, setQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'ALL' | StageId>('ALL');
  const [viewMode, setViewMode] = useState<'flashcard' | 'list'>('flashcard');
  const [cardIndex, setCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [activeSpeechId, setActiveSpeechId] = useState<string | null>(null);
  const [slidePhase, setSlidePhase] = useState<'idle' | 'out-left' | 'out-right' | 'in-right' | 'in-left'>('idle');
  const slideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (slideTimerRef.current !== null) {
        window.clearTimeout(slideTimerRef.current);
      }
    };
  }, []);

  const filteredVocab = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_VOCABULARY.filter((item) => {
      if (stageFilter !== 'ALL' && item.stageId !== stageFilter) return false;
      if (!q) return true;
      return (
        item.word.toLowerCase().includes(q) ||
        item.meaningZh.toLowerCase().includes(q) ||
        item.exampleEn.toLowerCase().includes(q)
      );
    });
  }, [query, stageFilter]);

  const safeCardIndex =
    filteredVocab.length > 0 ? Math.min(cardIndex, filteredVocab.length - 1) : 0;
  const activeCard = filteredVocab[safeCardIndex];

  const handlePlay = (id: string, text: string) => {
    setActiveSpeechId(id);
    speakEnglishText(text, {
      speed: Math.min(1.0, speed) as PlaybackSpeed,
      accent,
      onEnd: () => setActiveSpeechId(null),
    });
  };

  const handleSelectStage = (stage: 'ALL' | StageId) => {
    setStageFilter(stage);
    setCardIndex(0);
    setIsFlipped(false);
    setSlidePhase('idle');
  };

  const handleStepCard = (delta: number) => {
    if (filteredVocab.length === 0 || slidePhase === 'out-left' || slidePhase === 'out-right') return;
    const isForward = delta > 0;
    setSlidePhase(isForward ? 'out-left' : 'out-right');
    if (slideTimerRef.current !== null) {
      window.clearTimeout(slideTimerRef.current);
    }
    slideTimerRef.current = window.setTimeout(() => {
      setCardIndex((prev) => (prev + delta + filteredVocab.length) % filteredVocab.length);
      setIsFlipped(false);
      setSlidePhase(isForward ? 'in-right' : 'in-left');
    }, 170);
  };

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
      <main className="px-4 py-5 space-y-5">
        <div
          style={{ '--stagger-index': 0 } as CSSProperties}
          className="ef-stagger-item flex items-start justify-between gap-3"
        >
          <div>
            <h1 className="font-display text-xl font-bold text-[#111827]">
              單字與片語筆記
            </h1>
            <p className="mt-0.5 text-xs text-[#6B7280] font-mono tabular-nums">
              已練習 {masteredVocabIds.length} / {ALL_VOCABULARY.length} 個詞彙
            </p>
          </div>

          <div className="relative grid grid-cols-2 p-1 bg-[#F3F4F6] rounded-[12px] shrink-0">
            <div
              aria-hidden="true"
              style={{ transform: `translate3d(${viewMode === 'flashcard' ? 0 : 100}%, 0, 0)` }}
              className="ef-spring-slider absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/2)] bg-white border border-[#E5E7EB] rounded-[10px] pointer-events-none"
            />
            <button
              type="button"
              onClick={() => setViewMode('flashcard')}
              className={`ef-pressable relative z-10 min-h-[34px] px-3 text-xs font-medium rounded-[10px] ${
                viewMode === 'flashcard'
                  ? 'text-[#111827] font-semibold'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              翻卡
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`ef-pressable relative z-10 min-h-[34px] px-3 text-xs font-medium rounded-[10px] ${
                viewMode === 'list'
                  ? 'text-[#111827] font-semibold'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              列表
            </button>
          </div>
        </div>

        {/* Search & Stage Filter */}
        <div
          style={{ '--stagger-index': 1 } as CSSProperties}
          className="ef-stagger-item space-y-3"
        >
          <div className="relative w-full">
            <label htmlFor="vocab-search" className="sr-only">
              搜尋英文單字或中文意思
            </label>
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="vocab-search"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setCardIndex(0);
                setIsFlipped(false);
              }}
              placeholder="搜尋單字或中文意思..."
              className="w-full min-h-[44px] pl-10 pr-4 py-2 text-sm text-[#111827] bg-white border border-[#E5E7EB] rounded-[12px] transition-colors duration-150 focus:outline-none focus:border-[#2563EB]"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#F3F4F6] rounded-[12px] overflow-x-auto">
            <button
              type="button"
              onClick={() => handleSelectStage('ALL')}
              className={`ef-pressable min-h-[34px] px-3 text-xs font-medium rounded-[10px] whitespace-nowrap shrink-0 ${
                stageFilter === 'ALL'
                  ? 'bg-white text-[#111827] border border-[#E5E7EB]'
                  : 'text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              全部 ({ALL_VOCABULARY.length})
            </button>
            {STAGES.map((stage) => (
              <button
                key={stage.id}
                type="button"
                onClick={() => handleSelectStage(stage.id)}
                className={`ef-pressable min-h-[34px] px-3 text-xs font-medium rounded-[10px] whitespace-nowrap shrink-0 ${
                  stageFilter === stage.id
                    ? 'bg-white text-[#111827] border border-[#E5E7EB]'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                {stage.id}
              </button>
            ))}
          </div>
        </div>

        {/* Empty State */}
        {filteredVocab.length === 0 ? (
          <div className="ef-stagger-item bg-white border border-[#E5E7EB] rounded-[16px] p-10 text-center space-y-1.5">
            <p className="text-sm font-semibold text-[#111827]">找不到符合條件的單字</p>
            <p className="text-xs text-[#6B7280]">請嘗試更換搜尋關鍵字或切換階段篩選。</p>
          </div>
        ) : viewMode === 'flashcard' && activeCard ? (
          /* Real 3D Flashcard Study Mode */
          <div
            style={{ '--stagger-index': 2 } as CSSProperties}
            className="ef-stagger-item space-y-4"
          >
            <div className="flex items-center justify-between text-xs text-[#6B7280] font-mono tabular-nums px-0.5">
              <span>
                {activeCard.stageId} · {activeCard.partOfSpeech}
                {activeCard.isSlang && (
                  <span className="font-sans font-medium text-[#2563EB]"> · 美式俚語</span>
                )}
              </span>
              <span>
                {safeCardIndex + 1} / {filteredVocab.length}
              </span>
            </div>

            <div
              className={slideClass}
              onAnimationEnd={() => {
                if (slidePhase === 'in-right' || slidePhase === 'in-left') {
                  setSlidePhase('idle');
                }
              }}
            >
              <button
                key={activeCard.id}
                type="button"
                data-testid="vocab-flashcard"
                aria-pressed={isFlipped}
                onClick={() => setIsFlipped((f) => !f)}
                className="ef-pressable ef-perspective w-full text-left rounded-[16px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
              >
                <div
                  data-flipped={isFlipped ? 'true' : 'false'}
                  className="ef-flip-card w-full min-h-[260px]"
                >
                  {/* Front Face */}
                  <div className="ef-flip-face bg-white border border-[#E5E7EB] rounded-[16px] p-6 min-h-[260px] flex flex-col justify-between">
                    <div className="flex items-center justify-between text-xs text-[#6B7280]">
                      <span>{masteredVocabIds.includes(activeCard.id) ? '已練習' : '待練習'}</span>
                      <span>點擊卡片翻面看翻譯</span>
                    </div>

                    <div className="py-5 space-y-2">
                      <h2 className="font-display text-[30px] font-bold text-[#111827] leading-[1.2]">
                        {activeCard.word}
                      </h2>
                      <div className="text-sm font-mono text-[#6B7280]">{activeCard.phonetic}</div>
                    </div>

                    <div className="pt-4 border-t border-[#E5E7EB] text-xs text-[#6B7280]">
                      先聽發音記憶語感，再點卡片或下方「翻卡」顯示中文與例句。
                    </div>
                  </div>

                  {/* Back Face (180deg) */}
                  <div className="ef-flip-face ef-flip-back bg-white border border-[#2563EB] rounded-[16px] p-6 min-h-[260px] flex flex-col justify-between">
                    <div className="flex items-center justify-between text-xs text-[#6B7280]">
                      <span className="font-semibold text-[#2563EB]">{activeCard.word}</span>
                      <span>點擊翻回正面</span>
                    </div>

                    <div className="py-3 space-y-2.5">
                      <p className="text-xl font-bold text-[#2563EB]">{activeCard.meaningZh}</p>
                      <div className="pt-2.5 border-t border-[#E5E7EB] space-y-1.5">
                        <p className="text-base font-semibold text-[#111827] leading-relaxed">
                          {activeCard.exampleEn}
                        </p>
                        <p className="text-[19px] text-[#6B7280] leading-relaxed">{activeCard.exampleZh}</p>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#E5E7EB] text-[11px] font-mono text-[#6B7280]">
                      {activeCard.phonetic} · {activeCard.partOfSpeech}
                    </div>
                  </div>
                </div>
              </button>
            </div>
          </div>
        ) : (
          /* Clean Scrollable List Mode with Staggered Entrance */
          <div className="space-y-4">
            {filteredVocab.map((item, idx) => {
              const isMastered = masteredVocabIds.includes(item.id);
              const isPlayingWord = activeSpeechId === item.id;
              const isPlayingExample = activeSpeechId === `${item.id}-ex`;

              return (
                <article
                  key={item.id}
                  style={{ '--stagger-index': idx + 2 } as CSSProperties}
                  className="ef-stagger-item bg-white border border-[#E5E7EB] rounded-[16px] p-5 space-y-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#6B7280]">
                      <span>
                        {item.stageId} · {item.partOfSpeech}
                        {item.isSlang && (
                          <span className="font-medium text-[#2563EB]"> · 美式俚語</span>
                        )}
                      </span>
                      <span className={isMastered ? 'text-[#059669] font-medium' : 'text-[#6B7280]'}>
                        {isMastered ? '已練習' : '待練習'}
                      </span>
                    </div>

                    <h2 className="font-display text-[26px] font-bold text-[#111827] leading-tight">
                      {item.word}
                    </h2>
                    <div className="text-xs font-mono text-[#6B7280]">{item.phonetic}</div>
                    <p className="text-sm font-medium text-[#6B7280]">{item.meaningZh}</p>
                  </div>

                  <div className="pt-3 border-t border-[#E5E7EB] space-y-1.5">
                    <p className="text-base font-semibold text-[#111827] leading-relaxed">
                      {item.exampleEn}
                    </p>
                    <p className="text-xs text-[#6B7280]">{item.exampleZh}</p>
                  </div>

                  {/* Bottom-aligned Thumb Controls */}
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handlePlay(item.id, item.word)}
                      aria-label={`朗讀單字 ${item.word}`}
                      className={`ef-pressable min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold border rounded-[12px] ${
                        isPlayingWord
                          ? 'bg-[#2563EB] border-[#2563EB] text-white'
                          : 'bg-[#FAFAFA] border-[#E5E7EB] text-[#111827]'
                      }`}
                    >
                      <SpeakerWaveIndicator active={isPlayingWord} inverted={isPlayingWord} showBars />
                      <span>單字發音</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePlay(`${item.id}-ex`, item.exampleEn)}
                      aria-label={`朗讀例句 ${item.exampleEn}`}
                      className={`ef-pressable min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold border rounded-[12px] ${
                        isPlayingExample
                          ? 'bg-[#2563EB] border-[#2563EB] text-white'
                          : 'bg-white border-[#E5E7EB] text-[#111827]'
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
        <div className="sticky bottom-0 z-30 bg-[#FAFAFA]/95 backdrop-blur-md border-t border-[#E5E7EB] px-4 py-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handlePlay(activeCard.id, activeCard.word)}
              className={`ef-pressable min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold border rounded-[12px] ${
                activeSpeechId === activeCard.id
                  ? 'bg-[#2563EB] border-[#2563EB] text-white'
                  : 'text-[#111827] bg-white border-[#E5E7EB]'
              }`}
            >
              <SpeakerWaveIndicator
                active={activeSpeechId === activeCard.id}
                inverted={activeSpeechId === activeCard.id}
                showBars
              />
              <span>播放單字發音</span>
            </button>

            <button
              type="button"
              onClick={() => handlePlay(`${activeCard.id}-ex`, activeCard.exampleEn)}
              className={`ef-pressable min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold border rounded-[12px] ${
                activeSpeechId === `${activeCard.id}-ex`
                  ? 'bg-[#2563EB] border-[#2563EB] text-white'
                  : 'text-[#111827] bg-white border-[#E5E7EB]'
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleStepCard(-1)}
              aria-label="上一張單字卡"
              className="ef-pressable min-h-[48px] px-3.5 bg-white border border-[#E5E7EB] text-[#111827] rounded-[12px] flex items-center justify-center"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setIsFlipped((f) => !f)}
              className="ef-pressable flex-1 h-12 bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold rounded-[12px] inline-flex items-center justify-center gap-1.5"
            >
              <RotateCw
                className={`w-4 h-4 transition-transform duration-500 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] ${
                  isFlipped ? 'rotate-180' : 'rotate-0'
                }`}
              />
              <span>{isFlipped ? '翻回單字面' : '翻卡看中文'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleStepCard(1)}
              aria-label="下一張單字卡"
              className="ef-pressable min-h-[48px] px-3.5 bg-white border border-[#E5E7EB] text-[#111827] rounded-[12px] flex items-center justify-center"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
