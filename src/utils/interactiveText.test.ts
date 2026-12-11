import test from 'node:test';
import assert from 'node:assert/strict';
import { EXTRA_EXERCISES_BY_STAGE, LESSONS } from '../data/curriculum';
import { FLEXIBLE_SCENARIOS } from '../data/flexibleScenarios';
import {
  cleanSpeakText,
  hasInteractiveEnglishTokens,
  lookupInteractiveTranslation,
  tokenizeInteractiveEnglish,
} from './interactiveText';

test('matches multi-word phrases longest-first on word boundaries', () => {
  const segments = tokenizeInteractiveEnglish(
    'Want to grab a bite before we hang out?',
    ['grab a bite', 'hang out'],
    false
  );

  const clickable = segments.filter((s) => s.kind !== 'separator');
  assert.deepEqual(
    clickable.map((s) => ({ kind: s.kind, text: s.speakText })),
    [
      { kind: 'word', text: 'Want' },
      { kind: 'word', text: 'to' },
      { kind: 'phrase', text: 'grab a bite' },
      { kind: 'word', text: 'before' },
      { kind: 'word', text: 'we' },
      { kind: 'phrase', text: 'hang out' },
    ]
  );

  // Reassembling displayText preserves original sentence verbatim
  assert.equal(
    segments.map((s) => s.displayText).join(''),
    'Want to grab a bite before we hang out?'
  );
});

test('does not match phrases across partial word boundaries', () => {
  const segments = tokenizeInteractiveEnglish('She is hanging out outside.', ['hang out'], false);
  const phrases = segments.filter((s) => s.kind === 'phrase');
  assert.equal(phrases.length, 0);
  const words = segments.filter((s) => s.kind === 'word').map((s) => s.speakText);
  assert.deepEqual(words, ['She', 'is', 'hanging', 'out', 'outside']);
});

test('preserves contractions and hyphenated compounds as single words', () => {
  const segments = tokenizeInteractiveEnglish(
    "I'd love a check-in—it's a no-brainer!",
    [],
    false
  );
  const words = segments.filter((s) => s.kind === 'word').map((s) => s.speakText);
  assert.deepEqual(words, ["I'd", 'love', 'a', 'check-in', "it's", 'a', 'no-brainer']);
  assert.equal(
    segments.map((s) => s.displayText).join(''),
    "I'd love a check-in—it's a no-brainer!"
  );
});

test('uses built-in phrase bank when default bank is enabled', () => {
  const segments = tokenizeInteractiveEnglish(
    "No worries, let's catch up soon!",
    undefined,
    true
  );
  const phrases = segments.filter((s) => s.kind === 'phrase').map((s) => s.speakText.toLowerCase());
  assert.ok(phrases.includes('no worries'));
  assert.ok(phrases.includes('catch up'));
});

test('handles curly apostrophes in phrases cleanly', () => {
  const segments = tokenizeInteractiveEnglish('You’re welcome, sounds good!', undefined, true);
  const phrases = segments.filter((s) => s.kind === 'phrase').map((s) => s.speakText);
  assert.deepEqual(phrases, ["You're welcome", 'sounds good']);
});

test('cleanSpeakText and hasInteractiveEnglishTokens behave predictably', () => {
  assert.equal(cleanSpeakText('  "grab a bite!" '), 'grab a bite');
  assert.equal(hasInteractiveEnglishTokens('中文選項'), false);
  assert.equal(hasInteractiveEnglishTokens('Sure thing!'), true);
});

test('lookupInteractiveTranslation resolves phrases, vocabulary, inflections, and possessives', () => {
  const phrase = lookupInteractiveTranslation('grab a bite', 'phrase');
  assert.ok(phrase.meaningZh.includes('吃'));
  assert.ok(phrase.phonetic);

  const cur = lookupInteractiveTranslation('a currency exchange', 'phrase');
  assert.ok(cur.meaningZh.includes('換匯'));

  const inflectedPlural = lookupInteractiveTranslation('blocks', 'word');
  assert.equal(inflectedPlural.meaningZh, '街區；阻擋');

  const inflectedPast = lookupInteractiveTranslation('grabbed', 'word');
  assert.ok(inflectedPast.meaningZh.includes('拿'));

  const possessive = lookupInteractiveTranslation("week's", 'word');
  assert.equal(possessive.meaningZh, '週；星期');

  const compound = lookupInteractiveTranslation('twenty-five', 'word');
  assert.equal(compound.meaningZh, '二十五');
});

test('every word and phrase across lessons, extra exercises, and flexible scenarios resolves to a real translation', () => {
  const fallback = '點上方句子可看完整中文語境';
  const missing = new Set<string>();

  const checkExercise = (ex: {
    audioText?: string;
    highlightWords?: string[];
    options?: Array<string | { textEn?: string }>;
  }) => {
    const texts: string[] = [];
    if (ex.audioText) texts.push(ex.audioText);
    if (ex.options) {
      for (const o of ex.options) {
        if (typeof o === 'string') texts.push(o);
        else if (o?.textEn) texts.push(o.textEn);
      }
    }
    for (const t of texts) {
      for (const seg of tokenizeInteractiveEnglish(t, ex.highlightWords)) {
        if (seg.kind === 'separator') continue;
        const info = lookupInteractiveTranslation(seg.speakText, seg.kind);
        if (info.meaningZh === fallback) {
          missing.add(seg.speakText.toLowerCase());
        }
      }
    }
  };

  for (const lesson of LESSONS) {
    for (const ex of lesson.exercises) checkExercise(ex);
  }
  for (const list of Object.values(EXTRA_EXERCISES_BY_STAGE)) {
    for (const ex of list) checkExercise(ex);
  }
  for (const entry of FLEXIBLE_SCENARIOS) {
    checkExercise(entry.exercise);
  }

  assert.deepEqual(Array.from(missing), []);
});
