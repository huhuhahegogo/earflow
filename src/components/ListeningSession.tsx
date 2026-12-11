import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  HelpCircle,
  RotateCcw,
  SkipForward,
  Star,
  X,
  XCircle,
} from 'lucide-react';
import { STAGES } from '../data/curriculum';
import type {
  AccentType,
  Exercise,
  Lesson,
  PlaybackSpeed,
  StageId,
} from '../types/learning';
import { evaluateExerciseAnswer, getExpectedTextForExercise } from '../utils/progression';
import {
  playFeedbackTone,
  shouldSpeakOptionText,
  speakEnglishText,
  type SpeechController,
} from '../utils/speech';
import {
  lookupInteractiveTranslation,
  type InteractiveTranslationInfo,
} from '../utils/interactiveText';
import { AudioThumbControls, AudioWaveformCard, useAudioPlayback } from './AudioPlayer';
import { InteractiveEnglishText, TokenTranslationCard } from './InteractiveEnglishText';
import { CountUpNumber, SpeakerWaveIndicator } from './MotionPrimitives';

interface CompletionSummary {
  earnedXp: number;
  accuracy: number;
  stars: 1 | 2 | 3;
  newlyUnlockedStage: StageId | null;
}

interface ListeningSessionProps {
  lesson: Lesson;
  speed: PlaybackSpeed;
  accent: AccentType;
  soundEffectsEnabled: boolean;
  isReviewMode?: boolean;
  nextLesson: Lesson | null;
  onSpeedChange: (speed: PlaybackSpeed) => void;
  onClipPlayed: () => void;
  onProgressUpdate?: (percent: number, stepLabel: string) => void;
  onComplete: (correctIds: string[], incorrectIds: string[]) => CompletionSummary;
  onStartLesson: (lesson: Lesson) => void;
  onExit: () => void;
}

const EXERCISE_TYPE_LABELS: Record<Exercise['type'], string> = {
  choice: '聽音辨意',
  response: '對話應答',
  dictation: '聽寫填空',
  builder: '語序重組',
};

