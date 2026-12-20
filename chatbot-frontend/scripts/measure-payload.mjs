/* ============================================================
   CNAS — Payload measurement.

   Measures, without a browser, exactly what each list endpoint puts on the
   wire at the target volume (50 000 questions / 2 000 Q/R / 500 reports).

   It imports the SAME module MSW serves in the dev harness
   (`src/mocks/payloads.ts`), so the measured bytes are the served bytes.

   Usage:
     npm run size:payload

   Why: summing per-module gzip from a bundle visualizer is meaningless, and
   the real database holds a handful of rows. This gives the honest numbers
   the data-layer decisions are based on.
   ============================================================ */

import { brotliCompressSync, gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import esbuild from 'esbuild';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = join(ROOT, 'src');

async function loadPayloads() {
  const result = await esbuild.build({
    stdin: {
      contents: "export * as payloads from '@/mocks/payloads';",
      resolveDir: ROOT,
      loader: 'ts',
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node20',
    write: false,
    alias: { '@': SRC },
    logLevel: 'silent',
  });
  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  const mod = await import(dataUrl);
  return mod.payloads;
}

const kb = (bytes) => (bytes / 1024).toFixed(1).padStart(9);

function measure(label, value) {
  const json = JSON.stringify(value);
  const raw = Buffer.byteLength(json, 'utf8');
  const gzip = gzipSync(Buffer.from(json, 'utf8')).length;
  const brotli = brotliCompressSync(Buffer.from(json, 'utf8')).length;
  const rows = Array.isArray(value) ? value.length : (value.items?.length ?? 1);
  return { label, raw, gzip, brotli, rows };
}

function report(title, rows) {
  console.log(`\n${title}`);
  console.log('  endpoint'.padEnd(46) + 'rows'.padStart(8) + 'raw'.padStart(11) + 'gzip'.padStart(11));
  for (const r of rows) {
    console.log(`  ${r.label.padEnd(44)}${String(r.rows).padStart(8)}${kb(r.raw)}${kb(r.gzip)}`);
  }
}

const p = await loadPayloads();

const t0 = performance.now();
p.questionStats();
const statsMs = performance.now() - t0;

const before = [
  measure('GET /questions?sort=volume        (legacy)', p.questionsList('volume')),
  measure('GET /questions?sort=created       (legacy)', p.questionsList('created')),
  measure('GET /qa                          (legacy)', p.qaList()),
  measure('GET /qa?status=published          (legacy)', p.qaList('published')),
  measure('GET /reports                     (legacy)', p.reportsList()),
];

const after = [
  measure('GET /questions/search?size=50', p.searchQuestions({ sort: 'volume', size: 50 })),
  measure('GET /questions/stats', p.questionStats()),
  measure('GET /qa/search?status=published&size=20', p.searchQa({ status: 'published', size: 20 })),
  measure('GET /questions/search?fields=full&size=10 (saisie)', p.searchQuestionsFull({ sort: 'volume', size: 10 })),
  measure(
    'GET /questions/search?createdFrom=<today>&size=1 (compteur)',
    p.searchQuestions({ createdFrom: new Date().toISOString().slice(0, 10), size: 1 })
  ),
  // What the official-answers screen actually puts on the wire now: one full
  // page (the cards render the answer excerpt) plus the counters.
  measure('GET /qa/search?fields=full&size=20 (ecran)', p.searchQaFull({ status: 'published', size: 20 })),
  measure('GET /qa/stats (compteurs)', p.qaStats()),
];

report('AVANT  — endpoints actuels (table entiere, sans pagination)', before);
report('APRES  — contrat pagine + projections (une page)', after);

const sum = (rows) => rows.reduce((s, r) => s + r.gzip, 0);
const legacyGzip = sum(before.slice(0, 2));
const pagedGzip = after[0].gzip;
// Quick entry reads one full page (it needs the AR formulation for the official
// answer badge) plus a one-row count of today's captures.
const quickEntryGzip = after[3].gzip + after[4].gzip;
console.log(
  `\nPremier ecran de saisie : ${(legacyGzip / 1024).toFixed(1)} kB gzip -> ${(quickEntryGzip / 1024).toFixed(
    1
  )} kB gzip  (x${(legacyGzip / quickEntryGzip).toFixed(0)} plus leger)`
);
console.log(`Une page de liste courante : ${(pagedGzip / 1024).toFixed(1)} kB gzip (au lieu de ${(legacyGzip / 1024).toFixed(1)})`);
console.log(`Tableau de bord : 2 listes completes -> 1 reponse d'agregats, ${(after[1].gzip / 1024).toFixed(1)} kB gzip`);
// The official-answers screen: one full page + the counters, instead of the
// whole published table.
const officialAnswersGzip = after[5].gzip + after[6].gzip;
console.log(
  `Reponses officielles : ${(before[3].gzip / 1024).toFixed(1)} kB gzip (table entiere) -> ${(
    officialAnswersGzip / 1024
  ).toFixed(1)} kB gzip (page + compteurs)`
);
console.log(`\nAgregation des statistiques (50 000 lignes) : ${statsMs.toFixed(0)} ms cote serveur`);

// ============================================================
// Pipeline (Lot B1) : five lean columns + SQL counters, instead of one
// whole-table download. The column counters stay exact because they come
// from /questions/stats, not from the rows on the wire.
// ============================================================
const pipelineColumns = [
  measure('pipeline /questions/search?status=NEW&size=10      ', p.searchQuestions({ status: 'NEW', sort: 'volume', size: 10 })),
  measure('pipeline /questions/search?status=IN_REVIEW&size=10 ', p.searchQuestions({ status: 'IN_REVIEW', sort: 'volume', size: 10 })),
  measure('pipeline /questions/search?status=CONVERTED&size=10 ', p.searchQuestions({ status: 'CONVERTED', sort: 'volume', size: 10 })),
  measure('pipeline /questions/search?status=PUBLISHED&size=10 ', p.searchQuestions({ status: 'PUBLISHED', sort: 'volume', size: 10 })),
  measure('pipeline /questions/search?status=IGNORED&size=10   ', p.searchQuestions({ status: 'IGNORED', sort: 'volume', size: 10 })),
  measure('pipeline /questions/stats (compteurs cols)          ', p.questionStats()),
];
const pipelineGzip = sum(pipelineColumns);
console.log(
  `\nPipeline : ${(before[0].gzip / 1024).toFixed(1)} kB gzip (table entiere volume) -> ${(
    pipelineGzip / 1024
  ).toFixed(1)} kB gzip (5 colonnes x10 + compteurs)  (x${(before[0].gzip / pipelineGzip).toFixed(0)} plus leger)`
);
report('PIPELINE — colonnes kanban + compteurs', pipelineColumns);

// ============================================================
// Data quality (Lot B2) : four size-1 probes (tab totals) + one
// 15-row page, instead of the whole table re-filtered per
// duplicate/duplicates etc. in the browser.
// ============================================================
const qualityRows = [
  measure('quality /questions/search?issue=no-category&size=1 ', p.searchQuestions({ issue: 'no-category', sort: 'created', size: 1 })),
  measure('quality /questions/search?issue=no-arabic&size=1     ', p.searchQuestions({ issue: 'no-arabic', sort: 'created', size: 1 })),
  measure('quality /questions/search?issue=duplicates&size=1    ', p.searchQuestions({ issue: 'duplicates', sort: 'created', size: 1 })),
  measure('quality /questions/search?issue=to-review&size=1     ', p.searchQuestions({ issue: 'to-review', sort: 'created', size: 1 })),
  measure('quality /questions/search?issue=no-category&size=15 ', p.searchQuestions({ issue: 'no-category', sort: 'created', size: 15 })),
];
const qualityGzip = sum(qualityRows);
const qualityAfterKb = (qualityGzip / 1024).toFixed(1);
const qualityRatio = (before[1].gzip / qualityGzip).toFixed(0);
console.log(
  `\nQualite de donnees : ${(before[1].gzip / 1024).toFixed(1)} kB gzip (table entiere created, refiltree par onglet) -> ${qualityAfterKb} kB gzip (4 sondes x1 + page x15)  (x${qualityRatio} plus leger)`
);
report('QUALITE — onglets issue + page courante', qualityRows);

// ============================================================
// Mes saisies (Lot B3) : two size-1 probes (today's count + reuse
// count, scoped to the caller) + one lean page of today's captures,
// instead of the whole `created` table.
// ============================================================
const today = new Date().toISOString().slice(0, 10);
const myEntriesRows = [
  measure('my-entries /questions/search?createdFrom=<day>&size=1', p.searchQuestions({ mine: true, createdFrom: today, sort: 'created', size: 1 })),
  measure('my-entries /questions/search?volumeFrom=2&size=1    ', p.searchQuestions({ mine: true, createdFrom: today, volumeFrom: 2, size: 1 })),
  measure('my-entries /questions/search?createdFrom=<day>&size=15', p.searchQuestions({ mine: true, createdFrom: today, sort: 'created', dir: 'desc', size: 15 })),
];
const myEntriesGzip = sum(myEntriesRows);
console.log(
  `\nMes saisies : ${(before[1].gzip / 1024).toFixed(1)} kB gzip (table entiere created) -> ${(
    myEntriesGzip / 1024
  ).toFixed(1)} kB gzip (2 compteurs x1 + page x15, propres a l'agent)  (x${(before[1].gzip / myEntriesGzip).toFixed(0)} plus leger)`
);
report('MES SAISIES — compteurs du jour + page courante', myEntriesRows);

// ============================================================
// Classement (Lot B4) : one full page of 10 + its page-scoped
// coverage + the dashboard aggregate, instead of the two whole
// tables (questions by volume + all Q/R pairs) the screen pulled.
// ============================================================
const rankingPage = p.searchQuestionsFull({ sort: 'volume', dir: 'desc', size: 10 });
const rankingRows = [
  measure('ranking /questions/search?volume&size=10&full', rankingPage),
  measure('ranking /questions/coverage?ids=<page ids>   ', p.questionCoverage(rankingPage.items.map((i) => i.id))),
  measure('ranking /questions/stats                     ', p.questionStats()),
];
const rankingGzip = sum(rankingRows);
console.log(
  `\nClassement : ${((before[0].gzip + before[2].gzip) / 1024).toFixed(1)} kB gzip (2 tables entieres) -> ${(
    rankingGzip / 1024
  ).toFixed(1)} kB gzip (page x10 + coverage page + agregats)  (x${((before[0].gzip + before[2].gzip) / rankingGzip).toFixed(0)} plus leger)`
);
report('CLASSEMENT — page courante + coverage + agregats', rankingRows);
