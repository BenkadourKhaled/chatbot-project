/* ============================================================
   Mock endpoint payloads (dev / measurement only).

   These functions reproduce, server-side, exactly what each endpoint returns:
   the two legacy unpaged lists (still used by the app until the screens are
   migrated) and the paged/filtered/projected contract that replaces them.

   Shared by:
     - `src/mocks/handlers.ts` (MSW dev harness),
     - `scripts/measure-payload.mjs` (payload size measurement).

   Keeping them in one place means the measured bytes ARE the served bytes.
   ============================================================ */

import { getQaPairs, getQuestions, getReports } from './dataset';
import type { ApiReport } from '@/lib/api/reports';
import type {
  CategoryCoverage,
  DailyCount,
  LabelVolume,
  PageResponse,
  QaCoverage,
  QaSearchParams,
  QaStats,
  QaSummary,
  QAPair,
  Question,
  QuestionSearchParams,
  QuestionSort,
  QuestionStats,
  QuestionSummary,
  SortDirection,
} from '@/lib/api/types';

export const PAGE_DEFAULT = 50;
export const PAGE_MAX = 200;
const DAY_MS = 24 * 3600 * 1000;

/* ---------- legacy unpaged contract ---------- */

function byVolumeDesc(a: Question, b: Question): number {
  return b.volume - a.volume || a.id.localeCompare(b.id);
}

function byCreatedDesc(a: { created_at: string }, b: { created_at: string }): number {
  return b.created_at.localeCompare(a.created_at);
}

export function questionsList(sort: QuestionSort): Question[] {
  const rows = [...getQuestions()];
  rows.sort(sort === 'created' ? byCreatedDesc : byVolumeDesc);
  return rows;
}

export function qaList(status?: string): QAPair[] {
  const rows = status ? getQaPairs().filter((r) => r.status === status) : [...getQaPairs()];
  rows.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  return rows;
}

export function reportsList(qaId?: string): ApiReport[] {
  const rows = qaId ? getReports().filter((r) => r.qa_id === qaId) : [...getReports()];
  rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
  return rows;
}

/* ---------- paged contract ---------- */

function paginate<T>(rows: T[], page?: number, size?: number): PageResponse<T> {
  const p = Math.max(0, Math.floor(page ?? 0) || 0);
  const s = Math.min(PAGE_MAX, Math.max(1, Math.floor(size ?? PAGE_DEFAULT) || PAGE_DEFAULT));
  const start = p * s;
  return { items: rows.slice(start, start + s), total: rows.length, page: p, size: s };
}

function toSummary(q: Question): QuestionSummary {
  return {
    id: q.id,
    label: q.label,
    category: q.category,
    volume: q.volume,
    status: q.status,
    has_arabic: Boolean(q.formulation_ar || q.formulation_darija),
    created_at: q.created_at,
    updated_at: q.updated_at,
  };
}

function toQaSummary(q: QAPair): QaSummary {
  return {
    id: q.id,
    ref_question_fr: q.ref_question_fr,
    ref_question_ar: q.ref_question_ar,
    variants: q.variants,
    category: q.category,
    status: q.status,
    created_at: q.created_at,
    updated_at: q.updated_at,
  };
}

function matchesText(q: Question, needle: string): boolean {
  return (
    q.label.toLowerCase().includes(needle) ||
    (q.formulation_ar ?? '').toLowerCase().includes(needle) ||
    (q.formulation_darija ?? '').toLowerCase().includes(needle)
  );
}

/** Labels appearing more than once (case-insensitive), for the quality tab. */
function duplicateLabels(rows: Question[]): Set<string> {
  const seen = new Map<string, number>();
  for (const q of rows) {
    const key = q.label.trim().toLowerCase();
    seen.set(key, (seen.get(key) ?? 0) + 1);
  }
  const dupes = new Set<string>();
  for (const [key, count] of seen) {
    if (count > 1) dupes.add(key);
  }
  return dupes;
}

function filterQuestions(params: QuestionSearchParams): Question[] {
  const needle = params.q?.trim().toLowerCase() ?? '';
  let rows = getQuestions();

  if (params.status) rows = rows.filter((q) => q.status === params.status);
  if (params.category) rows = rows.filter((q) => q.category === params.category);
  if (params.createdFrom) rows = rows.filter((q) => q.created_at >= params.createdFrom!);
  if (params.createdTo) rows = rows.filter((q) => q.created_at <= params.createdTo!);
  if (params.volumeFrom !== undefined) rows = rows.filter((q) => q.volume >= params.volumeFrom!);
  if (needle) rows = rows.filter((q) => matchesText(q, needle));
  // `mine` scopes by the caller's JWT identity on the real back end; the dev
  // harness owns every mocked row, so there is nothing to filter here.

  switch (params.issue) {
    case 'no-category':
      rows = rows.filter((q) => !q.category);
      break;
    case 'no-arabic':
      rows = rows.filter((q) => !q.formulation_ar && !q.formulation_darija);
      break;
    case 'to-review':
      rows = rows.filter((q) => q.status === 'NEW' && q.volume >= 5);
      break;
    case 'duplicates': {
      const dupes = duplicateLabels(rows);
      rows = rows.filter((q) => dupes.has(q.label.trim().toLowerCase()));
      break;
    }
    case undefined:
      break;
  }

  return rows;
}

