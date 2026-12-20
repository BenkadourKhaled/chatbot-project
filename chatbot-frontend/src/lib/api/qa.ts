/* ============================================================
   Question/Answer pairs API (replaces Supabase `qa_pairs`).

   Reads go through the shared cache (instant navigation); every
   write invalidates it so the UI never shows stale rows.
   ============================================================ */

import { apiFetch } from './client';
import { cached, invalidate } from './cache';
import { toQuery } from './query';
import type { PageResponse, QAPair, QaSearchParams, QaStats, QaSummary } from './types';

const PREFIX = 'qa:';

export function listQaPairs(status?: string, signal?: AbortSignal): Promise<QAPair[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return cached(`${PREFIX}list:${status ?? 'all'}`, () => apiFetch<QAPair[]>(`/qa${query}`), { signal });
}

export function getQaPair(id: string, signal?: AbortSignal): Promise<QAPair> {
  return cached(`${PREFIX}one:${id}`, () => apiFetch<QAPair>(`/qa/${id}`), { signal });
}

export type QaPairInput = Partial<Omit<QAPair, 'id' | 'created_at' | 'updated_at'>>;

export function createQaPair(input: QaPairInput, signal?: AbortSignal): Promise<QAPair> {
  return apiFetch<QAPair>('/qa', { method: 'POST', body: input, signal }).then((created) => {
    invalidate(PREFIX);
    return created;
  });
}

export function updateQaPair(id: string, input: QaPairInput, signal?: AbortSignal): Promise<QAPair> {
  return apiFetch<QAPair>(`/qa/${id}`, { method: 'PUT', body: input, signal }).then((updated) => {
    invalidate(PREFIX);
    return updated;
  });
}

/* ============================================================
   Paged reads (iteration 4) — see the note in questions.ts.
   ============================================================ */

/** One lean page (long `official_answer` / `legal_reference` dropped). */
export function searchQa(params: QaSearchParams = {}, signal?: AbortSignal): Promise<PageResponse<QaSummary>> {
  const query = toQuery({ ...params });
  return cached(`${PREFIX}search:${query}`, () => apiFetch<PageResponse<QaSummary>>(`/qa/search${query}`), { signal });
}

/** One full page, for the screens that need the answer body or the links. */
export function searchQaFull(params: QaSearchParams = {}, signal?: AbortSignal): Promise<PageResponse<QAPair>> {
  const query = toQuery({ ...params, fields: 'full' });
  return cached(`${PREFIX}searchFull:${query}`, () => apiFetch<PageResponse<QAPair>>(`/qa/search${query}`), { signal });
}

/** Published count, last update and per-category breakdown (one small response). */
export function fetchQaStats(signal?: AbortSignal): Promise<QaStats> {
  return cached(`${PREFIX}stats`, () => apiFetch<QaStats>('/qa/stats'), { signal });
}
