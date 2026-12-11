import { useState, type CSSProperties } from 'react';
import { ArrowRight, CheckCircle2, Play } from 'lucide-react';
import type { AccentType, Exercise, Lesson, PlaybackSpeed, StageId } from '../types/learning';
import {
  deriveSessionVocabulary,
  findExerciseById,
  getExpectedTextForExercise,
} from '../utils/progression';
import {
  lookupInteractiveTranslation,
  type InteractiveTranslationInfo,
} from '../utils/interactiveText';
import { shouldSpeakOptionText, speakEnglishText } from '../utils/speech';
import { InteractiveEnglishText, TokenTranslationCard } from './InteractiveEnglishText';
import { SpeakerWaveIndicator } from './MotionPrimitives';

interface ReviewViewProps {
  mistakeExerciseIds: string[];
  accent: AccentType;
  speed: PlaybackSpeed;
  onStartMistakeSession: (syntheticLesson: Lesson) => void;
  onNavigateRoadmap: () => void;
}

export function ReviewView({
  mistakeExerciseIds,
  accent,
  speed,
  onStartMistakeSession,
  onNavigateRoadmap,
}: ReviewViewProps) {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [selectedToken, setSelectedToken] = useState<{
    exerciseId: string;
    speakKey: string;
    info: InteractiveTranslationInfo;
  } | null>(null);

  const mistakeItems: { stageId: StageId; lessonTitleZh: string; exercise: Exercise }[] = [];
  for (const id of mistakeExerciseIds) {
    const resolved = findExerciseById(id);
    if (resolved) {
      mistakeItems.push(resolved);
    }
  }

  const handleStartReviewDrill = () => {
    if (mistakeItems.length === 0) return;
    const exercises = mistakeItems.map((m) => m.exercise);
    const stages = Array.from(new Set(mistakeItems.map((m) => m.stageId)));
    const syntheticLesson: Lesson = {
      id: 'review-drill',
      stageId: mistakeItems[0].stageId,
      orderInStage: 1,
      titleZh: '錯題聽力強化練習',
      titleEn: 'Targeted Listening Review',
      scenarioZh: '集中重聽先前答錯的題目，強化容易忽略的連音與關鍵字。',
      recommendedSpeed: speed,
      estimatedMinutes: Math.max(2, mistakeItems.length),
      vocabulary: deriveSessionVocabulary({
        exercises,
        stages,
        topic: 'all',
        maxItems: 5,
      }),
      exercises,
    };
    onStartMistakeSession(syntheticLesson);
  };

  const handleSpeakMistake = (id: string, text: string) => {
    setSpeakingId(id);
    speakEnglishText(text, {
      speed,
      accent,
      onEnd: () => setSpeakingId(null),
    });
  };

  const handleSpeakReviewToken =
    (exerciseId: string) =>
    (speakKey: string, speakText: string, kind: 'phrase' | 'word') => {
      handleSpeakMistake(speakKey, speakText);
      setSelectedToken({
        exerciseId,
        speakKey,
        info: lookupInteractiveTranslation(speakText, kind),
      });
    };

  return (
    <div className="ef-view-enter flex-1 flex flex-col justify-between min-h-0">
      <main className="px-4 py-4 space-y-4">
        <div
          style={{ '--stagger-index': 0 } as CSSProperties}
          className="ef-stagger-item pb-3.5 border-b border-dashed border-[#CBE0F8] px-0.5"
        >
          <h1 className="font-display text-xl font-bold text-[#132238]">
            複習強化清單
          </h1>
          <p className="mt-1 text-xs text-[#526885] leading-relaxed">
            答錯或跳過的題目會收錄於此，重練答對後即自動移除。
          </p>
        </div>

        {mistakeItems.length === 0 ? (
          <section
            style={{ '--stagger-index': 1 } as CSSProperties}
            className="ef-stagger-item ef-glass-card rounded-[26px] p-8 text-center space-y-4"
          >
            <div className="w-14 h-14 rounded-full bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8 text-[#059669]" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-[#132238]">
                目前沒有待複習的錯題
              </h2>
              <p className="mt-1 text-xs text-[#566D8A]">
                你的聽力表現非常穩定！回到課程路線繼續挑戰新題目吧。
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateRoadmap}
              className="ef-pressable ef-primary-pill-cta w-full h-12 inline-flex items-center justify-center gap-1.5 px-5 text-sm font-semibold rounded-full"
            >
              <span>前往課程路線</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </section>
        ) : (
          <div className="space-y-3.5">
            {mistakeItems.map(({ stageId, lessonTitleZh, exercise }, idx) => {
              const isPlaying = speakingId === exercise.id;
              const expectedText = getExpectedTextForExercise(exercise);
              const isExpectedEnglish = shouldSpeakOptionText(expectedText);
              const recommendedResponseOption =
                exercise.type === 'response' ? exercise.options[exercise.correctIndex] : undefined;
              const replySpeakKey = `${exercise.id}-reply`;
              const isPlayingReply = speakingId === replySpeakKey;

              return (
                <article
                  key={exercise.id}
                  style={{ '--stagger-index': idx + 1 } as CSSProperties}
                  className="ef-stagger-item ef-glass-card rounded-[24px] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-[#2563EB]">
                      {stageId} · {lessonTitleZh}
                    </div>
                    <span className="text-[10.5px] text-[#7A91AE]">點字發音並看翻譯</span>
                  </div>
                  <div className="text-[22px] font-bold text-[#132238] leading-[1.4]">
                    <InteractiveEnglishText
                      text={exercise.audioText}
                      extraPhrases={exercise.highlightWords}
                      keyPrefix={`review-q-${exercise.id}`}
                      speakingId={speakingId}
                      selectedSpeakKey={selectedToken?.speakKey ?? null}
                      onSpeakToken={handleSpeakReviewToken(exercise.id)}
                    />
                  </div>
                  <p className="text-sm text-[#526885]">{exercise.translationZh}</p>

                  {recommendedResponseOption ? (
                    <div className="ef-inset-well rounded-[16px] px-3.5 py-2.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#566D8A]">
                          建議回答（英文與意思）
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleSpeakMistake(replySpeakKey, recommendedResponseOption.textEn)
                          }
                          aria-label="播放建議回答英文音檔"
                          className={`ef-pressable inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold border rounded-full shrink-0 ${
                            isPlayingReply
                              ? 'ef-primary-pill-cta border-transparent text-white'
                              : 'text-[#2563EB] bg-white/90 border-[#CBE0F8] hover:bg-[#EDF5FF]'
                          }`}
                        >
                          <SpeakerWaveIndicator
                            active={isPlayingReply}
                            inverted={isPlayingReply}
                            showBars
                            iconClassName="w-3.5 h-3.5"
                          />
                          <span>播放回答</span>
                        </button>
                      </div>
                      <div className="text-[16px] font-bold text-[#132238] leading-[1.4]">
                        <InteractiveEnglishText
                          text={recommendedResponseOption.textEn}
                          extraPhrases={exercise.highlightWords}
                          keyPrefix={`review-reply-${exercise.id}`}
                          speakingId={speakingId}
                          selectedSpeakKey={selectedToken?.speakKey ?? null}
                          onSpeakToken={handleSpeakReviewToken(exercise.id)}
                        />
                      </div>
                      <p className="text-xs text-[#3B5270] leading-relaxed">
                        {recommendedResponseOption.meaningZh}
                      </p>
                    </div>
                  ) : (
                    <div className="pt-2.5 border-t border-dashed border-[#CBE0F8] text-xs text-[#566D8A] space-y-1">
                      <p>
                        正確答案：
                        {isExpectedEnglish ? (
                          <InteractiveEnglishText
                            text={expectedText}
                            extraPhrases={exercise.highlightWords}
                            keyPrefix={`review-ans-${exercise.id}`}
                            speakingId={speakingId}
                            selectedSpeakKey={selectedToken?.speakKey ?? null}
                            onSpeakToken={handleSpeakReviewToken(exercise.id)}
                            className="font-semibold text-[#132238]"
                          />
                        ) : (
                          expectedText
                        )}
                      </p>
                    </div>
                  )}

                  {selectedToken?.exerciseId === exercise.id && (
                    <TokenTranslationCard
                      selection={selectedToken}
                      isSpeaking={speakingId === selectedToken.speakKey}
                      onReplay={() =>
                        handleSpeakMistake(selectedToken.speakKey, selectedToken.info.text)
                      }
                      onClose={() => setSelectedToken(null)}
                    />
                  )}

                  <div className="pt-1 text-xs text-[#566D8A]">
                    <p>技巧：{exercise.listeningTipZh}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSpeakMistake(exercise.id, exercise.audioText)}
                    aria-label={`重聽句子 ${exercise.audioText}`}
                    className={`ef-pressable w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-semibold border rounded-full ${
                      isPlaying
                        ? 'ef-primary-pill-cta border-transparent text-white'
                        : 'text-[#132238] bg-[#EDF5FF] border-[#CBE0F8] hover:bg-[#DCEBFC]'
                    }`}
                  >
                    <SpeakerWaveIndicator active={isPlaying} inverted={isPlaying} showBars />
                    <span>重聽題目音檔</span>
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {mistakeItems.length > 0 && (
        <div className="sticky bottom-0 z-30 bg-gradient-to-t from-[#F3F8FE] via-[#F3F8FE]/94 to-transparent px-4 pt-3 pb-2">
          <button
            type="button"
            onClick={handleStartReviewDrill}
            className="ef-pressable ef-primary-pill-cta w-full h-12 inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold rounded-full"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>開始錯題重練（{mistakeItems.length} 題）</span>
          </button>
        </div>
      )}
    </div>
  );
}
