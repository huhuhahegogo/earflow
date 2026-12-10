import { useCallback, useEffect, useRef, useState } from 'react';
import { BottomTabBar } from './components/BottomTabBar';
import { ListeningSession } from './components/ListeningSession';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PhrasesView } from './components/PhrasesView';
import { ReviewView } from './components/ReviewView';
import { RoadmapView } from './components/RoadmapView';
import { StatsView } from './components/StatsView';
import { TopBar } from './components/TopBar';
import { VocabularyView } from './components/VocabularyView';
import { EXTRA_EXERCISES_BY_STAGE, LESSONS } from './data/curriculum';
import type { AppView, ConversationTopic, Lesson, StageId, UserProgress } from './types/learning';
import {
  calculateLessonXp,
  calculateStars,
  calculateUpdatedStreak,
  createInitialProgress,
  createNonRepeatingSession,
  createRandomDailyMix,
  createRandomizedLesson,
  getNextRecommendedLesson,
  getTodayDateKey,
  markSessionExercisesSeen,
  recordLessonCompletion,
  unlockStageManually,
} from './utils/progression';
import { applyHomeIconToDocument, loadStoredCustomHomeIcon } from './utils/homeIcon';
import { setPreferredVoiceURI } from './utils/speech';

const STORAGE_KEY = 'earflow_progress_v1';

function saveStoredProgress(next: UserProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
}

function loadStoredProgress(): UserProgress {
  if (typeof window === 'undefined') return createInitialProgress();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgress();
    const parsed = JSON.parse(raw) as Partial<UserProgress>;
    const topic: ConversationTopic =
      parsed.preferredTopic === 'chat' || parsed.preferredTopic === 'sales'
        ? parsed.preferredTopic
        : 'all';
    return {
      ...createInitialProgress(),
      ...parsed,
      // Ensure playback speed defaults to 1.0x unless the user explicitly changed it
      preferredSpeed: parsed.speedCustomized && parsed.preferredSpeed ? parsed.preferredSpeed : 1.0,
      preferredAccent: 'en-US',
      preferredVoiceURI: typeof parsed.preferredVoiceURI === 'string' ? parsed.preferredVoiceURI : '',
      preferredTopic: topic,
      unlockedStages:
        Array.isArray(parsed.unlockedStages) && parsed.unlockedStages.length > 0
          ? parsed.unlockedStages
          : ['A1'],
      completedLessons: parsed.completedLessons ?? {},
      mistakeExerciseIds: parsed.mistakeExerciseIds ?? [],
      masteredVocabIds: parsed.masteredVocabIds ?? [],
      masteredPhraseIds: Array.isArray(parsed.masteredPhraseIds) ? parsed.masteredPhraseIds : [],
      seenStaticIds: Array.isArray(parsed.seenStaticIds) ? parsed.seenStaticIds : [],
      seenGenBitset: typeof parsed.seenGenBitset === 'string' ? parsed.seenGenBitset : '',
      infiniteSeedCursor: typeof parsed.infiniteSeedCursor === 'number' ? parsed.infiniteSeedCursor : 0,
      practicedInfiniteCount:
        typeof parsed.practicedInfiniteCount === 'number' ? parsed.practicedInfiniteCount : 0,
    };
  } catch {
    return createInitialProgress();
  }
}

