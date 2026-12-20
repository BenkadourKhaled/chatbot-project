/* ============================================================
   CNAS — Bundle size budget gate.

   Node-native (no dependency). Fails (exit 1) when a shipped asset exceeds
   its gzip budget, so a regression is caught in CI instead of on an agent's
   screen.

   Usage:
     npm run build && npm run size:check
     npm run size:check -- --report   # prints the table, never fails

   Budgets are gzipped bytes, calibrated in docs/performance/budgets.md.
   ============================================================ */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, basename } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = join(import.meta.dirname, '..', 'dist');
const KB = 1024;

/* Budgets (gzip). `initial` is what the first screen downloads before any
   navigation: shell + React + vendor. Route chunks load on demand, and the
   config-validation chunk (Zod) is deferred until it is actually needed. */
const BUDGETS = {
  initial: 150 * KB,
  shell: 45 * KB,
  react: 60 * KB,
  vendor: 45 * KB,
  route: 20 * KB,
  deferred: 35 * KB,
  css: 15 * KB,
  html: 3 * KB,
};

const PRETTY_KB = (n) => `${(n / KB).toFixed(2)} kB`;

const reportOnly = process.argv.includes('--report');

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

let paths;
try {
  paths = walk(DIST);
} catch {
  console.error('✗ dist/ introuvable. Lancez "npm run build" d\'abord.');
  process.exit(1);
}

const measured = paths.map((p) => {
  const name = relative(DIST, p).replace(/\\/g, '/');
  return {
    name,
    base: basename(name),
    raw: statSync(p).size,
    gzip: gzipSync(readFileSync(p)).length,
  };
});

const js = measured.filter((f) => f.name.endsWith('.js'));
const shell = js.filter((f) => /^assets\/index-.*\.js$/.test(f.name));
const react = js.filter((f) => /^assets\/react-.*\.js$/.test(f.name));
const vendor = js.filter((f) => /^assets\/vendor-.*\.js$/.test(f.name));
/* Deferred chunks: only fetched when a feature needs them (config validation
   pulls Zod; it is neither in the initial load nor a navigable route). */
const deferred = js.filter((f) => /^assets\/(zod|schema|virtual)-.*\.js$/.test(f.name));
const routes = js.filter(
  (f) => !shell.includes(f) && !react.includes(f) && !vendor.includes(f) && !deferred.includes(f)
);
const css = measured.filter((f) => f.name.endsWith('.css'));
const html = measured.filter((f) => f.name.endsWith('.html'));
const fonts = measured.filter((f) => f.name.endsWith('.woff2'));

const sum = (list) => list.reduce((s, f) => s + f.gzip, 0);
const initial = [...shell, ...react, ...vendor];

const checks = [
  { label: 'chargement initial (shell+react+vendor)', gzip: sum(initial), max: BUDGETS.initial },
  { label: 'chunk shell (index)', gzip: sum(shell), max: BUDGETS.shell },
  { label: 'chunk react', gzip: sum(react), max: BUDGETS.react },
  { label: 'chunk vendor', gzip: sum(vendor), max: BUDGETS.vendor },
  {
    label: 'plus gros chunk de route',
    gzip: routes.length ? Math.max(...routes.map((f) => f.gzip)) : 0,
    max: BUDGETS.route,
  },
  {
    label: 'chunks différés (Zod, config)',
    gzip: sum(deferred),
    max: BUDGETS.deferred,
  },
  { label: 'CSS total', gzip: sum(css), max: BUDGETS.css },
  { label: 'index.html', gzip: sum(html), max: BUDGETS.html },
];

console.log('\nChunk de route le plus lourd :');
for (const f of [...routes].sort((a, b) => b.gzip - a.gzip).slice(0, 5)) {
  console.log(`  ${String(f.gzip).padStart(7)} gz  ${f.name}`);
}
if (deferred.length) {
  console.log('\nChunks différés (jamais sur le chemin critique) :');
  for (const f of [...deferred].sort((a, b) => b.gzip - a.gzip)) {
    console.log(`  ${String(f.gzip).padStart(7)} gz  ${f.name}`);
  }
}
if (fonts.length) {
  console.log('\nPolices (auto-hébergées, préchargées, non bloquantes) :');
  for (const f of fonts) console.log(`  ${String(f.gzip).padStart(7)} gz  ${f.name}`);
}

console.log('\nBudgets (gzip) :');
let failed = false;
for (const c of checks) {
  const ok = c.gzip <= c.max;
  if (!ok) failed = true;
  const mark = ok ? '✓' : '✗';
  console.log(
    `  ${mark} ${c.label.padEnd(42)} ${PRETTY_KB(c.gzip).padStart(9)} / ${PRETTY_KB(c.max).padStart(9)}`
  );
}

if (failed && !reportOnly) {
  console.error('\n✗ Budget de performance dépassé.');
  process.exit(1);
}
console.log(failed ? '\n⚠ Budgets dépassés (mode rapport).' : '\n✓ Tous les budgets sont respectés.');
