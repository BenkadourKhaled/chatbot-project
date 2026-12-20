/* ============================================================
   CNAS — Collected questions API (replaces Supabase `questions`).

   Reads go through the shared cache (instant navigation); every
   write invalidates it so the UI never shows stale rows.
   ============================================================ */

import { apiFetch } from './client';
import { cached, invalidate } from './cache';
import { toQuery } from './query';
import type {
  PageResponse,
  QaCoverage,
  Question,
  QuestionSearchParams,
  QuestionSort,
  QuestionStats,
  QuestionSummary,
} from './types';

const PREFIX = 'questions:';

export type { QuestionSort };

export function listQuestions(sort: QuestionSort = 'volume', signal?: AbortSignal): Promise<Question[]> {
  return cached(`${PREFIX}list:${sort}`, () => apiFetch<Question[]>(`/questions?sort=${sort}`), { signal });
}

export type QuestionCreate = Partial<Omit<Question, 'id' | 'created_at' | 'updated_at'>>;

export function createQuestion(input: QuestionCreate, signal?: AbortSignal): Promise<Question> {
  return apiFetch<Question>('/questions', { method: 'POST', body: input, signal }).then((created) => {
    invalidate(PREFIX);
    return created;
  });
}

export interface QuestionPatch {
  status?: string;
  category?: string | null;
  volume?: number;
}

export function patchQuestion(id: string, patch: QuestionPatch, signal?: AbortSignal): Promise<Question> {
  return apiFetch<Question>(`/questions/${id}`, { method: 'PATCH', body: patch, signal }).then((updated) => {
    invalidate(PREFIX);
    return updated;
  });
}

export function deleteQuestion(id: string, signal?: AbortSignal): Promise<void> {
  return apiFetch<void>(`/questions/${id}`, { method: 'DELETE', signal }).then(() => {
    invalidate(PREFIX);
  });
}

/** Full row by id (the lean page drops the long text; the undo snapshot needs it). */
export function getQuestion(id: string, signal?: AbortSignal): Promise<Question> {
  return cached(`${PREFIX}get:${id}`, () => apiFetch<Question>(`/questions/${id}`), { signal });
}

/**
 * Page-scoped coverage (Lot B0c): for the given ids, which ones are covered by
 * a published Q/R. Caps at 200 ids — one page is far below that.
 */
export function questionCoverage(ids: string[], signal?: AbortSignal): Promise<QaCoverage[]> {
  if (ids.length === 0) return Promise.resolve([]);
  return apiFetch<QaCoverage[]>(`/questions/coverage?ids=${encodeURIComponent(ids.join(','))}`, { signal });
}

/* ============================================================
   Paged reads (iteration 4).

   `listQuestions` above still returns the whole table and stays until every
   screen has migrated; the functions below are the contract the screens move
   to. Keys embed the serialised query so each (page, filter) has its own
   cache entry, and they all share the `questions:` prefix so a write
   invalidates the paged views too.
   ============================================================ */

/** One lean page (no long text columns). */
export function searchQuestions(
  params: QuestionSearchParams = {},
  signal?: AbortSignal
): Promise<PageResponse<QuestionSummary>> {
  const query = toQuery({ ...params });
  return cached(`${PREFIX}search:${query}`, () => apiFetch<PageResponse<QuestionSummary>>(`/questions/search${query}`), {
    signal,
  });
}

/**
 * One full page. Same filter set as `searchQuestions` but returns the whole
 * `Question` row, for the few screens that render or export long text.
 */
export function searchQuestionsFull(
  params: QuestionSearchParams = {},
  signal?: AbortSignal
): Promise<PageResponse<Question>> {
  const query = toQuery({ ...params, fields: 'full' });
  return cached(`${PREFIX}searchFull:${query}`, () => apiFetch<PageResponse<Question>>(`/questions/search${query}`), {
    signal,
  });
}

/**
 * Page size of the quick-entry suggestion list. Exported so the login warm-up
 * (`prefetch.ts`) asks for the exact same first page and the screen paints
 * from cache instead of waiting on the network.
 */
export const QUICK_ENTRY_PAGE_SIZE = 10;

/**
 * Default search arguments of the quick-entry list (most frequent first, first
 * page). Spread and override with the screen's own state. Kept next to the
 * endpoint so the warm-up and the screen cannot drift apart.
 */
export const QUICK_ENTRY_DEFAULT_PARAMS: QuestionSearchParams = {
  page: 0,
  size: QUICK_ENTRY_PAGE_SIZE,
  sort: 'volume',
  dir: 'desc',
};

/** All dashboard aggregates in one small response. */
export function fetchQuestionStats(signal?: AbortSignal): Promise<QuestionStats> {
  return cached(`${PREFIX}stats`, () => apiFetch<QuestionStats>('/questions/stats'), { signal });
}
