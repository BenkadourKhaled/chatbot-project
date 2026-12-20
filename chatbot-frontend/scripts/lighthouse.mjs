/* ============================================================
   CNAS — Lighthouse runner (mobile, Slow 4G, CPU 4×).

   Node-native wrapper around the Lighthouse CLI library. It builds nothing:
   it starts `vite preview` on a dedicated port, runs Lighthouse headless
   against the given URL, writes the JSON report under
   docs/performance/lighthouse/ and prints the metrics we track.

   Usage:
     npm run lh                       # login screen (no session needed)
     npm run lh -- --url "#quick-entry" --label quick-entry

   Note: the application screens are behind authentication. To measure an
   authenticated screen, sign in once in the same Chrome profile, or run
   Lighthouse manually from Chrome DevTools (see docs/performance/README.md).
   ============================================================ */

import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';

const PORT = 4174;
const ROOT = join(import.meta.dirname, '..');
const OUT_DIR = join(ROOT, 'docs/performance/lighthouse');

const argOf = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
};

const hash = argOf('url', '');
const label = argOf('label', 'login');
const url = `http://localhost:${PORT}/${hash}`;

mkdirSync(OUT_DIR, { recursive: true });

/** Start `vite preview` and resolve once it answers. */
async function startPreview() {
  const child = spawn(
    process.execPath,
    [join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--port', String(PORT), '--strictPort'],
    { cwd: ROOT, stdio: 'ignore' }
  );
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://localhost:${PORT}/`);
      if (res.ok) return child;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  child.kill();
  throw new Error('vite preview ne répond pas');
}

const preview = await startPreview();
const chrome = await chromeLauncher.launch({
  chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'],
});

try {
  // Lighthouse's default mobile config = simulated Slow 4G + CPU 4×.
  const result = await lighthouse(
    url,
    { port: chrome.port, output: 'json', logLevel: 'error', onlyCategories: ['performance'] },
    undefined
  );

  if (!result) throw new Error('aucun résultat Lighthouse');
  const { lhr, report } = result;
  const file = join(OUT_DIR, `${label}-mobile.json`);
  writeFileSync(file, report);

  const a = lhr.audits;
  const rows = [
    ['FCP  (First Contentful Paint)', a['first-contentful-paint'].displayValue],
    ['LCP  (Largest Contentful Paint)', a['largest-contentful-paint'].displayValue],
    ['TBT  (Total Blocking Time, proxy INP)', a['total-blocking-time'].displayValue],
    ['CLS  (Cumulative Layout Shift)', a['cumulative-layout-shift'].displayValue],
    ['SI   (Speed Index)', a['speed-index'].displayValue],
    ['Score performance', String(Math.round((lhr.categories.performance.score ?? 0) * 100))],
  ];
  console.log(`\nLighthouse ${label} — ${url} (mobile, Slow 4G, CPU 4×)`);
  for (const [k, v] of rows) console.log(`  ${k.padEnd(38)} ${v}`);
  console.log(`\nRapport : docs/performance/lighthouse/${label}-mobile.json`);
} finally {
  await chrome.kill();
  preview.kill();
}