function sortQuestions(rows: Question[], sort: QuestionSort, dir: SortDirection): Question[] {
  const sign = dir === 'asc' ? 1 : -1;
  const sorted = [...rows];
  sorted.sort((a, b) => {
    const primary =
      sort === 'created'
        ? a.created_at.localeCompare(b.created_at)
        : sort === 'label'
        ? a.label.localeCompare(b.label)
        : a.volume - b.volume;
    return sign * primary || a.id.localeCompare(b.id);
  });
  return sorted;
}

/**
 * Page-scoped coverage of the dev dataset: first published Q/R that lists a
 * given question id among its sources (mirrors the backend self-query).
 */
export function questionCoverage(ids: string[]): QaCoverage[] {
  const wanted = new Set(ids);
  const picked = new Map<string, string>();
  for (const qa of getQaPairs()) {
    if (qa.status !== 'published') continue;
    for (const sid of qa.source_question_ids ?? []) {
      if (wanted.has(sid) && !picked.has(sid)) picked.set(sid, qa.id);
    }
  }
  return [...picked].map(([question_id, qa_id]) => ({ question_id, qa_id }));
}

export function searchQuestions(params: QuestionSearchParams): PageResponse<QuestionSummary> {
  const rows = sortQuestions(filterQuestions(params), params.sort ?? 'volume', params.dir ?? 'desc');
  const paged = paginate(rows, params.page, params.size);
  return { ...paged, items: paged.items.map(toSummary) };
}

/** Same query, full rows: used where a screen needs the long text (export). */
export function searchQuestionsFull(params: QuestionSearchParams): PageResponse<Question> {
  const rows = sortQuestions(filterQuestions(params), params.sort ?? 'volume', params.dir ?? 'desc');
  return paginate(rows, params.page, params.size);
}

function matchesQaText(q: QAPair, needle: string): boolean {
  if (q.ref_question_fr.toLowerCase().includes(needle)) return true;
  if ((q.ref_question_ar ?? '').toLowerCase().includes(needle)) return true;
  return q.variants.some((v) => v.toLowerCase().includes(needle));
}

/** Mirrors the backend spec: status, category (one id or a CSV), Arabic, from-date. */
function filterQaRows(params: QaSearchParams): QAPair[] {
  const needle = params.q?.trim().toLowerCase() ?? '';
  let rows = [...getQaPairs()];

  if (params.status) rows = rows.filter((q) => q.status === params.status);
  if (params.category) {
    const ids = params.category.split(',').map((s) => s.trim()).filter(Boolean);
    rows = rows.filter((q) => (q.category ? ids.includes(q.category) : false));
  }
  if (params.lang === 'ar') rows = rows.filter((q) => (q.ref_question_ar ?? '').trim() !== '');
  if (params.publishedFrom) {
    const from = new Date(params.publishedFrom).getTime();
    rows = rows.filter((q) => new Date(q.created_at).getTime() >= from);
  }
  if (needle) rows = rows.filter((q) => matchesQaText(q, needle));
  return rows;
}

function sortQaRows(rows: QAPair[], params: QaSearchParams): QAPair[] {
  const sign = (params.dir ?? 'desc') === 'asc' ? 1 : -1;
  const sorted = [...rows];
  if (params.sort === 'alpha') {
    sorted.sort(
      (a, b) => sign * a.ref_question_fr.localeCompare(b.ref_question_fr) || a.id.localeCompare(b.id)
    );
  } else {
    sorted.sort(
      (a, b) => sign * a.updated_at.localeCompare(b.updated_at) || a.id.localeCompare(b.id)
    );
  }
  return sorted;
}

export function searchQa(params: QaSearchParams): PageResponse<QaSummary> {
  const rows = sortQaRows(filterQaRows(params), params);
  const paged = paginate(rows, params.page, params.size);
  return { ...paged, items: paged.items.map(toQaSummary) };
}

export function searchQaFull(params: QaSearchParams): PageResponse<QAPair> {
  return paginate(sortQaRows(filterQaRows(params), params), params.page, params.size);
}

