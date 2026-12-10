import {
  GENERATED_BLOCKS,
  getGeneratedExerciseByIndex,
  TOTAL_GENERATED_QUESTIONS,
  type TemplateBlock,
} from '../data/conversationBank';
import { ALL_VOCABULARY, EXTRA_EXERCISES_BY_STAGE, LESSONS, STAGES } from '../data/curriculum';
import { FLEXIBLE_SCENARIOS } from '../data/flexibleScenarios';
import {
  generateInfiniteExercise,
  mixInfiniteSeed,
  resolveInfiniteExerciseById,
  type InfiniteTopic,
} from '../data/infiniteGenerator';
import type {
  BuilderExercise,
  ConversationTopic,
  DictationExercise,
  Exercise,
  ExerciseType,
  Lesson,
  PlaybackSpeed,
  StageId,
  UserProgress,
  VocabularyItem,
} from '../types/learning';

export const STAGE_ORDER: StageId[] = ['A1', 'A2', 'B1', 'B2', 'C1'];

// 5-bit URL/JSON-safe Base32 alphabet for compact seen-question bitset
const BITSET_ALPHABET = '0123456789abcdefghijklmnopqrstuv';
const BITSET_CHAR_MAP: Record<string, number> = Object.fromEntries(
  BITSET_ALPHABET.split('').map((ch, idx) => [ch, idx])
);

export function isGeneratedIndexSeen(bitset: string, index: number): boolean {
  if (!bitset || index < 0) return false;
  const charIdx = Math.floor(index / 5);
  if (charIdx >= bitset.length) return false;
  const val = BITSET_CHAR_MAP[bitset[charIdx]] ?? 0;
  return (val & (1 << (index % 5))) !== 0;
}

export function markGeneratedIndicesSeen(bitset: string, indices: readonly number[]): string {
  if (indices.length === 0) return bitset;
  let maxCharIdx = bitset.length - 1;
  for (const idx of indices) {
    if (idx >= 0) {
      const cIdx = Math.floor(idx / 5);
      if (cIdx > maxCharIdx) maxCharIdx = cIdx;
    }
  }
  if (maxCharIdx < 0) return '';

  const slots = new Uint8Array(maxCharIdx + 1);
  for (let i = 0; i < bitset.length; i++) {
    slots[i] = BITSET_CHAR_MAP[bitset[i]] ?? 0;
  }
  for (const idx of indices) {
    if (idx >= 0) {
      slots[Math.floor(idx / 5)] |= 1 << (idx % 5);
    }
  }

  let end = slots.length;
  while (end > 0 && slots[end - 1] === 0) {
    end--;
  }
  let out = '';
  for (let i = 0; i < end; i++) {
    out += BITSET_ALPHABET[slots[i]];
  }
  return out;
}

export function countSeenGeneratedIndices(bitset: string): number {
  if (!bitset) return 0;
  let total = 0;
  for (let i = 0; i < bitset.length; i++) {
    let val = BITSET_CHAR_MAP[bitset[i]] ?? 0;
    while (val > 0) {
      total += val & 1;
      val >>= 1;
    }
  }
  return total;
}

export function getTotalUniqueStaticQuestionCount(): number {
  const ids = new Set<string>();
  for (const lesson of LESSONS) {
    for (const ex of lesson.exercises) ids.add(ex.id);
  }
  for (const stageId of STAGE_ORDER) {
    for (const ex of EXTRA_EXERCISES_BY_STAGE[stageId] ?? []) ids.add(ex.id);
  }
  for (const entry of FLEXIBLE_SCENARIOS) {
    ids.add(entry.exercise.id);
  }
  return ids.size;
}

export const IS_INFINITE_QUESTION_BANK = true;

export function getCuratedAndTemplateQuestionCount(): number {
  return TOTAL_GENERATED_QUESTIONS + getTotalUniqueStaticQuestionCount();
}

export function getTotalQuestionBankCount(): number {
  return Number.POSITIVE_INFINITY;
}

export function formatQuestionBankTotal(): string {
  return '∞';
}

export function getPracticedUniqueQuestionCount(
  progress: Pick<UserProgress, 'seenStaticIds' | 'seenGenBitset' | 'practicedInfiniteCount'>
): number {
  const staticCount = new Set(progress.seenStaticIds ?? []).size;
  const genCount = countSeenGeneratedIndices(progress.seenGenBitset ?? '');
  const infiniteCount = progress.practicedInfiniteCount ?? 0;
  return staticCount + genCount + infiniteCount;
}

