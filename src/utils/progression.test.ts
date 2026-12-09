import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GENERATED_BLOCKS,
  getGeneratedExerciseByIndex,
  TOTAL_GENERATED_QUESTIONS,
} from '../data/conversationBank';
import { ALL_VOCABULARY, EXTRA_EXERCISES_BY_STAGE, LESSONS } from '../data/curriculum';
import {
  calculateLessonXp,
  calculateStars,
  calculateUpdatedStreak,
  countSeenGeneratedIndices,
  createInitialProgress,
  createNonRepeatingSession,
  createRandomDailyMix,
  createRandomizedLesson,
  deriveSessionVocabulary,
  evaluateExerciseAnswer,
  findExerciseById,
  formatSpeed,
  getNextRecommendedLesson,
  getPracticedUniqueQuestionCount,
  getTotalQuestionBankCount,
  isGeneratedIndexSeen,
  markGeneratedIndicesSeen,
  markSessionExercisesSeen,
  normalizeEnglishText,
  recordLessonCompletion,
  unlockStageManually,
} from './progression';
import { shouldSpeakOptionText } from './speech';

test('createInitialProgress defaults playback speed to 1.0x and empty seen state', () => {
  const initial = createInitialProgress('2026-12-08');
  assert.equal(initial.preferredSpeed, 1.0);
  assert.equal(formatSpeed(initial.preferredSpeed), '1.0x');
  assert.equal(initial.seenGenBitset, '');
  assert.deepEqual(initial.seenStaticIds, []);
  assert.equal(getPracticedUniqueQuestionCount(initial), 0);
});

test('question bank exceeds 10,000 unique exercises across chat and sales topics', () => {
  const total = getTotalQuestionBankCount();
  assert.ok(total > 10000, `Expected > 10,000 total questions, got ${total}`);
  assert.ok(TOTAL_GENERATED_QUESTIONS >= 15000);

  const chatCount = GENERATED_BLOCKS.filter((b) => b.topic === 'chat').reduce((s, b) => s + b.count, 0);
  const salesCount = GENERATED_BLOCKS.filter((b) => b.topic === 'sales').reduce((s, b) => s + b.count, 0);
  assert.ok(chatCount > 5000);
  assert.ok(salesCount > 5000);
});

test('every generated template block produces valid, answerable exercises at boundary and middle indices', () => {
  for (const block of GENERATED_BLOCKS) {
    const sampleLocals = [0, Math.floor(block.count / 2), block.count - 1];
    for (const localIdx of sampleLocals) {
      const globalIdx = block.startIndex + localIdx;
      const res = getGeneratedExerciseByIndex(globalIdx);
      assert.ok(res, `Failed to build global index ${globalIdx}`);
      const ex = res.exercise;
      assert.equal(ex.id, `gen-${globalIdx}`);
      assert.ok(ex.audioText.length > 5);
      assert.ok(ex.translationZh.trim().length > 2, `Missing translationZh in ${block.id}`);
      assert.equal(ex.translationZh.includes('⋯⋯'), false, `Placeholder ⋯⋯ in ${block.id}`);
      assert.equal(
        ex.translationZh.startsWith('一句談論'),
        false,
        `Generic meta-description in ${block.id}: ${ex.translationZh}`
      );
      assert.equal(
        ex.translationZh.startsWith('賣場店員針對'),
        false,
        `Generic meta-description in ${block.id}: ${ex.translationZh}`
      );
      assert.equal(
        /[A-Za-z]{3,}\s+[A-Za-z]{3,}\s+[A-Za-z]{3,}/.test(ex.translationZh),
        false,
        `Untranslated English phrase in translationZh for ${block.id}: ${ex.translationZh}`
      );

      if (ex.type === 'choice') {
        assert.equal(new Set(ex.options).size, 4, `Duplicate choice options in ${block.id}`);
        assert.equal(evaluateExerciseAnswer(ex, ex.correctIndex), true);
      } else if (ex.type === 'response') {
        assert.equal(new Set(ex.options.map((o) => o.textEn)).size, 4, `Duplicate response options in ${block.id}`);
        assert.equal(evaluateExerciseAnswer(ex, ex.correctIndex), true);
        assert.equal(evaluateExerciseAnswer(ex, ex.expectedBlankAnswer), true);
      } else if (ex.type === 'dictation') {
        assert.ok(ex.promptSentence.includes('___'), `Missing ___ in ${block.id}`);
        assert.equal(new Set(ex.wordBank).size, 6, `Duplicate wordBank in ${block.id}`);
        assert.equal(evaluateExerciseAnswer(ex, ex.expectedAnswer), true);
      } else if (ex.type === 'builder') {
        assert.ok(ex.expectedTokens.length >= 4);
        assert.equal(ex.scrambledTokens.length, ex.expectedTokens.length);
        assert.equal(evaluateExerciseAnswer(ex, ex.expectedTokens), true);
      }
    }
  }
});

