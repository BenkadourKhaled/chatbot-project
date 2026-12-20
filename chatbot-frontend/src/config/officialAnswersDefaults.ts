/* ============================================================
   Defaults for the "Réponses officielles" configuration.

   Deliberately kept OUT of `schema.ts`: that module imports Zod, and the
   portal must not pay Zod's weight (~27 kB gzip) on the first paint, because
   `defaults.ts` needs these values synchronously at startup.

   No imports here — this file must stay dependency-free.
   ============================================================ */

export interface ReportReasonValue {
  id: string;
  labelFr: string;
  labelAr: string;
}

export interface TableColumnValue {
  id: string;
  labelFr: string;
  labelAr: string;
  visible: boolean;
  order: number;
  width?: number;
  sortable: boolean;
}

export const defaultReportReasons: ReportReasonValue[] = [
  { id: 'incorrect', labelFr: 'Réponse incorrecte ou incomplète', labelAr: 'إجابة خاطئة أو ناقصة' },
  { id: 'outdated', labelFr: 'Réponse obsolète', labelAr: 'إجابة قديمة' },
  { id: 'wrong-link', labelFr: 'Lien ou référence invalide', labelAr: 'رابط أو مرجع غير صالح' },
  { id: 'unclear', labelFr: 'Formulation peu claire', labelAr: 'صياغة غير واضحة' },
  { id: 'other', labelFr: 'Autre', labelAr: 'أخرى' },
];

/** Default table columns for the published Q/R table view. */
export const defaultAnswerColumns: TableColumnValue[] = [
  { id: 'question', labelFr: 'Question', labelAr: 'السؤال', visible: true, order: 0, width: 320, sortable: true },
  { id: 'category', labelFr: 'Catégorie', labelAr: 'الفئة', visible: true, order: 1, width: 140, sortable: true },
  { id: 'variants', labelFr: 'Variantes', labelAr: 'الأنماط', visible: false, order: 2, width: 220, sortable: false },
  { id: 'publishedAt', labelFr: 'Publiée le', labelAr: 'تاريخ النشر', visible: true, order: 3, width: 130, sortable: true },
];