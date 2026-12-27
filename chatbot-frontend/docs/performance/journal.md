# Journal d'optimisation — Portail Agent & Guichet

Une ligne par changement **conservé** (gain confirmé par la mesure). Les
changements sans gain sont annulés et listés en bas.

Repère : `docs/performance/baseline.md`. Garde-fou : `npm run size:check`.

---

## Itération 0 — Baseline

| Indicateur | Valeur | Source |
|---|---|---|
| JS d'entrée (gzip) — 9 routes sur 10 incluses | 130,60 kB | `vite build` |
| CSS (gzip) | 7,75 kB | `vite build` |
| `index.html` (gzip) | 0,37 kB | `vite build` |
| Zod sur le chemin critique | 26,97 kB gzip (mesure directe ; l'analyseur annonçait ≈ 46 kB — cf. itération 3) | `vite build` + chunk isolé |
| LCP / CLS (mobile, Slow 4G, CPU 4×) | non mesuré | — |

---

## Itération 1 — Découpage par route + cible ancienne + enveloppe HTML

**Fichiers** : `vite.config.ts`, `src/App.tsx`, `src/lib/routes.ts` (nouveau),
`src/components/Sidebar.tsx`, `index.html`.

**Changements**
1. Chaque écran devient un `lazy()` (registre typé `src/lib/routes.ts`) ;
   le shell ne télécharge plus aucun écran non visité.
2. Navigation en `startTransition` : l'écran courant **reste affiché** pendant le
   téléchargement du chunk suivant (plus de clignotement de squelette).
   Squelettes dimensionnés par écran pour l'ouverture initiale.
3. `manualChunks` : `react` / `vendor` séparés du code applicatif → un déploiement
   applicatif n'invalide plus le cache du framework chez les agents.
4. `build.target` abaissé (Chromium 79 / Firefox 78 / Safari 13) — parc ancien,
   sans polyfill (aucune API moderne utilisée).
5. Préchargement **par intention** : survol / focus clavier d'un item de menu
   (`Sidebar`) + réchauffement à l'inactivité du navigateur (3 écrans probables).
6. `index.html` : `lang="fr"`, `meta description`, `theme-color`, suppression des
   deux images `bolt.new` (requêtes externes inutiles) ; `optimizeDeps` : le jeu
   d'icônes est pré-compilé pour un démarrage dev plus rapide.
7. Proxy `/api` ajouté aussi à `preview` (test de build contre le backend réel).

**Mesure** (`npm run size:check`) :

| Indicateur | Avant | Après | Gain |
|---|---|---|---|
| JS d'entrée (gzip) | 130,60 kB | **103,01 kB** (shell 26,17 + react 44,32 + vendor 32,52) | **−21 %** |
| Écrans téléchargés d'avance | 9 | **0** | — |
| Plus gros chunk de route (gzip) | — | 6,90 kB | — |
| CSS (gzip) | 7,75 kB | 8,06 kB | +4 % (cf. itération 2) |

**Risques** : un chunk qui échoue à charger (déploiement en cours) laisse le
précédent écran affiché ; `prefetchRoute` autorise un nouvel essai.

---

## Itération 2 — Polices auto-hébergées + métriques de repli

**Fichiers** : `src/index.css` (retrait du CDN), `src/design/fonts.css` (généré),
`scripts/fetch-fonts.mjs` (nouveau), `src/design/tokens.css`, `tailwind.config.js`,
`src/main.tsx`, `index.html`.

**Changements**
1. Suppression du `@import` bloquant vers `fonts.googleapis.com`.
2. Auto-hébergement de **3 fichiers variables** (graisses 400→700, sous-ensembles
   `latin` et `arabic`) dans `public/fonts/`, versionnés par
   `scripts/fetch-fonts.mjs`.
3. `@font-face` avec `font-display: swap` + `unicode-range` (le navigateur ne
   télécharge que ce qu'il affiche).
4. Préchargement du fichier critique (`inter-latin` en FR, bascule
   `cairo-arabic` en AR par un fragment inline, avec `lang`/`dir` posés avant le
   bundle → pas de clignotement).
5. Métriques de repli (`size-adjust`, `ascent/descent-override`) pour Inter et
   Cairo → aucun saut de mise en page pendant le téléchargement.

**Mesure** (Lighthouse, mobile, Slow 4G, CPU 4×, écran d'entrée) :

| Indicateur | Avant | Après | Cible | Statut |
|---|---|---|---|---|
| LCP | non mesuré | **2,0 s** | ≤ 2,0 s | ✅ |
| CLS | non mesuré | **0** | ≤ 0,05 | ✅ |
| TBT (proxy INP) | non mesuré | **0 ms** | ≤ 100 ms | ✅ |
| FCP | non mesuré | 1,8 s | — | — |
| Score performance | non mesuré | **98/100** | — | — |
| Requêtes vers un CDN tiers | 1 (bloquante) | **0** | 0 | ✅ |

**Risques** : les métriques de repli de Cairo sont une **approximation** à
confirmer par une mesure CLS en arabe ; fichiers de polices à regénérer si la
charte change (`npm run fonts`).

---

## Itération 3 — Sortir Zod du chemin critique + validation différée

**Fichiers** : `src/config/ConfigProvider.tsx`, `src/config/schema.ts`,
`src/config/officialAnswersDefaults.ts` (nouveau), `src/lib/idle.ts` (nouveau),
`src/App.tsx`, `src/features/admin-settings/AdminSettings.tsx`,
`vite.config.ts`, `scripts/check-bundle-size.mjs`.

**Problème** : Zod était importé au démarrage, par deux chemins.
`ConfigProvider.tsx` l'utilisait pour la validation synchrone, **et** `defaults.ts`
importait depuis `schema.ts` des valeurs partagées
(`defaultAnswerColumns`, `defaultReportReasons`) — importer les défauts du
portail tirait donc le validateur entier dans le bundle d'entrée.

**Changements**
1. Les deux constantes partagées sont déplacées dans
   `src/config/officialAnswersDefaults.ts` **sans aucune dépendance** :
   `defaults.ts` ne tire plus Zod.
2. Plus de validation synchrone au premier rendu. Un garde-fou typé sans
   dépendance (`isPlausibleConfig`) vérifie que les conteneurs lus par le shell
   sont du bon type (tableaux / objets) ; `hydrateConfig` complète les sections
   manquantes par fusion superficielle — de quoi ne jamais planter sur une
   configuration ancienne ou tronquée.
3. La validation Zod complète passe **à l'inactivité, après le premier rendu**
   (`src/lib/idle.ts` : `requestIdleCallback`, délai de repli de 2,5 s pour les
   moteurs sans API d'inactivité), et **seulement** si la configuration stockée
   n'a pas déjà été validée : un **marqueur de version**
   (`app-ui-config-version`) est écrit après une validation réussie.
   Conséquence : une session courante ne télécharge **jamais** Zod.
4. `importConfig` devient asynchrone (le schéma est importé à la demande) ;
   seul appelant, `AdminSettings`, mis à jour.
5. `manualChunks` : Zod reçoit son propre chunk (`zod`) — le regrouper dans
   `vendor`, **préchargé par `index.html`**, annulait silencieusement le
   découpage : le premier import dynamique continuait à être payé au démarrage.
6. `check-bundle-size.mjs` : nouvelle catégorie « chunks différés » ; Zod cesse
   d'être compté comme chunk de route (sinon le budget route se déclenchait à
   tort).

**Mesure** (`npm run size:check` + `npm run lh`) :

| Indicateur | Avant | Après | Gain |
|---|---|---|---|
| Zod sur le chemin critique | 26,97 kB gzip | **0** (chunk différé) | −26,97 kB |
| JS d'entrée (gzip) | 103,01 kB | **76,39 kB** | **−26 %** |
| Chunk vendor (gzip) | 32,52 kB | **6,12 kB** | −81 % |
| Requêtes JS au 1er écran | 4 | **4** (zod absent) | — |
| LCP (mobile) | 2,0 s | **1,8 s** | −0,2 s |
| FCP / SI (mobile) | 1,8 s | **1,6 s** | −0,2 s |
| Score performance | 98 | **99** | +1 |

**Preuves** (harnais CDP jetable, exécuté puis supprimé) :

| Cas de configuration | Zod téléchargé ? | Attendu |
|---|---|---|
| Config héritée, sans marqueur de version | oui → marqueur `"2"` écrit | ✅ |
| Rechargement avec marqueur présent | **non** | ✅ |
| Config invalide mais plausible pour le garde-fou | oui → rejetée, défauts restaurés | ✅ |
| Aucune configuration stockée | **non** | ✅ |

**Leçon de mesure** : `rollup-plugin-visualizer` annonçait ≈ 46 kB gzip de Zod.
La somme des gzip par module **n'a pas de sens** — le gzip d'un fichier n'est pas
la somme des gzips de ses parties, ni du minification ni des en-têtes. Le chiffre
réel, obtenu en isolant Zod dans un chunk dédié et en mesurant ce chunk, est
**26,97 kB gzip**. La baseline de l'itération 0 a été corrigée en conséquence.

**Risques** : une configuration bricolée à la main dans les devtools peut passer
le garde-fou superficiel et n'est plus revalidée (le marqueur est déjà présent) ;
l'écran reste réparable par « Réinitialiser la configuration ». Toute évolution de
la forme de `schema.ts` doit **incrémenter `CONFIG_VERSION`** dans
`ConfigProvider.tsx` — rappel en tête de `schema.ts`.

---

## Itération 4 — Couche de données : pagination serveur + projections (en cours)

**Problème mesuré.** Chaque écran téléchargeait des **tables entières**. Au volume
cible de 50 000 questions, `GET /questions?sort=volume` pèse **25,4 Mo brut /
2 884,8 kB gzip**, et le tableau de bord tirait deux listes complètes
(questions + Q/R) soit **3 058 kB gzip** pour n'afficher que des totaux. Pire, à
la connexion `prefetchCommonData()` préchargeait **quatre** listes entières
(**5 961 kB gzip**) pour des écrans que l'agent n'ouvre pas forcément. La
pagination et les agrégats ne sont pas un confort : à ce volume, la charge est
simplement intenable sur un lien d'agence.

**Jeu de données de mesure** : `src/mocks/dataset.ts` génère un corpus
**déterministe** (PRNG `mulberry32`) de 50 000 questions / 2 000 Q/R /
500 signalements — **aucune donnée personnelle** (`agent_name` = `Agent 1..48`,
`reporter_ref` = `null`). Il alimente deux usages :

- `npm run size:payload` (`scripts/measure-payload.mjs`) : mesure des octets réellement servis (gzip) ;
- `npm run dev:msw` : harnais MSW (`src/mocks/handlers.ts`) pour mesurer l'interface à ce volume sans peupler PostgreSQL.

**Mesure AVANT / APRÈS** (`npm run size:payload`, gzip) :

| Endpoint (volume cible) | lignes | brut | **gzip** |
|---|---|---|---|
| **AVANT** `GET /questions?sort=volume` | 50 000 | 25 395 kB | **2 884,8 kB** |
| **AVANT** `GET /questions?sort=created` | 50 000 | 25 395 kB | **2 782,4 kB** |
| **AVANT** `GET /qa` | 2 000 | 1 334 kB | **173,2 kB** |
| **AVANT** `GET /qa?status=published` | 1 382 | 926 kB | **120,1 kB** |
| **AVANT** `GET /reports` | 500 | 106 kB | **27,2 kB** |
| APRÈS `GET /questions/search?size=50` | 50 | 13,0 kB | **3,2 kB** |
| APRÈS `GET /questions/stats` | 1 | 8,1 kB | **2,1 kB** |
| APRÈS `GET /qa/search?status=published&size=20` | 20 | 9,6 kB | **2,1 kB** |

| Scénario (données lues par l'écran) | Avant (tables entières) | Après (contrat paginé) | Gain | Statut |
|---|---|---|---|---|
| Ouverture du tableau de bord | 3 058 kB gzip (2 listes) | **2,1 kB gzip** (1 requête d'agrégats) | **×1456** | ✅ **migré** — 2,46 kB observés dans le navigateur, requête unique |
| Ouverture de l'écran de saisie (1er écran) | 5 667,3 kB gzip | **1,8 kB gzip** | **×3204** | ✅ **migré** — 1 page `fields=full` + 1 compteur du jour |
| Ouverture des Réponses officielles | 120,1 kB gzip | **2,1 kB gzip** | **×57** | ⏳ après migration d'OfficialAnswers |
| Connexion (`prefetchCommonData`, 4 listes) | 5 961 kB gzip | **2,1 kB** (agrégats seulement) | **×2838** | ⏳ la baisse vient de la migration des écrans |

*Définitions du script de mesure : « écran de saisie » = les deux listes de
questions triées (volume + date) qu'il préchargeait (5 667,2 kB) ; « connexion »
= les quatre listes de `prefetchCommonData()` (5 961 kB) ; « tableau de bord » =
les deux listes qu'il lisait lui-même (2 884,8 + 173,2).*

Agrégation des statistiques sur 50 000 lignes, en mémoire (Node) :
**461 ms** — d'où la décision ci-dessous de faire calculer les agrégats par SQL
(`GROUP BY` sur colonnes indexées) et non par l'application.

**Contrat (additif).** Les endpoints actuels (`GET /questions`, `GET /qa`,
`GET /reports`) sont **conservés** jusqu'à la migration complète des écrans ; les
nouveaux endpoints coexistent, ce qui rend la bascule écran par écran réversible.

- `GET /questions/search?page&size&sort&dir&q&status&category&createdFrom&createdTo&issue&fields`
- `GET /questions/stats`
- `GET /qa/search?page&size&q&status&category&dir&fields`

`fields=full` renvoie la ligne complète ; par défaut, une **projection légère**
(`QuestionSummary` / `QaSummary`) qui omet les colonnes de texte long
(`formulation_*`, `guichet_response`, `official_answer`) et expose `has_arabic`.
L'enveloppe `{ items, total, page, size }` fournit le compteur **avant** pagination.

**Changements**

1. **Backend** — `PageResponse<T>`, `QuestionSummary`, `QaSummary`, `QuestionStats`
   (+ `QuestionQuery` / `QaQuery`) ; `QuestionServiceImpl.search/stats()` et
   `QaServiceImpl.search()`. Filtrage dynamique par `Specification` (JPA Criteria),
   tri sur liste blanche (`volume` / `createdAt`), `size` plafonné à 200.
   Les quatre onglets de qualité de données deviennent des prédicats SQL
   (`no-category`, `no-arabic`, `to-review`, et `duplicates` via **auto-jointure
   `GROUP BY lower(label) HAVING count(*) > 1`** au lieu de la comparaison
   O(n²) en navigateur).
2. **Agrégats en SQL** — `QuestionRepository` expose des requêtes natives avec
   projections d'interface internes (`GROUP BY`, `count(*) filter (where …)`,
   `limit`) ; seules quelques lignes de résultat traversent le réseau.
3. **Front** — `src/lib/api/query.ts` (sérialisation de requête sans dépendance),
   `searchQuestions`, `searchQuestionsFull`, `fetchQuestionStats` (`questions.ts`),
   `searchQa`, `searchQaFull` (`qa.ts`) ; types du contrat dans `types.ts`.
4. **Cache** — borne `MAX_ENTRIES = 200` : la pagination fait croître la
   cardinalité des clés (une par couple page/filtre), l'ancien cache n'avait pas
   de plafond.
5. **`prefetchCommonData()`** — le réchauffement gagne la réponse d'agrégats du
   tableau de bord (**2,1 kB**) et **garde provisoirement** les listes entières.
   Les retirer ferait retomber chaque écran non migré sur un téléchargement de
   table à l'ouverture, c'est-à-dire une régression de son budget d'ouverture
   (< 300 ms) : ce réchauffement (5 961 kB gzip au volume cible) est la
   **base de départ** du chantier, pas une victoire. Le gain arrive écran par
   écran — un écran migré ne lit plus que sa page et quitte donc la liste en
   même temps. Objectif final : ~4 kB.
6. **Harnais de mesure dev** — `msw@2` (`src/mocks/{handlers,browser}.ts`,
   `public/mockServiceWorker.js`, `.env.msw`, `npm run dev:msw`). Il est atteint
   **uniquement** par un `import()` dynamique derrière `VITE_MSW === 'on'` :
   le drapeau est replié à la compilation, donc le bloc et son import sont
   éliminés d'un build de production (vérifié : aucune référence MSW dans `dist/`).
   `public/` est exclu d'ESLint (fichiers générés).

**Vérifications**

- Backend : `mvn compile` sans erreur, puis **sondes HTTP réelles** contre
  l'application démarrée — les 14 appels testés répondent 200 avec la forme
  attendue, y compris `array_to_string(variants, ' ')` (recherche sur les
  variantes) et la sous-requête `duplicates`.
- Front : `npm run verify` — typecheck 0, lint 0 erreur (8 avertissements
  préexistants `react-refresh`), build, `size:check` : tous les budgets respectés.
- Navigateur (harnais CDP jetable sur le **build de production** servi par
  `vite preview`, backend réel) : **6/6 cas verts** pour le tableau de bord —
  route correcte, rendu sans squelette résiduel, `/questions/stats` utilisé,
  valeurs des KPI identiques à la réponse API, aucune erreur console.
  Journal réseau observé : **l'écran lui-même n'émet qu'une requête**
  (`/questions/stats`, 2,46 kB transférés) — les 4 listes entières de
  `prefetchCommonData()` (point 5) restent visibles à la connexion tant que les
  écrans correspondants ne sont pas migrés.
  Le contrôle « aucune table entière » a été vérifié pendant le retrait
  temporaire du réchauffement : il **redevient rouge** tant que le point 5 n'est
  pas soldé par les migrations restantes.

**Reste à faire (suite de l'itération 4)**
`Pipeline` (par statut + compteurs) · `DataQuality` (filtres `issue=`, doublons
côté serveur) · `MyEntries` (`createdFrom` = aujourd'hui, `fields=full` pour
l'export CSV) · `Ranking` (tri/filtre/page + `getQaPair` à l'ouverture du tiroir) ·
`OfficialAnswers` en **dernier** (la recherche classée `scoreQaDoc` est sensible
au comportement). Ensuite seulement, `prefetchCommonData()` pourra réchauffer les
petites premières pages des nouveaux endpoints. Chaque migration retire son
entrée de `prefetchCommonData()` **dans le même changement**.

---

## Itération 4 — Chantier D : bascule des écrans (écran par écran)

Le contrat paginé est en place ; cette section consigne chaque bascule d'écran,
avec la mesure AVANT / APRÈS de ce que l'écran télécharge réellement.

### D.1 — Tableau de bord

- **Fichier** : `src/features/dashboard/Dashboard.tsx`.
- **Changement** : les deux listes entières (questions triées par volume + Q/R)
  sont remplacées par **un seul** appel `fetchQuestionStats()`.
- **Mesure** : 3 058 kB → **2,46 kB** transférés (×1243).

### D.2 — Écran de saisie (QuickEntry)

- **Fichiers** : `src/features/quick-entry/QuickEntry.tsx`,
  `src/lib/api/questions.ts` (constantes partagées), `src/lib/api/prefetch.ts`.
- **Changements**
  1. La liste (recherche + catégorie + pagination) passe au contrat paginé :
     `searchQuestionsFull(QUICK_ENTRY_DEFAULT_PARAMS + page/q/category)`.
  2. Frappe **débouncée à 250 ms** ; chaque requête porte un `AbortController`
     (une frappe plus récente annule la précédente) ; squelettes au **premier**
     chargement uniquement, les pages suivantes s'échangent en place.
  3. La réinitialisation de page est repliée dans le gestionnaire de débounce /
     de filtre : un seul aller-retour par interaction, pas deux.
  4. Après un « +1 » (création), un `reloadKey` force le rechargement de la
     première page au lieu de relire `listQuestions()`.
  5. Le compteur « aujourd'hui » devient `searchQuestions({ createdFrom: today,
     size: 1 })` — il ne lit que le `total`.
  6. `QUICK_ENTRY_PAGE_SIZE` / `QUICK_ENTRY_DEFAULT_PARAMS` sont exportés pour que
     `prefetch.ts` et l'écran demandent **la même clé de cache** (pas de dérive).
- **Mesure** (`npm run size:payload`, ce que l'écran lisait avant / lit après) :

  | Scénario | Avant | Après | Gain |
  |---|---|---|---|
  | Ouverture de l'écran de saisie | 5 667,3 kB gzip (2 tables entières) | **1,8 kB gzip** (`search?fields=full&size=10` + `createdFrom=<jour>&size=1`) | **×3204** |

- **Décision contre-intuitive assumée** : QuickEntry lit la **projection
  complète** (`fields=full`), pas la projection légère, parce que le badge
  « réponse officielle » a besoin de `formulation_ar` pour la correspondance
  FR/AR normalisée de `findQaForQuestion`. Coût mesuré de la projection complète :
  **1,5 kB gzip** pour 10 lignes — le gain de zéro régression fonctionnelle
  dépasse le gain de la colonne économisée.
- **Vérification** : `npm run verify` vert (typecheck 0, lint 0 erreur,
  build, budgets) ; sondes HTTP rejouées (recherche `fields=full`, compteur du
  jour, agrégats) ; **harnais CDP jetable** sur le build de production : 5/5 cas
  verts, aucune erreur console.

### D.3 — Réponses officielles (dernier écran de la table Q/R)

- **Fichiers** : `src/features/official-answers/OfficialAnswers.tsx`,
  `src/lib/qa.ts`, `src/lib/api/qa.ts`, `src/lib/api/types.ts`, `src/mocks/*` ;
  back : `QaQuery`, `QaServiceImpl`, `QaPairRepository`, `QaController`, `QaStats`.
- **Constat** : c'était le **dernier écran** à télécharger la table **Q/R** en
  entier (`GET /qa?status=published`) puis à la découper localement.

  > **Correction (revue du code du 18/10)** : le titre « dernier écran » vise la
  > table Q/R. **Quatre écrans lisent encore la table des questions en entier**
  > par l'endpoint hérité `GET /questions?sort=` (aucun `page`/`size`) :
  > `Pipeline.tsx:20`, `DataQuality.tsx:25`, `MyEntries.tsx:28` et
  > `Ranking.tsx:68` — ce dernier télécharge aussi `GET /qa` en entier
  > (`Ranking.tsx:68`). Ils restent donc au § « Reste à faire » ci-dessus, tout
  > comme les 4 réchauffages de `prefetchCommonData()` (`prefetch.ts:31-34`).

  La barre de pages
  existait déjà, mais elle était **masquée dès qu'il n'y avait qu'une seule
  page** — donc toujours, avec 8 réponses publiées et une taille de page à 20.
- **Changements**
  1. Backend étendu de façon **additive** (rétro-compatibilité vérifiée) :
     `/qa/search` gagne `lang` (« a une formulation arabe »), `publishedFrom`
     (ISO date ou instant, bornes de journée UTC) et `sort=recent|alpha`, et
     accepte une **liste CSV de catégories** — une sous-direction côté front est
     un *ensemble* de catégories ; sans le pousser au serveur, la barre de pages
     mentirait. Nouvelle route `GET /qa/stats` (total publié, dernière mise à
     jour, comptes par catégorie), agrégée en SQL comme pour les questions.
  2. L'écran se découpe en **deux modes** :
     - *parcours* (aucune recherche, ou recherche < `minQueryLength`) : une page
       serveur `searchPublishedQa({ status:'published', category, sort, dir,
       lang, publishedFrom, page, size })` + `/qa/stats` pour l'en-tête, la
       ligne de résultats et la colonne des catégories ;
     - *recherche* (recherche active) : le classement FR/AR local
       (`tokenize` + `scoreQaDoc`) est **conservé tel quel**, sur la liste
       publiée servie par cache.
  3. La barre de pages est désormais **toujours visible dès qu'il y a un
     résultat** (« 1–8 / 8 », Précédent / Suivant désactivés sur une seule
     page) — c'est le changement demandé sur cet écran.
  4. Compteurs de catégories et « dernière mise à jour » viennent de
     `/qa/stats` : plus aucune lecture de la table pour les afficher.
  5. L'export CSV garde son comportement (toutes les lignes correspondantes) en
     parcourant le contrat paginé (200 lignes/aller-retour, borné à 25 pages =
     5 000 lignes : la table Q/R est la petite, contrairement aux questions).
  6. Réinitialisation de page repliée dans les gestionnaires (débounce + chaque
     sélecteur de filtre), squelette au **premier** chargement seulement,
     `aria-busy` pendant les pages suivantes.
- **Décision assumée — la recherche reste locale** : le `q` du serveur est un
  `ILIKE %q%`, sans la normalisation FR/AR du front (diacritiques, variantes,
  arabe). Déporter le classement sur le serveur aurait **cassé sa tolérance**.
  Le parcours — le cas chaud, une vingtaine de lignes — est paginé ; la
  recherche garde son classement exact, au prix de son téléchargement complet
  (déjà servi par cache partagé avec QuickEntry).
- **Mesure** (`npm run size:payload`, ce que l'écran met réellement sur le fil) :

  | Scénario | Avant | Après | Gain |
  |---|---|---|---|
  | Ouverture de l'écran | 120,1 kB gzip (1 382 lignes publiées) | **3,4 kB gzip** (`fields=full&size=20` + `/qa/stats`) | **×35** |
  | Changement de page / de filtre | — | 3,2 kB gzip | — |
  | Recherche textuelle | 120,1 kB gzip | 120,1 kB gzip (inchangé, cache partagé) | ×1 |

- **Vérification**
  - `npm run verify` vert : typecheck 0, lint **8 avertissements préexistants**
    (0 nouveau), build, budgets (entrée **79,70 kB** / 150).
  - Sondes HTTP : **21/21** — `/qa/stats`, pagination, tri `alpha`/`recent`,
    `lang`, `publishedFrom`, catégorie simple **et** CSV, rétro-compatibilité
    (appel sans les nouveaux paramètres + endpoint non paginé conservé),
    clamp de `size`.
  - Harnais CDP sur le **build de production** (28 réponses publiées) : **26/26**
    — barre de pages visible et fonctionnelle (page 1 → 2, lignes distinctes,
    requête `page=1` côté serveur), filtre catégorie poussé au serveur et
    réducteur, recherche **toujours locale** (aucune `/qa/search?q=` sur tout le
    parcours), `dir=rtl` en arabe, zéro erreur console.
  - Page unique sur le jeu réel (8 réponses) : **7/7** — « 1–8 / 8 », boutons
    Précédent / Suivant désactivés.
  - Jeu de démonstration restauré : 17 questions / 14 Q/R / **0 notification**
    (les lignes de test de la bascule ont été supprimées ; il n'existe pas de
    `DELETE /qa` — nettoyage SQL).

La cloche d'en-tête (`src/features/notifications/NotificationBell.tsx`)
ajoute un abonnement réseau permanent. Coût **mesuré** :

| Indicateur | Valeur | Commentaire |
|---|---|---|
| Réponse de l'API (30 notifications) | 559–997 B brut, **≈ 0,3 kB gzip** | `GET /notifications?limit=30` |
| Fréquence | 1 requête / 60 s | **nulle** onglet masqué (`document.hidden`) |
| Coût sur le bundle d'entrée | +2,9 kB gzip (76,78 → **79,67 kB** / 150) | composant + module API, aucune dépendance ajoutée |

C'est acceptable au regard des budgets (large marge sur les 150 kB, charge
réseau négligeable, aucune requête en arrière-plan), mais c'est **un coût
conscient**, pas un gain : il est donc consigné ici. Détail du contrat et des
règles d'accessibilité dans `docs/notifications.md`.

---

## Phase 2 — Administration & session (18/10)

**Mesure bundle** : entrée **79,70 → 82,46 kB** gzip (+2,76 kB pour les deux
onglets d'administration, leurs modules API, les clés i18n, la parité MSW et le
catalogue d'icônes — **aucune dépendance runtime nouvelle**) ; tous les budgets
restent verts (CSS 8,19/15, plus gros chunk de route 10,38/20 = `AdminSettings`).

### 2.1 / 2.2 — Comptes utilisateurs (back `0930dab`, front `e13a28f`)

- **Back** : `UserAdminController` + `UserAdminService` — liste paginée
  `PageResponse` (`q`, `role`, `active`), création, PATCH rôle/activation,
  reset de mot de passe renvoyé **une seule fois** (jamais journalisé) ;
  l'admin connecté ne peut ni se désactiver ni perdre son rôle.
- **Front** : `src/lib/api/admin-users.ts` + onglet `UsersTab` branché API —
  pagination serveur, recherche débouncée, filtre rôle/statut, squelettes au
  premier rendu + retry, erreurs i18n par statut HTTP ; parité MSW
  `/admin/users`.
- **Vérifications** : `npm run verify` vert ; **harnais CDP 25/25** sur build de
  production + backend réel (création, changement de rôle, activation, reset,
  403 agent, FR/AR-RTL, 0 erreur console).

### 2.3 — Logout & révocation (`4a540d6`)

- Le logout front envoie désormais le cookie (`credentials: 'include'`) **et**
  le refresh token en corps en repli.
- **Décision consignée** : l'access token garde ses 15 min après logout — seule
  la révocation du refresh est immédiate ; une blacklist d'access tokens
  coûterait une lecture DB par requête (refusée).
- **Reste** : accepter le corps côté back (`AuthenticationController.logout`
  ne lit que le cookie) + vérif E2E (ancien refresh → 401, cookies/localStorage
  nettoyés, aucun token dans les logs).

### 2.4 — CRUD catégories (back `266ece0` + `704bec5`, front `f94ae23`)

- **Back** : entité `_category` (`code` slug **immuable**, 7 couleurs validées,
  libellés FR/AR), soft delete (`DELETE /{id}` → `active=false`, les questions
  existantes conservent leur catégorie) + hard delete `/permanent` réservé
  ADMIN, seed idempotent de **10 défauts** ; `/search` corrigé pour renvoyer
  `PageResponse` (aligné sur `/admin/users`).
- **Front** : `src/lib/api/admin-categories.ts` + `CategoriesTab` extrait
  d'`AdminSettings.tsx` — pagination serveur 15/page, recherche débouncée
  300 ms, filtre statut, slug auto depuis le libellé FR, dialog
  création/édition, toggle actif `Power`/`PowerOff` (remplace les icônes
  utilisateur), suppression confirmée, codes HTTP → i18n FR/AR ; catalogue
  d'icônes porté à **81** entrées groupées ; parité MSW `/admin/categories`.
- **Vérifications** : **24/24 sondes HTTP** sur :8087 (création 201, doublon
  409, couleur invalide 400, PATCH 200/400/404, soft delete 204 + masquage de
  la liste, 401 sans token, 403 agent, hard delete 204) ; `npm run verify` vert ;
  base vérifiée par SQL : 10 tables, 10 défauts seedées, 0 reste de test.
- **Vérifications navigateur** : harnais CDP **23/23** (build de production +
  backend réel) — pagination sur 2 pages, recherche et filtre statut poussés au
  serveur, slug auto, création 201, doublon 409 (message FR), PATCH, bascule
  activer/désactiver, suppression confirmée 204, AR/RTL + retour FR, 0 erreur
  console ; nettoyage intégral des lignes de test (9/9).

---

## Lot A — backend : journalisation propre + cache `/qa/stats` (19/10)

Analyse du 19/10 (lecture seule) : l'utilisateur a approuvé l'exécution des
lots A→F, **un lot après l'autre** (feu vert à chaque fin de lot). Le Lot A est
terminé — deux changements, deux commits back, harnais dédié.

### A1 — Journalisation propre en exploitation (back `cd7c7e0`)

- `application.yml` : `spring.jpa.show-sql: true → false` et
  `logging.level.web` / `org.springframework.web` : `DEBUG → INFO`.
- **Preuve** : après redémarrage et trafic réel (login + `/qa/stats` +
  `/admin/categories/search`), le nouveau process n'écrit que ses **29 lignes
  de démarrage** — 0 `Hibernate:`, 0 DEBUG. L'ancien run journalisait SQL +
  DEBUG pour **chaque requête** (écriture console/fichier par appel + fichier
  qui gonfle). Réactivation à la demande : `--spring.jpa.show-sql=true`,
  `--logging.level.web=DEBUG`.

### A2 — Cache 30 s sur `GET /qa/stats` (back `efe480a`)

- `QaServiceImpl.stats()` est un groupe-par-groupe sur toute la table publiée,
  interrogé par les tableaux de bord : résultat mis en cache 30 s (record
  immuable + `volatile`, **aucune dépendance nouvelle**), invalidé par toute
  écriture touchant les lignes publiées (création publiée, brouillon→publié,
  dépublication, édition d'une paire publiée) → une publication est visible à
  l'appel suivant, le reste se resynchronise dans la fenêtre de 30 s.
- **Recette** : harnais HTTP **9/9** — stats initial 0 ; POST d'une paire
  publiée → total=1 **immédiatement** (preuve d'invalidation à la création) ;
  2e paire → total=2 et 2 catégories ; `PUT` catégorie a→c → `by_category`
  à jour sans attendre le TTL ; deux appels consécutifs cohérents. Paires de
  harnais supprimées (0 restante en base).
- **Honnêteté de mesure** : à ce stade la base de recette est vide (0 paire) ;
  la latence brute n'est pas discriminante. Le gain attendu est réel **au
  volume cible** (50 000 lignes) où l'agrégat scanne la table à chaque
  ouverture de tableau de bord.

### Suite du programme (ordre validé, feu vert après chaque lot)

B — Phase 3 front (3.1 + 3.2 : pagination serveur des 4 écrans restants +
arbitrage `prefetchCommonData`) → C — Flyway baseline + index GIN `pg_trgm` →
D — filtre JWT allégé (1 SELECT+JOIN par requête → cache court) →
E — TBT de la connexion (profil CDP, allègement blobs/Onboarding) →
F — subset de polices (latin/arabe utiles uniquement).

---

## Lot B — front : pagination serveur des 4 écrans restants (en cours 19/10)

Feu vert du 19/10 pour le lot B. Prérequis back livrés d'abord (3 commits),
puis **un écran = un commit** (code + i18n FR/AR + parité MSW + mesure
AVANT/APRÈS + harnais CDP + présente entrée).

### B0 — prérequis back (`1727413`, `20dfc01`, `1cabd2a`)

- `GET /questions/{id}` : ligne complète (formulations, réponse guichet) pour
  ouvrir le tiroir de conversion depuis une ligne *lean*. Sondes 6/6 (201,
  forme, volume, 404 id inconnu).
- `GET /questions/search?sort=label` : tri alphabétique serveur (Classement).
  Sondes 5/5 (asc/desc). Les premières assertions du harnais étaient inversées
  (alpha < beta ⇒ asc renvoie `alpha` d'abord) — corrigées, le serveur
  triait déjà correctement.
- `GET /questions/coverage?ids=…` : `question_id → qa_id` de la **page
  courante** uniquement (unnest du `uuid[]` des paires publiées), record
  `QaCoverage` snake_case, cap 200 ids (= cap page), doublons dédupliqués.
  Sondes 9/9 (couverture partielle, ids inconnus → `[]`, uuid invalide → 400,
  > 200 ids → 400, ids absents → 400).

### B1 — Pipeline (front, ce commit)

- **AVANT** : `GET /questions?sort=volume` = **2 884,6 kB gzip** (table
  entière à 50 000 lignes) téléchargée pour peindre le kanban.
- **APRÈS** : 5 pages lean (`/questions/search?status=X&sort=volume&size=10`)
  + compteurs via `/questions/stats` = **7,0 kB gzip** — **×412**.
  Sections `PIPELINE` ajoutées à `size:payload` (brotli+gzip servis = servis).
- Les compteurs restent **exacts** : compte et Σ volume viennent des agrégats
  SQL (`by_status`), pas des 10 lignes affichées ; au-delà du top 10 la
  colonne affiche « +N autres (hors top 10) » (FR/AR). Glisser-déposer :
  PATCH puis refetch colonnes + compteurs.
- **Harnais CDP (backend réel :8087, prod build) : 11/11** — endpoints legacy
  abortés au navigateur : **aucune réponse 200** sur `/questions?sort=`, les
  5 pages servies 200, compteurs affichés (3, Σ6), tri volume décroissant,
  après PATCH le déplacement est visible serveur (2 / 1, Σ5 / Σ1),
  0 erreur console, nettoyage 0 restante.
- `prefetchCommonData()` : entrée `listQuestions('volume')` **conservée à ce
  stade** — son dernier consommateur (Classement) bascule en B4 ; l'entrée
  `listQuestions('created')` attend B2/B3 (règle 3.1 : on retire la ligne
  quand le dernier consommateur a migré). Les warm-up restants sont
  innocents pour l'écran (prouvé par l'abortion des legacy dans le harnais).
- Budgets bundle : vérification verte (`npm run verify`), chargement initial
  82,5 kB / 150, pipeline chunk inchangé au-dessus des budgets.

---

## Lot 0 — Vérité des mesures Lighthouse connexion (24/10)

Contradiction signalée : le rapport `lighthouse/login-mobile.json` de l'arbre
(19/10, jamais committé) donnait score 66 / LCP 3,2 s / TBT 1 310 ms, quand
`budgets.md` et la mesure de l'itération 3 ci-dessus (15/10) affichent
LCP 1,8 s / TBT 0 ms / score 99. Arbitrage par réitération.

**Protocole** : `npm run build` puis `npm run lh` ×5 consécutives sur la
connexion (Lighthouse 13.5.0, config mobile par défaut = Slow 4G simulé +
CPU ×4, `vite preview` dédié :4174, build de production du 24/10).

| Indicateur | 19/10 (rapport contesté) | 24/10 médiane ×5 | Cible | Verdict |
|---|---|---|---|---|
| Score performance | 66 | **99** (runs : 98/99/99/99/99) | ≥ 90 | ✅ |
| LCP | 3,2 s | **2,0 s** | ≤ 2,0 s | ✅ au budget, marge nulle |
| TBT (proxy INP) | 1 310 ms | **0 ms** | ≤ 100 ms | ✅ |
| FCP | 2,2 s | **1,6 s** | — | — |
| SI | 3,1 s | **1,6 s** | — | — |
| CLS | 0 | **0** | ≤ 0,05 | ✅ |

**Cause de la contradiction : artefact de mesure, pas une régression du
code.** Les audits internes du rapport du 19/10 montrent Style & Layout
2 747 ms, bootup-time 1,1 s et 9 tâches longues ; les traces des 5 passages
du 24/10 mesurent Style & Layout **117 ms**, bootup **0,1 s** et **0 tâche
longue**, à poids réseau identique (145 KiB transférés aux deux dates) et au
même SHA de chunk React (`react-DbbXdyw2.js`). Le 19/10, la machine était
saturée par des processus Chrome/Node résiduels du harnais CDP (incident
consigné ; machine redémarrée le 24/10). Le dépôt Git démarre au 18/10 : le
rapport du 15/10 committé dans `6b5a9d8` précède l'historique — un bisect
antérieur est impossible, mais la réitération le rend inutile. Le fichier de
l'arbre est remplacé par la 5e répétition du 24/10 ; la copie du 19/10 reste
archivée hors du dépôt.

**Conséquences** :
- `budgets.md` (tableau Web Vitals) et `roadmap.md` (§ Mesure & docs) : LCP
  mesuré porté à **2,0 s**, statut ✅ **au budget exact** — aucune marge, à
  surveiller avant le chantier polices (F).
- **Chantier E (TBT connexion) annulé** : TBT médian 0 ms, 0 tâche longue
  détectée, INP proxy conforme — rien à profiler, rien à alléger (les blobs
  animés et l'Onboarding ne produisent aucun blocage mesurable). La cible
  « seulement si le Lot 0 confirme un TBT élevé » n'est pas atteinte.
- Les valeurs 1,8 s / score 99 de l'itération 3 (15/10) restent exactes comme
  enregistrement historique ; l'état du 24/10 (bundle un peu plus chargé par
  les lots A-B) mesure LCP 2,0 s — la dérive +0,2 s depuis l'itération 3 est
  réelle mais reste dans le budget.

---

## Lot B — Qualité des données (25/10)

L'écran « Qualité des données » quitte le téléchargement de la table entière.
Numérotation du plan du 24/10 : c'est l'écran B3 (B2 = Mes saisies, B4 =
Classement) — le code était écrit le 19/10, le harnais CDP n'avait jamais
passé au vert (incident machine) ; il passe **14/14 le 25/10**.

- **AVANT** : `listQuestions('created')` (table entière, 2 782,1 kB gzip à
  volume cible 50 000) puis filtres doublon/issue recalculés dans le
  navigateur — le comparateur de doublons était un O(n²) client.
- **APRÈS** : 4 sondes `size=1` (totaux d'onglets) + une page `size=15` de
  l'onglet actif via `GET /questions/search?issue=<code>&sort=created&dir=desc`
  — **0,9 kB gzip (×3031)**. Tri, page et filtres (`no-category`, `no-arabic`,
  `to-review`, doublons par self-join SQL) calculés côté serveur.
- `issue=` existe dans le back **depuis la socle phase 0** — aucun endpoint
  nouveau, pas de sondes HTTP dédiées ; le harnais exerce le back réel.
- Écritures : PATCH catégorie ou statut puis recharge des totaux + de la page
  (le compteur d'onglet bascule visible du serveur). Export CSV paginé :
  `searchQuestionsFull({issue, size:200})`, plafond 25 pages, sous le filtre
  courant de l'onglet.
- Pager partagé `src/design/Pager.tsx` — premier consommateur (1-based,
  fenêtre de pages, chevrons RTL, `aria-*` sur `common.previous/next`,
  compteurs `.tnum`).
- **Harnais CDP** (build de production, back réel db_security_ci, run 25/10)
  **14/14** — 0 réponse 200 sur `/questions?` (legacy aborté au navigateur),
  4 sondes ×1 + pages servies, compteurs d'onglets serveur exacts **2/1/2/0**
  avec 3 lignes semées (2 doublons sans catégorie, 1 bilingue, 1 sans arabe),
  affectation de catégorie via le sélecteur → onglet sans catégorie 2→1,
  onglet doublons demande `issue=duplicates&size=15` et liste les 2 membres,
  export `fields=full size=200` sous le filtre courant, 0 erreur console,
  nettoyage intégral (0 restante). Deux corrections du harnais avant le vert :
  l'assertion de semis du pipeline était hors de son bloc (elle tournait pour
  toutes les suites) et les lignes « bilingues » du semis devaient lier
  `formulation_ar` (snake_case `@JsonProperty` du DTO, camelCase ignoré).
- Parité MSW : payloads/handlers `issue=` comparés aux définitions SQL back.

---

## Lot B — Mes saisies (25/10)

L'écran de l'agent quitte le tout-téléchargé : contrat paginé **scopé par
l'identité JWT**. Numérotation du plan du 24/10 : c'est l'écran B2.

- **AVANT** : `listQuestions('created')` — 2 782,1 kB gzip à volume cible —
  filtre « du jour » et KPI recalculés dans le navigateur, et **aucune
  séparation entre agents** (« Mes saisies » incluait les captations des
  autres ; préexistant, jamais corrigé).
- **Back** (commit séparé) : `GET /questions/search` gagne `mine=true`
  (l'identité vient du token, jamais du corps de requête) et
  `volumeFrom=<n>`. rétro-compat prouvée par sondes : sans `mine`, agent et
  admin voient toutes les lignes du jour (comportement hérité inchangé).
  **Sondes HTTP 8/8** — agent `mine=true` → 3/3 les siennes, admin `mine=true`
  → 1/1, `volumeFrom=2` → les volumes 1 exclus, 4 lignes vues sans `mine`.
- **APRÈS** : page 15 `search?mine=true&createdFrom=<jour>` (1,3 kB gzip) +
  2 sondes `size=1` (total du jour 0,3 + réutilisation `volume>=2` 0,3) =
  **1,8 kB gzip (×1557)**.
- KPI « temps moyen » **supprimé** : il était fabriqué (`20 + Math.random()`;
  aucun temps d'entrée n'est capturé nulle part). Les deux KPI réels restent :
  total du jour (compteur serveur) et taux de réutilisation (sonde
  `volumeFrom`, 2/3 affiché en tendance). Grille 2 colonnes.
- Annuler/Restaurer : le snapshot **complet** est récupéré par
  `GET /questions/{id}` **avant** suppression (le restore recrée la ligne
  entière, formulations comprises) — `getQuestion` ajouté à la couche API.
- Export CSV paginé `fields=full size=200` (25 pages max) sous le scope du
  jour.
- `prefetchCommonData()` : entrée `listQuestions('created')` **retirée dans ce
  commit** (dernier consommateur migré).
- Parité MSW : `volumeFrom` filtré par payloads ; `mine` est un no-op
  documenté (le jeu de développement n'a qu'un propriétaire).
- **Harnais CDP** (build de production, back réel, agent, run 25/10)
  **13/13** — 0 réponse 200 sur `/questions?` (legacy aborté), page
  `mine=true&createdFrom=<jour>&size=15` servie, sonde
  `volumeFrom=2&size=1` servie, KPI affichés = compteurs serveur (3 et 67%),
  3 lignes triées `created desc`, annulation (bannière + suppression) puis
  restauration complète, export sous le scope, 0 erreur console (hors 401
  d'amorçage), nettoyage intégral. Deux corrections du harnais avant le vert :
  le semis parallèle créait des `created_at` quasi identiques (ordre non
  déterministe) → semis séquentiel ; l'assertion « a3 en première ligne »
  supposait un ordre que des POST concurrents ne garantissaient pas.

---

## Lot B — Classement (25/10)

Le dernier écran du lot : il était le seul à télécharger **deux tables
entières** — la question triée par volume + la liste de toutes les Q/R —
pour un seul écran de conversion.

- **AVANT** : `listQuestions('volume')` (2 884,6 kB gzip à volume cible) +
  `GET /qa` toutes paires (172,6 kB) = **3 057,2 kB gzip** ; filtre, tri,
  pagination, badge « couverte par une Q/R », KPI et export tous
  recalculés côté navigateur.
- **Back** : aucun changement (le serveur servait déjà le contrat :
  `sort=label` du Lot B0b et `GET /questions/coverage?ids=` du Lot B0c).
- **APRÈS** : une page courante `fields=full&size=10` (1,5 kB — formulations
  AR visibles par défaut incluses) + la coverage **page-scopée** des ids
  affichés (0,0 kB : **borne conservatrice**, ids factices du cible) +
  `/questions/stats` (2,1 kB) = **3,7 kB gzip (×837)**.
- KPI « Q/R publiées » : servi par `published_qa` de `/questions/stats`
  — **un seul agrégat**, pas d'appel `/qa/stats` (compte identique :
  nombre de paires en status `published`).
- **Tri/filtre/recherche 100 % serveur** ; la recherche saisie est
  débouncée 300 ms (une requête par pause, plus une par frappe) ;
  deep-link depuis « Réponses officielles » : la paire est chargée par
  `getQaPair(id)` à l'ouverture du tiroir — plus aucun téléchargement
  de table pour pré-remplir ; sélection « tout » **limitée à la page
  servie** ; export paginé `fields=full size=200` (25 pages max).
- **`prefetchCommonData()`** : les 2 entrées de tables entières sont
  **retirées dans ce commit** (dernier consommateur migré). Reste au
  boot : agrégats + page de saisie rapide + `listQaPairs('published')`
  (voir §3.2) + badge notifications.
- Parité MSW : `GET /questions/coverage` défini **avant** la route
  paramétrée `/questions/:id` (sinon `coverage` est mangé comme id),
  tri `sort=label` ajouté aux payloads.
- **Harnais CDP** (build de production, back réel, superviseur,
  25/10) **17/17** — 0 réponse 200 sur `/questions?` ni `/qa?`,
  page `fields=full&size=10` servie, coverage `?ids=` servie, KPI
  affichés = compteurs serveur (3 questions / Σ9 / 1 publiée),
  badge « Couverte par une Q/R », lot : sélection de la page puis 3
  `PATCH 200`, tiroir conversion **prérempli depuis la ligne** (aucun
  `GET /qa/<id>` au boot), export paginé, bascule arabe : direction
  RTL + libellés AR, 0 erreur console, nettoyage intégral (questions
  par API, paire Q/R par psql — pas de route `DELETE /qa`).

---

## Saisie rapide — reclassement des suggestions au +1 (25/10)

Demande utilisateur : quand le volume d'une suggestion augmente, elle doit
remonter **immédiatement** à sa nouvelle place, sans glisser manuellement ni
attendre un rechargement.

- Le `+1` calcule le volume suivant, applique le décalage optimiste et
  **re-trie la liste localement** (volume décroissant, départage par id)
  dans le même rendu — aucune requête de liste, la page servie reste
  en place (0 refetch, mesuré).
- Le `PATCH { volume }` part en tâche de fond ; en cas d'échec, retour au
  volume et à l'ordre antérieurs avec toast d'erreur.
- Harnais CDP (build de production, back réel, 25/10) **7/7** : ordre
  initial serveur a3/a2/a1 (volumes 5/3/2), deux clics `+1` sur a1 →
  ordre affiché **a3, a1, a2 en temps réel** (volumes 5×/4×/3×,
  flash de confirmation sur la carte), 2 `PATCH 200`, 0 refetch de page,
  console propre, nettoyage 0 ligne restante.
- Aucun budget consommé : le tri opère sur la page servie (10 suggestions),
  mesuré instantané ; les budgets formels 4.1 (« +1 < 50 ms ») restent à
  mesurer au chantier 4.1.

---

## Lot B — Arbitrage 3.2 : fin des réchauffages à table entière (25/10)

Feu vert du 25/10 pour l'**Option B** (roadmap §3.2) : la dernière lecture de
table entière du démarrage, `listQaPairs('published')`, quitte
`prefetchCommonData()`. Elle téléchargeait les 120,1 kB gzip de la liste
publiée (1 382 paires au volume cible) à chaque ouverture de session, alors
que ses deux consommateurs restants peuvent vivre sans.

- **Mesure du boot** (`prefetch.ts` + back réel, gzip) : **AVANT** = 123,7 kB
  (hors badge) — **APRÈS** = **4,6 kB mesuré** : agrégats 2,1 + page saisie
  rapide 1,5 + badge notifications 0,9 (12 lignes réelles du back) ; **≈ 6,0
  kB** au plafond des 30 notifications (estimation linéaire gzip). Budget
  « Connexion ≤ 10 kB » respecté ; l'exception « recherche FR/AR locale » est
  **levée** (`budgets.md`).
- **Réponses officielles** : la recherche locale FR/AR (scoring `scoreQaDoc`
  sur la table entière, décision D.3 du 18/10) passe au **moteur paginé
  serveur** `/qa/search` (livré B0a) — une requête débouncée 250 ms par pause
  du clavier, abortée comme le mode navigation ; catégorie (CSV), `lang` et
  `publishedFrom` poussés au serveur ; l'export/collecte réutilise le même
  `serverParams` (toujours 200 lignes/aller-retour, plafond 25 pages). Un
  memo `filtered` local et la correspondance sur le **corps** des réponses
  disparaissent (question de référence + variantes uniquement).
- **Tri « Pertinence » supprimé** : le back ne classe pas par tokens —
  conserver l'option releverait d'un mensonge, l'ordre est celui du serveur
  (« récentes » ou A–Z). Le re-surlignage FR/AR des résultats rendus reste
  local (`tokenize`), à affichage seul.
- **Saisie rapide** : le badge « Réponse officielle disponible » (ancien
  `findQaForQuestion` sur la table entière) passe à la **coverage
  page-scopée** `GET /questions/coverage` (B0c) des ids servis — clé d'effet
  = chaîne des ids joints en `useMemo`, invariante au tri : le reclassement
  temps réel au `+1` **ne refetch pas la coverage**. L'ouverture de la
  réponse en tiroir fait **un seul** `GET /qa/<id>` à la demande
  (`fetchPublishedQaById`).
- `prefetch.ts` : il reste **3 entrées** toutes petites (stats + page de
  saisie + badge). `fetchPublishedQa`, `buildLabelIndex`, `findQaForQuestion`
  et `buildCoverageIndex` n'ont plus d'écran consommateur (cas `fetchPublishedQaById`
  conservé pour le deep-link D.3). **Parité MSW** : aucune route nouvelle —
  `/qa/search` et `/questions/coverage` existaient depuis B0a/B0c.
- **Harnais CDP** (build de production + back réel, run 25/10) :
  - nouvelle suite **qa 11/11** — 0 réponse 200 sur `/qa?` sur toute la vie
    de l'écran (navigation, recherche, détail, export), pages servies par
    `/qa/search?fields=full&status=published`, recherche servie typée
    `q=<stamp>` en **1** requête, 2 correspondances rendues, tiroir peint
    avec la réponse, export `size=200` paginé, console propre, nettoyage 0
    restante ;
  - **quickentry 9/9** (2 assertions nouvelles) — badge alimenté par
    `coverage?ids=` (1 appel encodant les ids de la page) et **0 table Q/R
    entière au boot** ;
  - **ranking 17/17** (régression, intact).
- Un point de harnais faussement vert a été détecté au passage : l'URL de
  navigation des suites doit être **sans slash** après le `#`
  (`#official-answers`) — le `parseHash` de l'app lit `hash.slice(1)` et
  cherche l'identifiant **sans** `/`.

**Coûts UX assumés** (du feu vert) : la recherche n'est plus instantanée
(débounce + aller-retour serveur visible) ; le classement des correspondances
est serveur (récence / A–Z), la « Pertinence » n'existe plus ; la
correspondance ne couvre plus le corps ni le rattrapage par libellé des
paires liées sans `source_question_ids` (la coverage est stricte sur les
sources).

---

## Robustesse back — JWT expiré : 500 → 401 (25/10)

Incident remonté depuis la console de développement : en rouvrant le front
avec un access token expiré en localStorage (TTL 15 min), les 4 requêtes de
boot répondaient **HTTP 500** et chaque requête écrivait un stack
`ExpiredJwtException` d'une cinquantaine de lignes à la console.

- **Cause** : `JwtAuthenticationFilter` laissait sortir l'exception jjwt
  (expiration, token mal formé, signature) jusqu'au dispatcher → 500. Le flux
  front **401 → refresh (single-flight) → retry** (`client.ts`, livré 2.3)
  réagit au 401 et était donc **neutralisé** : la session restait bloquée
  jusqu'à déconnexion manuelle.
- **Correctif** (back `5006812`, 1 fichier) : le bloc d'extraction est protégé
  par `catch (JwtException | IllegalArgumentException | AuthenticationException)`
  — couvre l'expiration, un token mal formé, une signature invalide et un
  utilisateur disparu/désactivé. La requête continue **non authentifiée** ;
  `Http401UnauthorizedEntryPoint` (déjà câblé) répond 401, le front rafraîchit
  (refresh token 15 jours) et rejoue la requête, ou renvoie au login si le
  refresh est lui-même épuisé. Journalisation **WARN une ligne**
  (`JWT rejeté (ExpiredJwtException) : GET /api/v1/…`), zéro stack — hygiène
  du lot A1 conservée.
- **Sondes** (25/10, :8086 + :8087) : token expiré auto-signé HS256 → **401**
  (plus 500) ; `Bearer garbage` → 401 ; sans token → 401 ; login agent → 200
  et `/questions/stats` 200 ; flux E2E = 401 → `POST /auth/refresh-token`
  → 200 → retry 200. Harnais de production : pipeline 11/11, qa 11/11,
  quickentry 9/9, ranking 17/17 — dont **PATCH 200** de nouveau (l'incident
  collatéral de classes Lombok partielles du build interrompu, vu en 500 sur
  les `PATCH /questions/<id>`, est éliminé par le clean rebuild).
- **Aucun changement front** : le client HTTP gérait déjà le 401 correctement ;
  le commit front est limité à cette entrée de journal (docs).
- Reste observé (hors périmètre du jour) : l'entry point logge à **ERROR**
  une ligne par 401 (`Unauthorized error: …`) — déjà le cas avant ce correctif,
  à rabaisser un jour en DEBUG si la bruitologie du lot A1 s'étend à la
  sécurité.

---

## Lot C — back : migrations suivies + index trigrammes de recherche (25/10)

Deux chantiers back livrés ensemble (feu vert du 25/10) pour préparer la
recherche serveur au volume cible :

- **Migrations suivies (Flyway)** : Boot 4 éclate ses auto-configurations par
  module et le starter Flyway n'est pas au dépôt local hors-ligne — le
  branchement est manuel (`FlywayMigrationConfig`, `SmartInitializingSingleton` :
  un échec de migration **échoue le démarrage**, rien ne passe sous silence),
  `flyway-core` + `flyway-database-postgresql` épinglés **10.20.1** (présents
  en cache, mécanisme « junit 6.0.3 / surefire 3.5.6 »). `baseline-on-migrate` :
  les bases existantes (dev *db_security* + CI *db_security_ci*) reçoivent le
  repère de baseline (version 1) puis jouent les tickets suivants ; le
  `ddl-auto: update` d'hibernate reste le créateur de schéma, le lot DDL de
  Flyway est **additif** (index), l'ordre d'exécution reste sans risque.
- **Index trigrammes (pg_trgm)** : `V2__gin_trgm_search.sql` crée l'extension
  puis 5 index d'expression `gin ((lower(col)) gin_trgm_ops)` qui servent
  *exactement* les prédicats des deux moteurs paginés serveur —
  `lower(label)`, `lower(formulation_ar)`, `lower(formulation_darija)`
  (questions) ; `lower(ref_question_fr)`, `lower(ref_question_ar)` (Q/R).
  Les deux `specOf` abandonnent `coalesce(col, '')` : NULL est exclu par
  `like` exactement comme la valeur vide et le SQL généré
  `lower(col) LIKE ?` colle désormais lettre pour lettre à l'expression
  indexée. Branche `variants` (`text[]`) non indexable : `array_to_string`
  est **STABLE** dans `pg_proc` et un index n'accepte que du IMMUTABLE —
  elle reste un bras séquentiel du boolean OR (consigné en tête du ticket).
- **Mesures** : banc psql jetable, 50 000 lignes, `lower(col) LIKE '%…%'` :
  seq scan **23,4 ms → Bitmap Index Scan 0,11 ms (~×210)** ; sur la base dev
  (17 questions) le planificateur reste en seq scan — attendu — et le chemin
  index est retenu sous `enable_seqscan=off` (EXPLAIN, `idx_qa_pairs_ref_question_fr_trgm`).
  Bases réelles : baseline + V2 appliquées au premier boot (relance IDE
  avec devtools) — « Flyway: 1 migration(s) applied, schema version 2 » ;
  deuxième boot : « up to date (0 applied) », idempotence.
- **Harnais** (production + back réel, run 25/10) : qa **11/11**,
  quickentry **9/9**, ranking **17/17**, pipeline **11/11** — résultats de
  recherche identiques, `PATCH` 200, consoles propres.
- Commit back **`35844a5`** ; aucun changement front (ce commit journal seulement).

## Suite A1 — la ligne 401 passe à DEBUG (25/10)

Complément au correctif « JWT expiré → 401 » (back `5006812`) : une requête
sans token qui atteint l'entry point est un événement d'exploitation routine
(session expirée rafraîchie en 401 + retry). Le filtre journalise déjà une
ligne WARN sans stack ; le jumeau ERROR de l'entry point
(`Http401UnauthorizedEntryPoint`) la doublait une fois par 401. Message
compact DEBUG `Unauthorized (401) on <METHOD> <path>`, réactivable à la
demande ; le corps JSON 401 est inchangé. Commit back **`11356d6`**.

---

## Préchargement de police — plus de police morte à l'ouverture AR (25/10)

Warning remonté « ressource préchargée `inter-latin.woff2` jamais utilisée »
(Vite :5173, réproductible en build de production côté AR) : le
`<link rel="preload" as="font" href="inter-latin">` statique part en vol
**avant** le script inline qui l'échange vers cairo-arabic quand
`app-lang = ar` — 20 kB morts à chaque boot AR, console bruitée.

- **Correctif** (front, commit du jour) : plus de `<link>` statique ; un
  script inline en `<head>`, exécuté **avant toute ressource**, crée le
  preload avec le bon `href` et pose `lang`/`dir` (comportement inchangé,
  sans flash).
- **Mesures CDP** (production + preview 25/10) : **FR** — preload
  `inter-latin` consommé, **0 warning** ; **AR** — **0 warning**, il ne
  télécharge **plus du tout** `inter-latin` (≈ 20 kB économisés par boot),
  les faces `cairo-arabic` / `cairo-latin` partent du `@font-face` à la
  demande en 95-169 ms (intranet, fichiers locaux). Un preload AR a été
  testé puis **rejeté** : le cache de préchargement n'était pas réutilisé
  (la face repartait en revalidation réseau) — warning systémique pour un
  gain nul, détaillé en « Changements rejetés ».
- Coût assumé AR : ~90-170 ms au premier chargement de police (contre 0
  quand un preload tombait juste) ; à l'inverse, plus aucun boot AR ne meurt
  sur un fetch inutile. Harnais pipeline 11/11 après changement ; `verify`
  vert (0 erreur).

---

## Lot D — filtre JWT allégé : cache utilisateur court (25/10)

Chaque requête authentifiée payait un chargement utilisateur complet
(`findByEmail` + `EntityGraph` rôle → privilèges : 1 `SELECT` + JOIN) dans le
filtre JWT, alors que le token prouve déjà l'identité (signature + expiration).
Le lot D introduit `AuthenticatedUserCache` : UserDetails du sujet JWT caché
**5 s**, chargement atomique par clé (`computeIfAbsent` — une rafale = 1 seul
SELECT), pas de cache négatif (échec → rejoué à la requête suivante), plafond
sécurité 1 000 entrées.

- **Fraîcheur** : toute écriture de compte évite l'entrée immédiatement
  (`AdminUserServiceImpl.update` — rôle/actif — et `resetPassword`) → le
  changement est appliqué à la requête suivante ; le TTL borne à 5 s le reste
  (édition directe en base). Le login ne passe pas par le cache (vérification
  du mot de passe toujours fraîche).
- **Mesures** (show-sql, back :8088, protocole identique avant/après : login +
  4 requêtes simultanées + 2 au-delà du TTL à 6,5 s) : **11 → 7** SELECT
  users — rafale **4 → 1**, rechargement après TTL **2 → 1** (expiration du
  TTL observée en production réelle), login inchangé à 2 (par conception).
  Le boot front typique (4 appels ciblés) passe de 4 à 1.
- **Vérifications** : `mvn test` **5/5** (4 nouveaux tests
  `AuthenticatedUserCacheTest` : rafale/TTL/éviction/échec) ; sondes
  JWT 401/refresh **ALL GREEN** ; harnais **pipeline 11/11, qa 11/11,
  quickentry 9/9, ranking 17/17**.
- Commit back **`a32d0ae`** ; aucun changement front (ce commit journal
  seulement).

---

## UI/UX Pipeline — refonte visuelle + révélation au survol (25/10)

Demande utilisateur : version « ultra moderne et fluide » de l'écran
Pipeline (Collecte → Regroupement → Revue → Q/R → Publication) sans
toucher aux principes métier.

- **Design** : en-tête + stepper du cycle (puces colorées par étape,
  compteurs exacts de `/questions/stats`, flèches `rtl:rotate-180`) ;
  colonnes arrondies avec liseré d'accent dégradé par étape (palette
  Badge), badge + compteur `tnum` + `Σ` exacts, état vide propre ;
  cartes avec poignée au survol, micro-élévations, chip `×N`,
  animations d'entrée en cascade (`app-fade-in/app-slide-up`,
  `motion-reduce` géré), teinte permis/interdit pendant le glisser.
- **Révélation au survol** : couverture verre sombre sur la carte
  (`bg-[#0f172af2]` + `backdrop-blur-sm`) qui affiche le libellé
  complet non tronqué. Couche `visibility`-basée : absente de
  `innerText`, l'ordre asserté par le harnais reste exact.
- **Métier inchangé** : 5 pages `size=10` volume desc + stats,
  transitions configurées, `patchQuestion` + `reloadKey`, note
  d'overflow, i18n FR/AR, aucun nouvel appel réseau.
- **Leçon design system (grave)** : les couleurs tokens sont des
  `var(--app-*)` en couleur complète — Tailwind **ne génère pas** les
  classes à modificateur d'opacité (`bg-primary-50/40`, `ring-…/60`,
  `bg-neutral-900/95`) : elles passent à la trappe *en silence*.
  Seules `white/NN` compilent (hex littéral). Tout alpha doit passer
  par la hex+alpha en valeur arbitraire (`bg-[#0f172af2]`). **13
  classes mortes préexistantes repérées dans 11 fichiers** (scrims
  Dialog/Drawer/CommandPalette/Sidebar/Onboarding `-900/30–40`, Login
  `-500/15`, DataQuality/Import/QuickEntry/Ranking/NotificationBell
  `-50/30–70`) — lot de correction à venir.
- **Harnais** : zone colonne détectée via `div[data-pipeline-col]`
  (sélecteur mis à jour, garanties inchangées) ; pipeline **11/11** —
  compteur 3, Σ6, tri décroissant, PATCH 200, Σ5/Σ1 après déplacement,
  console propre. `npm run verify` vert (0 erreur, 9 warnings
  préexistants), Pipeline 7,40 kB (2,71 gzip), budgets OK.

---

## Design system — classes `/alpha` mortes remplacées par `color-mix` (25/10)

Découverte faite pendant la refonte Pipeline : la palette tokens est en
`var(--app-*)` couleur complète — Tailwind **n'assemble pas** l'opacité
dessus et *abandonne silencieusement* les classes à modificateur
(`/30`, `/40`…). Seules les couleurs littérales (`white`) passent.

- **Motif officiel** désormais : alpha en valeur arbitraire,
  `bg-[color-mix(in_srgb,var(--app-<shade>)_NN%,transparent)]` — alpha
  exact, généré à coup sûr, et **fidèle au thème runtime** (contrairement
  à un hex figé).
- **14 sites sur 12 fichiers corrigés** : scrims
  Dialog/Drawer/CommandPalette/Onboarding/Sidebar (`neutral-900`
  30–40 %), blobs Login (`primary-500`/`accent-500` 15 %), pied de
  pagination DataQuality, hover zone-drop et rangées d'erreur Import,
  notification non lue (NotificationBell), panneau résumé QuickEntry,
  ligne sélectionnée Ranking, et couverture de survol du Pipeline
  (`neutral-900` 95 %, alignée au motif).
- **Effet visible le plus net** : les **scrims de dialogues/tiroirs
  redeviennent assombrissants** (ils étaient transparents depuis
  l'origine) — noté par la suite qa/harnais sans retouches.
- **Vérifications** : 0 classe `/NN` restante dans `src` ; 11
  déclarations `color-mix` uniques générées dans le CSS buildé ;
  `npm run verify` vert (0 erreur, 9 warnings préexistants, CSS
  9,12 kB / 15) ; harnais 4/4 suites (pipeline 11/11, qa 11/11,
  quickentry 9/9, ranking 17/17).

---

## Icônes expressives — cartographie métier des catégories (25/10)

Demande utilisateur : des icônes « significatives, modernes, qui
expriment vraiment la fonction ». La bibliothèque reste **lucide-react**
(la référence actuelle — tronquée, 0 dépendance en plus) ; c'est la
**cartographie** qui était générique.

- **Défauts métier** (config/defaults.ts) : comptes → `UserPlus`,
  facturation → `Receipt`, paiements → `HandCoins`, commandes →
  `ClipboardList`, contrats → `FileText`, support → `Wrench`, services en
  ligne → `MonitorSmartphone`, rendez-vous → `CalendarDays`, réclamations
  → `Scale`, informations générales → `Info`.
- **Bibliothèque enrichie** : `IdCard`, `HandCoins`, `HardHat`,
  `HeartPulse`, `Stamp`, `MonitorSmartphone` ajoutées au map et aux
  groupes du sélecteur admin (navigables par famille).
- **Migration de config stockée** (`hydrateConfig`) : l'icône d'une
  catégorie enregistrée n'est remplacée que si elle vaut **encore
  l'ancien défaut** de ce même id — les choix admin réellement
  personnalisés restent intacts.
- **Vérifications** : `npm run verify` vert (shell +0,8 kB pour les
  nouvelles icônes, budgets OK) ; harnais 4/4 suites (pipeline 11/11,
  qa 11/11, quickentry 9/9, ranking 17/17) ; capture : les badges
  Comptes & accès / Facturation / Paiements affichent UserPlus / Receipt /
  HandCoins.

---

## Lot F — subset des polices (25/10)

Ligne F du roadmap : « Subset de polices (latin/arabe utiles uniquement) ».
Aucun Python ni fontTools sur la machine — **voie Node-native** retenue :
dépendance **dev** `subset-font` (harfbuzzjs WASM), aucun impact runtime ni
fichier servi en plus.

- **Nouveau script `scripts/subset-fonts.mjs`** (idempotent, `--report` en
  dry-run) : charset = (a) l'union de **tous** les codepoints de
  `src/**/*.{ts,tsx,css,html}` + `index.html` (couvre i18n fr+ar, defaults,
  étiquettes du code), (b) un padding sûr : ASCII imprimable complet,
  Latin-1 (accentués FR complets), **bloc arabe de base en entier**
  U+0600..06FF (chiffres ۰-۹ et ponctuation ؟ ، ؛ ٪ inclus), marques
  directionnelles U+200C..F, tirets/quotes typographiques, «», …, €,
  flèches, ×, Σ. Les blocs arabes étendus (U+0870.., FB50..FDFF, 1EE00..)
  sont coupés volontairement. Même charset pour les 3 faces — harfbuzz
  l'intersecte avec les glyphes disponibles (axes variables conservés) ;
  pas de double-subsetting possible.
- **Originaux préservés, mais hors de ce qui est servi** : `public/fonts/`
  ne porte que les subsets ; les fichiers Google intacts sont versionnés
  dans `fonts-sources/` (repo uniquement). `fonts.css` inchangé (généré,
  unicode-ranges laissés tels quels).
- **Gain** : total 113,0 → 98,5 kB gzip (**−13 %**) — inter-latin
  48,3→38,6 (−20 %), cairo-arabic 30,9→28,0 (−9 %), cairo-latin
  33,8→31,9 (−5,7 %). Google livre déjà des subsets : c'est la queue, pas
  le goulot — le constat honnête du lot.
- **Vérifications** : `npm run verify` vert (budgets complets OK,
  uniquement les polices listées) ; **capture du Pipeline en AR** (dir=rtl,
  Chrome headless) : Cairo subset rend titres, stepper, badges, sidebar —
  **zéro tofu** ; harnais 4/4 suites (pipeline 11/11, qa 11/11,
  quickentry 9/9, ranking 17/17 — dont « direction RTL » et « badge
  couverture en arabe »).
- Docs synchronisés : `budgets.md` (nouvelles tailles, note « chantier F »
  levée, remesure Lighthouse à refaire au prochain audit).

---

## Marque — logo générique et palette (25/10, actualisé)

Un logo générique (bulle de dialogue à trois points, palette sarcelle) remplace
le `Shield` de la bibliothèque.

- **Dérivés servis** (générés localement — zéro dépendance) :
  `public/logo.png` 128 px (usage UI 24–32 px, marge retina) et
  `public/logo-32.png` (favicon). Source conservée **hors du dossier servi**
  (`brand-sources/logo-source.png`).
- **Emplacements** : chip de marque de la connexion, en-tête de
  l'application, favicon + apple-touch-icon.
- **Palette** : couleur primaire sarcelle `#0F766E` (teal) et secondaire
  indigo `#4338CA`, déclinées dans `tokens.css` et `tailwind.config.js`.
- **Correction au passage** : le favicon pointait vers `public/vite.svg`
  **inexistant** (404 à chaque session, reliquat du template Vite) —
  remplacé par le logo.
- **Vérifications** : `npm run verify` vert (budgets OK) ; capture de la
  connexion : logo rendu dans le chip, favicon HTTP 200.
- **Captures (27/12/2026)** : les 51 captures `docs/screenshots/*.png` (1440×900)
  ont été régénérées sur le front + back locaux (`localhost:5173` / `:8086`)
  avec l'identité générique (palette teal/indigo, comptes `@demo.example`,
  catégories/Q-R de démonstration) ; l'onboarding n'apparaît que sur les 3
  captures dédiées (`*-quick-entry-onboarding.png`). Les vignettes embarquées
  dans `docs/performance/lighthouse/login-mobile.json` ont été remplacées par
  la nouvelle page de connexion pour supprimer les anciens artefacts de marque.

---

## UI — sidebar refondue : ergonomie pro + repli persistant (25/10)

Suite au logo officiel, la barre latérale (fichier `Sidebar.tsx`, plus
aucune logique métier : mêmes groupes, mêmes clés i18n, même prefetch au
survol/focus) a été refondue.

- **Repli desktop persistant** (le vrai gain ergonomique) : bouton
  « Replier le menu » (`PanelLeftClose/Open`, rotation RTL) en pied de
  barre — rail 64 px, icônes centrées, tooltips natifs au survol, choix
  persisté dans `localStorage` (`app-sidebar-collapsed`). Par défaut :
  déployé (zéro changement d'apparence pour l'existant).
- **Items de navigation** : indicateur d'actif à **rail dégradé 3 px**
  côté `start` (logical, RTL-sûr) + fond `color-mix` primaire (motif
  thématique) + texte primary-800 ; hover thématisé ;
  `focus-visible:ring` propre (clavier) ; `aria-current="page"` ;
  transitions `duration-fast` ; arrondis `rounded-lg`.
- **Hiérarchie** : labels de groupes en 11 px uppercase espacés ; en
  replié, ils deviennent des écarteurs fins ; bloc utilisateur replié en
  colonne (avatar + sortie).
- **Icône** : Pipeline = `Workflow` (l'ancien `GitBranch` parlait git,
  pas flux de traitement) — première retouche du lot « icônes de toutes
  les fonctionnalités », le reste de la nav auditée (Zap saisie rapide,
  BookOpen réponses officielles, ClipboardList mes saisies, BarChart3
  classement, LayoutDashboard, ShieldCheck qualité, Upload import,
  Settings paramétrage, Keyboard raccourcis : tous déjà exacts).
- Clé i18n ajoutée : `nav.collapse` (fr « Replier le menu » / ar « طي
  القائمة »).
- **Vérifications** : `npm run verify` vert ; harnais 4/4 suites ; 
  captures : déployée (`pipeline-nouveau-1.png`), repliée FR et AR
  (`sidebar-collapse-fr/ar.png`) — rail RTL à droite correct.

---

## Icônes des fonctionnalités — audit global + retouches finales (25/10)

Audit de **tous** les usages lucide-react écran par écran (consigné :
Dashboard KPI, QuickEntry chips, MyEntries, Ranking actions, QA,
ImportData, DataQuality, NotificationBell, Admin ×3, Header, Login,
CommandPalette) — l'écrasante majorité est déjà sémantique et moderne
(héritage des lots précédents). Retouches réellement nécessaires :

- **Pipeline = `Workflow`** partout (nav Sidebar + étape Onboarding) —
  l'ancien `GitBranch` parlait git, pas flux de traitement.
- **KPI Dashboard « Nouvelles » = `Inbox`** (l'ancien `AlertCircle`
  évoquait un incident ; cohérence avec la colonne pipeline du même
  nom). Le second usage `AlertCircle` (ligne 138, note d'information)
  reste.
- **Vérifications** : verify vert ; harnais 4/4 suites — avec un
  **panneau de timing consigné** sur quickentry : 1 échec « refetch
  pendant le reclassement » (couverture arrivée dans la fenêtre de
  mesure), replay immédiat 9/9 (0 refetch) sans aucune retouche de
  code ; à surveiller, pas une régression.

---

## Remesure Lighthouse (25/10) — post Lot F + logo

Le LCP était « à la marge nulle » (2,0 s) au 24/10 ; le lot F a allégé les
polices de 13 % et le logo a ajouté ~19 kB au chemin critique de la
connexion : remesure exigée.

- **Méthode conservée** (protocole 24/10) : `npm run lh` répété sur
  `vite preview` :4174, config Lighthouse mobile (Slow 4G simulé +
  CPU ×4), build de production.
- **9 courses pour 4 valides** : la moitié des courses est tombée pendant
  une saturation machine additif (Firefox lourd en fond de tâche) ;
  signature identique à l'artefact du 19/10 (TBT/SI délirants sur une
  page statique, score 76 → 25). Les courses contaminées sont écartées —
  la règle documentée.
- **Médiane des 4 valides : FCP 1,6 s · LCP 2,05 s · TBT 0 ms · CLS 0 ·
  SI 1,6 s · score 99.** LCP reste **à marge nulle** (2,05 vs cible
  2,0) — l'écart au 24/10 (+0,05) est dans le bruit de mesure, le bilan
  du lot (polices −13 %, logo +19 kB) se compense ; la règle tient :
  aucune nouvelle ressource au chemin critique sans remesure.
- budgets.md synchronisé (table + protocole). L'artefact
  `login-mobile.json` reste la course du 19/10 (référence pédagogique de
  saturation).

---

## Service worker — résilience hors-ligne de l'enveloppe (25/10, lot 4.7)

Contexte : les agents travaillent sur liens lents ; une coupure réseau
ne doit pas transformer l'écran en page blanche. Le lot avait été spécifié
« pré-cache de l'enveloppe (code/styles/polices) uniquement, **jamais** de
réponse d'API ».

- **`public/sw.js`** (vanilla, sans workbox — une dépendance de moins) :
  - cache unique `app-shell-v1` ; pré-cache : `/`, `/index.html`,
    les 3 polices auto-hébergées, les 2 logos ;
  - `/assets/*`, `/fonts/*`, logo en **cache-first** — les URLs hachés
    Vite sont immuables, l'entrée peut vivre pour toujours ;
  - **purge à l'activation** des `/assets/*` non référencés par
    l'index courant (pas de gonflement du cache au fil des déploiements) ;
    la purge ne doit jamais bloquer la mise en service : un `try/catch`
    laisse le cache intact si la lecture échoue ;
  - navigation : **réseau d'abord**, repli sur l'enveloppe pré-cachée
    (l'agent garde la version courante après un déploiement) ;
  - `skipWaiting` + `clients.claim` : mise en service immédiate,
    page périmée impossible (index toujours réseau d'abord) ;
  - **garde-fous absolus** : non-GET jamais interceptés, `/api/*` jamais
    intercepté, aucune origine tierce touchée — tout autre GET passe sans
    cache (seule la navigation a un repli).
- **Registre** (`main.tsx`) : `import.meta.env.PROD` uniquement — jamais
  en dev/HMR ni sous le harnais MSW ; rejet silencieux si indisponible.
- **`nginx.conf` inchangé** : il servait déjà l'enveloppe en cache long sur
  les hachés, `no-cache` sur l'index, `no-store` sur l'API — le SW complète
  au poste client, pas de chevauchement.
- **Probe (:5174, build de production)** : SW `activated` (cache exact
  attendu) ; rechargement **hors-ligne** → écran de connexion complet rendu
  (logo, polices, carte, comptes de démo) — capture `sw-offline-shell.png`
  (artefact session) ; requête API hors-ligne → échec (jamais servie du
  cache).
- **Harnais 4/4 avec SW actif** (11/11/9/17) — aucune interférence avec
  les écrans, console propre. `verify` vert, budgets inchangés (le SW est
  servi hors bundle).

---

## Correctif — le repli ne réduisait pas la largeur (25/10)

La sonde CDP a débusqué le vrai défaut du repli livré au lot sidebar :
`aria-expanded`, la persistance, les tooltips et les séparateurs fonctionnaient,
**mais l'`aside` restait à 256 px** — les classes `lg:w-64` (déplié) et
`lg:w-16` (replié) coexistaient dans l'attribut, et Tailwind génère `w-64`
après `w-16` : l'ancienne largeur gagnait toujours. Résultat visuel : un
« rail » large, vide, avec des icônes flottantes — l'état intermédiaire
incohérent qu'un agent avait raison de juger non terminé.

- **Correctif** : les deux largeurs ne coexistent plus jamais —
  `collapsed ? 'lg:w-16' : 'lg:w-64'` (mobile reste `w-60`, le repli reste
  desktop-only).
- **Finitions livrées dans le même geste** : `lg:overflow-hidden` sur
  l'`aside` (aucun débordement pendant l'animation de largeur),
  séparateurs du rail **entre** les groupes seulement (le trait avant le
  premier groupe doublait l'espacement du haut), `aria-label` explicite sur
  le bouton de repli (accessible name indépendant du tooltip natif).
- **Mesures de la sonde (rejouée)** : replié FR = **64 px**, `ls=1`,
  `aria-expanded=false`, tooltips des 10 items présents ; reload → rail 64
  px conservé (persistance) ; AR/RTL = rail 64 px **à droite** avec bordure
  logique, séparateurs et bloc utilisateur empilés captures
  `sb-fr-collapsed.png` / `sb-ar-collapsed.png` (artefacts session) ;
  déplier AR repasse à 256 px.
- **Harnais 4/4 suites** (11/11/9/17) après correctif ; `verify` vert.

---

## Classement — zéro scroll horizontal sur le tableau (26/10)

**Fichier** : `src/features/ranking/Ranking.tsx`.

**Constat mesuré** : à 1280 le tableau débordait de **+96 px** (scroll
horizontal) et, au-delà de 1440, tout l'écran était plafonné par
`max-w-6xl` (1118 px de table sur un viewport 1920 — ~700 px gaspillés).
La colonne « Variantes » (texte AR/variante complémentaire) n'avait aucune troncature :
c'est elle qui repoussait la largeur de la table.

**Correctif (un seul geste, aucune colonne masquée)**

1. Plafond `max-w-6xl` retiré (`w-full px-6`) — l'écran utilise toute la
   largeur utile : 1598 px de table à 1920 au lieu de 1118.
2. `md:table-fixed` + `<colgroup>` : les ratios des colonnes viennent
   uniquement de `config.tableColumns` (source de vérité du gestionnaire
   de colonnes, largeurs 300/200/140/100/100/120), plus deux tringles
   fixes : sélection 40 px, action **168 px** — libellé complet
   « Convertir en Q/R » mesuré à 95 px : 95 + 14 (icône) + 6 (gap) + 24
   (padding bouton) + 24 (padding cellule) + 5 (marge) = 168 ; troncature
   zéro sur la CTA principale (3 itérations 132/140/156 rejetées à la
   sonde). En dessous de md, l'auto layout naturel reste.
3. Chaque cellule texte tronque avec `title` natif au lieu d'élargir la
   ligne : question, variantes, catégorie, statut, en-têtes de colonnes,
   volume nowrap, date nowrap. Les badges tronquent via un span
   `min-w-0 truncate` (leur couleur pleine et leur infobulle restent).
4. `overflow-x-auto` conservé sur le wrapper comme filet (<md uniquement).

**Mesures de la sonde** (semis de 3 Q réalistes FR+AR+variante, nettoyage) :
1280 — conteneur 958, table 958, **overflow +96 → 0** ; 1440 — 1118 = 1118,
0 ; 1920 — conteneur **1598**, overflow 0. CTA `truncated:false` aux
trois largeurs ; captures `rank-table-*.png` (artefacts session).

**Harnais** : suite ranking **17/17** PASS (semis, KPI serveur, bannière
de sélection, tiroir prérempli, export paginé, RTL, couverture, console
propre) ; `verify` vert, budgets inchangés (CSS 8,94 kB gzip).

---

## Tableau de bord — refonte « qui donne tout » (26/10)

**Fichiers** : `src/features/dashboard/Dashboard.tsx` (réécrit),
`src/design/KpiCard.tsx`, `src/config/{defaults,schema,i18n}.ts`.

**Ce qui était faible** : briques en barres plates, aucune navigation vers
les écrans, erreurs API avalées silencieusement, un unique résultat sans
rechargement manuel, l'agrégat `by_status` jamais exploité.

**Livré (tous les widgets restent pilotés par `config.widgets`)**

1. **KPI cliquables** : la carte devient bouton (focus visible) — Questions
   → Classement, Volume → Classement, Q/R publiées → Réponses officielles,
   Nouvelles → Classement. Tendance Questions calculée (3 j vs 3 j
   précédents) depuis la série `daily`.
2. **Tendances = graphique d'aire SVG maison** (7 points, zéro
   dépendance) : aire dégradée, courbe, labels de compte par point,
   repère de pic, dates bornes, axe **forcé LTR** dans les deux langues.
3. **Nouveau widget « File de traitement »** (`w-funnel`, type `funnel`
   ajouté à l'enum + backfill automatique des configs existantes, ordre 8
   pour ne pas re-ordonner les anciens) : les 5 statuts de
   `config.statuses` avec barres proportionnelles, compte et volume
   calculés depuis `by_status` — cliquable vers le Classement.
4. **Couverture = donut SVG** (taux global Σpublished/Σquestions encore
   colorisé 75/50 %) + la liste par catégorie inchangée (ordre config).
5. **Ergonomie transverse** : état d'erreur **différencié** (EmptyState +
   bouton Réessayer) au lieu d'une erreur avalée en silence ; horodatage « Mise à
   jour à hh:mm » + bouton d'actualisation animé ; squelettes calqués sur
   la grille ; listes Q/R fréquentes avec rangs colorés (1-3) et chevron,
   toutes les lignes cliquables vers leur écran ; agences/régions triées
   desc avec top 7 + ligne « +N (Σ vol) ».
6. **i18n/RTL** : 23 clés ajoutées FR/AR (incl. `dashboard.no-data`) ;
   labels SVG **nettoyés des marques bidi** (U+200F inséré par Intl en
   arabe réordonnait « 20/10 » en « 2010/ » dans le SVG — `scrubBidiMarks`
   appliqué aux libellés dessinés, les tooltips natifs les conservent) ;
   chevrons inversés via `rtl:rotate-180`.

**Mesures (sonde CDP `probe-dash.mjs`)** : semis 10 Q réalistes
(5 statuts, agences, régions) → KPI 10/85/0/2 cliquables, 6 widgets
rendus dans le bon ordre, entonnoir 5 lignes, arc du donut posé,
« Mise à jour à » présent, console **sans erreur** ; capture AR/RTL
dir=rtl vérifiée ; nettoyage intégral du semis (base CI rendue vide à
0 questions). Captures `dash-fr-1440/1280.png`, `dash-ar-1440.png`
(artefacts session).

**Harnais 4 suites** : pipeline 11/11, qa 11/11, quickentry 9/9,
ranking 17/17 — `verify` vert, CSS 9,69 kB (+0,23 kB, budget 15) ;
le chunk du routeur ne creuse pas sa jauge (route lazy, +~2,5 kB).

---

## Retouche — resserrage des espacements du tableau de bord (26/10)

**Fichier** : `src/features/dashboard/Dashboard.tsx` (classes utilitaires
seules, aucun rendu supprimé). Demande : « pas beaucoup d'espace entre les
composants ».

- Enveloppe `py-6` → **`py-4`** (hauteur morte haut/bas), inter-blocs
  `space-y-4` → **`space-y-3`** (les trois gabarits : chargement, erreur,
  écran).
- Grilles de widgets et squelettes `gap-4` → **`gap-3`** (les axes X et Y).
- Marges des titres de widget `mb-3` → **`mb-2.5`** (6 cartes).

**Mesure** : écart KPI ⇄ widgets **16 → 12 px** lu au `getBoundingClientRect`
par la sonde, aux trois captures (FR 1440 / FR 1280 / AR 1440) ;
console propre, semis 10 Q nettoyé. `verify` vert, CSS 9,70 kB (+0,01),
harnais re-passé par prudence : 11/11 / 11/11 / 9/9 / 17/17.

---

## Écrans — pleine largeur partout (comme le Classement) (26/10)

**Fichiers** : les 8 écrans encore plafonnés (`official-answers`,
`shortcuts`, `data-quality`, `admin-settings`, `import`, `quick-entry`,
`my-entries`, `pipeline`) passent au gabarit Classement `w-full px-6`
(plafond `max-w-6xl/5xl/4xl/3xl/[1400px]` + `mx-auto px-4` retirés ;
chaque écran garde son `py` et son `space-y`).

**Mesure (sonde CDP `probe-width.mjs`, 1440)** — avance du contenu sur
`<main>` avant → après : quick-entry 1024 → **1184** ; my-entries 1024 →
1184 ; data-quality 1024 → 1184 ; admin 1024 → 1184 ; shortcuts 1024 →
1184 ; official-answers 1152 → 1184 ; pipeline 1184 → 1184 (sa jauge
`1400px` ne mordait qu'au-delà de 1656 de fenêtre) ; contrôles
ranking/dashboard inchangés à pleine largeur. Captures
`width-quick-entry.png`, `width-official-answers.png` (formulaire et
table Q/R sains en large). Le login (carte centrée) et le panneau de
notifications (dropdown 22rem) restent volontairement hors cible.

**Flaque observée puis évacuée** : le harnais `quickentry` a échoué
2/6 exécutions juste après le rebuild (« 1 refetch » + coverage ×2
pendant le reclassement). Réplication dédiée (`probe-refetch.mjs`,
CDP `Network`, 5 rounds horodatés) : **0 refetch** ; le code du
reclassement est un update local pur (l'effet coverage ne redémarre pas
sur `coverageKey` inchangé). Nouveau dist : 17 exécutions consécutives
VERTES dont 3 chaînes complètes ; ancien dist (stash/build) : 8/8
VERTES. La flaque n'est pas reproduite depuis ; hypothèse : état froid
de sortie de build (signup de cache révocation) — **surveillance
notée**, l'assertion n'est pas affaiblie.

`verify` vert, budgets inchangés (CSS 9,67 kB −0,02 : classes plus
courtes), harnais vert sur les 2 dists.

---

## Suggestions — variantes FR/AR/variante complémentaire (26/10)

**Fichier** : `src/features/quick-entry/QuickEntry.tsx` seulement — le
payload paginé retourne déjà les trois formulations
(`searchQuestionsFull` → `PageResponse<Question>` avec
`formulation_ar`/`formulation_darija`), zéro backend.

**Rendu** : sous le libellé français, la formulation arabe (ligne
`dir="rtl"`, gris) et la variante complémentaire (italique) — **uniquement si elles
existent** (« ce qui existe ») : une question FR-seule garde une carte
une ligne. Le français reste le premier `<p>` de la carte (cible stable
du harnais). Détail typographique : les lignes RTL (arabe ; variante
elles-mêmes écrites en script arabe) sont des paragraphes RTL enveloppés
dans un bloc shrunk-to-fit — la boîte colle à la pile alignée à gauche
(page LTR) tout en gardant la vraie direction du paragraphe (bidi
correct, points de suspension côté RTL si tronqué) ; la variante latine
reste un bloc LTR (direction détectée par
`/[\u0600-\u06ff]/`). Aucune nouvelle clé i18n (pas de libellés visibles).

**Sonde** `probe-qe-variants.mjs` : semis a1 vol 5 = FR+AR+variante,
a2 vol 3 = FR+AR, a3 vol 2 = FR-seul → cartes à **3 / 2 / 1** lignes,
script arabe détecté sur la ligne 2, variante sur la ligne 3 de a1,
console sans erreur, capture `qe-variants.png`, CI db rendue à 0
(`items=0` sur le préfixe `qv-`).

**Chaîne** : `verify` vert (une erreur TS de narrowing `string | null`
avant `.test()` corrigée sur le champ — zéro changement runtime),
budgets inchangés, harnais 11/11 / 11/11 / 9/9 (0 refetch) / 17/17.

---

## Changements rejetés (gain insuffisant ou risque non mesurable)

| Itération | Changement | Raison |
|---|---|---|
| 25/10 | Précharger la police critique en AR (`cairo-arabic` + `cairo-latin`, injectés par script) | Sonde CDP production : les deux faces sont bien téléchargées (31/34 kB) mais **non servies par le cache de préchargement** (revalidation réseau de 300 B au moment du `@font-face`) — le warning Chrome « preloaded but not used » reste systémique alors que le gain est nul ; en AR les faces partent du CSS à la demande (95-169 ms mesurés) |
| 25/10 | 3.2 Option A « index compact » de la table Q/R publiées (83,9 kB, −30 % sur la table seule) | Le boot resterait à ~87,5 kB : UUIDs de questions sources + textes FR/AR (recherche locale) dominent le poids, la cible ~5 kB est inatteignable — défaut d'objectif mesuré (voir §3.2 de la roadmap, Option B recommandée) |
| — | — | — |

---

## Rappel de méthode

1. Mesurer (baseline). 2. Un chantier à la fois. 3. Remesurer pareil.
4. Conserver seulement si le gain tient (≥ 10 % de l'indicateur, ou budget).
5. Consigner ici.
---

## Chatbot modernisé + configurable + BPMN/docs (27/12)

**Périmètre** : UI/UX du chatbot (accueil modernisé, suggestions configurables, en-tête/nom configurable, badges/avertissement affichables), configuration admin dédiée, captures professionnelles, mise à jour README.

**Front** (pas de changement backend RAG) :
- `config/schema.ts` + `config/defaults.ts` : nouveau bloc `chatbot` (nom FR/AR, message d’accueil FR/AR, suggestions actives, `showSuggestions/showTrustBadges/showDisclaimer/showSources`, `maxSuggestions`) avec valeurs par défaut (rétrocompatible via Zod defaults). `showSources` vaut `false` par défaut : le bloc sources reste masqué dans l’UI sauf activation explicite par l’admin.
- `features/chatbot/Chatbot.tsx` : lecture de la config ; accueil modernisé (avatar gradient, cartes suggestions arrondies, hover) ; suggestions configurées puis repli sur les dernières Q/R publiées ; toggles badges/avertissement ; nom affiché dans l’en-tête. Flux de réponse sourcée/streaming et masquage du bloc sources conservés.
- `features/admin-settings/AdminSettings.tsx` : onglet admin **Chatbot** (identité, accueil FR/AR, suggestions, comportement).

**Docs / captures** :
- `README.md` (racine) : section 3.4 mise à jour (configurable + streaming + SMALLTALK) ; capture admin chatbot ajoutée ; section 8 remplacée par 9 BPMN Mermaid couvrant toutes les fonctionnalités (auth/session, saisie+DLP, cycle de vie Q/R, chatbot sourcé, ingestion PDF, classement/pipeline, pilotage qualité, notifications, administration/config chatbot).
- `chatbot-frontend/README.md` : capture admin chatbot + libellé réponse sourcée (streaming).
- Captures régénérées (Playwright, 1440×900, deviceScaleFactor 2) : `00-login.png`, `01-login-filled.png`, `agent-00-home.png`, `agent-01-chatbot.png`, `agent-chatbot-answer.png`, `agent-chatbot-no-answer.png`, `agent-chatbot-streaming.png`, `admin-dashboard.png`, `admin-official-answers.png`, `admin-admin-tab-chatbot.png`, `admin-admin-tab-documents.png`, `admin-admin-tab-users.png`.

**Vérification** : `npm.cmd run typecheck` OK ; `npm.cmd run build` OK. Parcours Playwright réel (localhost:5173/8086) : accueil chatbot, question sourcée en streaming, refus hors source, onglet Admin > Chatbot. Non vérifié : mobile réel, capture AR, migration manuelle d’un ancien localStorage sans clé `chatbot` (couvert par défaut Zod).
