export type StageId = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

export type ConversationTopic = 'all' | 'chat' | 'sales';

export type ExerciseType = 'choice' | 'response' | 'dictation' | 'builder';

export type AccentType = 'en-US';

export type PlaybackSpeed = 0.7 | 0.85 | 1.0 | 1.2;

export type AppView = 'roadmap' | 'lesson' | 'vocabulary' | 'phrases' | 'review' | 'stats';

export interface PhraseItem {
  id: string;
  phrase: string;
  phoneticHint: string;
  meaningZh: string;
  usageNoteZh: string;
  exampleEn: string;
  exampleZh: string;
  stageId: StageId;
  topic: Exclude<ConversationTopic, 'all'>;
  isSlang?: boolean;
}

export interface VocabularyItem {
  id: string;
  word: string;
  phonetic: string;
  partOfSpeech: string;
  meaningZh: string;
  exampleEn: string;
  exampleZh: string;
  stageId: StageId;
  topic?: Exclude<ConversationTopic, 'all'>;
  isSlang?: boolean;
  matchTerms?: string[];
}

export interface ChoiceExercise {
  id: string;
  type: 'choice';
  topic?: Exclude<ConversationTopic, 'all'>;
  instructionZh: string;
  audioText: string;
  translationZh: string;
  listeningTipZh: string;
  questionZh: string;
  options: string[];
  correctIndex: number;
  highlightWords: string[];
}

export interface ResponseExercise {
  id: string;
  type: 'response';
  topic?: Exclude<ConversationTopic, 'all'>;
  instructionZh: string;
  audioText: string;
  translationZh: string;
  listeningTipZh: string;
  promptZh: string;
  /** Four spoken English reply options with optional Chinese gloss */
  options: { textEn: string; meaningZh: string }[];
  correctIndex: number;
  /** Sentence skeleton with `___` for fill-in mode */
  replyBlankTemplate: string;
  /** Expected keyword/phrase to fill the blank */
  expectedBlankAnswer: string;
  /** Accepted full or partial replies for typing/fill-in mode */
  acceptedReplies: string[];
  highlightWords: string[];
}

export interface DictationExercise {
  id: string;
  type: 'dictation';
  topic?: Exclude<ConversationTopic, 'all'>;
  instructionZh: string;
  audioText: string;
  translationZh: string;
  listeningTipZh: string;
  /** Sentence with `___` placeholder for the missing segment */
  promptSentence: string;
  expectedAnswer: string;
  wordBank: string[];
  highlightWords: string[];
}

export interface BuilderExercise {
  id: string;
  type: 'builder';
  topic?: Exclude<ConversationTopic, 'all'>;
  instructionZh: string;
  audioText: string;
  translationZh: string;
  listeningTipZh: string;
  /** Correct ordered words (excluding trailing punctuation if stripped, or full tokens) */
  expectedTokens: string[];
  /** Scrambled candidate tokens */
  scrambledTokens: string[];
  highlightWords: string[];
}

export type Exercise = ChoiceExercise | ResponseExercise | DictationExercise | BuilderExercise;

export interface Lesson {
  id: string;
  stageId: StageId;
  topic?: Exclude<ConversationTopic, 'all'>;
  orderInStage: number;
  titleZh: string;
  titleEn: string;
  scenarioZh: string;
  recommendedSpeed: PlaybackSpeed;
  estimatedMinutes: number;
  vocabulary: VocabularyItem[];
  exercises: Exercise[];
}

export interface Stage {
  id: StageId;
  order: number;
  titleZh: string;
  cefrLabel: string;
  subtitleZh: string;
  focusZh: string;
  defaultSpeed: PlaybackSpeed;
}

export interface LessonCompletionRecord {
  lessonId: string;
  bestAccuracy: number;
  attempts: number;
  stars: 1 | 2 | 3;
  lastCompletedAt: string;
}

export interface UserProgress {
  xp: number;
  streakDays: number;
  lastPracticeDate: string | null;
  unlockedStages: StageId[];
  completedLessons: Record<string, LessonCompletionRecord>;
  mistakeExerciseIds: string[];
  masteredVocabIds: string[];
  masteredPhraseIds?: string[];
  totalListeningClipsPlayed: number;
  preferredSpeed: PlaybackSpeed;
  speedCustomized?: boolean;
  preferredAccent: AccentType;
  preferredVoiceURI?: string;
  soundEffectsEnabled: boolean;
  preferredTopic?: ConversationTopic;
  seenStaticIds: string[];
  seenGenBitset: string;
  infiniteSeedCursor?: number;
  practicedInfiniteCount?: number;
}
