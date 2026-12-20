/* ============================================================
   Deterministic synthetic corpus (development / measurement only).

   Why: the real portal carries a handful of rows, so every read-path decision
   is invisible. This builds a realistic corpus — 50 000 questions, 2 000 Q/R,
   500 reports spread over 12 months — at the volume the performance brief
   targets, so the data layer can be measured instead of guessed.

   - Deterministic: a seeded PRNG (mulberry32) yields the same rows on every
     run, so before/after measurements are comparable.
   - Never shipped: imported only by `src/mocks/` (MSW, dev only) and by
     `scripts/measure-payload.mjs`.
   - No personal data: agent labels are opaque codes; no assuré number, name
     or medical situation is generated.
   ============================================================ */

import type { QAPair, Question } from '@/lib/api/types';
import type { ApiReport } from '@/lib/api/reports';

export const QUESTION_COUNT = 50_000;
export const QA_COUNT = 2_000;
export const REPORT_COUNT = 500;

/* ---------- deterministic PRNG ---------- */

type Rng = () => number;

function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function int(rng: Rng, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1));
}

function pick<T>(rng: Rng, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length)] as T;
}

function chance(rng: Rng, probability: number): boolean {
  return rng() < probability;
}

const HEX = '0123456789abcdef';

function uuid(rng: Rng): string {
  let out = '';
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += '-';
    else if (i === 14) out += '4';
    else if (i === 19) out += HEX[int(rng, 8, 11)];
    else out += HEX[int(rng, 0, 15)];
  }
  return out;
}

/* ---------- vocabulary (institutional, not personal) ---------- */