test('bitset tracking accurately persists and reads sparse seen indices', () => {
  const indices = [0, 4, 5, 199, 4321, TOTAL_GENERATED_QUESTIONS - 1];
  const bitset = markGeneratedIndicesSeen('', indices);
  assert.equal(countSeenGeneratedIndices(bitset), indices.length);
  for (const idx of indices) {
    assert.equal(isGeneratedIndexSeen(bitset, idx), true);
  }
  assert.equal(isGeneratedIndexSeen(bitset, 1), false);
  assert.equal(isGeneratedIndexSeen(bitset, 4322), false);
});

test('re-entering sessions repeatedly never repeats any exercise ID or audio sentence', () => {
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  let progress = createInitialProgress();
  progress = unlockStageManually(progress, 'C1');

  const seenIds = new Set<string>();
  const seenAudio = new Set<string>();

  for (let round = 0; round < 50; round++) {
    const topic = round % 2 === 0 ? 'chat' : 'sales';
    const res = createRandomDailyMix(progress.unlockedStages, 5, rng, topic, progress);
    assert.equal(res.lesson.exercises.length, 5);
    for (const ex of res.lesson.exercises) {
      assert.equal(seenIds.has(ex.id), false, `Repeated ID ${ex.id} at round ${round}`);
      assert.equal(seenAudio.has(ex.audioText), false, `Repeated audio "${ex.audioText}" at round ${round}`);
      seenIds.add(ex.id);
      seenAudio.add(ex.audioText);
    }
    progress = markSessionExercisesSeen(progress, res.pickedStaticIds, res.pickedGeneratedIndices);
  }

  assert.equal(seenIds.size, 250);
  assert.equal(getPracticedUniqueQuestionCount(progress), 250);
});

test('findExerciseById resolves both static and generated exercises for mistake review', () => {
  const staticMatch = findExerciseById('ex-a1-1-r');
  assert.ok(staticMatch);
  assert.equal(staticMatch.stageId, 'A1');

  const genIdx = GENERATED_BLOCKS[16].startIndex + 15; // sales block
  const genMatch = findExerciseById(`gen-${genIdx}`);
  assert.ok(genMatch);
  assert.equal(genMatch.exercise.id, `gen-${genIdx}`);
});

test('normalizeEnglishText strips punctuation and normalizes whitespace and casing', () => {
  assert.equal(normalizeEnglishText('  Meet.  '), 'meet');
  assert.equal(normalizeEnglishText("It’s   counterintuitive!"), "it's counterintuitive");
});

test('evaluateExerciseAnswer validates choice, response (choice and typed fill-in), dictation, and builder exercises accurately', () => {
  const lesson1 = LESSONS[0];
  const choiceEx = lesson1.exercises[0];
  const responseEx = lesson1.exercises[1];
  const dictationEx = lesson1.exercises[2];
  const builderEx = lesson1.exercises[3];

  assert.equal(evaluateExerciseAnswer(choiceEx, 1), true);
  assert.equal(evaluateExerciseAnswer(choiceEx, 0), false);

  assert.equal(responseEx.type, 'response');
  // Choice index mode
  assert.equal(evaluateExerciseAnswer(responseEx, 1), true);
  assert.equal(evaluateExerciseAnswer(responseEx, 2), false);
  // Typed / fill-in mode (including colloquial Fine thank's)
  assert.equal(evaluateExerciseAnswer(responseEx, 'Fine'), true);
  assert.equal(evaluateExerciseAnswer(responseEx, 'Fine, thanks.'), true);
  assert.equal(evaluateExerciseAnswer(responseEx, "Fine thank's"), true);
  assert.equal(evaluateExerciseAnswer(responseEx, "I'm fine, thank you!"), true);
  assert.equal(evaluateExerciseAnswer(responseEx, 'Three o clock'), false);

  assert.equal(evaluateExerciseAnswer(dictationEx, 'Meet'), true);
  assert.equal(evaluateExerciseAnswer(dictationEx, 'meat'), false);

  assert.equal(
    evaluateExerciseAnswer(builderEx, ['I', 'work', 'at', 'a', 'small', 'design', 'studio']),
    true
  );
  assert.equal(
    evaluateExerciseAnswer(builderEx, ['work', 'I', 'at', 'a', 'small', 'design', 'studio']),
    false
  );
});

