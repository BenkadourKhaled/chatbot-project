/* ============================================================
   CNAS — Text normalization & tolerant search (FR / AR / Darija)

   Single, pure, testable place for:
   - normalizing case, Latin accents, Arabic diacritics & letter
     variants (alef, ya, ta marbouta), and Eastern-Arabic digits
   - tokenizing a user query
   - scoring a Q/R document against query tokens
   - producing accessible highlight segments (whole words)

   No DOM, no React, no I/O — safe to unit test in isolation.
   ============================================================ */

/** Arabic diacritics (tashkeel), Quranic marks and dagger alef. */
const ARABIC_DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;
/** Tatweel / kashida elongation. */
const TATWEEL = /\u0640/g;
/** Latin combining marks left over after NFD decomposition. */
const LATIN_COMBINING = /[\u0300-\u036f]/g;

/** Compare-ready normalization. Stable, idempotent, length may change. */
export function normalizeText(input: string): string {
  if (!input) return '';
  let s = input.normalize('NFD');
  s = s.replace(LATIN_COMBINING, '');
  s = s.replace(ARABIC_DIACRITICS, '').replace(TATWEEL, '');
  // Alef variants -> bare alef: آ أ إ ٱ -> ا
  s = s.replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627');
  // Alef maqsura -> ya: ى -> ي
  s = s.replace(/\u0649/g, '\u064A');
  // Ta marbouta -> ha: ة -> ه
  s = s.replace(/\u0629/g, '\u0647');
  // Hamza carriers -> base letter: ؤ -> و , ئ -> ي
  s = s.replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A');
  // Eastern-Arabic (٠-٩) and Extended (۰-۹) digits -> ASCII 0-9
  s = s.replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  s = s.replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0));
  return s.toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Split a raw query into normalized, non-empty tokens (words/numbers). */
export function tokenize(query: string): string[] {
  return normalizeText(query)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length > 0);
}

/** Does `text` contain every token (AND semantics)? */
export function matchesAllTokens(normalizedText: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  return tokens.every((tok) => normalizedText.includes(tok));
}

export type QaSearchDoc = {
  /** Reference questions (FR and AR). Highest weight. */
  question: string[];
  /** Alternative formulations. Medium weight. */
  variants: string[];
  /** Official answer(s). Lowest weight. */
  answer: string[];
};

const WEIGHT_QUESTION = 3;
const WEIGHT_VARIANT = 2;
const WEIGHT_ANSWER = 1;

const normalizeAll = (parts: string[]): string[] =>
  parts.map(normalizeText).filter((p) => p.length > 0);

/**
 * Relevance score for a search document.
 * Question & variant hits rank above answer hits (per spec 3.2).
 * Returns 0 when no token is found anywhere.
 */
export function scoreQaDoc(doc: QaSearchDoc, tokens: string[]): number {
  if (tokens.length === 0) return 0;
  const questions = normalizeAll(doc.question);
  const variants = normalizeAll(doc.variants);
  const answers = normalizeAll(doc.answer);
  let score = 0;
  for (const tok of tokens) {
    if (questions.some((h) => h.includes(tok))) score += WEIGHT_QUESTION;
    else if (variants.some((h) => h.includes(tok))) score += WEIGHT_VARIANT;
    else if (answers.some((h) => h.includes(tok))) score += WEIGHT_ANSWER;
  }
  return score;
}

export type TextSegment = { text: string; match: boolean };

/**
 * Split text into whitespace-preserving segments, flagging whole words
 * whose normalized form contains a query token. Rendering a `<mark>` per
 * `match` segment keeps highlighting accessible (not color-only) and safe
 * in RTL contexts.
 */
export function highlightSegments(text: string, tokens: string[]): TextSegment[] {
  if (!text) return [];
  const normTokens = tokens.map(normalizeText).filter((t) => t.length > 0);
  if (normTokens.length === 0) return [{ text, match: false }];

  return text.split(/(\s+)/).map((part) => {
    if (!part || /^\s+$/.test(part)) return { text: part, match: false };
    const n = normalizeText(part);
    return { text: part, match: normTokens.some((tok) => n.includes(tok)) };
  });
}
