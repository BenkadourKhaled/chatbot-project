/* ============================================================
   API domain types.

   These mirror the Spring Boot REST contract exactly (snake_case),
   which itself mirrors the previous Supabase schema, so no UI code
   needs to change when swapping the data source.
   ============================================================ */

export type Question = {
  id: string;
  label: string;
  category: string | null;
  formulation_fr: string | null;
  formulation_ar: string | null;
  formulation_darija: string | null;
  guichet_response: string | null;
  volume: number;
  status: string;
  agent_name: string;
  wilaya: string;
  agency: string;
  created_at: string;
  updated_at: string;
};

export type QAPair = {
  id: string;
  ref_question_fr: string;
  ref_question_ar: string | null;
  variants: string[];
  official_answer: string | null;
  legal_reference: string | null;
  teleservice_link: string | null;
  category: string | null;
  status: string;
  source_question_ids: string[];
  created_at: string;
  updated_at: string;
};

/* ============================================================
   Paged read contract.

   The list screens used to download whole tables (50 000 rows is the target
   volume). These types describe the paged/filtered endpoints that replace
   that, plus the lean "summary" projections that keep large tables cheap.

   Envelope: `{ items, total, page, size }` — `total` is the count BEFORE
   paging, so the UI can render a pager without holding every row.
   ============================================================ */

export interface PageResponse<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

/** Lean question row: no long text columns, only what a list cell renders. */
export interface QuestionSummary {
  id: string;
  label: string;
  category: string | null;
  volume: number;
  status: string;
  /** True when `formulation_ar` or `formulation_darija` is non-empty. */
  has_arabic: boolean;
  created_at: string;
  updated_at: string;
}

/** Lean Q/R row: searchable text kept, long answer body dropped. */
export interface QaSummary {
  id: string;
  ref_question_fr: string;
  ref_question_ar: string | null;
  variants: string[];
  category: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export type QuestionSort = 'volume' | 'created' | 'label';
export type SortDirection = 'asc' | 'desc';
export type QuestionIssue = 'no-category' | 'no-arabic' | 'to-review' | 'duplicates';

export interface QuestionSearchParams {
  page?: number;
  size?: number;
  sort?: QuestionSort;
  dir?: SortDirection;
  /** Case-insensitive substring over label + AR/darija formulations. */
  q?: string;
  status?: string;
  category?: string;
  /** Inclusive lower bound on `created_at` (ISO instant or `YYYY-MM-DD`). */
  createdFrom?: string;
  /** Inclusive upper bound on `created_at`. */
  createdTo?: string;
  issue?: QuestionIssue;
  /** Scopes to the caller's own rows (JWT identity on the back end; the MSW
   * dev harness is a single-owner dataset, so it filters nothing). */
  mine?: boolean;
  /** Inclusive lower bound on `volume` (the reuse counter of "mes saisies"). */
  volumeFrom?: number;
}

export interface QaSearchParams {
  page?: number;
  size?: number;
  /** Case-insensitive substring over reference question + variants. */
  q?: string;
  status?: string;
  /** One category id, or several comma-separated (the front maps a sub-direction to a set). */
  category?: string;
  dir?: SortDirection;
  /** `ar` keeps only the rows that carry an Arabic formulation. */
  lang?: string;
  /** Inclusive lower bound on `created_at` (the publication-date proxy). */
  publishedFrom?: string;
  /** `recent` (default, `updated_at`) or `alpha` (`ref_question_fr`). */
  sort?: QaSort;
}

export type QaSort = 'recent' | 'alpha';

export interface QaCategoryCount {
  category: string | null;
  count: number;
}

/** Published-Q/R counters behind the official-answers header and sidebar. */
export interface QaStats {
  total_published: number;
  last_updated_at: string | null;
  by_category: QaCategoryCount[];
}

/** One row of `GET /questions/coverage`: which questions sit behind a published Q/R. */
export interface QaCoverage {
  question_id: string;
  qa_id: string;
}

export interface StatusCount {
  status: string;
  count: number;
  volume: number;
}

export interface CategoryCoverage {
  category: string | null;
  questions: number;
  volume: number;
  published: number;
}

export interface LabelVolume {
  label: string;
  volume: number;
}

export interface DailyCount {
  day: string;
  count: number;
}

/** Everything the dashboard widgets need, in one small response. */
export interface QuestionStats {
  total_questions: number;
  total_volume: number;
  new_questions: number;
  published_qa: number;
  published_last_30_days: number;
  by_status: StatusCount[];
  by_category: CategoryCoverage[];
  by_wilaya: LabelVolume[];
  by_agency: LabelVolume[];
  daily: DailyCount[];
  top_questions: QuestionSummary[];
  uncovered: QuestionSummary[];
  recent_published: QaSummary[];
}

/* ============================================================
   Chatbot contract (`POST /api/v1/chat/answer`).

   The backend records are camelCase. Every answer is extractive by
   default and must carry its citations: published Q/R sources first,
   then approved PDF excerpts. `NO_ANSWER` is an explicit refusal,
   never a generated guess.
   ============================================================ */

export type ChatLanguage = 'fr' | 'ar' | 'auto';

/** `OFFICIAL_QA`, `EXTRACTIVE`, `LLM` or `NO_ANSWER` (kept open for forward compatibility). */
export type ChatAnswerMode = string;

export interface ChatSource {
  /** `QA` for a published official answer, `PDF` for an approved knowledge-base chunk. */
  type: string;
  id: string;
  title: string | null;
  snippet: string | null;
  page: number | null;
  fileName: string | null;
  ocr: boolean;
  score: number;
  legalReference: string | null;
  teleserviceLink: string | null;
}

export interface ChatOfficialAnswer {
  qaId: string;
  refQuestionFr: string | null;
  refQuestionAr: string | null;
  officialAnswer: string | null;
  officialAnswerAr: string | null;
  legalReference: string | null;
  teleserviceLink: string | null;
  category: string | null;
}

export interface ChatAnswer {
  answer: string;
  answerMode: ChatAnswerMode;
  detectedLang: 'fr' | 'ar' | string;
  sources: ChatSource[];
  officialAnswers: ChatOfficialAnswer[];
  followUpQuestions: string[];
  disclaimer: string;
  latencyMs: number;
}