export function createInitialProgress(todayIso = getTodayDateKey()): UserProgress {
  void todayIso;
  return {
    xp: 0,
    streakDays: 0,
    lastPracticeDate: null,
    unlockedStages: ['A1'],
    completedLessons: {},
    mistakeExerciseIds: [],
    masteredVocabIds: [],
    masteredPhraseIds: [],
    totalListeningClipsPlayed: 0,
    preferredSpeed: 1.0,
    speedCustomized: false,
    preferredAccent: 'en-US',
    soundEffectsEnabled: true,
    preferredTopic: 'all',
    seenStaticIds: [],
    seenGenBitset: '',
    infiniteSeedCursor: 0,
    practicedInfiniteCount: 0,
  };
}

export function formatSpeed(speed: PlaybackSpeed): string {
  return speed === 1 ? '1.0x' : `${speed}x`;
}

export function getTodayDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function normalizeEnglishText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[.,!?;:"()]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeConversationalReply(input: string): string {
  return input
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\bthank's\b/g, 'thanks')
    .replace(/\bwhat's\b/g, 'what is')
    .replace(/\bhow's\b/g, 'how is')
    .replace(/\bthere's\b/g, 'there is')
    .replace(/\bwho's\b/g, 'who is')
    .replace(/\blet's\b/g, 'let us')
    .replace(/\bi'm\b/g, 'i am')
    .replace(/\byou're\b/g, 'you are')
    .replace(/\bit's\b/g, 'it is')
    .replace(/\bthat's\b/g, 'that is')
    .replace(/\bwe're\b/g, 'we are')
    .replace(/\bthey're\b/g, 'they are')
    .replace(/\bdon't\b/g, 'do not')
    .replace(/\bdidn't\b/g, 'did not')
    .replace(/\bcan't\b/g, 'cannot')
    .replace(/\bwon't\b/g, 'will not')
    .replace(/\bisn't\b/g, 'is not')
    .replace(/\baren't\b/g, 'are not')
    .replace(/(\w+)'ll\b/g, '$1 will')
    .replace(/(\w+)'ve\b/g, '$1 have')
    .replace(/(\w+)'d\b/g, '$1 would')
    .replace(/[.,!?;:"()']/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeForVocabMatch(text: string): { withApos: string; noApos: string } {
  const lowered = text
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[.,!?;:"()\-/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const noApos = lowered.replace(/'/g, '');
  return { withApos: lowered, noApos };
}

function matchVocabTerm(term: string, textForms: { withApos: string; noApos: string }): boolean {
  const cleanTerm = term
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[.,!?;:"()\-/]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleanTerm) return false;
  const termNoApos = cleanTerm.replace(/'/g, '');
  const boundaryPattern = new RegExp(`(?:^|\\s)${escapeRegex(cleanTerm)}(?:$|\\s)`);
  if (boundaryPattern.test(textForms.withApos)) return true;
  if (termNoApos && termNoApos !== cleanTerm) {
    const noAposPattern = new RegExp(`(?:^|\\s)${escapeRegex(termNoApos)}(?:$|\\s)`);
    if (noAposPattern.test(textForms.noApos)) return true;
  }
  return false;
}

function extractExerciseTextFields(exercise: Exercise): {
  mainForms: { withApos: string; noApos: string };
  focusForms: { withApos: string; noApos: string };
} {
  const mainParts = [exercise.audioText];
  const focusParts = [...(exercise.highlightWords ?? [])];

  if (exercise.type === 'response') {
    const correctOpt = exercise.options[exercise.correctIndex]?.textEn ?? '';
    mainParts.push(correctOpt, exercise.replyBlankTemplate, exercise.expectedBlankAnswer);
    focusParts.push(exercise.expectedBlankAnswer);
  } else if (exercise.type === 'dictation') {
    mainParts.push(exercise.promptSentence, exercise.expectedAnswer);
    focusParts.push(exercise.expectedAnswer);
  } else if (exercise.type === 'builder') {
    mainParts.push(exercise.expectedTokens.join(' '));
  }

  return {
    mainForms: normalizeForVocabMatch(mainParts.join(' ')),
    focusForms: normalizeForVocabMatch(focusParts.join(' ')),
  };
}

export function deriveSessionVocabulary(options: {
  exercises: readonly Exercise[];
  stages?: readonly StageId[];
  topic?: ConversationTopic;
  fallbackVocabulary?: readonly VocabularyItem[];
  maxItems?: number;
}): VocabularyItem[] {
  const {
    exercises,
    stages = [],
    topic = 'all',
    fallbackVocabulary = [],
    maxItems = 5,
  } = options;

  const exerciseTexts = exercises.map(extractExerciseTextFields);
  const dedupedBank: VocabularyItem[] = [];
  const seenBankIds = new Set<string>();
  for (const item of [...ALL_VOCABULARY, ...fallbackVocabulary]) {
    if (!seenBankIds.has(item.id)) {
      seenBankIds.add(item.id);
      dedupedBank.push(item);
    }
  }

  interface ScoredCandidate {
    vocab: VocabularyItem;
    score: number;
    coveredExercises: Set<number>;
  }

  const scored: ScoredCandidate[] = [];
  for (const vocab of dedupedBank) {
    const searchTerms = [vocab.word, ...(vocab.matchTerms ?? [])];
    const coveredExercises = new Set<number>();
    let exScore = 0;

    exerciseTexts.forEach(({ mainForms, focusForms }, exIdx) => {
      let bestHit = 0;
      for (const term of searchTerms) {
        if (matchVocabTerm(term, focusForms)) {
          bestHit = 14;
          break;
        }
        if (bestHit < 10 && matchVocabTerm(term, mainForms)) {
          bestHit = 10;
        }
      }
      if (bestHit > 0) {
        coveredExercises.add(exIdx);
        exScore += bestHit;
      }
    });

    const matchesTopic = topic === 'all' || !vocab.topic || vocab.topic === topic;
    const topicScore = topic === 'all' ? 0 : vocab.topic === topic ? 4 : -8;
    const stageScore = stages.length === 0 || stages.includes(vocab.stageId) ? 2 : 0;
    const slangScore = vocab.isSlang ? 1 : 0;

    if (coveredExercises.size > 0 && matchesTopic) {
      scored.push({
        vocab,
        score: exScore + topicScore + stageScore + slangScore,
        coveredExercises,
      });
    }
  }

  const picked: VocabularyItem[] = [];
  const pickedIds = new Set<string>();
  const pickedWords = new Set<string>();
  const coveredSoFar = new Set<number>();

  const addVocab = (item: VocabularyItem): boolean => {
    const key = item.word.toLowerCase();
    if (pickedIds.has(item.id) || pickedWords.has(key)) return false;
    picked.push(item);
    pickedIds.add(item.id);
    pickedWords.add(key);
    return true;
  };

  // Greedy coverage selection so every question in the session gets represented
  const remaining = [...scored];
  while (picked.length < maxItems && remaining.length > 0) {
    let bestIdx = 0;
    let bestPriority = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const cand = remaining[i];
      let newExCount = 0;
      for (const exIdx of cand.coveredExercises) {
        if (!coveredSoFar.has(exIdx)) newExCount++;
      }
      const priority = newExCount * 100 + cand.score;
      if (priority > bestPriority) {
        bestPriority = priority;
        bestIdx = i;
      }
    }

    const [chosen] = remaining.splice(bestIdx, 1);
    if (addVocab(chosen.vocab)) {
      for (const exIdx of chosen.coveredExercises) {
        coveredSoFar.add(exIdx);
      }
    }
  }

  const minDesired = Math.min(maxItems, 4);
  if (picked.length < minDesired) {
    const fillPools: VocabularyItem[][] = [
      fallbackVocabulary.filter((v) => topic === 'all' || !v.topic || v.topic === topic),
      ALL_VOCABULARY.filter(
        (v) =>
          (stages.length === 0 || stages.includes(v.stageId)) &&
          (topic === 'all' || !v.topic || v.topic === topic)
      ),
      ALL_VOCABULARY.filter((v) => topic === 'all' || !v.topic || v.topic === topic),
      [...fallbackVocabulary],
    ];

    for (const pool of fillPools) {
      for (const v of pool) {
        if (picked.length >= minDesired) break;
        addVocab(v);
      }
      if (picked.length >= minDesired) break;
    }
  }

  return picked;
}

export function evaluateExerciseAnswer(
  exercise: Exercise,
  answer: number | string | string[]
): boolean {
  if (exercise.type === 'choice') {
    return typeof answer === 'number' && answer === exercise.correctIndex;
  }

  if (exercise.type === 'response') {
    if (typeof answer === 'number') {
      return answer === exercise.correctIndex;
    }
    if (typeof answer === 'string') {
      const normalized = normalizeConversationalReply(answer);
      if (!normalized) return false;
      const accepted = new Set<string>([
        normalizeConversationalReply(exercise.expectedBlankAnswer),
        normalizeConversationalReply(exercise.options[exercise.correctIndex]?.textEn ?? ''),
        ...exercise.acceptedReplies.map(normalizeConversationalReply),
      ]);
      return accepted.has(normalized);
    }
    return false;
  }

  if (exercise.type === 'dictation') {
    if (typeof answer !== 'string') return false;
    return normalizeEnglishText(answer) === normalizeEnglishText(exercise.expectedAnswer);
  }

  if (exercise.type === 'builder') {
    if (!Array.isArray(answer)) return false;
    const expected = normalizeEnglishText(exercise.expectedTokens.join(' '));
    const actual = normalizeEnglishText(answer.join(' '));
    return actual.length > 0 && actual === expected;
  }

  return false;
}

export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function randomizeExercise(exercise: Exercise, rng: () => number = Math.random): Exercise {
  if (exercise.type === 'choice') {
    const indexed = exercise.options.map((opt, idx) => ({
      opt,
      isCorrect: idx === exercise.correctIndex,
    }));
    const shuffled = shuffleArray(indexed, rng);
    return {
      ...exercise,
      options: shuffled.map((item) => item.opt),
      correctIndex: Math.max(0, shuffled.findIndex((item) => item.isCorrect)),
    };
  }

  if (exercise.type === 'response') {
    const indexed = exercise.options.map((opt, idx) => ({
      opt,
      isCorrect: idx === exercise.correctIndex,
    }));
    const shuffled = shuffleArray(indexed, rng);
    return {
      ...exercise,
      options: shuffled.map((item) => item.opt),
      correctIndex: Math.max(0, shuffled.findIndex((item) => item.isCorrect)),
    };
  }

  if (exercise.type === 'dictation') {
    return {
      ...exercise,
      wordBank: shuffleArray(exercise.wordBank, rng),
    };
  }

  return {
    ...exercise,
    scrambledTokens: shuffleArray(exercise.scrambledTokens, rng),
  };
}

function pickUnseenIndexFromBlock(
  block: TemplateBlock,
  seenGenBitset: string,
  alreadyPicked: Set<number>,
  rng: () => number
): number | null {
  for (let attempt = 0; attempt < 24; attempt++) {
    const candidate = block.startIndex + Math.floor(rng() * block.count);
    if (!alreadyPicked.has(candidate) && !isGeneratedIndexSeen(seenGenBitset, candidate)) {
      return candidate;
    }
  }
  const unseen: number[] = [];
  for (let i = 0; i < block.count; i++) {
    const candidate = block.startIndex + i;
    if (!alreadyPicked.has(candidate) && !isGeneratedIndexSeen(seenGenBitset, candidate)) {
      unseen.push(candidate);
    }
  }
  if (unseen.length === 0) return null;
  return unseen[Math.floor(rng() * unseen.length)];
}

export interface NonRepeatingSessionResult {
  lesson: Lesson;
  pickedStaticIds: string[];
  pickedGeneratedIndices: number[];
  pickedInfiniteCount: number;
  nextInfiniteSeedCursor: number;
}

export function createNonRepeatingSession(options: {
  baseLesson: Lesson;
  stages: readonly StageId[];
  topic?: ConversationTopic;
  count?: number;
  seenStaticIds?: readonly string[];
  seenGenBitset?: string;
  infiniteSeedCursor?: number;
  includeStaticPool?: readonly Exercise[];
  rng?: () => number;
}): NonRepeatingSessionResult {
  const {
    baseLesson,
    stages,
    topic = 'all',
    count = 5,
    seenStaticIds = [],
    seenGenBitset = '',
    infiniteSeedCursor = 0,
    includeStaticPool = [],
    rng = Math.random,
  } = options;

  const activeStages: readonly StageId[] = stages.length > 0 ? stages : ['A1'];
  const seenStaticSet = new Set(seenStaticIds);
  const pickedStaticIds: string[] = [];
  const pickedGeneratedIndices: number[] = [];
  const pickedGlobalIdxSet = new Set<number>();
  const usedBlockIds = new Set<string>();
  const selectedExercises: Exercise[] = [];
  const selectedAudioSet = new Set<string>();
  let cursor = Math.max(0, Math.floor(infiniteSeedCursor));
  let pickedInfiniteCount = 0;

  const pushUniqueExercise = (ex: Exercise): boolean => {
    const key = ex.audioText.trim().toLowerCase();
    if (selectedAudioSet.has(key)) return false;
    selectedAudioSet.add(key);
    selectedExercises.push(ex);
    return true;
  };

  const generateNextInfinite = (preferredType?: ExerciseType): boolean => {
    const candidateTypes: readonly ExerciseType[] = ['response', 'choice', 'dictation', 'builder'];
    for (let attempt = 0; attempt < 24; attempt++) {
      const stageId = activeStages[Math.floor(rng() * activeStages.length)] ?? 'A1';
      const resolvedTopic: InfiniteTopic =
        topic === 'chat' || topic === 'sales'
          ? topic
          : rng() < 0.5
          ? 'chat'
          : 'sales';
      const chosenType =
        preferredType ??
        candidateTypes.find((t) => !selectedExercises.some((e) => e.type === t)) ??
        candidateTypes[Math.floor(rng() * candidateTypes.length)];
      const seed = mixInfiniteSeed(cursor, Math.floor(rng() * 100000));
      cursor += 1;
      const built = generateInfiniteExercise({
        stageId,
        topic: resolvedTopic,
        exerciseType: chosenType,
        seed,
      });
      if (pushUniqueExercise(built.exercise)) {
        pickedInfiniteCount += 1;
        return true;
      }
    }
    return false;
  };

  // Merge flexible non-templated scenarios matching stage & topic with caller's static pool
  const matchingFlexible = FLEXIBLE_SCENARIOS.filter(
    (entry) =>
      activeStages.includes(entry.stageId) &&
      (topic === 'all' || entry.exercise.topic === topic)
  ).map((entry) => entry.exercise);

  const dedupedCuratedPool: Exercise[] = [];
  const seenPoolIds = new Set<string>();
  for (const ex of [...matchingFlexible, ...includeStaticPool]) {
    if (!seenPoolIds.has(ex.id)) {
      seenPoolIds.add(ex.id);
      dedupedCuratedPool.push(ex);
    }
  }

  // Prefer unseen handcrafted & flexible scenarios first (up to 3 per 5-question session)
  // while leaving room for fresh procedural infinite exercises every round
  const unseenStatic = shuffleArray(
    dedupedCuratedPool.filter((ex) => !seenStaticSet.has(ex.id)),
    rng
  );
  const maxCuratedPerSession = Math.min(count >= 4 ? 3 : 1, count);
  const unseenStaticResponse = unseenStatic.find((ex) => ex.type === 'response');
  if (unseenStaticResponse && selectedExercises.length < count) {
    if (pushUniqueExercise(unseenStaticResponse)) {
      pickedStaticIds.push(unseenStaticResponse.id);
    }
  }
  for (const ex of unseenStatic) {
    if (selectedExercises.length >= maxCuratedPerSession) break;
    if (!pickedStaticIds.includes(ex.id)) {
      const sameTypeCount = selectedExercises.filter((s) => s.type === ex.type).length;
      if (sameTypeCount >= 2 && unseenStatic.some((other) => !pickedStaticIds.includes(other.id) && other.type !== ex.type)) {
        continue;
      }
      if (pushUniqueExercise(ex)) {
        pickedStaticIds.push(ex.id);
      }
    }
  }

  // Always inject at least 1 fresh procedural infinite question on sessions of >= 3 questions
  const reservedInfiniteSlots = count >= 4 ? 1 : 0;
  if (reservedInfiniteSlots > 0 && selectedExercises.length < count) {
    const needsResponse = selectedExercises.filter((e) => e.type === 'response').length === 0;
    generateNextInfinite(needsResponse ? 'response' : undefined);
  }

  // Filter generated blocks matching stage(s) and topic
  let eligibleBlocks = GENERATED_BLOCKS.filter(
    (b) => activeStages.includes(b.stageId) && (topic === 'all' || b.topic === topic)
  );
  if (eligibleBlocks.length === 0) {
    eligibleBlocks = GENERATED_BLOCKS.filter((b) => activeStages.includes(b.stageId));
  }
  if (eligibleBlocks.length === 0) {
    eligibleBlocks = GENERATED_BLOCKS;
  }

  const responseBlocks = shuffleArray(
    eligibleBlocks.filter((b) => b.exerciseType === 'response'),
    rng
  );
  const allShuffledBlocks = shuffleArray(eligibleBlocks, rng);

  // Guarantee at least 2 response exercises when count >= 4 (or 1 otherwise)
  const desiredResponseCount = count >= 4 ? 2 : 1;
  let currentResponseCount = selectedExercises.filter((e) => e.type === 'response').length;

  const tryPickFromBlockList = (
    blocks: readonly TemplateBlock[],
    targetCount: number,
    enforceUniqueBlock: boolean
  ) => {
    for (const block of blocks) {
      if (selectedExercises.length >= targetCount) break;
      if (enforceUniqueBlock && usedBlockIds.has(block.id)) continue;
      const gIdx = pickUnseenIndexFromBlock(block, seenGenBitset, pickedGlobalIdxSet, rng);
      if (gIdx !== null) {
        const built = getGeneratedExerciseByIndex(gIdx);
        if (built && pushUniqueExercise(built.exercise)) {
          pickedGlobalIdxSet.add(gIdx);
          pickedGeneratedIndices.push(gIdx);
          usedBlockIds.add(block.id);
        }
      }
    }
  };

  if (currentResponseCount < desiredResponseCount) {
    const neededResponses = Math.min(count, selectedExercises.length + (desiredResponseCount - currentResponseCount));
    tryPickFromBlockList(responseBlocks, neededResponses, true);
    currentResponseCount = selectedExercises.filter((e) => e.type === 'response').length;
  }

  // Pick strictly from unused blocks first so no two questions share the same template skeleton
  tryPickFromBlockList(allShuffledBlocks, count, true);

  // Fill any remaining slots (including after exhausting finite pools) seamlessly from the unbounded infinite generator
  let infiniteSafety = 0;
  while (selectedExercises.length < count && infiniteSafety < count * 6) {
    const needResp = selectedExercises.filter((e) => e.type === 'response').length < desiredResponseCount;
    generateNextInfinite(needResp ? 'response' : undefined);
    infiniteSafety++;
  }

  const randomizedExercises = shuffleArray(selectedExercises, rng).map((ex) =>
    randomizeExercise(ex, rng)
  );
  const derivedVocabulary = deriveSessionVocabulary({
    exercises: randomizedExercises,
    stages: activeStages,
    topic,
    fallbackVocabulary: baseLesson.vocabulary,
    maxItems: 5,
  });

  return {
    lesson: {
      ...baseLesson,
      vocabulary: derivedVocabulary,
      exercises: randomizedExercises,
    },
    pickedStaticIds,
    pickedGeneratedIndices,
    pickedInfiniteCount,
    nextInfiniteSeedCursor: cursor,
  };
}

export function markSessionExercisesSeen(
  progress: UserProgress,
  staticIds: readonly string[],
  generatedIndices: readonly number[],
  infiniteCount = 0,
  nextInfiniteSeedCursor?: number
): UserProgress {
  if (
    staticIds.length === 0 &&
    generatedIndices.length === 0 &&
    infiniteCount === 0 &&
    nextInfiniteSeedCursor === undefined
  ) {
    return progress;
  }
  const staticSet = new Set(progress.seenStaticIds ?? []);
  for (const id of staticIds) staticSet.add(id);
  const prevCursor = progress.infiniteSeedCursor ?? 0;
  const resolvedCursor =
    nextInfiniteSeedCursor !== undefined
      ? Math.max(prevCursor, nextInfiniteSeedCursor)
      : prevCursor + infiniteCount;
  return {
    ...progress,
    seenStaticIds: Array.from(staticSet),
    seenGenBitset: markGeneratedIndicesSeen(progress.seenGenBitset ?? '', generatedIndices),
    infiniteSeedCursor: resolvedCursor,
    practicedInfiniteCount: (progress.practicedInfiniteCount ?? 0) + Math.max(0, infiniteCount),
  };
}

export function createRandomizedLesson(
  lesson: Lesson,
  extraPool: readonly Exercise[] = EXTRA_EXERCISES_BY_STAGE[lesson.stageId] ?? [],
  count = lesson.exercises.length,
  rng: () => number = Math.random
): Lesson {
  return createNonRepeatingSession({
    baseLesson: lesson,
    stages: [lesson.stageId],
    topic: lesson.topic ?? 'all',
    count,
    includeStaticPool: [...lesson.exercises, ...extraPool],
    rng,
  }).lesson;
}

export function createRandomDailyMix(
  unlockedStages: readonly StageId[],
  count = 5,
  rng: () => number = Math.random,
  topic: ConversationTopic = 'all',
  progress?: Pick<UserProgress, 'seenStaticIds' | 'seenGenBitset' | 'infiniteSeedCursor'>
): NonRepeatingSessionResult & { exercises: Exercise[]; recommendedSpeed: PlaybackSpeed } {
  const activeStages = unlockedStages.length > 0 ? unlockedStages : (['A1'] as StageId[]);
  const lessonsInStages = LESSONS.filter((l) => activeStages.includes(l.stageId));
  const stageExtras = activeStages.flatMap((stageId) => EXTRA_EXERCISES_BY_STAGE[stageId] ?? []);
  const staticPool = [
    ...lessonsInStages
      .filter((l) => topic === 'all' || l.topic === topic)
      .flatMap((l) => l.exercises),
    ...stageExtras.filter((ex) => topic === 'all' || !ex.topic || ex.topic === topic),
  ];

  const highestStage = activeStages[activeStages.length - 1] ?? 'A1';
  const vocabPool = lessonsInStages
    .filter((l) => topic === 'all' || l.topic === topic)
    .flatMap((l) => l.vocabulary);

  const topicMeta: Record<
    ConversationTopic,
    { titleZh: string; titleEn: string; scenarioZh: string }
  > = {
    all: {
      titleZh: '綜合實戰對話聽力',
      titleEn: 'Daily Chat & Sales Mix',
      scenarioZh: '從「跟外國人聊天」與「銷售商品」無限題庫中抽出全新不重複對話。',
    },
    chat: {
      titleZh: '跟外國人聊天實戰',
      titleEn: 'Chatting with Foreigners',
      scenarioZh: '寒暄問候、聊台灣美食、興趣嗜好與道地美式俚語的真實生活對話。',
    },
    sales: {
      titleZh: '賣東西給外國人實戰',
      titleEn: 'Selling to Foreign Customers',
      scenarioZh: '招呼買家、介紹款式價格、報價折扣、包裝運送與道地銷售成交話術。',
    },
  };

  const meta = topicMeta[topic];
  const baseLesson: Lesson = {
    id: `random-daily-mix-${topic}`,
    stageId: highestStage,
    orderInStage: 1,
    titleZh: meta.titleZh,
    titleEn: meta.titleEn,
    scenarioZh: meta.scenarioZh,
    recommendedSpeed: 1.0,
    estimatedMinutes: Math.max(4, count),
    vocabulary: vocabPool.slice(0, 4),
    exercises: [],
  };

  const res = createNonRepeatingSession({
    baseLesson,
    stages: activeStages,
    topic,
    count,
    seenStaticIds: progress?.seenStaticIds ?? [],
    seenGenBitset: progress?.seenGenBitset ?? '',
    infiniteSeedCursor: progress?.infiniteSeedCursor ?? 0,
    includeStaticPool: staticPool,
    rng,
  });

  return {
    ...res,
    exercises: res.lesson.exercises,
    recommendedSpeed: res.lesson.recommendedSpeed,
  };
}

export function findExerciseById(id: string): {
  stageId: StageId;
  lessonTitleZh: string;
  exercise: Exercise;
} | null {
  for (const lesson of LESSONS) {
    const found = lesson.exercises.find((e) => e.id === id);
    if (found) {
      return {
        stageId: lesson.stageId,
        lessonTitleZh: lesson.titleZh,
        exercise: found,
      };
    }
  }
  for (const stageId of STAGE_ORDER) {
    const found = (EXTRA_EXERCISES_BY_STAGE[stageId] ?? []).find((e) => e.id === id);
    if (found) {
      return {
        stageId,
        lessonTitleZh: '進階實戰補充題',
        exercise: found,
      };
    }
  }
  if (id.startsWith('gen-')) {
    const idx = Number(id.slice(4));
    const res = getGeneratedExerciseByIndex(idx);
    if (res) {
      return {
        stageId: res.block.stageId,
        lessonTitleZh: res.block.titleZh,
        exercise: res.exercise,
      };
    }
  }
  if (id.startsWith('inf-')) {
    return resolveInfiniteExerciseById(id);
  }
  const flex = FLEXIBLE_SCENARIOS.find((entry) => entry.exercise.id === id);
  if (flex) {
    return {
      stageId: flex.stageId,
      lessonTitleZh: flex.exercise.topic === 'sales' ? '情境銷售實戰' : '情境對話實戰',
      exercise: flex.exercise,
    };
  }
  return null;
}

export function calculateStars(accuracyPercent: number): 1 | 2 | 3 {
  if (accuracyPercent >= 90) return 3;
  if (accuracyPercent >= 65) return 2;
  return 1;
}

export function calculateLessonXp(correctCount: number, totalCount: number, stageId: StageId): number {
  const stageMultiplier: Record<StageId, number> = {
    A1: 1.0,
    A2: 1.2,
    B1: 1.4,
    B2: 1.6,
    C1: 2.0,
  };
  const baseXp = correctCount * 15 + (correctCount === totalCount && totalCount > 0 ? 20 : 0);
  return Math.round(baseXp * stageMultiplier[stageId]);
}

export function getNextStageId(stageId: StageId): StageId | null {
  const idx = STAGE_ORDER.indexOf(stageId);
  if (idx === -1 || idx + 1 >= STAGE_ORDER.length) return null;
  return STAGE_ORDER[idx + 1];
}

export function isStageCompleted(stageId: StageId, progress: UserProgress): boolean {
  const stageLessons = LESSONS.filter((l) => l.stageId === stageId);
  if (stageLessons.length === 0) return false;
  return stageLessons.every((l) => Boolean(progress.completedLessons[l.id]));
}

export function getStageCompletionStats(stageId: StageId, progress: UserProgress) {
  const stageLessons = LESSONS.filter((l) => l.stageId === stageId);
  const completedCount = stageLessons.filter((l) => Boolean(progress.completedLessons[l.id])).length;
  const totalCount = stageLessons.length;
  const percent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
  return { completedCount, totalCount, percent };
}

export function getNextRecommendedLesson(progress: UserProgress): Lesson {
  for (const stage of STAGES) {
    if (!progress.unlockedStages.includes(stage.id)) continue;
    const stageLessons = LESSONS.filter((l) => l.stageId === stage.id);
    const uncompleted = stageLessons.find((l) => !progress.completedLessons[l.id]);
    if (uncompleted) return uncompleted;
  }
  return LESSONS[0];
}

export function calculateUpdatedStreak(
  lastPracticeDate: string | null,
  currentStreak: number,
  todayKey: string
): number {
  if (!lastPracticeDate) return 1;
  if (lastPracticeDate === todayKey) return Math.max(1, currentStreak);

  const prev = new Date(`${lastPracticeDate}T00:00:00`);
  const curr = new Date(`${todayKey}T00:00:00`);
  const diffDays = Math.round((curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) return currentStreak + 1;
  return 1;
}

export function recordLessonCompletion(
  progress: UserProgress,
  lesson: Lesson,
  correctExerciseIds: string[],
  incorrectExerciseIds: string[],
  todayKey = getTodayDateKey()
): {
  nextProgress: UserProgress;
  earnedXp: number;
  accuracy: number;
  stars: 1 | 2 | 3;
  newlyUnlockedStage: StageId | null;
} {
  const totalCount = lesson.exercises.length;
  const correctCount = correctExerciseIds.length;
  const accuracy = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;
  const stars = calculateStars(accuracy);
  const earnedXp = calculateLessonXp(correctCount, totalCount, lesson.stageId);

  const existingRecord = progress.completedLessons[lesson.id];
  const updatedRecord = {
    lessonId: lesson.id,
    bestAccuracy: existingRecord ? Math.max(existingRecord.bestAccuracy, accuracy) : accuracy,
    attempts: existingRecord ? existingRecord.attempts + 1 : 1,
    stars: existingRecord ? (Math.max(existingRecord.stars, stars) as 1 | 2 | 3) : stars,
    lastCompletedAt: todayKey,
  };

  // Update mistakes queue: remove ones answered correctly, add ones missed
  const mistakeSet = new Set(progress.mistakeExerciseIds);
  for (const id of correctExerciseIds) {
    mistakeSet.delete(id);
  }
  for (const id of incorrectExerciseIds) {
    mistakeSet.add(id);
  }

  // Unlock next stage when at least 1 lesson in current stage is completed (progressive flow)
  const unlockedSet = new Set<StageId>(progress.unlockedStages);
  unlockedSet.add(lesson.stageId);
  const nextStage = getNextStageId(lesson.stageId);
  let newlyUnlockedStage: StageId | null = null;
  if (nextStage && !unlockedSet.has(nextStage)) {
    unlockedSet.add(nextStage);
    newlyUnlockedStage = nextStage;
  }

  // Mark lesson vocabulary as practiced/mastered when accuracy >= 50
  const vocabSet = new Set(progress.masteredVocabIds);
  if (accuracy >= 50) {
    for (const v of lesson.vocabulary) {
      vocabSet.add(v.id);
    }
  }

  const nextStreak = calculateUpdatedStreak(progress.lastPracticeDate, progress.streakDays, todayKey);

  return {
    nextProgress: {
      ...progress,
      xp: progress.xp + earnedXp,
      streakDays: nextStreak,
      lastPracticeDate: todayKey,
      unlockedStages: STAGE_ORDER.filter((s) => unlockedSet.has(s)),
      completedLessons: {
        ...progress.completedLessons,
        [lesson.id]: updatedRecord,
      },
      mistakeExerciseIds: Array.from(mistakeSet),
      masteredVocabIds: Array.from(vocabSet),
    },
    earnedXp,
    accuracy,
    stars,
    newlyUnlockedStage,
  };
}

export function unlockStageManually(progress: UserProgress, targetStageId: StageId): UserProgress {
  const targetIndex = STAGE_ORDER.indexOf(targetStageId);
  if (targetIndex === -1) return progress;
  const unlocked = new Set<StageId>(progress.unlockedStages);
  for (let i = 0; i <= targetIndex; i++) {
    unlocked.add(STAGE_ORDER[i]);
  }
  return {
    ...progress,
    unlockedStages: STAGE_ORDER.filter((s) => unlocked.has(s)),
  };
}

export function getExpectedTextForExercise(exercise: Exercise): string {
  if (exercise.type === 'choice') {
    return exercise.options[exercise.correctIndex] ?? '';
  }
  if (exercise.type === 'response') {
    return exercise.options[exercise.correctIndex]?.textEn ?? '';
  }
  if (exercise.type === 'dictation') {
    return (exercise as DictationExercise).expectedAnswer;
  }
  return (exercise as BuilderExercise).expectedTokens.join(' ');
}