test('createRandomizedLesson and createNonRepeatingSession generate valid randomized sessions with a response exercise', () => {
  let seed = 42;
  const seededRng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const lesson1 = LESSONS[0];
  const randomized = createRandomizedLesson(lesson1, EXTRA_EXERCISES_BY_STAGE.A1, 5, seededRng);
  assert.equal(randomized.exercises.length, 5);
  assert.equal(randomized.exercises.some((ex) => ex.type === 'response'), true);

  const respEx = randomized.exercises.find((ex) => ex.type === 'response');
  assert.ok(respEx && respEx.type === 'response');
  assert.equal(evaluateExerciseAnswer(respEx, respEx.correctIndex), true);

  const session = createNonRepeatingSession({
    baseLesson: lesson1,
    stages: ['A1'],
    topic: 'sales',
    count: 5,
    rng: seededRng,
  });
  assert.equal(session.lesson.exercises.length, 5);
  assert.ok(session.pickedGeneratedIndices.length === 5);
});

test('recordLessonCompletion awards XP, updates streak, unlocks next stage, and tracks mistakes', () => {
  const initial = createInitialProgress('2026-12-01');
  const lessonA1 = LESSONS[0];
  const correctIds = lessonA1.exercises.slice(0, 4).map((e) => e.id);
  const wrongIds = [lessonA1.exercises[4].id];

  const result = recordLessonCompletion(initial, lessonA1, correctIds, wrongIds, '2026-12-07');

  assert.equal(result.accuracy, 80);
  assert.equal(result.stars, 2);
  assert.equal(result.earnedXp, calculateLessonXp(4, 5, 'A1'));
  assert.equal(result.newlyUnlockedStage, 'A2');
  assert.deepEqual(result.nextProgress.unlockedStages, ['A1', 'A2']);
  assert.deepEqual(result.nextProgress.mistakeExerciseIds, wrongIds);
  assert.equal(result.nextProgress.streakDays, 1);

  const second = recordLessonCompletion(
    result.nextProgress,
    lessonA1,
    lessonA1.exercises.map((e) => e.id),
    [],
    '2026-12-07'
  );
  assert.equal(second.accuracy, 100);
  assert.equal(second.stars, 3);
  assert.deepEqual(second.nextProgress.mistakeExerciseIds, []);
  assert.equal(second.nextProgress.completedLessons[lessonA1.id].attempts, 2);
});

test('calculateUpdatedStreak increments on consecutive days and resets after gap', () => {
  assert.equal(calculateUpdatedStreak('2026-12-06', 3, '2026-12-07'), 4);
  assert.equal(calculateUpdatedStreak('2026-12-07', 4, '2026-12-07'), 4);
  assert.equal(calculateUpdatedStreak('2026-12-04', 4, '2026-12-07'), 1);
});

test('unlockStageManually unlocks target stage and all preceding stages', () => {
  const initial = createInitialProgress();
  const updated = unlockStageManually(initial, 'B1');
  assert.deepEqual(updated.unlockedStages, ['A1', 'A2', 'B1']);
});

test('getNextRecommendedLesson advances to next uncompleted lesson in unlocked stages', () => {
  const initial = createInitialProgress();
  assert.equal(getNextRecommendedLesson(initial).id, 'a1-1');
  const afterOne = recordLessonCompletion(
    initial,
    LESSONS[0],
    LESSONS[0].exercises.map((e) => e.id),
    [],
    '2026-12-07'
  ).nextProgress;
  assert.equal(getNextRecommendedLesson(afterOne).id, 'a1-2');
});

test('calculateStars maps accuracy thresholds cleanly', () => {
  assert.equal(calculateStars(100), 3);
  assert.equal(calculateStars(90), 3);
  assert.equal(calculateStars(75), 2);
  assert.equal(calculateStars(50), 1);
});

