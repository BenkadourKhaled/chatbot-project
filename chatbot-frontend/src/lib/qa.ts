/* ============================================================
   CNAS — Official answers (published Q/R) data access + mapping.

   The brief specifies a `QaPublished` contract served by
   GET /api/qa[...]. This project has no HTTP layer; it reads
   Supabase directly. `QaPublished` is the shared, UI-facing type and
   these functions are the single access point.

   Only rows with status = 'published' are ever returned.
   ============================================================ */
import { listQaPairs, getQaPair, searchQaFull, fetchQaStats } from './api/qa';
import { ApiError } from './api/client';
import type { PageResponse, QAPair, QaSearchParams, QaStats } from './api/types';
import { normalizeText } from './text';

export type QaPublished = {
  id: string;
  questionFr: string;
  questionAr: string | null;
  /** Official answer. The schema has a single answer column. */
  answerFr: string;
  /** No AR answer column exists yet; reserved for a future migration. */
  answerAr: string | null;
  variants: string[];
  legalReference: string | null;
  teleserviceUrl: string | null;
  categoryId: string | null;
  sourceQuestionIds: string[];
  createdAt: string;
  updatedAt: string;
  /** Publication date proxy (creation of the published row). */
  publishedAt: string;
};

/** DB status of published Q/R is the lowercase literal 'published'. */
export const PUBLISHED_STATUS = 'published';

export function mapQaRow(row: QAPair): QaPublished {
  return {
    id: row.id,
    questionFr: row.ref_question_fr,
    questionAr: row.ref_question_ar,
    answerFr: row.official_answer ?? '',
    answerAr: null,
    variants: Array.isArray(row.variants) ? row.variants : [],
    legalReference: row.legal_reference,
    teleserviceUrl: row.teleservice_link,
    categoryId: row.category,
    sourceQuestionIds: Array.isArray(row.source_question_ids) ? row.source_question_ids : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.created_at,
  };
}

export async function fetchPublishedQa(): Promise<QaPublished[]> {
  const rows = await listQaPairs(PUBLISHED_STATUS);
  return rows.map(mapQaRow);
}

/**
 * One filtered/sorted page of published answers, served by the paged contract.
 * This is what the official-answers screen browses: only the page crosses the
 * wire instead of the whole table.
 */
export async function searchPublishedQa(
  params: QaSearchParams,
  signal?: AbortSignal
): Promise<PageResponse<QaPublished>> {
  const page = await searchQaFull({ ...params, status: PUBLISHED_STATUS }, signal);
  return { ...page, items: page.items.map(mapQaRow) };
}

/** Published count, last update and per-category breakdown (sidebar counts). */
export function fetchPublishedQaStats(signal?: AbortSignal): Promise<QaStats> {
  return fetchQaStats(signal);
}

export async function fetchPublishedQaById(id: string): Promise<QaPublished | null> {
  try {
    const row = await getQaPair(id);
    return row.status === PUBLISHED_STATUS ? mapQaRow(row) : null;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** Map of question id -> published Q/R that covers it. */
export type QaCoverageIndex = Map<string, QaPublished>;

export function buildCoverageIndex(list: QaPublished[]): QaCoverageIndex {
  const map: QaCoverageIndex = new Map();
  for (const qa of list) {
    for (const sourceId of qa.sourceQuestionIds) {
      if (!map.has(sourceId)) map.set(sourceId, qa);
    }
  }
  return map;
}

/** Index entry tying a published Q/R to all comparable label keys. */
export type QaLabelIndexEntry = {
  qa: QaPublished;
  sourceIds: Set<string>;
  keys: Set<string>;
};

export function buildLabelIndex(list: QaPublished[]): QaLabelIndexEntry[] {
  return list.map((qa) => {
    const keys = new Set<string>();
    for (const raw of [qa.questionFr, qa.questionAr ?? '', ...qa.variants]) {
      const n = normalizeText(raw);
      if (n) keys.add(n);
    }
    return {
      qa,
      sourceIds: new Set(qa.sourceQuestionIds),
      keys,
    };
  });
}

/** Find the published Q/R matching a collected question, if any. */
export function findQaForQuestion(
  index: QaLabelIndexEntry[],
  question: { id: string; label: string; formulation_ar?: string | null }
): QaPublished | null {
  for (const entry of index) {
    if (entry.sourceIds.has(question.id)) return entry.qa;
  }
  const candidates = [normalizeText(question.label), normalizeText(question.formulation_ar ?? '')].filter(
    Boolean
  );
  for (const entry of index) {
    for (const c of candidates) {
      if (entry.keys.has(c)) return entry.qa;
    }
  }
  return null;
}