const CATEGORY_IDS = [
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

const CATEGORY_NOUNS: Record<string, { fr: string; ar: string; darija: string }> = {
  'carte-chifa': { fr: 'carte Chifa', ar: 'بطاقة الشفاء', darija: 'كارط الشفاء' },
  affiliation: { fr: 'affiliation', ar: 'الانتساب', darija: 'الانتساب' },
  remboursement: { fr: 'remboursement des soins', ar: 'تعويض العلاج', darija: 'تعويض الدوا' },
  maternite: { fr: 'congé de maternité', ar: 'عطلة الأمومة', darija: 'عطلة الولادة' },
  indemnites: { fr: 'indemnités journalières', ar: 'التعويضات اليومية', darija: 'التعويض اليومي' },
  'at-mp': { fr: 'accident de travail', ar: 'حادث العمل', darija: 'حادث الخدمة' },
  employeurs: { fr: 'déclaration annuelle employeur', ar: 'التصريح السنوي لرب العمل', darija: 'التصريح السنوي' },
  'services-en-ligne': { fr: 'compte téléservice', ar: 'حساب الخدمات عبر الإنترنت', darija: 'كونط الأنترنت' },
  reclamations: { fr: 'recours', ar: 'الطعن', darija: 'الطعن' },
  'infos-generales': { fr: 'dossier administratif', ar: 'الملف الإداري', darija: 'الملف' },
};

const FR_TEMPLATES: ReadonlyArray<(noun: string) => string> = [
  (n) => `Comment obtenir mon ${n} ?`,
  (n) => `Quelles pièces fournir pour mon ${n} ?`,
  (n) => `Quel est le délai de traitement de mon ${n} ?`,
  (n) => `Où déposer mon dossier de ${n} ?`,
  (n) => `Mon dossier de ${n} a été rejeté, que faire ?`,
  (n) => `Comment suivre l'avancement de mon ${n} ?`,
  (n) => `${n} : quelle est la procédure exacte ?`,
  (n) => `Faut-il un rendez-vous pour le ${n} ?`,
];

const AR_TEMPLATES: ReadonlyArray<(noun: string) => string> = [
  (n) => `كيف أحصل على ${n}؟`,
  (n) => `ما هي الوثائق المطلوبة لـ${n}؟`,
  (n) => `ما هي مدة معالجة ${n}؟`,
  (n) => `أين أودع ملف ${n}؟`,
  (n) => `تم رفض ملف ${n}، ماذا أفعل؟`,
  (n) => `كيف أتابع ${n}؟`,
];

const DARIJA_TEMPLATES: ReadonlyArray<(noun: string) => string> = [
  (n) => `كيفاش ندير باش ناخذ ${n}؟`,
  (n) => `واش لازم وثائق لـ${n}؟`,
  (n) => `وقتاش يكمل ${n}؟`,
  (n) => `راحلي ${n}، كيفاش ندير؟`,
];

const ANSWER_FR = [
  "Présentez-vous à l'agence CNAS de votre lieu de résidence avec une pièce d'identité et les justificatifs requis.",
  "Le délai légal est de 30 jours à compter du dépôt d'un dossier complet.",
  'La demande peut être déposée en ligne via le téléservice ou auprès de votre agence.',
  'Le taux de prise en charge dépend de la nature des soins et de la situation déclarée.',
  'Un recours est possible dans un délai de deux mois auprès de la commission compétente.',
  "Contactez l'accueil de votre agence pour obtenir un duplicata ou une attestation.",
] as const;

const ANSWER_AR = [
  'توجّه إلى وكالة الصندوق في مكان إقامتك مع بطاقة الهوية والوثائق المطلوبة.',
  'الأجل القانوني هو 30 يوماً من إيداع ملف كامل.',
  'يمكن إيداع الطلب عبر الإنترنت أو لدى وكالتك.',
  'يتوقف معدل التكفل على طبيعة العلاج والحالة المصرّح بها.',
  'يمكن تقديم طعن أمام اللجنة المختصة خلال شهرين.',
] as const;

const LEGAL_REFS = [
  'Article 42 de la loi 83-14',
  'Loi n° 08-08 relative aux prestations',
  'Décret exécutif n° 95-342',
  'Ordonnance n° 95-05',
  'Circulaire n° 2019-07',
] as const;

const WILAYAS: ReadonlyArray<{ name: string; agencies: readonly string[] }> = [
  { name: 'Alger', agencies: ['Centre', 'Bab El Oued', 'Hussein Dey', 'Kouba'] },
  { name: 'Oran', agencies: ['Centre', 'Es-Sénia', 'Bir El Djir'] },
  { name: 'Constantine', agencies: ['Centre', 'El Khroub'] },
  { name: 'Blida', agencies: ['Centre', 'Boufarik'] },
  { name: 'Sétif', agencies: ['Centre', 'El Eulma'] },
  { name: 'Annaba', agencies: ['Centre', 'El Bouni'] },
  { name: 'Tlemcen', agencies: ['Centre', 'Mansourah'] },
  { name: 'Ouargla', agencies: ['Centre'] },
];

const STATUS_WEIGHTS: ReadonlyArray<{ id: string; weight: number }> = [
  { id: 'NEW', weight: 44 },
  { id: 'IN_REVIEW', weight: 16 },
  { id: 'CONVERTED', weight: 20 },
  { id: 'PUBLISHED', weight: 15 },
  { id: 'IGNORED', weight: 5 },
];

const STATUS_TOTAL = STATUS_WEIGHTS.reduce((sum, s) => sum + s.weight, 0);

function pickStatus(rng: Rng): string {
  let r = rng() * STATUS_TOTAL;
  for (const s of STATUS_WEIGHTS) {
    r -= s.weight;
    if (r <= 0) return s.id;
  }
  return 'NEW';
}

const DAY_MS = 24 * 3600 * 1000;
/** Reference instant, fixed for the whole run so results are comparable. */
const NOW = Date.now();

function pastInstant(rng: Rng, maxDaysAgo: number): number {
  return NOW - int(rng, 0, maxDaysAgo) * DAY_MS - int(rng, 0, DAY_MS - 1);
}

function iso(ms: number): string {
  return new Date(ms).toISOString();
}

/* ---------- generation ---------- */

function generateQuestions(): Question[] {
  const rng = mulberry32(0x0c4a5);
  const rows: Question[] = new Array<Question>(QUESTION_COUNT);

  for (let i = 0; i < QUESTION_COUNT; i++) {
    const category = pick(rng, CATEGORY_IDS);
    const noun = CATEGORY_NOUNS[category]!;
    const fr = chance(rng, 0.62) ? pick(rng, FR_TEMPLATES)(noun.fr) : null;
    const ar = chance(rng, 0.46) ? pick(rng, AR_TEMPLATES)(noun.ar) : null;
    const darija = chance(rng, 0.3) ? pick(rng, DARIJA_TEMPLATES)(noun.darija) : null;

    // Agents type a short label; only some fill in the full formulation.
    const label = fr ?? pick(rng, AR_TEMPLATES)(noun.ar);

    const wilaya = pick(rng, WILAYAS);
    const createdAt = pastInstant(rng, 365);
    const updatedAt = Math.min(NOW, createdAt + int(rng, 0, 30) * DAY_MS);

    rows[i] = {
      id: uuid(rng),
      label,
      category,
      formulation_fr: fr,
      formulation_ar: ar,
      formulation_darija: darija,
      guichet_response: chance(rng, 0.5) ? pick(rng, ANSWER_FR) : null,
      volume: chance(rng, 0.72) ? int(rng, 1, 6) : int(rng, 7, 40),
      status: pickStatus(rng),
      agent_name: `Agent ${int(rng, 1, 48)}`,
      wilaya: wilaya.name,
      agency: pick(rng, wilaya.agencies),
      created_at: iso(createdAt),
      updated_at: iso(updatedAt),
    };
  }

  return rows;
}

function generateQaPairs(questions: Question[]): QAPair[] {
  const rng = mulberry32(0x9a17e);
  const rows: QAPair[] = new Array<QAPair>(QA_COUNT);

  for (let i = 0; i < QA_COUNT; i++) {
    const category = pick(rng, CATEGORY_IDS);
    const noun = CATEGORY_NOUNS[category]!;
    const variants: string[] = [];
    const variantCount = int(rng, 0, 4);
    for (let v = 0; v < variantCount; v++) {
      variants.push(v % 2 === 0 ? pick(rng, FR_TEMPLATES)(noun.fr) : pick(rng, DARIJA_TEMPLATES)(noun.darija));
    }

    // Link to real source questions (feeds the coverage / conversion screens).
    const sourceIds: string[] = [];
    const sources = int(rng, 0, 2);
    for (let s = 0; s < sources; s++) {
      sourceIds.push(questions[int(rng, 0, questions.length - 1)]!.id);
    }

    const publishedAt = pastInstant(rng, 365);
    const updatedAt = Math.min(NOW, publishedAt + int(rng, 0, 60) * DAY_MS);

    rows[i] = {
      id: uuid(rng),
      ref_question_fr: pick(rng, FR_TEMPLATES)(noun.fr),
      ref_question_ar: chance(rng, 0.8) ? pick(rng, AR_TEMPLATES)(noun.ar) : null,
      variants,
      official_answer: chance(rng, 0.8) ? pick(rng, ANSWER_FR) : pick(rng, ANSWER_AR),
      legal_reference: chance(rng, 0.45) ? pick(rng, LEGAL_REFS) : null,
      teleservice_link: chance(rng, 0.18) ? 'https://www.cnas.dz/portail/teleservice' : null,
      category,
      status: chance(rng, 0.7) ? 'published' : 'draft',
      source_question_ids: sourceIds,
      created_at: iso(publishedAt),
      updated_at: iso(updatedAt),
    };
  }

  return rows;
}

const REPORT_REASONS = ['incorrect', 'outdated', 'wrong-link', 'unclear', 'other'] as const;

function generateReports(qaPairs: QAPair[]): ApiReport[] {
  const rng = mulberry32(0x51b3d);
  const rows: ApiReport[] = new Array<ApiReport>(REPORT_COUNT);

  for (let i = 0; i < REPORT_COUNT; i++) {
    rows[i] = {
      id: uuid(rng),
      qa_id: qaPairs[int(rng, 0, qaPairs.length - 1)]!.id,
      reason: pick(rng, REPORT_REASONS),
      comment: chance(rng, 0.4) ? "Le lien indiqué ne fonctionne plus." : null,
      // Deliberately null: a reporter reference could identify an agent.
      reporter_ref: null,
      status: chance(rng, 0.6) ? 'open' : 'closed',
      created_at: iso(pastInstant(rng, 180)),
    };
  }

  return rows;
}

/* ---------- lazy singletons ---------- */

let questions: Question[] | null = null;
let qaPairs: QAPair[] | null = null;
let reports: ApiReport[] | null = null;

export function getQuestions(): Question[] {
  questions ??= generateQuestions();
  return questions;
}

export function getQaPairs(): QAPair[] {
  qaPairs ??= generateQaPairs(getQuestions());
  return qaPairs;
}

export function getReports(): ApiReport[] {
  reports ??= generateReports(getQaPairs());
  return reports;
}