export function qaStats(): QaStats {
  const published = getQaPairs().filter((q) => q.status === 'published');
  const counts = new Map<string, number>();
  let lastUpdated: string | null = null;
  for (const q of published) {
    if (q.category) counts.set(q.category, (counts.get(q.category) ?? 0) + 1);
    if (!lastUpdated || q.updated_at > lastUpdated) lastUpdated = q.updated_at;
  }
  return {
    total_published: published.length,
    last_updated_at: lastUpdated,
    by_category: [...counts.entries()]
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count || a.category.localeCompare(b.category)),
  };
}

/* ---------- aggregates ---------- */

const STATUS_ORDER = ['NEW', 'IN_REVIEW', 'CONVERTED', 'PUBLISHED', 'IGNORED'] as const;
const CATEGORY_ORDER = [
  'carte-chifa',
  'affiliation',
  'remboursement',
  'maternite',
  'indemnites',
  'at-mp',
  'employeurs',
  'services-en-ligne',
  'reclamations',
  'infos-generales',
] as const;

function groupVolume(pairs: Array<[string, number]>, limit: number): LabelVolume[] {
  const totals = new Map<string, number>();
  for (const [label, volume] of pairs) totals.set(label, (totals.get(label) ?? 0) + volume);
  return [...totals.entries()]
    .map(([label, volume]) => ({ label, volume }))
    .sort((a, b) => b.volume - a.volume || a.label.localeCompare(b.label))
    .slice(0, limit);
}

export function questionStats(): QuestionStats {
  const questions = getQuestions();
  const qaPairs = getQaPairs();
  const now = Date.now();

  let totalVolume = 0;
  let newQuestions = 0;
  const statusAgg = new Map<string, { count: number; volume: number }>();
  const categoryQuestions = new Map<string, { questions: number; volume: number }>();
  const categoryPublished = new Map<string, number>();
  const wilayaPairs: Array<[string, number]> = [];
  const agencyPairs: Array<[string, number]> = [];
  const dailyAgg = new Map<string, number>();

  for (const q of questions) {
    totalVolume += q.volume;
    if (q.status === 'NEW') newQuestions++;
    const status = statusAgg.get(q.status) ?? { count: 0, volume: 0 };
    status.count += 1;
    status.volume += q.volume;
    statusAgg.set(q.status, status);
    const key = q.category ?? '';
    const cat = categoryQuestions.get(key) ?? { questions: 0, volume: 0 };
    cat.questions += 1;
    cat.volume += q.volume;
    categoryQuestions.set(key, cat);
    wilayaPairs.push([q.wilaya, q.volume]);
    agencyPairs.push([q.agency, q.volume]);
    const day = q.created_at.slice(0, 10);
    dailyAgg.set(day, (dailyAgg.get(day) ?? 0) + 1);
  }

  let publishedQa = 0;
  let publishedLast30 = 0;
  const published: QAPair[] = [];
  for (const q of qaPairs) {
    if (q.status !== 'published') continue;
    publishedQa += 1;
    published.push(q);
    if (now - Date.parse(q.created_at) <= 30 * DAY_MS) publishedLast30 += 1;
    categoryPublished.set(q.category ?? '', (categoryPublished.get(q.category ?? '') ?? 0) + 1);
  }

  const byStatus = STATUS_ORDER.map((status) => {
    const agg = statusAgg.get(status) ?? { count: 0, volume: 0 };
    return { status, count: agg.count, volume: agg.volume };
  });

  const byCategory: CategoryCoverage[] = CATEGORY_ORDER.map((category) => {
    const agg = categoryQuestions.get(category) ?? { questions: 0, volume: 0 };
    return {
      category,
      questions: agg.questions,
      volume: agg.volume,
      published: categoryPublished.get(category) ?? 0,
    };
  });

  const daily: DailyCount[] = [];
  for (let i = 6; i >= 0; i--) {
    const day = new Date(now - i * DAY_MS).toISOString().slice(0, 10);
    daily.push({ day, count: dailyAgg.get(day) ?? 0 });
  }

  published.sort((a, b) => b.updated_at.localeCompare(a.updated_at));

  return {
    total_questions: questions.length,
    total_volume: totalVolume,
    new_questions: newQuestions,
    published_qa: publishedQa,
    published_last_30_days: publishedLast30,
    by_status: byStatus,
    by_category: byCategory,
    by_wilaya: groupVolume(wilayaPairs, 6),
    by_agency: groupVolume(agencyPairs, 6),
    daily,
    top_questions: sortQuestions(questions, 'volume', 'desc').slice(0, 8).map(toSummary),
    uncovered: sortQuestions(
      questions.filter((q) => q.status === 'NEW' || q.status === 'IN_REVIEW'),
      'volume',
      'desc'
    )
      .slice(0, 6)
      .map(toSummary),
    recent_published: published.slice(0, 5).map(toQaSummary),
  };
}
