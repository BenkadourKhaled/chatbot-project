import { z } from 'zod';
import { defaultAnswerColumns, defaultReportReasons } from './officialAnswersDefaults';

/* ============================================================
   UI Configuration Schema
   Drives labels, form fields, table columns, filters, shortcuts.

   NOTE: this module imports Zod (~27 kB gzip). It must only ever be reached
   through a dynamic `import()` — never from the startup path — so that Zod
   stays off the critical path of the first paint. See `ConfigProvider.tsx`.

   Changing this schema's shape also means bumping `CONFIG_VERSION` in
   `ConfigProvider.tsx`, so configs saved by an older version are validated
   again instead of being trusted blindly.
   ============================================================ */

export const fieldSchema = z.object({
  id: z.string(),
  type: z.enum(['text', 'textarea', 'select', 'multiselect', 'number', 'date']),
  labelFr: z.string(),
  labelAr: z.string(),
  required: z.boolean().default(false),
  visible: z.boolean().default(true),
  order: z.number(),
  helpFr: z.string().optional(),
  helpAr: z.string().optional(),
  placeholderFr: z.string().optional(),
  placeholderAr: z.string().optional(),
  options: z.array(z.object({ value: z.string(), labelFr: z.string(), labelAr: z.string() })).optional(),
});

export const categorySchema = z.object({
  id: z.string(),
  labelFr: z.string(),
  labelAr: z.string(),
  color: z.enum(['primary', 'secondary', 'accent', 'success', 'warning', 'error', 'neutral']),
  icon: z.string().default('Tag'),
  subDirection: z.string().optional(),
  active: z.boolean().default(true),
  parentId: z.string().optional(),
});

export const statusSchema = z.object({
  id: z.string(),
  labelFr: z.string(),
  labelAr: z.string(),
  color: z.enum(['primary', 'secondary', 'accent', 'success', 'warning', 'error', 'neutral']),
  order: z.number(),
  transitions: z.array(z.string()).default([]),
});

export const dlpRuleSchema = z.object({
  id: z.string(),
  labelFr: z.string(),
  labelAr: z.string(),
  pattern: z.string(),
  action: z.enum(['warn', 'block']).default('warn'),
  active: z.boolean().default(true),
});

export const shortcutSchema = z.object({
  id: z.string(),
  labelFr: z.string(),
  labelAr: z.string(),
  keys: z.string(),
  action: z.string(),
});

export const widgetSchema = z.object({
  id: z.string(),
  type: z.enum(['top-questions', 'uncovered', 'trends', 'by-wilaya', 'by-agency', 'coverage-by-category', 'kpi-summary', 'published-qa', 'funnel']),
  labelFr: z.string(),
  labelAr: z.string(),
  enabled: z.boolean().default(true),
  order: z.number(),
});

/* ---- Official answers (published Q/R) configuration ---- */

export const reportReasonSchema = z.object({
  id: z.string(),
  labelFr: z.string(),
  labelAr: z.string(),
});

export const tableColumnSchema = z.object({
  id: z.string(),
  labelFr: z.string(),
  labelAr: z.string(),
  visible: z.boolean().default(true),
  order: z.number(),
  width: z.number().optional(),
  sortable: z.boolean().default(true),
});

export const publishedAnswersSchema = z.object({
  defaultView: z.enum(['cards', 'table']).default('cards'),
  /** Excerpt length (characters) shown on cards. */
  excerptLength: z.number().default(180),
  pageSize: z.number().default(20),
  /** Minimum query length before searching (spec 3.2). */
  minQueryLength: z.number().default(2),
  filters: z
    .object({
      categories: z.boolean().default(true),
      subDirection: z.boolean().default(true),
      language: z.boolean().default(true),
      period: z.boolean().default(true),
      tags: z.boolean().default(false),
    })
    .default({ categories: true, subDirection: true, language: true, period: true, tags: false }),
  detailFields: z
    .object({
      variants: z.boolean().default(true),
      legalReference: z.boolean().default(true),
      teleservice: z.boolean().default(true),
      dates: z.boolean().default(true),
      department: z.boolean().default(true),
    })
    .default({ variants: true, legalReference: true, teleservice: true, dates: true, department: true }),
  columns: z.array(tableColumnSchema).default(defaultAnswerColumns),
  reportReasons: z.array(reportReasonSchema).default(defaultReportReasons),
});

export const labelSuggestionSchema = z.object({
  id: z.string(),
  labelFr: z.string(),
  labelAr: z.string(),
  category: z.string().optional(),
  active: z.boolean().default(true),
});

export const savedViewSchema = z.object({
  id: z.string(),
  name: z.string(),
  filters: z.record(z.string(), z.string()),
  columns: z.array(z.string()),
  sortBy: z.string().optional(),
  sortDir: z.enum(['asc', 'desc']).default('desc'),
});

export const uiConfigSchema = z.object({
  app: z.object({
    nameFr: z.string().default('CNAS — Portail Agent & Guichet'),
    nameAr: z.string().default('CNAS - بوابة الموظف والمكتب'),
    defaultLang: z.enum(['fr', 'ar']).default('fr'),
    defaultDensity: z.enum(['compact', 'comfortable', 'tablet']).default('comfortable'),
  }),
  categories: z.array(categorySchema),
  statuses: z.array(statusSchema),
  dlpRules: z.array(dlpRuleSchema),
  shortcuts: z.array(shortcutSchema),
  widgets: z.array(widgetSchema),
  tableColumns: z.array(tableColumnSchema),
  quickEntryFields: z.array(fieldSchema),
  conversionFields: z.array(fieldSchema),
  labelSuggestions: z.array(labelSuggestionSchema).default([]),
  savedViews: z.array(savedViewSchema),
  publishedAnswers: publishedAnswersSchema.default({
    defaultView: 'cards',
    excerptLength: 180,
    pageSize: 20,
    minQueryLength: 2,
    filters: { categories: true, subDirection: true, language: true, period: true, tags: false },
    detailFields: { variants: true, legalReference: true, teleservice: true, dates: true, department: true },
    columns: defaultAnswerColumns,
    reportReasons: defaultReportReasons,
  }),
  thresholds: z.object({
    similarityThreshold: z.number().default(0.85),
    plusOneLimit: z.number().default(50),
    undoCountdownSeconds: z.number().default(10),
    retentionDays: z.number().default(365),
  }),
  theme: z.object({
    primaryColor: z.string().default('#1565A8'),
    secondaryColor: z.string().default('#1E3A8A'),
    accentColor: z.string().default('#D97706'),
    density: z.enum(['compact', 'comfortable', 'tablet']).default('comfortable'),
    fontSize: z.enum(['sm', 'base', 'lg']).default('base'),
  }),
});

export type Field = z.infer<typeof fieldSchema>;
export type Category = z.infer<typeof categorySchema>;
export type Status = z.infer<typeof statusSchema>;
export type DlpRule = z.infer<typeof dlpRuleSchema>;
export type Shortcut = z.infer<typeof shortcutSchema>;
export type Widget = z.infer<typeof widgetSchema>;
export type TableColumn = z.infer<typeof tableColumnSchema>;
export type LabelSuggestion = z.infer<typeof labelSuggestionSchema>;
export type SavedView = z.infer<typeof savedViewSchema>;
export type ReportReason = z.infer<typeof reportReasonSchema>;
export type PublishedAnswersConfig = z.infer<typeof publishedAnswersSchema>;
export type UIConfig = z.infer<typeof uiConfigSchema>;
