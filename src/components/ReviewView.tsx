import { useState, type CSSProperties } from 'react';
import { ArrowRight, CheckCircle2, Play } from 'lucide-react';
import type { AccentType, Exercise, Lesson, PlaybackSpeed, StageId } from '../types/learning';
import {
  deriveSessionVocabulary,
  findExerciseById,
  getExpectedTextForExercise,
} from '../utils/progression';
import { speakEnglishText } from '../utils/speech';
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

  return (
    <div className="ef-view-enter flex-1 flex flex-col justify-between min-h-0">
      <main className="px-4 py-5 space-y-5">
        <div
          style={{ '--stagger-index': 0 } as CSSProperties}
          className="ef-stagger-item pb-4 border-b border-[#E5E7EB]"
        >
          <h1 className="font-display text-xl font-bold text-[#111827]">
            複習強化清單
          </h1>
          <p className="mt-1 text-xs text-[#6B7280] leading-relaxed">
            答錯或跳過的題目會收錄於此，重練答對後即自動移除。
          </p>
        </div>

        {mistakeItems.length === 0 ? (
          <section
            style={{ '--stagger-index': 1 } as CSSProperties}
            className="ef-stagger-item bg-white border border-[#E5E7EB] rounded-[16px] p-8 text-center space-y-4"
          >
            <CheckCircle2 className="w-10 h-10 text-[#059669] mx-auto" />
            <div>
              <h2 className="font-display text-base font-bold text-[#111827]">
                目前沒有待複習的錯題
              </h2>
              <p className="mt-1 text-xs text-[#6B7280]">
                你的聽力表現非常穩定！回到課程路線繼續挑戰新題目吧。
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateRoadmap}
              className="ef-pressable w-full h-12 inline-flex items-center justify-center gap-1.5 px-5 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-[12px]"
            >
              <span>前往課程路線</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </section>
        ) : (
          <div className="space-y-4">
            {mistakeItems.map(({ stageId, lessonTitleZh, exercise }, idx) => {
              const isPlaying = speakingId === exercise.id;
              return (
                <article
                  key={exercise.id}
                  style={{ '--stagger-index': idx + 1 } as CSSProperties}
                  className="ef-stagger-item bg-white border border-[#E5E7EB] rounded-[16px] p-5 space-y-3"
                >
                  <div className="text-xs font-medium text-[#2563EB]">
                    {stageId} · {lessonTitleZh}
                  </div>
                  <p className="text-[22px] font-bold text-[#111827] leading-[1.35]">
                    {exercise.audioText}
                  </p>
                  <p className="text-sm text-[#6B7280]">{exercise.translationZh}</p>
                  <div className="pt-2 border-t border-[#E5E7EB] text-xs text-[#6B7280] space-y-1">
                    <p>正確答案：{getExpectedTextForExercise(exercise)}</p>
                    <p>技巧：{exercise.listeningTipZh}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSpeakMistake(exercise.id, exercise.audioText)}
                    aria-label={`重聽句子 ${exercise.audioText}`}
                    className={`ef-pressable w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-semibold border rounded-[12px] ${
                      isPlaying
                        ? 'bg-[#2563EB] border-[#2563EB] text-white'
                        : 'text-[#111827] bg-[#FAFAFA] border-[#E5E7EB] hover:bg-[#F3F4F6]'
                    }`}
                  >
                    <SpeakerWaveIndicator active={isPlaying} inverted={isPlaying} showBars />
                    <span>重聽音檔</span>
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {mistakeItems.length > 0 && (
        <div className="sticky bottom-0 z-30 bg-[#FAFAFA]/95 backdrop-blur-md border-t border-[#E5E7EB] px-4 py-3">
          <button
            type="button"
            onClick={handleStartReviewDrill}
            className="ef-pressable w-full h-12 inline-flex items-center justify-center gap-2 px-4 text-sm font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-[12px]"
          >
            <Play className="w-4 h-4" />
            <span>開始錯題重練（{mistakeItems.length} 題）</span>
          </button>
        </div>
      )}
    </div>
  );
}