export function ListeningSession({
  lesson,
  speed,
  accent,
  soundEffectsEnabled,
  isReviewMode = false,
  nextLesson,
  onSpeedChange,
  onClipPlayed,
  onProgressUpdate,
  onComplete,
  onStartLesson,
  onExit,
}: ListeningSessionProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [responseMode, setResponseMode] = useState<'choice' | 'typing'>('choice');
  const [responseInput, setResponseInput] = useState('');
  const [dictationInput, setDictationInput] = useState('');
  const [dictationMode, setDictationMode] = useState<'bank' | 'typing'>('bank');
  const [builderIndices, setBuilderIndices] = useState<number[]>([]);

  const [checkedResult, setCheckedResult] = useState<'correct' | 'wrong' | 'skipped' | null>(null);
  const [correctIds, setCorrectIds] = useState<string[]>([]);
  const [incorrectIds, setIncorrectIds] = useState<string[]>([]);
  const [summary, setSummary] = useState<CompletionSummary | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [selectedToken, setSelectedToken] = useState<{
    zone: 'feedback' | 'exercise' | 'sheet';
    speakKey: string;
    info: InteractiveTranslationInfo;
  } | null>(null);
  const [mobileSheetTab, setMobileSheetTab] = useState<'hint' | 'vocab' | null>(null);
  const [questionSlidePhase, setQuestionSlidePhase] = useState<'idle' | 'out-left' | 'in-right'>('idle');
  const feedbackRef = useRef<HTMLElement | null>(null);
  const slideTimerRef = useRef<number | null>(null);
  const optionSpeechRef = useRef<SpeechController | null>(null);

  const stopOptionSpeech = () => {
    optionSpeechRef.current?.stop();
    optionSpeechRef.current = null;
    setSpeakingId(null);
  };

  useEffect(() => {
    return () => {
      if (slideTimerRef.current !== null) {
        window.clearTimeout(slideTimerRef.current);
      }
      optionSpeechRef.current?.stop();
    };
  }, []);

  useEffect(() => {
    if (checkedResult !== null) {
      feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [checkedResult]);

  useEffect(() => {
    setCurrentIndex(0);
    setSelectedChoice(null);
    setResponseInput('');
    setDictationInput('');
    setBuilderIndices([]);
    setCheckedResult(null);
    setCorrectIds([]);
    setIncorrectIds([]);
    setSummary(null);
    setMobileSheetTab(null);
    setQuestionSlidePhase('idle');
    optionSpeechRef.current?.stop();
    optionSpeechRef.current = null;
    setSpeakingId(null);
    setSelectedToken(null);
  }, [lesson.id]);

  const currentExercise = lesson.exercises[currentIndex];
  const totalExercises = lesson.exercises.length;
  const stageInfo = STAGES.find((s) => s.id === lesson.stageId);

  const progressPercent = summary
    ? 100
    : Math.round(((currentIndex + (checkedResult !== null ? 1 : 0)) / Math.max(1, totalExercises)) * 100);

  useEffect(() => {
    if (summary) {
      onProgressUpdate?.(100, '課程結算');
    } else {
      onProgressUpdate?.(progressPercent, `第 ${currentIndex + 1} / ${totalExercises} 題`);
    }
  }, [currentIndex, onProgressUpdate, progressPercent, summary, totalExercises]);

  const audio = useAudioPlayback({
    text: currentExercise?.audioText ?? '',
    speed,
    accent,
    onClipPlayed,
  });

  const builderSelectedTokens = useMemo(() => {
    if (!currentExercise || currentExercise.type !== 'builder') return [];
    return builderIndices.map((idx) => currentExercise.scrambledTokens[idx]);
  }, [builderIndices, currentExercise]);

  const canCheck = useMemo(() => {
    if (!currentExercise || checkedResult !== null) return false;
    if (currentExercise.type === 'choice') {
      return selectedChoice !== null;
    }
    if (currentExercise.type === 'response') {
      return responseMode === 'choice'
        ? selectedChoice !== null
        : responseInput.trim().length > 0;
    }
    if (currentExercise.type === 'dictation') return dictationInput.trim().length > 0;
    return builderIndices.length > 0;
  }, [
    builderIndices.length,
    checkedResult,
    currentExercise,
    dictationInput,
    responseInput,
    responseMode,
    selectedChoice,
  ]);

  const handleSpeakText = (id: string, text: string) => {
    audio.stopPlayback();
    optionSpeechRef.current?.stop();
    setSpeakingId(id);
    optionSpeechRef.current = speakEnglishText(text, {
      speed: Math.min(1.0, speed) as PlaybackSpeed,
      accent,
      onEnd: () => {
        setSpeakingId((prev) => (prev === id ? null : prev));
      },
    });
  };

  const handleSpeakInteractiveToken =
    (zone: 'feedback' | 'exercise' | 'sheet') =>
    (speakKey: string, speakText: string, kind: 'phrase' | 'word') => {
      handleSpeakText(speakKey, speakText);
      setSelectedToken({
        zone,
        speakKey,
        info: lookupInteractiveTranslation(speakText, kind),
      });
    };

  const handleToggleMainAudio = () => {
    stopOptionSpeech();
    audio.togglePlay();
  };

  const handleReplayMainAudio = () => {
    stopOptionSpeech();
    audio.startPlayback();
  };

  const handleCheckAnswer = () => {
    if (!currentExercise || checkedResult !== null) return;

    let answer: number | string | string[];
    if (currentExercise.type === 'choice') {
      if (selectedChoice === null) return;
      answer = selectedChoice;
    } else if (currentExercise.type === 'response') {
      if (responseMode === 'choice') {
        if (selectedChoice === null) return;
        answer = selectedChoice;
      } else {
        answer = responseInput;
      }
    } else if (currentExercise.type === 'dictation') {
      answer = dictationInput;
    } else {
      answer = builderSelectedTokens;
    }

    const isCorrect = evaluateExerciseAnswer(currentExercise, answer);
    setCheckedResult(isCorrect ? 'correct' : 'wrong');
    playFeedbackTone(isCorrect ? 'correct' : 'wrong', soundEffectsEnabled);

    if (isCorrect) {
      setCorrectIds((prev) => [...prev, currentExercise.id]);
    } else {
      setIncorrectIds((prev) => [...prev, currentExercise.id]);
    }
  };

  const handleSkipToReveal = () => {
    if (!currentExercise || checkedResult !== null) return;
    setCheckedResult('skipped');
    setIncorrectIds((prev) => [...prev, currentExercise.id]);
  };

  const handleNext = () => {
    if (questionSlidePhase === 'out-left') return;
    if (currentIndex + 1 < totalExercises) {
      setQuestionSlidePhase('out-left');
      if (slideTimerRef.current !== null) {
        window.clearTimeout(slideTimerRef.current);
      }
      slideTimerRef.current = window.setTimeout(() => {
        stopOptionSpeech();
        setCurrentIndex((i) => i + 1);
        setSelectedChoice(null);
        setResponseInput('');
        setDictationInput('');
        setBuilderIndices([]);
        setCheckedResult(null);
        setSelectedToken(null);
        setMobileSheetTab(null);
        setQuestionSlidePhase('in-right');
        feedbackRef.current?.closest('.app-scroll-shell')?.scrollTo({ top: 0, behavior: 'smooth' });
      }, 170);
    } else {
      stopOptionSpeech();
      const result = onComplete(correctIds, incorrectIds);
      setSummary(result);
      playFeedbackTone('complete', soundEffectsEnabled);
    }
  };

  const handleToggleBuilderToken = (tokenIndex: number) => {
    if (checkedResult !== null) return;
    const isRemoving = builderIndices.includes(tokenIndex);
    if (!isRemoving && currentExercise?.type === 'builder') {
      const word = currentExercise.scrambledTokens[tokenIndex];
      if (word && shouldSpeakOptionText(word)) {
        handleSpeakText(`builder-${currentExercise.id}-${tokenIndex}`, word);
      }
    }
    setBuilderIndices((prev) =>
      prev.includes(tokenIndex)
        ? prev.filter((i) => i !== tokenIndex)
        : [...prev, tokenIndex]
    );
  };

  // Summary screen after finishing all exercises
  if (summary) {
    const unlockedStageObj = summary.newlyUnlockedStage
      ? STAGES.find((s) => s.id === summary.newlyUnlockedStage)
      : null;

    return (
      <div className="ef-view-enter flex-1 flex flex-col justify-between min-h-0">
        <main className="px-4 py-4 space-y-5">
          <section
            style={{ '--stagger-index': 0 } as CSSProperties}
            className="ef-stagger-item ef-glass-card rounded-[26px] overflow-hidden"
          >
            <div className="bg-gradient-to-br from-[#3E84F4] via-[#2E70E8] to-[#569BF9] text-white px-5 py-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-medium text-white/85">
                  {isReviewMode ? '錯題複習完成' : `${stageInfo?.cefrLabel ?? lesson.stageId} · 課程結算`}
                </p>
                <h1 className="mt-1 font-display text-xl font-bold text-white leading-snug">
                  {lesson.titleZh}
                </h1>
                <p className="mt-0.5 text-xs text-white/80">{lesson.titleEn}</p>
              </div>

              <div className="flex items-center gap-1 shrink-0 pt-1" aria-label={`獲得 ${summary.stars} 顆星`}>
                {[1, 2, 3].map((idx) => (
                  <Star
                    key={idx}
                    style={{ animationDelay: `${idx * 100}ms` }}
                    className={`w-5 h-5 ${
                      idx <= summary.stars
                        ? 'ef-correct-pop fill-amber-300 text-amber-300'
                        : 'text-white/30'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="p-4 space-y-3.5">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="ef-inset-well rounded-[16px] p-3 text-center">
                  <div className="text-[11px] text-[#566D8A]">正確率</div>
                  <div className="mt-1 text-lg font-bold text-[#132238] font-mono tabular-nums">
                    <CountUpNumber value={summary.accuracy} format={(v) => `${v}%`} />
                  </div>
                  <div className="text-[11px] text-[#566D8A] font-mono tabular-nums">
                    {correctIds.length}/{totalExercises} 題
                  </div>
                </div>

                <div className="ef-inset-well rounded-[16px] p-3 text-center">
                  <div className="text-[11px] text-[#566D8A]">獲得 XP</div>
                  <div className="mt-1 text-lg font-bold text-[#2563EB] font-mono tabular-nums">
                    <CountUpNumber value={summary.earnedXp} format={(v) => `+${v}`} />
                  </div>
                  <div className="text-[11px] text-[#566D8A]">經驗值</div>
                </div>

                <div className="ef-inset-well rounded-[16px] p-3 text-center">
                  <div className="text-[11px] text-[#566D8A]">狀態</div>
                  <div className="mt-1 text-sm font-semibold text-[#059669] flex items-center justify-center gap-1">
                    <Award className="w-4 h-4 shrink-0" />
                    <span>{summary.accuracy >= 80 ? '優秀' : '完成'}</span>
                  </div>
                  <div className="text-[11px] text-[#566D8A]">
                    {incorrectIds.length > 0 ? `${incorrectIds.length} 題待複習` : '全數精熟'}
                  </div>
                </div>
              </div>

              {unlockedStageObj && (
                <div className="ef-feedback-enter rounded-[16px] bg-[#EDF5FF] border border-[#60A5FA] p-3.5">
                  <div className="text-xs font-semibold text-[#2563EB]">解鎖進階階段</div>
                  <div className="mt-0.5 text-sm font-medium text-[#132238]">
                    已開啟 0{unlockedStageObj.order}. {unlockedStageObj.titleZh}（{unlockedStageObj.cefrLabel}）
                  </div>
                </div>
              )}
            </div>
          </section>

          {lesson.vocabulary.length > 0 && (
            <section className="space-y-3">
              <h2
                style={{ '--stagger-index': 1 } as CSSProperties}
                className="ef-stagger-item font-display text-sm font-bold text-[#132238] px-1"
              >
                本課重點詞彙複習
              </h2>
              <div className="space-y-3">
                {lesson.vocabulary.map((vocab, idx) => {
                  const isPlaying = speakingId === vocab.id;
                  return (
                    <div
                      key={vocab.id}
                      style={{ '--stagger-index': idx + 2 } as CSSProperties}
                      className="ef-stagger-item ef-glass-card rounded-[20px] p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-[22px] font-bold text-[#132238] leading-tight">
                          {vocab.word}
                        </div>
                        <div className="mt-1 text-xs text-[#566D8A] leading-relaxed">
                          <span className="font-mono">{vocab.phonetic}</span>
                          <span> · {vocab.partOfSpeech}</span>
                          {vocab.isSlang && (
                            <span className="text-[#2563EB] font-semibold"> · 美式俚語</span>
                          )}
                        </div>
                        <div className="mt-0.5 text-sm font-medium text-[#132238]">
                          {vocab.meaningZh}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSpeakText(vocab.id, vocab.word)}
                        aria-label={`朗讀單字 ${vocab.word}`}
                        className={`ef-pressable min-w-[44px] min-h-[44px] rounded-full border flex items-center justify-center shrink-0 ${
                          isPlaying
                            ? 'ef-primary-pill-cta border-transparent text-white'
                            : 'bg-[#EDF5FF] hover:bg-[#DCEBFC] border-[#CBE0F8] text-[#2563EB]'
                        }`}
                      >
                        <SpeakerWaveIndicator
                          active={isPlaying}
                          inverted={isPlaying}
                          showBars={false}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </main>

        {/* Bottom Thumb Action Dock */}
        <div className="sticky bottom-0 z-30 bg-white/84 backdrop-blur-xl border-t border-white/90 shadow-[0_-8px_24px_-12px_rgba(30,64,175,0.14)] px-4 py-3.5 space-y-2.5">
          {nextLesson && !isReviewMode && (
            <button
              type="button"
              onClick={() => onStartLesson(nextLesson)}
              className="ef-pressable ef-primary-pill-cta w-full h-12 rounded-full text-sm font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <span>下一課：{nextLesson.titleZh}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onExit}
              className="ef-pressable min-h-[46px] px-3 text-xs font-semibold text-[#526885] bg-white/85 border border-[#D4E4F8] hover:text-[#132238] rounded-full"
            >
              返回課程路線
            </button>
            <button
              type="button"
              onClick={() => onStartLesson(lesson)}
              className="ef-pressable min-h-[46px] inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold text-[#132238] bg-[#EDF5FF] border border-[#BFDBFE] hover:bg-[#DCEBFC] rounded-full"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#2563EB]" />
              <span>再練一組新題目</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentExercise) return null;

  const questionSlideClass =
    questionSlidePhase === 'out-left'
      ? 'ef-slide-out-left'
      : questionSlidePhase === 'in-right'
      ? 'ef-slide-in-right'
      : '';

  return (
    <div className="flex-1 flex flex-col justify-between min-h-0">
      <main
        key={currentExercise.id}
        onAnimationEnd={() => {
          if (questionSlidePhase === 'in-right') {
            setQuestionSlidePhase('idle');
          }
        }}
        className={`px-4 py-4 space-y-4 ${questionSlideClass}`}
      >
        {/* Top Meta + Secondary Tool Icons (tucked in top-right) */}
        <div className="flex items-center justify-between gap-2 px-0.5">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#2563EB]">
              {isReviewMode ? '錯題重練' : stageInfo?.id ?? lesson.stageId} ·{' '}
              {EXERCISE_TYPE_LABELS[currentExercise.type]}
            </div>
            <p className="mt-0.5 text-xs text-[#526885] truncate">
              {currentExercise.instructionZh}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileSheetTab('hint')}
              aria-label="字幕與提示"
              className="ef-pressable ef-glass-icon-btn w-9 h-9 rounded-full text-[#4F6480] hover:text-[#132238] flex items-center justify-center"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
            {lesson.vocabulary.length > 0 && (
              <button
                type="button"
                onClick={() => setMobileSheetTab('vocab')}
                aria-label="本課單字"
                className="ef-pressable ef-glass-icon-btn w-9 h-9 rounded-full text-[#4F6480] hover:text-[#132238] flex items-center justify-center"
              >
                <BookOpen className="w-4 h-4" />
              </button>
            )}
            {checkedResult === null && (
              <button
                type="button"
                onClick={handleSkipToReveal}
                aria-label="跳過看解答"
                className="ef-pressable ef-glass-icon-btn w-9 h-9 rounded-full text-[#4F6480] hover:text-[#132238] flex items-center justify-center"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Visual Waveform Card with Prominent Play Button */}
        <AudioWaveformCard
          isPlaying={audio.isPlaying}
          progress={audio.progress}
          playCount={audio.playCount}
          estimatedSeconds={audio.estimatedSeconds}
          onTogglePlay={handleToggleMainAudio}
        />

        {/* Immediate Feedback & Question Translation Card right above options so it is never hidden below the fold */}
        {checkedResult !== null && (() => {
          const expectedText = getExpectedTextForExercise(currentExercise);
          const isExpectedEnglish = shouldSpeakOptionText(expectedText);
          const recommendedResponseOption =
            currentExercise.type === 'response'
              ? currentExercise.options[currentExercise.correctIndex]
              : undefined;
          const recommendedReplySpeakKey = `${currentExercise.id}-feedback-recommended-reply`;
          const isSpeakingRecommended = speakingId === recommendedReplySpeakKey;

          return (
            <section
              ref={feedbackRef}
              role="status"
              data-testid="answer-feedback-card"
              className={`ef-feedback-enter ef-glass-card rounded-[22px] border-2 p-4 space-y-3 ${
                checkedResult === 'correct'
                  ? 'border-[#10B981] ef-correct-pop'
                  : checkedResult === 'wrong'
                  ? 'border-[#EF4444] ef-wrong-shake'
                  : 'border-[#EF4444]'
              }`}
            >
              <div className="flex items-start gap-2 font-semibold text-sm">
                {checkedResult === 'correct' ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0 mt-0.5" />
                    <span className="text-[#059669]">答對了！語感掌握很準確</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
                    <span className="text-[#DC2626]">
                      {checkedResult === 'skipped' ? '已顯示解析' : '再聽一次確認'} · 正確答案：
                      {isExpectedEnglish ? (
                        <InteractiveEnglishText
                          text={expectedText}
                          extraPhrases={currentExercise.highlightWords}
                          keyPrefix={`${currentExercise.id}-banner-ans`}
                          speakingId={speakingId}
                          selectedSpeakKey={selectedToken?.speakKey ?? null}
                          onSpeakToken={handleSpeakInteractiveToken('feedback')}
                        />
                      ) : (
                        expectedText
                      )}
                    </span>
                  </>
                )}
              </div>

              <div className="pt-3 border-t border-dashed border-[#CBE0F8] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <span className="block text-[11px] font-semibold text-[#566D8A]">
                      題目問的是什麼（原文與正確翻譯）
                    </span>
                    <span className="block text-[10.5px] text-[#7A91AE]">
                      點任意單字或虛線片語可發音並看翻譯
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSpeakText('feedback-audio', currentExercise.audioText)}
                    aria-label="重聽題目原文"
                    className={`ef-pressable inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold border rounded-full shrink-0 ${
                      speakingId === 'feedback-audio'
                        ? 'ef-primary-pill-cta border-transparent text-white'
                        : 'text-[#2563EB] bg-[#EDF5FF] border-[#CBE0F8]'
                    }`}
                  >
                    <SpeakerWaveIndicator
                      active={speakingId === 'feedback-audio'}
                      inverted={speakingId === 'feedback-audio'}
                      showBars
                      iconClassName="w-3.5 h-3.5"
                    />
                    <span>重聽題目</span>
                  </button>
                </div>

                <div
                  data-testid="feedback-question-text"
                  className="text-[20px] font-bold text-[#132238] leading-[1.4]"
                >
                  <InteractiveEnglishText
                    text={currentExercise.audioText}
                    extraPhrases={currentExercise.highlightWords}
                    keyPrefix={`${currentExercise.id}-feedback-q`}
                    speakingId={speakingId}
                    selectedSpeakKey={selectedToken?.speakKey ?? null}
                    onSpeakToken={handleSpeakInteractiveToken('feedback')}
                  />
                </div>

                <p className="text-[15px] font-semibold text-[#2563EB] leading-relaxed">
                  {currentExercise.translationZh}
                </p>

                {recommendedResponseOption ? (
                  <div
                    data-testid="recommended-answer-box"
                    className="ef-inset-well rounded-[16px] px-3.5 py-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-[#566D8A]">
                        建議回答（英文與意思）
                      </span>
                      <button
                        type="button"
                        data-testid="play-recommended-answer"
                        aria-label="播放建議回答英文音檔"
                        onClick={() =>
                          handleSpeakText(
                            recommendedReplySpeakKey,
                            recommendedResponseOption.textEn
                          )
                        }
                        className={`ef-pressable inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold border rounded-full shrink-0 ${
                          isSpeakingRecommended
                            ? 'ef-primary-pill-cta border-transparent text-white'
                            : 'text-[#2563EB] bg-white/90 border-[#CBE0F8] hover:bg-[#EDF5FF]'
                        }`}
                      >
                        <SpeakerWaveIndicator
                          active={isSpeakingRecommended}
                          inverted={isSpeakingRecommended}
                          showBars
                          iconClassName="w-3.5 h-3.5"
                        />
                        <span>播放回答</span>
                      </button>
                    </div>
                    <div
                      data-testid="recommended-answer-en"
                      className="text-[17px] font-bold text-[#132238] leading-[1.42]"
                    >
                      <InteractiveEnglishText
                        text={recommendedResponseOption.textEn}
                        extraPhrases={currentExercise.highlightWords}
                        keyPrefix={`${currentExercise.id}-feedback-reply`}
                        speakingId={speakingId}
                        selectedSpeakKey={selectedToken?.speakKey ?? null}
                        onSpeakToken={handleSpeakInteractiveToken('feedback')}
                      />
                    </div>
                    {recommendedResponseOption.meaningZh && (
                      <p
                        data-testid="recommended-answer-zh"
                        className="text-[14px] text-[#3B5270] leading-relaxed"
                      >
                        {recommendedResponseOption.meaningZh}
                      </p>
                    )}
                  </div>
                ) : (
                  isExpectedEnglish && (
                    <div
                      data-testid="recommended-answer-box"
                      className="ef-inset-well rounded-[16px] px-3.5 py-3 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#566D8A]">
                          建議答案（英文）
                        </span>
                        <button
                          type="button"
                          data-testid="play-recommended-answer"
                          aria-label="播放建議答案英文音檔"
                          onClick={() => handleSpeakText(recommendedReplySpeakKey, expectedText)}
                          className={`ef-pressable inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold border rounded-full shrink-0 ${
                            isSpeakingRecommended
                              ? 'ef-primary-pill-cta border-transparent text-white'
                              : 'text-[#2563EB] bg-white/90 border-[#CBE0F8] hover:bg-[#EDF5FF]'
                          }`}
                        >
                          <SpeakerWaveIndicator
                            active={isSpeakingRecommended}
                            inverted={isSpeakingRecommended}
                            showBars
                            iconClassName="w-3.5 h-3.5"
                          />
                          <span>播放答案</span>
                        </button>
                      </div>
                      <div
                        data-testid="recommended-answer-en"
                        className="text-[17px] font-bold text-[#132238] leading-[1.42]"
                      >
                        <InteractiveEnglishText
                          text={expectedText}
                          extraPhrases={currentExercise.highlightWords}
                          keyPrefix={`${currentExercise.id}-feedback-answer`}
                          speakingId={speakingId}
                          selectedSpeakKey={selectedToken?.speakKey ?? null}
                          onSpeakToken={handleSpeakInteractiveToken('feedback')}
                        />
                      </div>
                    </div>
                  )
                )}

                {selectedToken?.zone === 'feedback' && (
                  <TokenTranslationCard
                    selection={selectedToken}
                    isSpeaking={speakingId === selectedToken.speakKey}
                    onReplay={() => handleSpeakText(selectedToken.speakKey, selectedToken.info.text)}
                    onClose={() => setSelectedToken(null)}
                  />
                )}

                <p className="text-xs text-[#566D8A] leading-relaxed pt-0.5">
                  技巧：{currentExercise.listeningTipZh}
                </p>
              </div>
            </section>
          );
        })()}

        {/* Focal Interactive Exercise Card */}
        <section className="ef-glass-card rounded-[24px] p-5 space-y-4">
          {/* Exercise Type 1: Multiple Choice Comprehension */}
          {currentExercise.type === 'choice' && (
            <div className="space-y-4">
              <h2 className="font-display text-lg font-bold text-[#132238] leading-snug">
                {currentExercise.questionZh}
              </h2>
              <div className="space-y-2.5">
                {currentExercise.options.map((optionText, idx) => {
                  const isSelected = selectedChoice === idx;
                  const isCorrectOption = idx === currentExercise.correctIndex;
                  const letter = ['A', 'B', 'C', 'D'][idx];

                  let buttonStyle =
                    'bg-white/80 border-[#DCE9F9] text-[#132238] hover:bg-white';
                  let feedbackAnim = '';
                  if (checkedResult !== null) {
                    if (isCorrectOption) {
                      buttonStyle = 'bg-[#ECFDF5]/90 border-[#10B981] text-[#059669]';
                      if (checkedResult === 'correct') {
                        feedbackAnim = 'ef-correct-pop';
                      }
                    } else if (isSelected && !isCorrectOption) {
                      buttonStyle = 'bg-[#FEF2F2]/90 border-[#EF4444] text-[#DC2626]';
                      feedbackAnim = 'ef-wrong-shake';
                    } else {
                      buttonStyle = 'bg-[#F4F8FD]/75 border-[#DCE9F9] text-[#647D9C] opacity-60';
                    }
                  } else if (isSelected) {
                    buttonStyle = 'bg-[#EDF5FF] border-[#3B82F6] text-[#132238] ring-1 ring-[#3B82F6]/60';
                  }

                  const canSpeakOption = shouldSpeakOptionText(optionText);
                  const choiceSpeakKey = `${currentExercise.id}-choice-${idx}`;
                  const isSpeakingChoice = speakingId === choiceSpeakKey;

                  if (canSpeakOption) {
                    return (
                      <div
                        key={optionText}
                        data-testid={`choice-option-${idx}`}
                        data-speaking={isSpeakingChoice ? 'true' : 'false'}
                        onClick={() => {
                          handleSpeakText(choiceSpeakKey, optionText);
                          if (checkedResult === null) {
                            setSelectedChoice(idx);
                          }
                        }}
                        className={`w-full min-h-[52px] px-3.5 py-3 text-left border rounded-[18px] flex items-center gap-3 transition-colors duration-150 cursor-pointer ${buttonStyle} ${feedbackAnim}`}
                      >
                        <button
                          type="button"
                          aria-label={`選擇選項 ${letter}`}
                          aria-pressed={isSelected}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSpeakText(choiceSpeakKey, optionText);
                            if (checkedResult === null) {
                              setSelectedChoice(idx);
                            }
                          }}
                          className={`ef-pressable w-7 h-7 rounded-full text-xs font-mono font-semibold flex items-center justify-center shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                            isSelected && checkedResult === null
                              ? 'bg-gradient-to-br from-[#478CF7] to-[#2563EB] text-white'
                              : isSpeakingChoice
                              ? 'bg-[#DBEAFE] text-[#2563EB]'
                              : 'bg-[#EBF3FD] text-[#4E6480]'
                          }`}
                        >
                          {letter}
                        </button>
                        <div className="flex-1 min-w-0 text-sm font-medium leading-snug">
                          <InteractiveEnglishText
                            text={optionText}
                            extraPhrases={currentExercise.highlightWords}
                            keyPrefix={choiceSpeakKey}
                            speakingId={speakingId}
                            selectedSpeakKey={selectedToken?.speakKey ?? null}
                            onSpeakToken={handleSpeakInteractiveToken('exercise')}
                            stopPropagation
                            onBeforeSpeak={() => {
                              if (checkedResult === null) {
                                setSelectedChoice(idx);
                              }
                            }}
                          />
                        </div>
                        <button
                          type="button"
                          aria-label={`朗讀選項 ${letter} 完整句子`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSpeakText(choiceSpeakKey, optionText);
                            if (checkedResult === null) {
                              setSelectedChoice(idx);
                            }
                          }}
                          className={`ef-pressable w-8 h-8 rounded-full border flex items-center justify-center shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                            isSpeakingChoice
                              ? 'ef-primary-pill-cta border-transparent text-white'
                              : 'bg-[#EDF5FF] border-[#CBE0F8] text-[#2563EB] hover:bg-[#DCEBFC]'
                          }`}
                        >
                          <SpeakerWaveIndicator
                            active={isSpeakingChoice}
                            inverted={isSpeakingChoice}
                            showBars={false}
                            iconClassName="w-3.5 h-3.5"
                          />
                        </button>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={optionText}
                      type="button"
                      disabled={checkedResult !== null}
                      aria-pressed={isSelected}
                      data-speaking="false"
                      onClick={() => {
                        if (checkedResult === null) {
                          setSelectedChoice(idx);
                        }
                      }}
                      className={`ef-pressable w-full min-h-[52px] px-3.5 py-3 text-left border rounded-[18px] flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${buttonStyle} ${feedbackAnim}`}
                    >
                      <span
                        className={`w-7 h-7 rounded-full text-xs font-mono font-semibold flex items-center justify-center shrink-0 transition-colors duration-150 ${
                          isSelected && checkedResult === null
                            ? 'bg-gradient-to-br from-[#478CF7] to-[#2563EB] text-white'
                            : 'bg-[#EBF3FD] text-[#4E6480]'
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="text-sm font-medium leading-snug">{optionText}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Exercise Type 2: Dialogue Response (Choice OR Fill-in/Typing Mode) */}
          {currentExercise.type === 'response' && (
            <div className="space-y-4">
              <div className="space-y-3">
                {checkedResult !== null ? (
                  <h2
                    data-testid="response-prompt-revealed"
                    className="ef-view-enter font-display text-lg font-bold text-[#132238] leading-snug"
                  >
                    {currentExercise.promptZh}
                  </h2>
                ) : (
                  <h2
                    data-testid="response-prompt-neutral"
                    className="font-display text-base font-bold text-[#132238] leading-snug"
                  >
                    {responseMode === 'choice'
                      ? '先聽對方說什麼，點單字可發音看翻譯，點喇叭聽整句'
                      : '先聽對方說什麼，再填入最自然的英文回應'}
                  </h2>
                )}

                <div className="relative grid grid-cols-2 p-1 bg-[#EBF3FD] border border-[#D4E4F8] rounded-full">
                  <div
                    aria-hidden="true"
                    style={{ transform: `translate3d(${responseMode === 'choice' ? 0 : 100}%, 0, 0)` }}
                    className="ef-spring-slider absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/2)] bg-white rounded-full shadow-[0_3px_10px_-3px_rgba(37,99,235,0.2)] pointer-events-none"
                  />
                  <button
                    type="button"
                    disabled={checkedResult !== null}
                    onClick={() => setResponseMode('choice')}
                    className={`ef-pressable relative z-10 min-h-[36px] px-3 text-xs font-medium rounded-full ${
                      responseMode === 'choice'
                        ? 'text-[#132238] font-semibold'
                        : 'text-[#526885] hover:text-[#132238]'
                    }`}
                  >
                    選項回答
                  </button>
                  <button
                    type="button"
                    disabled={checkedResult !== null}
                    onClick={() => setResponseMode('typing')}
                    className={`ef-pressable relative z-10 min-h-[36px] px-3 text-xs font-medium rounded-full ${
                      responseMode === 'typing'
                        ? 'text-[#132238] font-semibold'
                        : 'text-[#526885] hover:text-[#132238]'
                    }`}
                  >
                    填空回答
                  </button>
                </div>
              </div>

              {responseMode === 'choice' ? (
                <div className="space-y-2.5">
                  {currentExercise.options.map((opt, idx) => {
                    const isSelected = selectedChoice === idx;
                    const isCorrectOption = idx === currentExercise.correctIndex;
                    const letter = ['A', 'B', 'C', 'D'][idx];
                    const optionSpeakKey = `${currentExercise.id}-opt-${idx}`;

                    let cardStyle = 'bg-white/80 border-[#DCE9F9] text-[#132238] hover:bg-white';
                    let feedbackAnim = '';
                    if (checkedResult !== null) {
                      if (isCorrectOption) {
                        cardStyle = 'bg-[#ECFDF5]/90 border-[#10B981] text-[#132238] ring-1 ring-[#10B981]';
                        if (checkedResult === 'correct') {
                          feedbackAnim = 'ef-correct-pop';
                        }
                      } else if (isSelected && !isCorrectOption) {
                        cardStyle = 'bg-[#FEF2F2]/90 border-[#EF4444] text-[#132238] ring-1 ring-[#EF4444]';
                        feedbackAnim = 'ef-wrong-shake';
                      } else {
                        cardStyle = 'bg-[#F4F8FD]/75 border-[#DCE9F9] text-[#647D9C] opacity-60';
                      }
                    } else if (isSelected) {
                      cardStyle = 'bg-[#EDF5FF] border-[#3B82F6] text-[#132238] ring-1 ring-[#3B82F6]/60';
                    }

                    const isSpeaking = speakingId === optionSpeakKey;

                    return (
                      <div
                        key={opt.textEn}
                        data-testid={`response-option-${idx}`}
                        data-speaking={isSpeaking ? 'true' : 'false'}
                        onClick={() => {
                          handleSpeakText(optionSpeakKey, opt.textEn);
                          if (checkedResult === null) {
                            setSelectedChoice(idx);
                          }
                        }}
                        className={`w-full min-h-[56px] px-3.5 py-3 text-left border rounded-[18px] flex items-center gap-3 transition-colors duration-150 cursor-pointer ${cardStyle} ${feedbackAnim}`}
                      >
                        <button
                          type="button"
                          aria-label={`選擇選項 ${letter}`}
                          aria-pressed={isSelected}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSpeakText(optionSpeakKey, opt.textEn);
                            if (checkedResult === null) {
                              setSelectedChoice(idx);
                            }
                          }}
                          className={`ef-pressable w-7 h-7 rounded-full text-xs font-mono font-semibold flex items-center justify-center shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                            isSelected && checkedResult === null
                              ? 'bg-gradient-to-br from-[#478CF7] to-[#2563EB] text-white'
                              : isSpeaking
                              ? 'bg-[#DBEAFE] text-[#2563EB]'
                              : 'bg-[#EBF3FD] text-[#4E6480]'
                          }`}
                        >
                          {letter}
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="text-[15px] font-semibold leading-[1.45] text-[#132238]">
                            <InteractiveEnglishText
                              text={opt.textEn}
                              extraPhrases={currentExercise.highlightWords}
                              keyPrefix={optionSpeakKey}
                              speakingId={speakingId}
                              selectedSpeakKey={selectedToken?.speakKey ?? null}
                              onSpeakToken={handleSpeakInteractiveToken('exercise')}
                              stopPropagation
                              onBeforeSpeak={() => {
                                if (checkedResult === null) {
                                  setSelectedChoice(idx);
                                }
                              }}
                            />
                          </div>
                          {checkedResult !== null && (
                            <div className="ef-view-enter mt-1 text-xs text-[#566D8A]">
                              {opt.meaningZh}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          data-testid={`response-option-play-${idx}`}
                          aria-label={`朗讀選項 ${letter} 完整句子`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSpeakText(optionSpeakKey, opt.textEn);
                            if (checkedResult === null) {
                              setSelectedChoice(idx);
                            }
                          }}
                          className={`ef-pressable w-8 h-8 rounded-full border flex items-center justify-center shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                            isSpeaking
                              ? 'ef-primary-pill-cta border-transparent text-white'
                              : 'bg-[#EDF5FF] border-[#CBE0F8] text-[#2563EB] hover:bg-[#DCEBFC]'
                          }`}
                        >
                          <SpeakerWaveIndicator
                            active={isSpeaking}
                            inverted={isSpeaking}
                            showBars={false}
                            iconClassName="w-3.5 h-3.5"
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div
                  className={`space-y-4 ${
                    checkedResult === 'wrong'
                      ? 'ef-wrong-shake'
                      : checkedResult === 'correct'
                      ? 'ef-correct-pop'
                      : ''
                  }`}
                >
                  <div className="ef-inset-well p-4 rounded-[18px] text-[22px] font-bold text-[#132238] leading-[1.45]">
                    <div className="text-[11px] font-normal text-[#566D8A] mb-1.5">
                      對話回答句型（點單字可單獨發音）
                    </div>
                    {currentExercise.replyBlankTemplate.split('___').map((part, idx, arr) => (
                      <span key={idx}>
                        {part && (
                          <InteractiveEnglishText
                            text={part}
                            extraPhrases={currentExercise.highlightWords}
                            keyPrefix={`${currentExercise.id}-reply-tpl-${idx}`}
                            speakingId={speakingId}
                            selectedSpeakKey={selectedToken?.speakKey ?? null}
                            onSpeakToken={handleSpeakInteractiveToken('exercise')}
                          />
                        )}
                        {idx < arr.length - 1 && (
                          <span
                            className={`inline-flex items-center justify-center min-w-[74px] px-2 mx-1 border-b-2 font-mono text-lg ${
                              checkedResult === 'correct'
                                ? 'border-[#059669] text-[#059669]'
                                : checkedResult !== null
                                ? 'border-[#DC2626] text-[#DC2626]'
                                : 'border-[#2563EB] text-[#2563EB]'
                            }`}
                          >
                            {responseInput.trim() && !responseInput.trim().includes(' ')
                              ? responseInput
                              : '______'}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="response-typing-input"
                        className="block text-xs font-medium text-[#566D8A]"
                      >
                        填入空格單字或完整英文回答
                      </label>
                      {checkedResult === null && (
                        <button
                          type="button"
                          onClick={() =>
                            setResponseInput(currentExercise.expectedBlankAnswer.slice(0, 2))
                          }
                          className="ef-pressable text-xs font-semibold text-[#2563EB] rounded-full px-2 py-0.5 bg-[#EDF5FF] whitespace-nowrap shrink-0"
                        >
                          首字提示
                        </button>
                      )}
                    </div>

                    <input
                      id="response-typing-input"
                      type="text"
                      disabled={checkedResult !== null}
                      value={responseInput}
                      onChange={(e) => setResponseInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && canCheck) {
                          handleCheckAnswer();
                        }
                      }}
                      placeholder="請輸入空格單字或完整英文回應..."
                      className="w-full min-h-[48px] px-4 py-2.5 text-base font-mono text-[#132238] bg-white/90 border border-[#CBE0F8] rounded-[16px] transition-colors duration-150 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#BFDBFE]"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Exercise Type 3: Cloze Dictation */}
          {currentExercise.type === 'dictation' && (
            <div
              className={`space-y-4 ${
                checkedResult === 'wrong'
                  ? 'ef-wrong-shake'
                  : checkedResult === 'correct'
                  ? 'ef-correct-pop'
                  : ''
              }`}
            >
              <div className="relative grid grid-cols-2 p-1 bg-[#EBF3FD] border border-[#D4E4F8] rounded-full">
                <div
                  aria-hidden="true"
                  style={{ transform: `translate3d(${dictationMode === 'bank' ? 0 : 100}%, 0, 0)` }}
                  className="ef-spring-slider absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/2)] bg-white rounded-full shadow-[0_3px_10px_-3px_rgba(37,99,235,0.2)] pointer-events-none"
                />
                <button
                  type="button"
                  onClick={() => setDictationMode('bank')}
                  className={`ef-pressable relative z-10 min-h-[36px] px-3 text-xs font-medium rounded-full ${
                    dictationMode === 'bank'
                      ? 'text-[#132238] font-semibold'
                      : 'text-[#526885] hover:text-[#132238]'
                  }`}
                >
                  字卡選填
                </button>
                <button
                  type="button"
                  onClick={() => setDictationMode('typing')}
                  className={`ef-pressable relative z-10 min-h-[36px] px-3 text-xs font-medium rounded-full ${
                    dictationMode === 'typing'
                      ? 'text-[#132238] font-semibold'
                      : 'text-[#526885] hover:text-[#132238]'
                  }`}
                >
                  鍵盤聽寫
                </button>
              </div>

              <div className="ef-inset-well p-4 rounded-[18px] text-[24px] font-bold text-[#132238] leading-[1.4]">
                {currentExercise.promptSentence.split('___').map((part, idx, arr) => (
                  <span key={idx}>
                    {part && (
                      <InteractiveEnglishText
                        text={part}
                        extraPhrases={currentExercise.highlightWords}
                        keyPrefix={`${currentExercise.id}-dict-prompt-${idx}`}
                        speakingId={speakingId}
                        selectedSpeakKey={selectedToken?.speakKey ?? null}
                        onSpeakToken={handleSpeakInteractiveToken('exercise')}
                      />
                    )}
                    {idx < arr.length - 1 && (
                      <span
                        className={`inline-flex items-center justify-center min-w-[82px] px-2.5 mx-1 border-b-2 font-mono text-xl ${
                          checkedResult === 'correct'
                            ? 'border-[#059669] text-[#059669]'
                            : checkedResult !== null
                            ? 'border-[#DC2626] text-[#DC2626]'
                            : 'border-[#2563EB] text-[#2563EB]'
                        }`}
                      >
                        {dictationInput || '______'}
                      </span>
                    )}
                  </span>
                ))}
              </div>

              {dictationMode === 'bank' ? (
                <div className="grid grid-cols-2 gap-2.5">
                  {currentExercise.wordBank.map((word) => {
                    const isSelected =
                      dictationInput.trim().toLowerCase() === word.toLowerCase();
                    const wordSpeakKey = `${currentExercise.id}-dict-${word}`;
                    return (
                      <button
                        key={word}
                        type="button"
                        aria-pressed={isSelected}
                        data-speaking={speakingId === wordSpeakKey ? 'true' : 'false'}
                        onClick={() => {
                          if (shouldSpeakOptionText(word)) {
                            handleSpeakText(wordSpeakKey, word);
                          }
                          if (checkedResult === null) {
                            setDictationInput(word);
                          }
                        }}
                        className={`ef-pressable min-h-[48px] px-3 py-2 text-sm font-semibold border rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                          isSelected
                            ? 'ef-primary-pill-cta border-transparent text-white'
                            : 'bg-white/85 border-[#DCE9F9] text-[#132238] hover:bg-white'
                        }`}
                      >
                        {word}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="dictation-input"
                      className="block text-xs font-medium text-[#566D8A]"
                    >
                      輸入聽到的單字
                    </label>
                    {checkedResult === null && (
                      <button
                        type="button"
                        onClick={() =>
                          setDictationInput(currentExercise.expectedAnswer.slice(0, 2))
                        }
                        className="ef-pressable text-xs font-semibold text-[#2563EB] bg-[#EDF5FF] rounded-full px-2.5 py-0.5"
                      >
                        前兩字母提示
                      </button>
                    )}
                  </div>
                  <input
                    id="dictation-input"
                    type="text"
                    disabled={checkedResult !== null}
                    value={dictationInput}
                    onChange={(e) => setDictationInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && canCheck) {
                        handleCheckAnswer();
                      }
                    }}
                    placeholder="請輸入英文單字..."
                    className="w-full min-h-[48px] px-4 py-2.5 text-base font-mono text-[#132238] bg-white/90 border border-[#CBE0F8] rounded-[16px] transition-colors duration-150 focus:outline-none focus:border-[#3B82F6] focus:ring-2 focus:ring-[#BFDBFE]"
                  />
                </div>
              )}
            </div>
          )}

          {/* Exercise Type 4: Sentence Builder */}
          {currentExercise.type === 'builder' && (
            <div
              className={`space-y-4 ${
                checkedResult === 'wrong'
                  ? 'ef-wrong-shake'
                  : checkedResult === 'correct'
                  ? 'ef-correct-pop'
                  : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#566D8A]">依聽到的語序點選下方單字組合句子</span>
                {builderIndices.length > 0 && checkedResult === null && (
                  <button
                    type="button"
                    onClick={() => setBuilderIndices([])}
                    className="ef-pressable min-h-[30px] px-2.5 text-xs font-semibold text-[#2563EB] bg-[#EDF5FF] rounded-full"
                  >
                    清除重排
                  </button>
                )}
              </div>

              <div
                aria-label="已排列的句子區域"
                className="ef-inset-well min-h-[76px] p-3.5 rounded-[18px] flex flex-wrap items-center gap-2"
              >
                {builderIndices.length === 0 ? (
                  <span className="text-sm text-[#566D8A]">點選下方單字卡開始組合⋯⋯</span>
                ) : (
                  builderIndices.map((tokenIdx) => {
                    const word = currentExercise.scrambledTokens[tokenIdx];
                    return (
                      <button
                        key={`placed-${tokenIdx}`}
                        type="button"
                        disabled={checkedResult !== null}
                        onClick={() => handleToggleBuilderToken(tokenIdx)}
                        className="ef-pressable ef-feedback-enter min-h-[38px] px-3.5 py-1.5 text-sm font-semibold bg-white border border-[#3B82F6] text-[#132238] rounded-full shadow-[0_3px_10px_-4px_rgba(37,99,235,0.2)]"
                      >
                        {word}
                      </button>
                    );
                  })
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {currentExercise.scrambledTokens.map((word, idx) => {
                  const used = builderIndices.includes(idx);
                  return (
                    <button
                      key={`pool-${idx}-${word}`}
                      type="button"
                      disabled={used || checkedResult !== null}
                      onClick={() => handleToggleBuilderToken(idx)}
                      className={`ef-pressable min-h-[42px] px-4 py-2 text-sm font-semibold border rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                        used
                          ? 'bg-[#EBF3FD]/70 border-[#D4E4F8] text-[#9BB1CC] cursor-default'
                          : 'bg-white/90 border-[#DCE9F9] text-[#132238] hover:bg-white'
                      }`}
                    >
                      {word}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

      </main>

      {/* Bottom Fixed Thumb Zone Dock: Active Word Translation + Audio Playback + Speed + Primary CTA */}
      <div className="sticky bottom-0 z-30 bg-white/88 backdrop-blur-xl border-t border-white/90 shadow-[0_-8px_24px_-12px_rgba(30,64,175,0.14)] px-4 pt-3 pb-4 space-y-2.5">
        {selectedToken?.zone === 'exercise' && (
          <TokenTranslationCard
            selection={selectedToken}
            isSpeaking={speakingId === selectedToken.speakKey}
            onReplay={() => handleSpeakText(selectedToken.speakKey, selectedToken.info.text)}
            onClose={() => setSelectedToken(null)}
          />
        )}
        <AudioThumbControls
          isPlaying={audio.isPlaying}
          speed={speed}
          onTogglePlay={handleToggleMainAudio}
          onReplay={handleReplayMainAudio}
          onSpeedChange={onSpeedChange}
        />

        {checkedResult === null ? (
          <button
            type="button"
            disabled={!canCheck}
            onClick={handleCheckAnswer}
            className="ef-pressable ef-dark-pill-cta w-full h-12 rounded-full disabled:bg-none disabled:bg-[#DCE7F5] disabled:text-[#7B92AE] disabled:shadow-none font-semibold text-sm flex items-center justify-center"
          >
            送出答案
          </button>
        ) : (
          <button
            type="button"
            onClick={handleNext}
            className="ef-pressable ef-dark-pill-cta w-full h-12 rounded-full font-semibold text-sm flex items-center justify-center gap-1.5"
          >
            <span>{currentIndex + 1 < totalExercises ? '下一題' : '完成課程結算'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Bottom Sheet Drawer for Hints & Vocabulary */}
      {mobileSheetTab !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={mobileSheetTab === 'hint' ? '字幕與聽力提示' : '本課核心字彙'}
          className="ef-backdrop-enter fixed inset-0 z-50 flex flex-col justify-end items-center bg-[#0F172A]/35 backdrop-blur-xs"
        >
          <button
            type="button"
            aria-label="關閉底部抽屜"
            onClick={() => setMobileSheetTab(null)}
            className="flex-1 w-full cursor-default"
          />
          <div className="ef-sheet-enter w-full max-w-[412px] bg-[#F7FAFE]/96 backdrop-blur-xl rounded-t-[28px] border-t border-white shadow-[0_-16px_40px_-10px_rgba(30,64,175,0.22)] px-5 pt-3 pb-7 max-h-[75vh] overflow-y-auto">
            <div className="w-10 h-1 bg-[#C7DCF6] rounded-full mx-auto mb-3" />
            <div className="flex items-center justify-between pb-3 border-b border-dashed border-[#CBE0F8]">
              <h2 className="font-display text-base font-bold text-[#132238]">
                {mobileSheetTab === 'hint' ? '字幕與聽力提示' : '本課核心字彙'}
              </h2>
              <button
                type="button"
                onClick={() => setMobileSheetTab(null)}
                aria-label="關閉"
                className="ef-pressable w-9 h-9 rounded-full ef-glass-icon-btn flex items-center justify-center text-[#526885] hover:text-[#132238]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {mobileSheetTab === 'hint' ? (
              <div className="mt-4 space-y-3">
                <div className="p-4 rounded-[18px] ef-inset-well">
                  <div className="text-xs text-[#566D8A] mb-1.5">
                    英文原文（點單字或片語可發音並看翻譯）
                  </div>
                  <div
                    data-testid="hint-sheet-text"
                    className="text-[22px] font-bold text-[#132238] leading-[1.4]"
                  >
                    <InteractiveEnglishText
                      text={
                        currentExercise.type === 'dictation' && checkedResult === null
                          ? currentExercise.promptSentence
                          : currentExercise.audioText
                      }
                      extraPhrases={currentExercise.highlightWords}
                      keyPrefix={`${currentExercise.id}-hint-sheet`}
                      speakingId={speakingId}
                      selectedSpeakKey={selectedToken?.speakKey ?? null}
                      onSpeakToken={handleSpeakInteractiveToken('sheet')}
                    />
                  </div>
                </div>
                {selectedToken?.zone === 'sheet' && (
                  <TokenTranslationCard
                    selection={selectedToken}
                    isSpeaking={speakingId === selectedToken.speakKey}
                    onReplay={() =>
                      handleSpeakText(selectedToken.speakKey, selectedToken.info.text)
                    }
                    onClose={() => setSelectedToken(null)}
                  />
                )}
                <div className="p-4 rounded-[18px] bg-white/85 border border-white shadow-[0_4px_14px_-6px_rgba(37,99,235,0.14)]">
                  <div className="text-xs font-semibold text-[#2563EB] mb-1">聽力技巧</div>
                  <p className="text-xs text-[#566D8A] leading-relaxed">
                    {currentExercise.listeningTipZh}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {selectedToken?.zone === 'sheet' && (
                  <TokenTranslationCard
                    selection={selectedToken}
                    isSpeaking={speakingId === selectedToken.speakKey}
                    onReplay={() =>
                      handleSpeakText(selectedToken.speakKey, selectedToken.info.text)
                    }
                    onClose={() => setSelectedToken(null)}
                  />
                )}
                <ul className="divide-y divide-dashed divide-[#CBE0F8]">
                  {lesson.vocabulary.map((vocab) => {
                    const isSpeaking = speakingId === vocab.id;
                    return (
                      <li
                        key={vocab.id}
                        className="py-3.5 flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="text-xl font-bold text-[#132238] leading-snug">
                            {vocab.word}
                          </div>
                          <div className="text-xs text-[#566D8A]">
                            <span className="font-mono">{vocab.phonetic}</span>
                            <span> · {vocab.partOfSpeech}</span>
                            {vocab.isSlang && (
                              <span className="text-[#2563EB] font-semibold"> · 美式俚語</span>
                            )}
                          </div>
                          <div className="text-sm font-medium text-[#132238]">
                            {vocab.meaningZh}
                          </div>
                          <div className="pt-1 text-xs text-[#566D8A] leading-relaxed">
                            <div className="font-medium text-[#132238]">
                              <InteractiveEnglishText
                                text={vocab.exampleEn}
                                extraPhrases={[vocab.word]}
                                keyPrefix={`vocab-sheet-${vocab.id}`}
                                speakingId={speakingId}
                                selectedSpeakKey={selectedToken?.speakKey ?? null}
                                onSpeakToken={handleSpeakInteractiveToken('sheet')}
                              />
                            </div>
                            <p>{vocab.exampleZh}</p>
                          </div>
                        </div>
                      <button
                        type="button"
                        onClick={() => handleSpeakText(vocab.id, vocab.word)}
                        aria-label={`播放單字 ${vocab.word} 發音`}
                        className={`ef-pressable min-w-[44px] min-h-[44px] rounded-full border flex items-center justify-center shrink-0 ${
                          isSpeaking
                            ? 'ef-primary-pill-cta border-transparent text-white'
                            : 'bg-[#EDF5FF] border-[#CBE0F8] text-[#2563EB]'
                        }`}
                      >
                        <SpeakerWaveIndicator
                          active={isSpeaking}
                          inverted={isSpeaking}
                          showBars={false}
                        />
                      </button>
                    </li>
                  );
                })}
              </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
