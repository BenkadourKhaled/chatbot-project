# Baseline de performance — CNAS Portail Agent & Guichet

> Étape 0/1 du programme (section 2 du brief). Ce document décrit l'état **avant**
> optimisation et la méthode reproductible. Les gains sont consignés dans
> `journal.md`.

Date : 2026-10-15

---

## 1. Méthode et outillage

| Outil | État | Ce qu'on mesure |
|---|---|---|
| `vite build` | ✅ | poids JS/CSS par chunk (brut + gzip) |
| `rollup-plugin-visualizer` (dev) | ✅ | les 20 plus gros modules (gzip) |
| `lighthouse` (dev) + Chrome 149 présent | ✅ | LCP, CLS, TBT, FCP, SI (mobile) |
| `msw` (dev) | ✅ installé | jeu de données volumineux (voir §6) |

Conditions imposées : **mobile, réseau Slow 4G simulé, CPU ralenti ×4**
(configuration Lighthouse par défaut). Mesures répétées, médiane retenue.

### Reproductibilité

```powershell
npm run build            # build production
npm run size:check       # garde-fou de budget (échoue si dépassement)
npm run build:analyze    # docs/performance/bundle-report.html + bundle-stats.json
npm run lh               # Lighthouse mobile Slow 4G / CPU 4x -> docs/performance/lighthouse/
```

> Les écrans applicatifs sont derrière l'authentification : `npm run lh` mesure
> donc l'écran d'entrée (connexion). Voir `README.md` pour mesurer un écran
> authentifié.

---

## 2. Poids des bundles — AVANT (`vite build`)

| Fichier | Brut | gzip |
|---|---|---|
| `dist/index.html` | 0,69 kB | 0,37 kB |
| `dist/assets/index-*.css` | 39,95 kB | 7,75 kB |
| `dist/assets/index-*.js` — **9 écrans sur 10 + React + Zod** | **465,67 kB** | **130,60 kB** |
| `dist/assets/OfficialAnswers-*.js` | 18,52 kB | 5,38 kB |

Aucun `manualChunks`, **une seule route découpée** (`App.tsx` importait
statiquement QuickEntry, MyEntries, Ranking, Pipeline, Dashboard, DataQuality,
ImportData, AdminSettings, Shortcuts).

---

## 3. Répartition par module — mesurée (`rollup-plugin-visualizer`, gzip)

| Module | gzip | Nature |
|---|---|---|
| `react-dom` (production) | 42,4 kB | incompressible (React 18) |
| **Zod v4 (cumulé)** | **≈ 46 kB** | `schemas` 14,0 + `util` 8,4 + `to-json-schema` 8,2 + `json-schema-processors` 6,7 + `classic/schemas` 5,4 + `memoizer` 3,6 |
| `src/config/i18n.ts` | 9,3 kB | toutes les traductions FR+AR, chargées au démarrage |
| `src/features/ranking/Ranking.tsx` | 7,4 kB | écran |
| `src/features/official-answers/OfficialAnswers.tsx` | 6,2 kB | écran |
| `src/features/quick-entry/QuickEntry.tsx` | 6,0 kB | écran |
| `react` (production) | 2,8 kB | incompressible |

**Découverte importante** : Zod pèse ≈ 46 kB gzip, soit **plus que React DOM**.
Il est importé au démarrage par `ConfigProvider`, donc présent sur le chemin
critique du premier affichage, alors que la configuration n'est validée
**qu'une fois**.

---

## 4. Les 3 plus gros goulots d'étranglement

### 🥇 N°1 — Zod (~46 kB gzip) sur le chemin critique du premier affichage

`src/config/ConfigProvider.tsx` importe le schéma Zod et l'exécute au montage.
Le coût est payé par **tous** les écrans, une seule fois, mais sur le chemin
critique de la première peinture. `to-json-schema` et `json-schema-processors`
sont embarqués (≈ 15 kB) alors que le portail ne génère aucun JSON Schema.