export default function App() {
  const [progress, setProgress] = useState<UserProgress>(() => loadStoredProgress());
  const [activeView, setActiveView] = useState<AppView>('roadmap');
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [sessionNonce, setSessionNonce] = useState(0);
  const [isReviewMode, setIsReviewMode] = useState(false);
  const [lessonProgressPercent, setLessonProgressPercent] = useState(0);
  const [lessonStepLabel, setLessonStepLabel] = useState('');
  const didAutostartRef = useRef(false);
  const shellScrollRef = useRef<HTMLDivElement | null>(null);

  const scrollToTop = () => {
    shellScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const commitSeenProgress = (
    staticIds: readonly string[],
    generatedIndices: readonly number[],
    infiniteCount = 0,
    nextInfiniteSeedCursor?: number
  ) => {
    setProgress((prev) => {
      const updated = markSessionExercisesSeen(
        prev,
        staticIds,
        generatedIndices,
        infiniteCount,
        nextInfiniteSeedCursor
      );
      saveStoredProgress(updated);
      return updated;
    });
  };

  useEffect(() => {
    setPreferredVoiceURI(progress.preferredVoiceURI);
  }, [progress.preferredVoiceURI]);

  // Apply persisted custom Home Screen icon to document head on startup
  useEffect(() => {
    const storedIcon = loadStoredCustomHomeIcon();
    if (storedIcon) {
      applyHomeIconToDocument(storedIcon);
    }
  }, []);

  // Support ?autostart=1 for immediate entry into a freshly non-repeating session
  useEffect(() => {
    if (typeof window === 'undefined' || didAutostartRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      didAutostartRef.current = true;
      const current = loadStoredProgress();
      const next = getNextRecommendedLesson(current);
      const res = createNonRepeatingSession({
        baseLesson: next,
        stages: [next.stageId],
        topic: next.topic ?? 'all',
        count: next.exercises.length,
        seenStaticIds: current.seenStaticIds,
        seenGenBitset: current.seenGenBitset,
        infiniteSeedCursor: current.infiniteSeedCursor ?? 0,
        includeStaticPool: [...next.exercises, ...(EXTRA_EXERCISES_BY_STAGE[next.stageId] ?? [])],
      });
      setActiveLesson(res.lesson);
      setSessionNonce((n) => n + 1);
      setIsReviewMode(false);
      setActiveView('lesson');
      commitSeenProgress(
        res.pickedStaticIds,
        res.pickedGeneratedIndices,
        res.pickedInfiniteCount,
        res.nextInfiniteSeedCursor
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    saveStoredProgress(progress);
  }, [progress]);

  const handleStartLesson = (lesson: Lesson, reviewMode = false) => {
    if (reviewMode) {
      const prepared = createRandomizedLesson(lesson, [], lesson.exercises.length);
      setActiveLesson(prepared);
      setSessionNonce((n) => n + 1);
      setIsReviewMode(true);
      setActiveView('lesson');
      scrollToTop();
      return;
    }

    if (lesson.id.startsWith('random-daily-mix')) {
      const topicFromId: ConversationTopic = lesson.id.endsWith('-chat')
        ? 'chat'
        : lesson.id.endsWith('-sales')
        ? 'sales'
        : progress.preferredTopic ?? 'all';
      handleStartRandomMix(topicFromId);
      return;
    }

    const res = createNonRepeatingSession({
      baseLesson: lesson,
      stages: [lesson.stageId],
      topic: lesson.topic ?? 'all',
      count: lesson.exercises.length,
      seenStaticIds: progress.seenStaticIds,
      seenGenBitset: progress.seenGenBitset,
      infiniteSeedCursor: progress.infiniteSeedCursor ?? 0,
      includeStaticPool: [...lesson.exercises, ...(EXTRA_EXERCISES_BY_STAGE[lesson.stageId] ?? [])],
    });
    setActiveLesson(res.lesson);
    setSessionNonce((n) => n + 1);
    setIsReviewMode(false);
    setActiveView('lesson');
    commitSeenProgress(
      res.pickedStaticIds,
      res.pickedGeneratedIndices,
      res.pickedInfiniteCount,
      res.nextInfiniteSeedCursor
    );
    scrollToTop();
  };

  const handleStartRandomMix = (topicOverride?: ConversationTopic) => {
    const topic = topicOverride ?? progress.preferredTopic ?? 'all';
    const res = createRandomDailyMix(progress.unlockedStages, 5, Math.random, topic, progress);
    setActiveLesson(res.lesson);
    setSessionNonce((n) => n + 1);
    setIsReviewMode(false);
    setActiveView('lesson');
    commitSeenProgress(
      res.pickedStaticIds,
      res.pickedGeneratedIndices,
      res.pickedInfiniteCount,
      res.nextInfiniteSeedCursor
    );
    scrollToTop();
  };

  const handleNavigate = (view: AppView) => {
    if (view !== 'lesson') {
      setActiveLesson(null);
      setIsReviewMode(false);
    }
    setActiveView(view);
    scrollToTop();
  };

  const handleUnlockStage = (stageId: StageId) => {
    setProgress((prev) => unlockStageManually(prev, stageId));
  };

  const handleToggleMasteredPhrase = (phraseId: string) => {
    setProgress((prev) => {
      const current = new Set(prev.masteredPhraseIds ?? []);
      if (current.has(phraseId)) {
        current.delete(phraseId);
      } else {
        current.add(phraseId);
      }
      return {
        ...prev,
        masteredPhraseIds: Array.from(current),
      };
    });
  };

  const handleClipPlayed = () => {
    setProgress((prev) => ({
      ...prev,
      totalListeningClipsPlayed: prev.totalListeningClipsPlayed + 1,
    }));
  };

  const handleProgressUpdate = useCallback((percent: number, stepLabel: string) => {
    setLessonProgressPercent(percent);
    setLessonStepLabel(stepLabel);
  }, []);

  const handleCompleteLesson = (correctIds: string[], incorrectIds: string[]) => {
    if (!activeLesson) {
      return { earnedXp: 0, accuracy: 0, stars: 1 as const, newlyUnlockedStage: null };
    }

    if (isReviewMode || activeLesson.id.startsWith('random-daily-mix')) {
      const total = activeLesson.exercises.length;
      const accuracy = total > 0 ? Math.round((correctIds.length / total) * 100) : 100;
      const earnedXp = isReviewMode
        ? correctIds.length * 10
        : calculateLessonXp(correctIds.length, total, activeLesson.stageId);
      const todayKey = getTodayDateKey();

      setProgress((prev) => {
        const remainingMistakes = new Set(prev.mistakeExerciseIds);
        for (const id of correctIds) remainingMistakes.delete(id);
        for (const id of incorrectIds) remainingMistakes.add(id);
        const vocabSet = new Set(prev.masteredVocabIds);
        if (accuracy >= 50) {
          for (const v of activeLesson.vocabulary) {
            vocabSet.add(v.id);
          }
        }
        return {
          ...prev,
          xp: prev.xp + earnedXp,
          streakDays: isReviewMode
            ? prev.streakDays
            : calculateUpdatedStreak(prev.lastPracticeDate, prev.streakDays, todayKey),
          lastPracticeDate: isReviewMode ? prev.lastPracticeDate : todayKey,
          mistakeExerciseIds: Array.from(remainingMistakes),
          masteredVocabIds: Array.from(vocabSet),
        };
      });
      return {
        earnedXp,
        accuracy,
        stars: calculateStars(accuracy),
        newlyUnlockedStage: null,
      };
    }

    const result = recordLessonCompletion(progress, activeLesson, correctIds, incorrectIds);
    setProgress(result.nextProgress);
    return {
      earnedXp: result.earnedXp,
      accuracy: result.accuracy,
      stars: result.stars,
      newlyUnlockedStage: result.newlyUnlockedStage,
    };
  };

  const nextLessonForActive =
    activeLesson && !activeLesson.id.startsWith('random-daily-mix')
      ? LESSONS[LESSONS.findIndex((l) => l.id === activeLesson.id) + 1] ?? null
      : null;

  const inLesson = activeView === 'lesson';

  return (
    <div className="ef-sky-backdrop min-h-dvh text-[#132238] flex justify-center sm:py-5 sm:px-4">
      <div
        data-testid="mobile-app-shell"
        className="ef-shell-canvas w-full max-w-[412px] h-dvh sm:h-[min(860px,calc(100vh-2.5rem))] overflow-hidden sm:border sm:border-white/90 sm:rounded-[34px] sm:shadow-[0_26px_64px_-20px_rgba(30,64,175,0.22)] flex flex-col relative"
      >
        <TopBar
          activeView={activeView}
          onNavigate={handleNavigate}
          inLesson={inLesson}
          lessonTitle={activeLesson?.titleZh}
          lessonProgressPercent={lessonProgressPercent}
          lessonStepLabel={lessonStepLabel}
          currentSpeed={progress.preferredSpeed}
          xp={progress.xp}
          streakDays={progress.streakDays}
          onExitLesson={() => handleNavigate(isReviewMode ? 'review' : 'roadmap')}
        />

        <div
          ref={shellScrollRef}
          className="app-scroll-shell flex-1 overflow-y-auto flex flex-col min-h-0"
        >
          {inLesson && activeLesson ? (
            <ListeningSession
              key={`${activeLesson.id}-${sessionNonce}`}
              lesson={activeLesson}
              speed={progress.preferredSpeed}
              accent={progress.preferredAccent}
              soundEffectsEnabled={progress.soundEffectsEnabled}
              isReviewMode={isReviewMode}
              nextLesson={nextLessonForActive}
              onSpeedChange={(preferredSpeed) =>
                setProgress((prev) => ({ ...prev, preferredSpeed, speedCustomized: true }))
              }
              onClipPlayed={handleClipPlayed}
              onProgressUpdate={handleProgressUpdate}
              onComplete={handleCompleteLesson}
              onStartLesson={(lesson) => handleStartLesson(lesson, false)}
              onExit={() => handleNavigate(isReviewMode ? 'review' : 'roadmap')}
            />
          ) : activeView === 'vocabulary' ? (
            <VocabularyView
              masteredVocabIds={progress.masteredVocabIds}
              accent={progress.preferredAccent}
              speed={progress.preferredSpeed}
            />
          ) : activeView === 'phrases' ? (
            <PhrasesView
              masteredPhraseIds={progress.masteredPhraseIds ?? []}
              accent={progress.preferredAccent}
              speed={progress.preferredSpeed}
              onToggleMastered={handleToggleMasteredPhrase}
            />
          ) : activeView === 'review' ? (
            <ReviewView
              mistakeExerciseIds={progress.mistakeExerciseIds}
              accent={progress.preferredAccent}
              speed={progress.preferredSpeed}
              onStartMistakeSession={(syntheticLesson) => handleStartLesson(syntheticLesson, true)}
              onNavigateRoadmap={() => handleNavigate('roadmap')}
            />
          ) : activeView === 'stats' ? (
            <StatsView
              progress={progress}
              onUpdatePreferences={(patch) =>
                setProgress((prev) => ({
                  ...prev,
                  ...patch,
                  speedCustomized:
                    patch.preferredSpeed !== undefined ? true : prev.speedCustomized,
                }))
              }
              onResetProgress={() => setProgress(createInitialProgress())}
            />
          ) : (
            <RoadmapView
              progress={progress}
              selectedTopic={progress.preferredTopic ?? 'all'}
              onTopicChange={(preferredTopic) =>
                setProgress((prev) => ({ ...prev, preferredTopic }))
              }
              onStartLesson={(lesson) => handleStartLesson(lesson, false)}
              onStartRandomMix={handleStartRandomMix}
              onUnlockStage={handleUnlockStage}
            />
          )}
        </div>

        {/* Fixed Bottom Tab Bar when not inside an active lesson */}
        {!inLesson && (
          <BottomTabBar
            activeView={activeView}
            mistakeCount={progress.mistakeExerciseIds.length}
            onNavigate={handleNavigate}
          />
        )}

        <OfflineIndicator />
      </div>
    </div>
  );
}