test('ALL_VOCABULARY entries have unique IDs, valid phonetics, examples, and US slang items', () => {
  const seenIds = new Set<string>();
  let slangCount = 0;

  for (const item of ALL_VOCABULARY) {
    assert.equal(seenIds.has(item.id), false, `Duplicate vocab ID ${item.id}`);
    seenIds.add(item.id);
    assert.ok(item.word.trim().length > 0, `Empty word in ${item.id}`);
    assert.ok(item.phonetic.startsWith('/') && item.phonetic.endsWith('/'), `Invalid phonetic in ${item.id}: ${item.phonetic}`);
    assert.ok(item.partOfSpeech.trim().length > 0, `Empty POS in ${item.id}`);
    assert.ok(item.meaningZh.trim().length > 0, `Empty meaningZh in ${item.id}`);
    assert.ok(item.exampleEn.trim().length > 0, `Empty exampleEn in ${item.id}`);
    assert.ok(item.exampleZh.trim().length > 0, `Empty exampleZh in ${item.id}`);
    if (item.isSlang) slangCount++;
  }

  assert.ok(slangCount >= 25, `Expected at least 25 curated slang items, got ${slangCount}`);
});

test('deriveSessionVocabulary and createRandomDailyMix assign topic-accurate vocabulary without A1 chat leakage into sales', () => {
  let seed = 2026;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  let progress = createInitialProgress();
  progress = unlockStageManually(progress, 'C1');

  for (let round = 0; round < 6; round++) {
    const salesMix = createRandomDailyMix(progress.unlockedStages, 5, rng, 'sales', progress);
    assert.ok(salesMix.lesson.vocabulary.length >= 3);
    assert.equal(
      salesMix.lesson.vocabulary.some((v) => v.word === 'morning'),
      false,
      'Unrelated A1 greeting vocab "morning" leaked into sales session'
    );
    assert.equal(
      salesMix.lesson.vocabulary.every((v) => !v.topic || v.topic === 'sales'),
      true,
      `Found non-sales vocab in sales session: ${salesMix.lesson.vocabulary.map((v) => v.word).join(', ')}`
    );
  }

  const slangExtra = EXTRA_EXERCISES_BY_STAGE.A2.find((e) => e.id === 'ex-a2-extra-slang-sales-1');
  assert.ok(slangExtra);
  const derived = deriveSessionVocabulary({
    exercises: [slangExtra],
    stages: ['A2'],
    topic: 'sales',
    maxItems: 5,
  });
  assert.ok(
    derived.some((v) => v.word === 'cut a deal' || v.word === 'throw in'),
    `Expected slang sales vocab matched, got: ${derived.map((v) => v.word).join(', ')}`
  );
});

test('American slang template blocks evaluate conversational contractions and colloquial typed answers', () => {
  const slangBlocks = GENERATED_BLOCKS.filter((b) => b.id.includes('-slang-'));
  assert.ok(slangBlocks.length >= 8, `Expected at least 8 slang template blocks, got ${slangBlocks.length}`);

  const a1ChatSlangBlock = slangBlocks.find((b) => b.id === 'chat-a1-slang-greet');
  assert.ok(a1ChatSlangBlock);
  const built = getGeneratedExerciseByIndex(a1ChatSlangBlock.startIndex);
  assert.ok(built && built.exercise.type === 'response');
  assert.equal(evaluateExerciseAnswer(built.exercise, built.exercise.correctIndex), true);
  assert.equal(evaluateExerciseAnswer(built.exercise, built.exercise.expectedBlankAnswer), true);

  const c1SalesSlangBlock = slangBlocks.find((b) => b.id === 'sales-c1-slang-close');
  assert.ok(c1SalesSlangBlock);
  const c1Built = getGeneratedExerciseByIndex(c1SalesSlangBlock.startIndex);
  assert.ok(c1Built && c1Built.exercise.type === 'response');
  assert.equal(evaluateExerciseAnswer(c1Built.exercise, c1Built.exercise.correctIndex), true);
  assert.equal(evaluateExerciseAnswer(c1Built.exercise, c1Built.exercise.expectedBlankAnswer), true);
});

test('shouldSpeakOptionText identifies English answer options and skips Chinese comprehension options', () => {
  assert.equal(shouldSpeakOptionText('Fine, thanks. And you?'), true);
  assert.equal(shouldSpeakOptionText('meet'), true);
  assert.equal(shouldSpeakOptionText("Sure, I'll take two!"), true);
  assert.equal(shouldSpeakOptionText('她來自加拿大'), false);
  assert.equal(shouldSpeakOptionText('中杯冰拿鐵 (medium)'), false);
  assert.equal(shouldSpeakOptionText('   '), false);
});
