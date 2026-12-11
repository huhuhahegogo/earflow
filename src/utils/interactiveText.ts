import { ALL_VOCABULARY } from '../data/curriculum';
import { PHRASES_BANK } from '../data/phrases';
import { PHRASE_GLOSSARY_ZH, WORD_GLOSSARY_ZH } from '../data/wordGlossary';

export interface InteractiveTextSegment {
  kind: 'phrase' | 'word' | 'separator';
  displayText: string;
  speakText: string;
}

export interface InteractiveTranslationInfo {
  text: string;
  kind: 'phrase' | 'word';
  meaningZh: string;
  phonetic?: string;
  partOfSpeech?: string;
}

const COMMON_CONVERSATIONAL_PHRASES: readonly string[] = [
  'nice to meet you',
  'how are you doing',
  'how are you',
  'as soon as possible',
  'looking forward to',
  'come up with',
  'run out of',
  'get back to',
  'keep in touch',
  'to be honest',
  'at the moment',
  'on my way',
  'by the way',
  'let me know',
  'a little bit',
  'not at all',
  "you're welcome",
  'sounds good',
  'sounds great',
  'no worries',
  'no problem',
  'of course',
  'excuse me',
  'thank you',
  'thanks a lot',
  'right now',
  'pretty good',
  'for sure',
  'hang on',
  'hold on',
  'go ahead',
  'never mind',
  "what's up",
  'a lot of',
  'kind of',
  'sort of',
  'in a bit',
  'take care',
  'see you',
  'make sure',
  'figure out',
  'work out',
  'pick up',
  'drop off',
  'check in',
  'check out',
  'sign up',
  'set up',
  'show up',
  'turn out',
  'find out',
  'point out',
  'look into',
  'go over',
  'follow up',
  'reach out',
  'wrap up',
  'all set',
  'on time',
  'in advance',
  'so far',
  'at least',
  'in person',
  'on sale',
  'for here',
  'to go',
];

function normalizeApostrophes(input: string): string {
  return input.replace(/[\u2018\u2019\u2032]/g, "'");
}

