/* ============================================================
   CNAS — Subset the self-hosted webfonts to the characters the
   portal actually renders, plus safety padding.

   Node-native (harfbuzzjs WASM through `subset-font` — a dev
   dependency). No Python/fontTools involved.

   Why: Google Fonts already ships per-subset variable fonts,
   but their `arabic` subset still carries ~1300 glyphs across
   extended blocks (U+FB50..FDFF, U+1EE00.., U+0870..) this
   portal will never render. We only render the Arabic base
   block U+0600..06FF, digits, punctuation and French latin.
   The tags below cut every other glyph while keeping a padding
   large enough that new UI strings keep rendering.

   Pipeline (run in this order when fonts must be regenerated):
     node scripts/fetch-fonts.mjs   # fresh Google originals -> public/fonts/ + fonts.css
     node scripts/subset-fonts.mjs  # originals kept in fonts-sources/ (NOT served),
                                    # public/fonts/*.woff2 rewritten with the subset

   The padding alphabets cover: ASCII printable, full French
   accented latin, the WHOLE Arabic base block (incl. Arabic
   digits and punctuation), direction marks and the
   typographic symbols the UI uses. Re-run
   `fetch-fonts` + `subset-fonts` together when a new glyph
   family is introduced on purpose.

   Usage:
     node scripts/subset-fonts.mjs [--report]   # --report: dry run, writes nothing
   ============================================================ */

import { readdirSync, readFileSync, statSync, existsSync, mkdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import subsetFont from 'subset-font';

const projectRoot = resolve(import.meta.dirname, '..');
const fontsDir = resolve(projectRoot, 'public/fonts');
/* The pristine Google files are kept OUT of public/ on purpose: everything
   under public/ is shipped verbatim to the browser, and the originals must
   never be served. fonts-sources/ is repo-only, for offline re-subsetting. */
const sourcesDir = resolve(projectRoot, 'fonts-sources');
const reportOnly = process.argv.includes('--report');

/* ---- 1. Charset ------------------------------------------------------
   Union of every codepoint found in the source trees (this covers
   i18n.ts translations for both fr and ar, defaults.ts category
   labels, code-embedded labels, CSS) + the padding alphabets. */
const SOURCES = [
  join(projectRoot, 'src'),
  join(projectRoot, 'index.html'),
];

function collectFiles(dir, exts, out = []) {
  if (statSync(dir).isFile()) return exts.some((e) => dir.endsWith(e)) ? out.push(dir) && out : out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) collectFiles(full, exts, out);
    else if (exts.some((e) => entry.endsWith(e))) out.push(full);
  }
  return out;
}

const used = new Set();
for (const dir of SOURCES) {
  if (!existsSync(dir)) continue;
  for (const file of collectFiles(dir, ['.ts', '.tsx', '.css', '.html'])) {
    for (const ch of readFileSync(file, 'utf8')) used.add(ch.codePointAt(0));
  }
}

/* Padding: what the scan above might not cover yet but must keep
   rendering. Ranges written as [start, end] codepoint pairs. */
const PADDING_RANGES = [
  /* ASCII printable */
  [0x20, 0x7e],
  /* Latin-1 accented (full FR latin: A-grave..y-diaeresis incl. oe/ae ligatures) */
  [0x00a0, 0x00ff],
  /* Direction marks used around Arabic text (ZWNJ, ZWJ, LRM, RLM) */
  [0x200c, 0x200f],
  /* Typographic punctuation + symbols rendered by the UI */
  [0x2010, 0x2013], // hyphens and dashes
  [0x2018, 0x201d], // curly quotes
  [0x2022, 0x2022], // bullet
  [0x2026, 0x2026], // ellipsis
  [0x20ac, 0x20ac], // euro
  [0x2190, 0x2193], // arrows
  [0x00d7, 0x00d7], // multiplication sign
  [0x03a3, 0x03a3], // greek capital sigma (the sums)
  /* The WHOLE Arabic base block: guarantees every standard Arabic
     string keeps rendering (incl. Arabic digits 0660..0669 and
     punctuation ؟ ، ؛ ٪). Extended blocks stay dropped on purpose. */
  [0x0600, 0x06ff],
];

for (const [start, end] of PADDING_RANGES) for (let cp = start; cp <= end; cp++) used.add(cp);

const text = Array.from(used)
  .sort((a, b) => a - b)
  .map((cp) => String.fromCodePoint(cp))
  .join('');

/* ---- 2. Ensure the originals are preserved --------------------------- */
if (!existsSync(sourcesDir)) {
  if (reportOnly) {
    console.log('dry run -- sources/ absent, les originaux seraient copies puis subsets.');
  } else {
    mkdirSync(sourcesDir, { recursive: true });
    for (const entry of readdirSync(fontsDir)) {
      if (entry.endsWith('.woff2')) copyFileSync(join(fontsDir, entry), join(sourcesDir, entry));
    }
    console.log('originaux preserves dans fonts-sources/ (hors dossier servi)');
  }
}

/* ---- 3. Subset each woff2 -------------------------------------------- */
const inputs = existsSync(sourcesDir) ? sourcesDir : fontsDir;
const faces = readdirSync(inputs).filter((f) => f.endsWith('.woff2'));
if (faces.length === 0) {
  console.error("aucune police .woff2 trouvee (lancer scripts/fetch-fonts.mjs d'abord)");
  process.exit(1);
}

let failed = false;
for (const face of faces) {
  const original = readFileSync(join(inputs, face));
  /* The same charset for every face: harfbuzz simply intersects it with
     the glyphs the face carries, so latin subsets ignore Arabic and
     vice versa. Variable axes (wght 400..700) are kept by default. */
  const subset = await subsetFont(original, text, { targetFormat: 'woff2' });
  const kb = (n) => `${(n / 1024).toFixed(1)} kB`;
  const rawGain = 100 - Math.round((subset.length / original.length) * 100);
  console.log(`${face.padEnd(24)} ${kb(original.length).padStart(8)} -> ${kb(subset.length).padStart(8)} (-${rawGain}%)`);
  if (subset.length >= original.length) {
    console.error(`  subset pas plus petit que l'original: ${face}, garde l'original.`);
    failed = failed || !reportOnly;
    continue;
  }
  if (!reportOnly) writeFileSync(join(fontsDir, face), subset);
}

if (reportOnly) console.log('dry run termine, aucun fichier ecrit.');
else if (failed) process.exit(1);
else console.log(`subset termine -> ${join('public', 'fonts')} (originaux: fonts-sources/)`);
