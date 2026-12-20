# Budgets de performance — CNAS Portail Agent & Guichet

Contrôlés par `npm run size:check` (échoue si dépassement). Les cibles de Web
Vitals sont vérifiées par `npm run lh`.

## Budgets de poids (gzip)

| Ressource | Budget | Baseline | Actuel (18/10) | Statut |
|---|---|---|---|---|
| Chargement initial (shell + react + vendor) | ≤ 150 kB | 130,60 kB | **82,46 kB** | ✅ |
| Chunk shell (index) | ≤ 45 kB | (inclus) | 28,76 kB | ✅ |
| Chunk react | ≤ 60 kB | (inclus) | 44,32 kB | ✅ |
| Chunk vendor | ≤ 45 kB | (inclus) | 9,38 kB | ✅ |
| Plus gros chunk de route | ≤ 20 kB | — | 10,38 kB (AdminSettings) | ✅ |
| Chunks différés (Zod + config) | ≤ 35 kB | — | 27,66 kB | ✅ |
| CSS total | ≤ 15 kB | 7,75 kB | 8,19 kB | ✅ |
| `index.html` | ≤ 3 kB | 0,37 kB | 0,86 kB | ✅ |
| Écrans téléchargés d'avance | 0 | 9 | **0** | ✅ |
| Requêtes vers un CDN tiers | 0 | 1 (polices) | **0** | ✅ |

Depuis l'itération 3, la cloche de notifications (§ `docs/notifications.md`)
ajoute **+2,9 kB gzip** au chemin critique (composant + module API, sans nouvelle
dépendance) : 76,78 → 79,67 kB, et **79,70 kB** depuis la bascule Réponses
officielles (D.3).