function normalizePhraseKey(phrase: string): string {
  return normalizeApostrophes(phrase)
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function cleanSpeakText(raw: string): string {
  return normalizeApostrophes(raw)
    .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9']+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isMultiWordEnglishPhrase(candidate: string): boolean {
  const normalized = normalizePhraseKey(candidate);
  return /[a-z]/.test(normalized) && /\s+/.test(normalized);
}

const DEFAULT_MULTI_WORD_PHRASES: readonly string[] = (() => {
  const set = new Set<string>();
  for (const item of PHRASES_BANK) {
    if (isMultiWordEnglishPhrase(item.phrase)) {
      set.add(normalizePhraseKey(item.phrase));
    }
  }
  for (const vocab of ALL_VOCABULARY) {
    if (isMultiWordEnglishPhrase(vocab.word)) {
      set.add(normalizePhraseKey(vocab.word));
    }
  }
  for (const common of COMMON_CONVERSATIONAL_PHRASES) {
    if (isMultiWordEnglishPhrase(common)) {
      set.add(normalizePhraseKey(common));
    }
  }
  return Array.from(set).sort((a, b) => b.length - a.length);
})();

const RICH_DICTIONARY: ReadonlyMap<
  string,
  { meaningZh: string; phonetic?: string; partOfSpeech?: string }
> = (() => {
  const map = new Map<string, { meaningZh: string; phonetic?: string; partOfSpeech?: string }>();
  for (const item of PHRASES_BANK) {
    map.set(normalizePhraseKey(item.phrase), {
      meaningZh: item.meaningZh,
      phonetic: item.phoneticHint,
      partOfSpeech: '片語',
    });
  }
  for (const vocab of ALL_VOCABULARY) {
    const key = normalizePhraseKey(vocab.word);
    if (!map.has(key)) {
      map.set(key, {
        meaningZh: vocab.meaningZh,
        phonetic: vocab.phonetic,
        partOfSpeech: vocab.partOfSpeech,
      });
    }
  }
  return map;
})();

function isWordChar(ch: string | undefined): boolean {
  if (!ch) return false;
  return /[A-Za-z0-9]/.test(ch);
}

const WORD_REGEX = /^[A-Za-z]+(?:['\u2019\-][A-Za-z]+)*/;

/**
 * Splits English text into clickable multi-word phrases, individual words, and separators.
 * Matches known multi-word phrases longest-first on strict word boundaries, while preserving
 * contractions (e.g. "I'd", "don't") and hyphenated words (e.g. "no-brainer") as single words.
 */
export function tokenizeInteractiveEnglish(
  text: string,
  extraPhrases?: readonly string[],
  useDefaultBank: boolean = true
): InteractiveTextSegment[] {
  if (!text) return [];

  const phraseSet = new Set<string>();
  if (extraPhrases) {
    for (const p of extraPhrases) {
      if (isMultiWordEnglishPhrase(p)) {
        phraseSet.add(normalizePhraseKey(p));
      }
    }
  }
  if (useDefaultBank) {
    for (const p of DEFAULT_MULTI_WORD_PHRASES) {
      phraseSet.add(p);
    }
  }

  const sortedPhrases = Array.from(phraseSet).sort((a, b) => b.length - a.length);
  const normalizedLower = normalizeApostrophes(text).toLowerCase();

  const segments: InteractiveTextSegment[] = [];
  let cursor = 0;

  const pushSeparator = (chunk: string) => {
    if (!chunk) return;
    const prev = segments[segments.length - 1];
    if (prev && prev.kind === 'separator') {
      prev.displayText += chunk;
    } else {
      segments.push({ kind: 'separator', displayText: chunk, speakText: '' });
    }
  };

  while (cursor < text.length) {
    const prevChar = cursor > 0 ? text[cursor - 1] : undefined;
    const atWordStart = !isWordChar(prevChar);

    let matchedPhraseLength = 0;
    if (atWordStart && /[a-z]/i.test(text[cursor])) {
      for (const phrase of sortedPhrases) {
        const endIdx = cursor + phrase.length;
        if (endIdx > normalizedLower.length) continue;
        if (normalizedLower.startsWith(phrase, cursor)) {
          const nextChar = endIdx < text.length ? text[endIdx] : undefined;
          if (!isWordChar(nextChar)) {
            matchedPhraseLength = phrase.length;
            break;
          }
        }
      }
    }

    if (matchedPhraseLength > 0) {
      const displaySlice = text.slice(cursor, cursor + matchedPhraseLength);
      segments.push({
        kind: 'phrase',
        displayText: displaySlice,
        speakText: cleanSpeakText(displaySlice),
      });
      cursor += matchedPhraseLength;
      continue;
    }

    const remaining = text.slice(cursor);
    const wordMatch = WORD_REGEX.exec(remaining);
    if (wordMatch && wordMatch[0].length > 0) {
      const word = wordMatch[0];
      segments.push({
        kind: 'word',
        displayText: word,
        speakText: cleanSpeakText(word),
      });
      cursor += word.length;
      continue;
    }

    pushSeparator(text[cursor]);
    cursor += 1;
  }

  return segments;
}

function generateInflectionCandidates(word: string): string[] {
  const candidates: string[] = [];
  const push = (w: string) => {
    if (w.length >= 2 && w !== word && !candidates.includes(w)) {
      candidates.push(w);
    }
  };

  // Possessive 's (e.g. week's, supplier's)
  if (word.endsWith("'s")) {
    push(word.slice(0, -2));
  }

  // Plurals & 3rd-person singular
  if (word.endsWith('ies') && word.length > 4) {
    push(word.slice(0, -3) + 'y');
  }
  if (word.endsWith('ves') && word.length > 4) {
    push(word.slice(0, -3) + 'f');
    push(word.slice(0, -3) + 'fe');
  }
  if (word.endsWith('es') && word.length > 3) {
    push(word.slice(0, -2));
    push(word.slice(0, -1));
  }
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 2) {
    push(word.slice(0, -1));
  }

  // Past tense / participles (-ed, -d, -ied, doubled consonant)
  if (word.endsWith('ied') && word.length > 4) {
    push(word.slice(0, -3) + 'y');
  }
  if (word.endsWith('ed') && word.length > 3) {
    const stem = word.slice(0, -2);
    push(stem);
    push(stem + 'e');
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      push(stem.slice(0, -1));
    }
  }

  // Gerund / present participle (-ing)
  if (word.endsWith('ing') && word.length > 4) {
    const stem = word.slice(0, -3);
    push(stem);
    push(stem + 'e');
    if (stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      push(stem.slice(0, -1));
    }
  }

  // Adverbs (-ly, -ily, -ally)
  if (word.endsWith('ally') && word.length > 5) {
    push(word.slice(0, -2));
    push(word.slice(0, -4));
  }
  if (word.endsWith('ily') && word.length > 4) {
    push(word.slice(0, -3) + 'y');
  }
  if (word.endsWith('ly') && word.length > 3) {
    const stem = word.slice(0, -2);
    push(stem);
    push(stem + 'le');
    push(stem + 'e');
  }

  // Comparatives & superlatives (-er, -est)
  if (word.endsWith('er') && word.length > 3) {
    const stem = word.slice(0, -2);
    push(stem);
    push(stem + 'e');
  }
  if (word.endsWith('est') && word.length > 4) {
    const stem = word.slice(0, -3);
    push(stem);
    push(stem + 'e');
  }

  return candidates;
}

function lookupDirect(key: string): {
  meaningZh: string;
  phonetic?: string;
  partOfSpeech?: string;
} | null {
  const rich = RICH_DICTIONARY.get(key);
  if (rich) return rich;

  const phraseMeaning = PHRASE_GLOSSARY_ZH[key];
  if (phraseMeaning) return { meaningZh: phraseMeaning, partOfSpeech: '片語' };

  const wordMeaning = WORD_GLOSSARY_ZH[key];
  if (wordMeaning) return { meaningZh: wordMeaning };

  return null;
}

/**
 * Resolves a tapped English word or phrase into its Traditional Chinese translation
 * (with optional phonetic / part-of-speech metadata from curriculum & phrases bank).
 */
export function lookupInteractiveTranslation(
  speakText: string,
  kind: 'phrase' | 'word'
): InteractiveTranslationInfo {
  const cleaned = cleanSpeakText(speakText);
  const key = normalizePhraseKey(cleaned);

  // 1. Direct lookup (exact phrase or word)
  const direct = lookupDirect(key);
  if (direct) {
    return {
      text: cleaned,
      kind,
      meaningZh: direct.meaningZh,
      phonetic: direct.phonetic,
      partOfSpeech: direct.partOfSpeech,
    };
  }

  // 2. Leading article stripped for multi-word phrases (e.g. "a currency exchange" -> "currency exchange")
  if (key.includes(' ')) {
    const strippedArticle = key.replace(/^(a|an|the)\s+/, '');
    if (strippedArticle !== key) {
      const articleHit = lookupDirect(strippedArticle);
      if (articleHit) {
        return {
          text: cleaned,
          kind,
          meaningZh: articleHit.meaningZh,
          phonetic: articleHit.phonetic,
          partOfSpeech: articleHit.partOfSpeech,
        };
      }
    }
  }

  // 3. Inflection & possessive stemming for single words
  for (const candidate of generateInflectionCandidates(key)) {
    const stemmed = lookupDirect(candidate);
    if (stemmed) {
      return {
        text: cleaned,
        kind,
        meaningZh: stemmed.meaningZh,
        phonetic: stemmed.phonetic,
        partOfSpeech: stemmed.partOfSpeech,
      };
    }
  }

  // 4. Hyphenated compound fallback (compose component meanings cleanly)
  if (key.includes('-')) {
    const parts = key.split('-').filter(Boolean);
    const resolvedParts: string[] = [];
    for (const part of parts) {
      const partHit =
        lookupDirect(part) ??
        generateInflectionCandidates(part)
          .map((c) => lookupDirect(c))
          .find((hit) => hit !== null) ??
        null;
      if (partHit) {
        resolvedParts.push(partHit.meaningZh.split('；')[0]);
      }
    }
    if (resolvedParts.length === parts.length && resolvedParts.length > 0) {
      return {
        text: cleaned,
        kind,
        meaningZh: resolvedParts.join('·'),
      };
    }
  }

  // 5. Multi-word phrase word-by-word gloss fallback (ensures even unseen multi-word highlight phrases translate meaningfully)
  if (key.includes(' ')) {
    const words = key.split(' ').filter(Boolean);
    const glosses: string[] = [];
    for (const w of words) {
      const hit =
        lookupDirect(w) ??
        generateInflectionCandidates(w)
          .map((c) => lookupDirect(c))
          .find((h) => h !== null) ??
        null;
      if (hit) {
        glosses.push(hit.meaningZh.split('；')[0]);
      }
    }
    if (glosses.length > 0) {
      return {
        text: cleaned,
        kind,
        meaningZh: glosses.join(' '),
      };
    }
  }

  return {
    text: cleaned,
    kind,
    meaningZh: '點上方句子可看完整中文語境',
  };
}

export function hasInteractiveEnglishTokens(text: string): boolean {
  return /[A-Za-z]/.test(text);
}