**Piste** : valider la configuration **en différé** (chargement dynamique de
Zod pendant l'inactivité, démarrage sur `defaults`) ou restreindre l'import.

### 🥈 N°2 — Le jeu de données complet est chargé puis tronqué côté client

`src/features/quick-entry/QuickEntry.tsx` :

```ts
const rows = await listQuestions('volume');   // GET /questions → TOUTE la table
setQuestions(rows.slice(0, 100));             // puis on jette tout au-delà de 100
```

- L'API ne pagine pas et ne sélectionne pas les champs.
- Avec 50 000 questions : payload de plusieurs Mo, `JSON.parse` bloquant, tri
  complet, **puis** troncature.
- Conséquence fonctionnelle : la recherche ne porte que sur les **100 questions
  les plus fréquentes** ; les autres sont invisibles.

**Piste** : pagination + recherche côté serveur, champs de liste réduits,
virtualisation côté client.

### 🥉 N°3 — Normalisation de texte recalculée à chaque frappe et à chaque rendu

- `OfficialAnswers.tsx` : `scoreQaDoc` → `normalizeText` (NFD + 8 regex) sur la
  question FR, la question AR, **chaque variante** et la réponse, pour **chaque**
  Q/R publiée, à chaque changement de frappe/filtre/tri. 2 000 Q/R ⇒ ≈ 10 000
  normalisations par frappe.
- `QuickEntry.tsx` : `findQaForQuestion` (O(n), avec `normalizeText`) est appelé
  **par ligne rendue**, à chaque rendu.

**Piste** : index O(1) par identifiant (déjà disponible via
`buildCoverageIndex`), documents normalisés calculés **une fois**, web worker.

### Goulot corrigé dès l'itération 1 — bundle monolithique + polices CDN

`src/index.css` chargeait Inter + Cairo (8 graisses) via un `@import` bloquant
vers `fonts.googleapis.com`, sans préchargement ni métriques de repli ; et les
9 écrans non visités étaient téléchargés d'avance. **Corrigé** (voir journal).

---

## 5. Ordre de traitement retenu

| # | Chantier | Statut |
|---|---|---|
| 1 | **4.2 Bundle + polices auto-hébergées** | ✅ itération 1 & 2 |
| 2 | **4.x Zod hors du chemin critique** | ⏳ itération 3 |
| 3 | **4.3 Couche de données : pagination + champs réduits** | ⏳ (contrat API) |
| 4 | **4.1 Chemin critique saisie rapide** | ⏳ |
| 5 | **4.4 Rendu : index O(1), mémoïsation ciblée, virtualisation** | ⏳ |
| 6 | 4.6 Graphiques, 4.5 containment, Web Workers | ⏳ |
| 7 | 4.7 Service worker, 4.8 garde-fous CI | ⏳ (garde-fou budget ✅) |

---

## 6. Jeu de données volumineux (MSW)

Objectif : 50 000 questions, 2 000 Q/R publiées, 500 lignes de journal,
12 mois de statistiques, servi par MSW en développement uniquement.

À brancher à l'itération « couche de données », pour que le profilage de la
frappe et le défilement soient représentatifs (le backend local ne contient que
15 questions / 8 Q/R publiées).

> **Aucune donnée personnelle** ne doit figurer dans ce jeu, dans les caches,
> dans les mesures ni dans les rapports.

---

## 7. Hypothèses explicites

- **Navigateurs** : parc comprenant des postes anciens (≈ Chromium 79 / Firefox
  78 ESR / Safari 13). Pas d'Internet Explorer (React 18 ne le supporte pas).
  Aucune API moderne (`Array.at`, `replaceAll`, `Object.hasOwn`, …) n'est
  utilisée dans le code, donc **aucun polyfill n'est nécessaire**.
- **Volumétrie cible** : 50 000 questions, 2 000 Q/R publiées, 500 lignes de
  journal, 12 mois de stats.
- **Aucune donnée personnelle** dans les caches, les mesures ou les journaux.