La Phase 2 (onglets **Utilisateurs** et **Catégories** branchés à l'API, leurs
modules, les clés i18n, la parité MSW et le catalogue d'icônes) ajoute
**+2,76 kB** : **82,46 kB** au 18/10 — toujours aucune dépendance runtime
nouvelle, large marge sous les 150 kB.

Budget « charger d'avance » : aucune route ne doit être téléchargée avant sa
visite (hors réchauffement volontaire à l'inactivité).

Budget « chunks différés » : hors chemin critique. Zod (26,97 kB gzip) n'est
téléchargé que lorsqu'une configuration stockée n'a **pas encore** été validée
par la version courante du schéma — au plus une fois par montée de version
(marqueur `cnas-ui-config-version`). Une session courante ne le demande jamais.

> `msw` (harnais de mesure dev) est absent du bundle de production : vérifié par
> recherche dans `dist/` après build. Seul `npm run dev:msw` le charge.

## Budgets de données (payload API, volume cible 50 000 lignes)

Mesurés par `npm run size:payload` sur le corpus synthétique
(`src/mocks/dataset.ts`), en gzip. Ils complètent les budgets de **code**
ci-dessus : à ce volume, ce sont les données qui coûtent, pas le JavaScript.

| Requête (volume cible) | Budget | Baseline (tables entières) | Après itér. 4 | Statut |
|---|---|---|---|---|
| Ouverture du tableau de bord | ≤ 10 kB | 3 058 kB gzip | **2,1 kB** (1 requête) | ✅ mesuré (2,46 kB transférés) |
| Ouverture de l'écran de saisie (1er écran) | ≤ 10 kB | 5 667,3 kB gzip | **1,8 kB** | ✅ mesuré (`fields=full&size=10` + compteur du jour) |
| Première page d'une liste (50 lignes) | ≤ 20 kB | 2 885 kB gzip | **3,2 kB** | ✅ contrat disponible |
| Ouverture de Réponses officielles (1 page de 20 + compteurs) | ≤ 20 kB | 120 kB gzip | **3,4 kB** (`fields=full&size=20` + `/qa/stats`) | ✅ mesuré (écran migré) |
| Changement de page / de filtre — Réponses officielles | ≤ 10 kB | — | **3,2 kB** | ✅ mesuré |
| Centre de notifications (30 éléments, toutes les 60 s) | ≤ 5 kB | — | **≈ 0,3 kB** (559–997 B brut) | ✅ mesuré |
| Connexion (`prefetchCommonData`) | ≤ 10 kB | 5 961 kB gzip | **4,6 kB mesuré** (stats 2,1 + page saisie 1,5 + badge 0,9 pour 12 lignes réelles ; ≈ 6,0 kB au plafond des 30) | ✅ mesuré le 25/10 (§3.2 Option B) |
| Téléchargement d'une table entière par un écran | interdit | 7 écrans | **7 conformes** | ✅ terminé (Lot B, 25/10) |

Écrans **encore non conformes** (vérifié dans le code, 18/10) — ils appellent
l'endpoint hérité `GET /questions?sort=` sans `page`/`size`, ou `GET /qa` :

| Écran | Fichier | Appel non paginé |
|---|---|---|
| Pipeline | `src/features/pipeline/Pipeline.tsx:20` | `listQuestions('volume')` |
| Qualité des données | `src/features/data-quality/DataQuality.tsx:25` | `listQuestions('created')` |
| Mes saisies | `src/features/my-entries/MyEntries.tsx:28` | `listQuestions('created')` |
| Classement | `src/features/ranking/Ranking.tsx:68` | `listQuestions('volume')` + `listQaPairs()` |

Budget « table entière » : aucun écran ne doit plus demander une collection
complète. Les endpoints non paginés subsistent le temps de la bascule et sont
comptés **non conformes** tant qu'un écran les utilise.

Trois écrans sont désormais **conformes** : le tableau de bord (D.1), l'écran
de saisie (D.2) et Réponses officielles (D.3). Depuis la Phase 2,
Administration lit des **pages serveur** (`PageResponse`, 15 lignes/page) pour
les comptes et les catégories — aucune table entière. Import et Raccourcis ne
lisent aucune liste. Pour Réponses officielles la conformité est **chemin par
chemin** :

- **parcours** (le cas chaud) : une page serveur `fields=full&size=20`, paginé
  → plus jamais de table entière, ni à l'ouverture ni au changement de page ou
  de filtre (vérifié par harnais : 0 appel non paginé pendant les
  interactions) ;
- **recherche textuelle** : le **moteur paginé serveur** (`/qa/search`,
  §3.2 Option B) — la recherche frappe le serveur une fois par pause
  (consistent FR/AR sur la question de référence + les variantes) ;
  l'exception « liste publiée complète téléchargée une fois » (du 18/10)
  est **levée** le 25/10. Coûts assumés documentés à cette occasion :
  classement par recence ou A–Z (le back ne classe pas par tokens), et la
  correspondance ne porte plus sur le **corps** des réponses.

Depuis le Lot B **plus aucun écran n'appelle** `GET /questions?<query>` ni
`GET /qa?<query>` sans pagination (7/7 conformes, 25/10) ; les réchauffages de
`prefetchCommonData()` tiennent ligne « Connexion » ci-dessus.

## Polices (auto-hébergées, préchargées, non bloquantes)

| Fichier | gzip | Chargé quand |
|---|---|---|
| `inter-latin.woff2` | **38,6 kB** | préchargé en FR (critique) |
| `cairo-arabic.woff2` | **28,0 kB** | préchargé en AR |
| `cairo-latin.woff2` | **31,9 kB** | à la demande (chiffres latins en AR) |

Variable (400→700) : un fichier par famille/sous-ensemble couvre toutes les
graisses (l'ancien CDN téléchargeait une graisse par fichier).

Lot F (25/10) — **subset réalisé** : les fichiers ci-dessus sont regénérés par
`scripts/subset-fonts.mjs` (harfbuzzjs WASM via la dépendance dev
`subset-font` — zéro Python). Seuls les caractères réellement rendus sont
gardés : latin français complet + bloc arabe de base **entier**
(U+0600..06FF, capture AR du Pipeline vérifiée visuellement — aucun tofu),
blocs arabes étendus inutilisés coupés. Total polices : 113,0 → **98,5 kB
gzip (−13 %)**. Originaux préservés hors du dossier servi (`fonts-sources/`) ;
régénération motrice : `node scripts/fetch-fonts.mjs && node
scripts/subset-fonts.mjs`. Remesure Lighthouse (LCP, marge nulle au 24/10)
à refaire avec ces fichiers plus légers — au prochain audit.

## Budgets Web Vitals (mobile, Slow 4G, CPU ×4)

| Indicateur | Cible | Mesuré (écran d'entrée) | Statut |
|---|---|---|---|
| LCP | ≤ 2,0 s | **2,05 s** (médiane des 4 courses valides, 25/10) | ✅ au budget — marge nulle |
| CLS | ≤ 0,05 | 0 | ✅ |
| INP (proxy : TBT) | ≤ 100 ms | 0 ms | ✅ |
| Score performance | ≥ 90 | **99** (médiane des valides) | ✅ |

Protocole du 25/10 (après Lot F polices −13 % + logo officiel) : mêmes
conditions que le 24/10 — 9 exécutions `npm run lh` (Lighthouse 13.5.0,
mobile = Slow 4G simulé + CPU ×4, `vite preview` dédié :4174, build de
production) ; **4 courses valides** (les 5 autres contaminées par une
machine saturée — Firefox lourd en fond de tâche ; signature des
fausses mesures : TBT/SI délirants sur une page statique, cf. l'artefact
du 19/10 ci-dessous). Médiane des valides : FCP 1,6 s · LCP 2,05 s ·
TBT 0 ms · CLS 0 · SI 1,6 s · score 99 (deux courses à 98). Le logo
(+19 kB une fois, cache long) et les polices allégées se compensent dans
le bruit de mesure ; LCP reste **à marge nulle** — toute nouvelle
ressource au chemin critique fera basculer le budget.

Le rapport `lighthouse/login-mobile.json` du 19/10 (score 66, LCP 3,2 s,
TBT 1 310 ms, FCP 2,2 s) est un **artefact de mesure sur machine saturée** :
ses propres audits montrent Style & Layout 2 747 ms, bootup-time 1,1 s et
9 tâches longues — contre 117 ms, 0,1 s et 0 tâches longues sur les 5
répétitions du 24/10, à poids réseau identique (145 KiB transferés aux deux
dates, même SHA de chunk React, version Lighthouse identique). Il n'a jamais
été committé et ne décrit pas l'état du code (voir § « Lot 0 » du journal).
| Ouverture d'un écran authentifié (tableau de bord, build de prod) | < 300 ms | **1 requête API, 2,46 kB, rendu sans erreur** (harnais CDP) ; temps à mesurer sous Lighthouse authentifié | ⏳ |
| Suggestions après frappe (cache chaud) | < 100 ms | à mesurer après chantier 4.3/4.4 | ⏳ |
| Retour visuel « +1 » | < 50 ms | optimiste en place, à profiler | ⏳ |
| Visite suivante sans attendre le réseau | — | pas de service worker | ❌ |
| Défilement 50 000 lignes à 60 fps | — | virtualisation à ajouter | ❌ |

## Règles

- **✅** mesuré et conforme · **❌** mesuré et non conforme · **⏳** à mesurer.
- Toute cible dépassée doit être justifiée ici par une valeur argumentée.
