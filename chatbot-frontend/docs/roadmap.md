# Chemin de route — Portail Agent & Guichet

Statut au **18/10/2026**. Ordre arrêté avec l'utilisateur :

**Phase 0 (socle git + CI) → Phase 2 (administration & session) → Phase 3
(performance, fin du programme) → Phase 4 (chatbot RAG : PDF + pgvector).**

La Phase 4 est **reportée** : elle est décrite ici en détail pour ne pas perdre
les décisions déjà prises dans le schéma, mais rien n'en
est engagé.

Toutes les estimations sont en **taille relative** (S / M / L) : elles seront
re-calibrées après la première étape de chaque phase. Les règles du projet sont
inchangées (§ Règles transverses).

---

## 0. Réalisé à ce jour (point de départ)

### Front (`project/`)

| Domaine | Réalisé |
|---|---|
| Poids | Entrée **82,46 kB gzip / 150** (début Phase 2 : 79,70 ; baseline 130,60), CSS 8,19/15, plus gros chunk de route 10,38/20 (`AdminSettings`), `index.html` 0,86/3 |
| Chargement | 9 écrans en `lazy()`, prefetch au survol/idle uniquement, **0 écran téléchargé d'avance**, 0 CDN tiers (polices auto-hébergées) |
| Couche de données | Contrats paginés `search?page&size&fields` + `stats` (camelCase, `page` 0-based, `size` 1–200), cache `src/lib/api/cache.ts` (TTL 30 s), rapports agrégés en SQL |
| Écrans conformes (table entière interdite) | Tableau de bord (**D.1**), Saisie rapide (**D.2**), Réponses officielles (**D.3**) — gains mesurés ×1243, ×3204, ×35 |
| Recherche FR/AR | Classement local `tokenize` + `scoreQaDoc` conservé (décision assumée, le `q` serveur est un `ILIKE`) |
| Notifications | Cloche, `GET /notifications?limit=30` (≈0,3 kB), 1 requête/60 s, **0 requête onglet masqué**, +2,9 kB sur l'entrée |
| Administration | Onglets **Utilisateurs** et **Catégories** branchés à l'API (pagination serveur 15/page, recherche débouncée, dialogs, erreurs i18n par statut HTTP, catalogue de 81 icônes) |
| Qualité | TypeScript strict zéro `any`, `npm run verify` vert (typecheck 0, lint 8 avertissements **préexistants**, build, budgets), FR/AR + RTL partout, a11y WCAG 2.1 AA, aucun `dangerouslySetInnerHTML` |
| MSW | `dev:msw` en parité avec les contrats back (params, `/qa/stats`, CSV, routes admin `/admin/users` et `/admin/categories`) |

### Back (`chatbot-backend/`)

| Domaine | Réalisé |
|---|---|
| Endpoints | `QuestionController` (`/questions/search`, `/questions/stats`), `QaController` (`/qa/search` étendu : `lang`, `publishedFrom`, `sort=recent\|alpha`, catégories CSV ; `/qa/stats`), `NotificationController`, `ReportController`, auth `AuthenticationController` · admin : `UserAdminController` (comptes, § 2.1), `CategoryController` (catégories, § 2.4) |
| Sécurité | JWT + refresh en cookie et en corps, privilèges (`Role`/`Privilege`), `@PreAuthorize` par endpoint |
| Logs | `application.yml` → `target/backend.log` ; **Lot A1 (`cd7c7e0`, 19/10)** : `logging.level.web: INFO`, `show-sql: false` en exploitation — 0 SQL/DEBUG au log pour trafic réel (réactivation à la demande par args de démarrage) |
| Vérifs | `mvn compile` + `mvn test` verts (1 test), **21/21 sondes** sur `/qa`, **24/24** sur `/admin/categories` (18/10), rétro-compatibilité confirmée |

### Mesure & docs

`baseline.md` (état 15/10), `journal.md` (itérations 1-4 + D.1-D.3), `budgets.md`
(`size:check` bloque au dépassement), `README.md`, `nginx.conf` (exploitation),
`notifications.md`, Lighthouse sur la connexion (`lighthouse/login-mobile.json`,
24/10 : médiane de 5 répétitions — score 99, LCP 2,0 s au budget, TBT 0 ms ;
le rapport du 19/10 — score 66, TBT 1 310 ms — est un artefact de mesure sur
machine saturée, jamais committé, voir § « Lot 0 » du journal).

### État de la base (vérifié par SQL le 18/10)

- 10 tables : `_user`, `role`, `privilege`, `role_privileges`, `refresh_token`,
  `questions`, `qa_pairs`, `qa_reports`, `notifications`, et `_category`
  (ajoutée par la Phase 2.4 via `ddl-auto: update` — vérifié par SQL le 18/10 :
  10 défauts seedées, toutes actives, aucun reste de test).
- **Extension `vector` NON installée** (seulement `plpgsql`).
- **`questions` n'a pas de colonne `embedding`** (15 colonnes).
- Le schéma RAG cible (embeddings, base documentaire) reste **à appliquer** via des migrations dédiées (→ Phase 4).
- Jeu de démonstration : 17 questions / 14 Q/R / 0 notification.
- `ddl-auto: update` (`application.yml:12`) — aucun outillage de migration.

---

## Phase 0 — Socle : git + intégration continue  ✅ décidé

*Taille : S. À faire **avant** toute modification de code de la Phase 2.*

> **Réaliser le 18/10** : les deux dépôts sont initialisés (front `6b5a9d8`,
> back `122b654`) avec `.github/workflows/verify.yml` (front) et
> `.github/workflows/backend.yml` (back, service PostgreSQL pgvector).
> Étapes de CI **validées en local** : `npm run verify` vert (typecheck 0,
> 8 avertissements préexistants, budgets 79,70/150) et `mvn compile` +
> `mvn test` verts (**1 test, 0 échec**) sur une base isolée `db_security_ci`.

| # | Étape | Détail | Livrable |
|---|---|---|---|
| 0.1 | `.gitignore` | `node_modules/`, `dist/`, `target/`, `*.log`, `.env*` (garder `.env.msw` s'il est requis), `docs/performance/lighthouse/*.json` (captures base64 volumineuses) | `.gitignore` |
| 0.2 | `git init` + commit de sauvegarde | Aucun historique n'existe aujourd'hui : un commit initial **avant** la Phase 2 sert de point de retour | dépôt initialisé |
| 0.3 | CI front | Workflow exécutant `npm ci` puis `npm run verify` (typecheck + lint + build + `size:check`) — c'est l'item **4.8** du programme de performance | fichier de workflow |
| 0.4 | CI back | Workflow exécutant `mvn -B -o compile` puis `mvn -B -o test` (`JAVA_HOME` 17) | idem |
| 0.5 | Recette | CI verte sur le commit initial ; `git status` propre | preuve |

> Le front n'a **aucun runner de test** (pas de vitest/jest) : la CI se limite
> au typage/lint/budgets. L'ajout d'un runner est un choix distinct (§ Phase 3).

---

## Phase 2 — Administration & session  ✅ choisi pour commencer

### 2.1 Back : API administrateur des utilisateurs — *M*

> **Réalisé le 18/10** (`0930dab`) : `UserAdminController` + `UserAdminService`
> — liste paginée `PageResponse` (`q`, `role`, `active`), création, PATCH
> rôle/activation, reset de mot de passe renvoyé **une seule fois** (jamais
> journalisé), auto-protection de l'administrateur connecté (ni désactivation,
> ni perte du rôle `ADMIN`) ; `mvn compile` + `mvn test` verts.

Au départ, il n'existait **aucun CRUD utilisateurs** : `AuthorizationController`
ne exposait que les routes de démo du template (`GET/DELETE /api/v1/admin/resource`,
`POST/PUT /api/v1/user/resource`), alors que `User` et `UserRepository`
existaient.

| # | Étape | Détail |
|---|---|---|
| 2.1.1 | Contrat | `GET /api/v1/admin/users?page&size&search&role&active` (paginé, même convention que les autres listes) · `POST /api/v1/admin/users` · `PATCH /api/v1/admin/users/{id}` (rôle, activation) · `POST /api/v1/admin/users/{id}/password` (génération d'un nouveau mot de passe, renvoyé **une seule fois**, jamais journalisé) |
| 2.1.2 | Suppression | **Désactivation `active=false`** uniquement, pas de suppression matérielle (audit). L'utilisateur connecté ne peut ni se désactiver ni perdre le rôle `ADMIN` (protection de la dernière admin) |
| 2.1.3 | Sécurité | `@PreAuthorize("hasRole('ADMIN')")` + privilèges existants ; validation `jakarta.validation` ; erreurs au format déjà utilisé par l'API ; **aucune donnée personnelle métier** (compte professionnel : e-mail, rôle, activité) ; aucun mot de passe ni token dans les logs (le `web: DEBUG` est actif) |
| 2.1.4 | Fichiers | `controller/UserAdminController.java`, `service/UserAdminService(+Impl)`, étendre `UserRepository`, DTO `payload/request|response`, mapping rôle → `ROLE_*` + privilèges |
| 2.1.5 | Vérifs | `mvn compile` · sondes HTTP (liste, pagination, recherche, filtre rôle/activation, création, PATCH, reset, 403 pour un `USER`, 404 inconnu) · `mvn test` |

### 2.2 Front : brancher l'onglet Utilisateurs — *M*

> **Réalisé le 18/10** (`e13a28f`) : `src/lib/api/admin-users.ts` + onglet
> branché API (pagination serveur, recherche débouncée, filtre rôle/statut,
> squelettes/retry, erreurs i18n par statut HTTP), parité MSW ; **harnais CDP
> 25/25** sur build de production + backend réel (création, changement de rôle,
> activation, reset, 403 agent, FR/AR-RTL, 0 erreur console) ;
> `npm run verify` vert.

`admin-settings/UsersTab.tsx` fonctionnait sur des `TestUser` locaux
(`AuthProvider`), sans aucun appel réseau.

| # | Étape | Détail |
|---|---|---|
| 2.2.1 | Couche API | `src/lib/api/admin-users.ts` : types stricts (zéro `any`), cache TTL 30 s, pagination **serveur** (le tableau doit survivre à 10 000 comptes), erreurs typées |
| 2.2.2 | Écran | Remplacer les données locales par l'API : squelette au premier rendu, `aria-busy` pendant les pages suivantes, état vide/erreur + **retry**, réinitialisation de page repliée dans chaque sélecteur |
| 2.2.3 | Conformité | Toutes les chaînes dans `src/config/i18n.ts` (FR/AR), RTL (`dir`), a11y (dialog piège de focus, tableau sémantique, `aria-live` des toasts, cibles ≥ 44 px), `.tnum` sur les compteurs |
| 2.2.4 | MSW | Parité `payloads.ts` + `handlers.ts` (params + routes admin) pour `npm run dev:msw` |
| 2.2.5 | Vérifs | `npm run verify` (0 nouvelle erreur/avertissement, budgets verts) · harnais CDP jetable : création → modification de rôle → désactivation → reset, avec rôle `agent` refusé (403 affiché proprement), 0 erreur console, `dir=rtl` en arabe · `size:payload` : ajout d'une mesure « ouverture Utilisateurs » |

### 2.3 Session : logout & révocation — *S*

> **État au 18/10** : front committé (`4a540d6`) — logout envoyé avec le cookie
> (`credentials: 'include'`) **et** le refresh token en corps en repli.
> **Reste** : le back ne lit encore que le cookie (étape 2.3.2) et la vérif E2E
> (2.3.4) n'est pas encore jouée.

| # | Étape | Détail |
|---|---|---|
| 2.3.1 | Constat | Déjà en place côté back (`AuthenticationController.java:101-113` : suppression du refresh token + cookies effacés) et côté front (`AuthProvider.logout` → `logoutRequest()`, `auth.ts:30-32`) |
| 2.3.2 | Robustesse | Le back ne lit que le **cookie** : si l'cookie est absent, aucun token n'est révoqué → accepter aussi le refresh token en **corps** de requête (repli), le front l'envoyant depuis `app-refresh-token` |
| 2.3.3 | Décision consignée (18/10, journal § Phase 2) | Le JWT d'access token reste valable 15 min après logout : révocation immédiate du **refresh** uniquement. Aucune blacklist d'access tokens — elle coûterait une lecture DB par requête |
| 2.3.4 | Vérif E2E | Harnais : logout → `POST /auth/refresh-token` avec l'ancien token renvoie 401, cookies effacés, `localStorage` nettoyé, aucun token présent dans les logs du backend |

### 2.4 CRUD catégories (back + front) — *M*

> **Réalisé le 18/10** : back `266ece0` (+ `/admin/categories/search` aligné
> sur `PageResponse` en `704bec5`) et **24/24 sondes** sur :8087. Front committé
> `f94ae23` :
> `src/lib/api/admin-categories.ts`, onglet `CategoriesTab` extrait
> d'`AdminSettings.tsx`, clés FR/AR, parité MSW, catalogue d'icônes porté à 81
> entrées ; `npm run verify` vert (budgets **82,46/150**) ; **harnais CDP
> navigateur 23/23** sur build de production + backend réel. Base vérifiée par
> SQL : 10 tables (création de `_category`), 10 défauts seedées.

| # | Étape | Détail |
|---|---|---|
| 2.4.1 | Entité | `Category` (`_category`) : `code` slug unique **immuable** (`^[a-z0-9]+(-[a-z0-9]+)*$`), `labelFr`/`labelAr`, `color` parmi 7 valeurs (`primary\|secondary\|accent\|success\|warning\|error\|neutral`), `icon`, `sortOrder`, `active` |
| 2.4.2 | API | `GET /admin/categories` (actives, tri `sortOrder`) · `GET /admin/categories/search` (`PageResponse`, `q`, `active`) · `POST` (201, 409 doublon, 400) · `PATCH /{id}` (200, 400 vide, 404 ; `code` jamais patché) · `DELETE /{id}` (204, **soft delete** → `active=false`) · `DELETE /{id}/permanent` (204, ADMIN) — `@PreAuthorize("hasRole('ADMIN')")` partout |
| 2.4.3 | Seed | 10 catégories par défaut idempotentes dans `DataInitializer` (`comptes` … `infos-generales`) |
| 2.4.4 | Front | pagination serveur 15/page, recherche débouncée 300 ms, filtre statut, dialog création/édition, slug auto depuis le libellé FR (modifiable à la création seulement), toggle actif (`Power`/`PowerOff`), suppression confirmée, codes HTTP → messages i18n FR/AR (409/400/404/403) |
| 2.4.5 | Vérifs | 24/24 sondes (création 201, doublon 409, couleur invalide 400, PATCH 200/400/404, soft delete 204 + masquage de la liste, 401 sans token, 403 agent, hard delete 204) · `npm run verify` vert · MSW en parité |

### 2.5 Recette & documentation — *S*

> **État au 18/10** : `npm run verify` vert (typecheck 0, lint 8 avertissements
> préexistants, budgets **82,46/150**) · `mvn compile` + `mvn test` verts ·
> harnais CDP **utilisateurs 25/25** et **catégories 23/23** (build de
> production + backend réel) · `journal.md` et `budgets.md` mis à jour
> (section « Phase 2 ») · commits : front `f94ae23`, back `704bec5`.
> **Reste** : repli corps du logout back (2.3.2), vérif E2E logout (2.3.4),
> confirmation « 0 donnée personnelle ».

`npm run verify` + `mvn compile/test` + sondes + harnais ; entrée `docs/`
(section « Phase 2 » du journal) ; `budgets.md` mis à jour si un payload ou un
budget d'écran change ; confirmation que **0 donnée personnelle** n'apparaît
dans les réponses, les logs ou les rapports.

---

## Phase 3 — Fin du programme de performance  (après la Phase 2)

### 3.0 Prologue : programme « ultra-perf » par lots A→F (validé le 19/10)

Analyse du 19/10 (lecture seule), puis accord de l'utilisateur : exécution
**lot par lot, un feu vert à chaque fin de lot**, un commit par changement,
vérifications vertes avant chaque commit, journal/budgets synchronisés.

| Lot | Contenu | Statut |
|---|---|---|
| A | Back : `show-sql: false` + logs INFO (`cd7c7e0`) ; cache 30 s `/qa/stats` avec invalidation à l'écriture (`efe480a`) — harnais 9/9 | ✅ **fait** |
| B | = 3.1 + 3.2 ci-dessous : pagination serveur des 4 écrans restants + arbitrage `prefetchCommonData()` | ✅ **fait** (25/10) — B0 back ✅, Pipeline ✅, Qualité ✅, Mes saisies ✅, Classement ✅ (17/17), arbitrage 3.2 ✅ (Option B : boot 123,7 → 4,6 kB) ; **plus aucune lecture de table entière** (7/7 écrans, boot sans `/qa?`) ; harnais qa 11/11, quickentry 9/9, ranking 17/17 |
| C | Flyway baseline + index GIN `pg_trgm` (recherche serveur) | ✅ **fait** (25/10) — baseline dev + CI marquée puis `V2__gin_trgm_search.sql` : 5 index `gin ((lower(col)) gin_trgm_ops)` sur les colonnes recherchées ; banc 50 k lignes : seq 23,4 ms → 0,11 ms (~×210) ; 2ᵉ boot idempotent (« up to date ») ; harnais qa 11/11, quickentry 9/9, ranking 17/17, pipeline 11/11 (`35844a5`) ; branche `variants` non indexable (`array_to_string` STABLE) — bras séquentiel du OR, consigné |
| D | Filtre JWT allégé (1 `SELECT`+`JOIN` par requête → cache utilisateur court) | ✅ **fait** (25/10) — `AuthenticatedUserCache` 5 s, éviction à l'écriture, LOGIN non caché ; rafales mesurées show-sql : **11 → 7** SELECT users (rafale 4 → 1, rechargement TTL 2 → 1) ; `mvn test` 5/5, harnais pipeline 11/11 · qa 11/11 · quickentry 9/9 · ranking 17/17 (`a32d0ae`) |
| E | TBT de la connexion : profil CDP, allègement blobs animés / Onboarding | 🚫 **annulé** (24/10) — Lot 0 : TBT médian 0 ms (5 répétitions Lighthouse), 0 tâche longue, score 99 ; rien à profiler ni à alléger |
| F | Subset de polices (latin/arabe utiles uniquement) | ✅ **fait** (25/10) — `scripts/subset-fonts.mjs` (harfbuzzjs WASM via devDep `subset-font`, zéro Python) : charset = caractères réellement rendus + padding sûr (latin FR complet, bloc arabe de base U+0600..06FF **entier**) ; polices **113,0 → 98,5 kB gzip (−13 %)** (inter −20 %, arabic −9 %, latin −5,7 %) ; originaux préservés hors dossier servi (`fonts-sources/`), pipeline regénération : `fetch-fonts && subset-fonts` ; capture AR du Pipeline **sans tofu** ; harnais 4/4 suites (dont RTL/ar du ranking) |

> Lot A documenté au `journal.md` (§ « Lot A ») avec preuves : log propre
> (0 SQL/DEBUG pour trafic réel) et `GET /qa/stats` caché (harnais HTTP 9/9).

### 3.1 Finir la bascule des écrans — *4 écrans, M chacun*

| Écran | Appel non paginé (vérifié) | À faire |
|---|---|---|
| Pipeline | `pipeline/Pipeline.tsx:20` | ✅ **fait** (B1) — 5 pages lean + compteurs `/questions/stats`, 2 884,6 → 7,0 kB (×412), harnais 11/11 |
| Qualité des données | `data-quality/DataQuality.tsx:25` | ✅ **fait** (25/10) — 4 sondes `size=1` + page 15, doublons SQL, export paginé, `Pager` partagé ; 2 782,1 → 0,9 kB (×3031), harnais 14/14 |
| Mes saisies | `my-entries/MyEntries.tsx:28` | ✅ **fait** (25/10) — page 15 + compteurs par identité JWT (`mine=true`, `volumeFrom=`), restore via `GET /{id}`, export paginé ; 2 782,1 → 1,8 kB (×1557), sondes 8/8, harnais 13/13 ; KPI fabriqué supprimé |
| Classement | `ranking/Ranking.tsx:68` | ✅ **fait** (25/10) — page 10 `fields=full` + coverage page-scopée `?ids=` + agrégats `/questions/stats` (KPI « Q/R publiées » servi par `published_qa`, sans `/qa/stats`), tri `label` + filtres/recherche serveur (recherche débouncée 300 ms), tiroir prérempli depuis la ligne (deep-link `getQaPair(id)`), bannière de lot page-scopée, export paginé 25×200, `Pager` partagé ; 3 057,2 → 3,7 kB (×837), harnais 17/17 |

Règle : chaque migration **retire son entrée de `prefetchCommonData()` dans le
même changement**, mesure AVANT/APRÈS (`size:payload`), harnais CDP + sondes,
parité MSW, entrée au journal.

### 3.2 `prefetchCommonData()` → ~5 kB — ✅ **fait le 25/10 (Option B)**

> **Livré (feu vert reçu)** : boot **123,7 → 4,6 kB** mesuré (agrégats 2,1 +
> page saisie 1,5 + badge notifications 0,9 pour 12 lignes réelles ; ≈ 6,0 kB
> au plafond des 30, estimation linéaire gzip) — budget « Connexion ≤ 10 kB »
> respecté, exception « recherche FR/AR locale » levée.
> - **Réponses officielles** : recherche au **moteur paginé serveur**
>   `/qa/search` (B0a) — 1 requête débouncée 250 ms par pause, abortée comme
>   le mode navigation ; filtres (catégorie CSV, `lang`, `publishedFrom`)
>   poussés au serveur ; l'export réutilise le même `serverParams`. **Tri
>   « Pertinence » supprimé** : le back ne classe pas par tokens — l'ordre
>   devient « récentes » ou A–Z ; la correspondance porte sur la question +
>   les variantes (plus le corps des réponses).
> - **Saisie rapide** : badge par coverage **page-scopée** des ids servis
>   (clé d'effet invariante au tri — 0 refetch au reclassement temps réel) ;
>   ouverture de la réponse = **1** `GET /qa/<id>` à la demande.
> - **Option A (index compact 83,9 kB)** rejetée par mesure : le boot serait
>   resté ~87,5 kB, cible inatteignable — consigné aux « Changements rejetés »
>   du journal.
> - Harnais CDP (25/10) : qa **11/11** (0 réponse 200 sur `/qa?` sur toute la
>   vie de l'écran : navigation, recherche, détail, export), quickentry
>   **9/9** (coverage `?ids=`, 0 table entière au boot), ranking **17/17**.
> Détail complet : « Lot B — Arbitrage 3.2 » du journal.

### 3.3 Itérations 4.1 / 4.4 / 4.5 / 4.6 / 4.7 — *L*

| Chantier | État | À faire |
|---|---|---|
| 4.1 chemin critique saisie | ⏳ budgets `110-111` non mesurés — reclassement au +1 rendu local en temps réel (25/10, harnais 7/7, 0 refetch) | mesurer « suggestions < 100 ms » et « retour +1 < 50 ms » (jeu 50 000 lignes déjà prêt : `mocks/dataset.ts:20`) ; optimiser **si et seulement si** un gain est mesuré |
| 4.4 index O(1), mémoïsation, virtualisation | ⏳ | `buildCoverageIndex`, mémoïsation de `scoreQaDoc` par frappe, virtualisation avec `@tanstack/react-virtual` (déjà dans `package.json:22`, **0 import**) — budget « défilement 50 000 lignes 60 fps » actuellement ❌ |
| 4.5 / 4.6 containment, graphiques, Web Workers | ⏳ | `contain`/`content-visibility` sur les listes, coût des graphiques mesuré, scoring descripteur en Web Worker si le budget INP l'exige |
| 4.7 service worker | ✅ livré 25/10 | fait : `public/sw.js` (enveloppe pré-cachée `/`+index+3 polices+2 logos, `/assets/*` cache-first hachés immuables + purge des anciens à l'activation, navigation réseau puis repli enveloppe) — **jamais d'API** (`/api/*` et non-GET non interceptés, zéro tiers) ; registre prod-only `main.tsx` (jamais dev/HMR/MSW) ; probe : rechargement hors-ligne rend le login complet, API hors-ligne échoue (jamais servie du cache) ; harnais 4/4 avec SW actif ; `nginx.conf` inchangé (déjà prêt) |
| 4.8 CI | ✅ fait en Phase 0 | — |

### 3.4 Mesures finies + livrables du programme — *M*

- **Lighthouse sur écrans authentifiés** (seule la connexion est mesurée) :
  ouverture d'écran < 300 ms (`budgets.md:109`), suggestions, retour « +1 ».
- Mesure continue (script unique de référence) + **tableau AVANT/APRÈS final**.
- Remettre à jour les statuts figés de `baseline.md:127-129` (items 2 et 3 déjà
  faits) et ajouter les entrées de mesures manquantes à `budgets.md`.
- Décision sur un runner de tests front (vitest) — option, à présenter avant
  installation.

---

## Phase 4 — Chatbot RAG (PDF + pgvector)  **REPORTÉ**

### 4.0 Ce qui est déjà décidé dans le schéma

Le schéma cible d'origine (non appliqué à la base réelle) prévoyait :
d'origine, **non appliquée** à la base réelle :

```sql
CREATE EXTENSION IF NOT EXISTS vector;      -- ligne 23
-- « pgvector extension enabled for future similarity search (bge-m3 embeddings) » (ligne 19)
embedding vector(1024)                      -- questions, ligne 39
```

- **Modèle d'embedding visé : `bge-m3`, 1024 dimensions** — multilingue, donc
  cohérent avec le FR/AR du portail.
- Tables prévues : `questions`, `qa_pairs`, `saved_views`, `config_versions`
  (+ `qa_reports` dans la 2ᵉ migration).
- **Aucun PDF n'existe dans le dossier de travail** (vérifié) : le corpus
  (circulaires, ouvertures, documents de caisse) est un prérequis à fournir.
- Aucune dépendance d'IA dans le back aujourd'hui (pom.xml : JPA, Security, Web,
  Validation, PostgreSQL, Lombok, jjwt, springdoc — ni pgvector, ni PDF, ni LLM).

### 4.1 Décisions d'architecture à valider avant d'écrire la moindre ligne

| # | Décision | Options | Recommandation |
|---|---|---|---|
| D1 | **Embeddings** | (A) service local (Python/ONNX à part) · (B) API d'embedding externe · (C) aucun embedding au départ | **A** : aucune donnée ne sort du périmètre. **B** exige une validation explicite (règle projet : aucune donnée personnelle hors système). **C** est une itération 0 utile : recherche plein texte PostgreSQL (`tsvector` + `unaccent` + trigram pour l'arabe), livrable rapide, réutilisée ensuite en **recherche hybride** BM25 + vecteur |
| D2 | **Génération (LLM)** | (A) **réponse sans LLM** : extraits cités de `qa_pairs` + PDF · (B) LLM local derrière le périmètre · (C) LLM cloud | **A** d'abord : déterministe, zéro hallucination, zéro donnée sortante, déjà aligné avec la mission « questions-réponses officielles ». B en itération suivante si la D1 prouve le besoin. **C interdit tant que des PDF peuvent contenir des données personnelles** |
| D3 | **Stockage des PDF** | serveur local · `bytea` · stockage objet | Table `kb_documents` (fichier, `sha256`, pages, auteur, statut) + `kb_chunks` (document, page, texte, `tsv`, `embedding vector(1024)`). Stockage objet = décision d'infrastructure à part |
| D4 | **Données personnelles** | filtrage à l'indexation | **Bloquant** : les PDF métier peuvent contenir des données personnelles (numéro de compte, nom, situation personnelle). Filet : contrôle avant indexation, liste de documents autorisés, aucun de ces champs dans les réponses, les logs ou les caches |
| D5 | **Migrations** | `ddl-auto: update` actuel | **Bloquant** : `ddl-auto` ne crée ni `CREATE EXTENSION`, ni colonne `vector`, ni index HNSW → introduire une migration versionnée (Flyway) et passer `ddl-auto` en `validate` |
| D6 | **Matériel** | cadres de mesure CPU 4× / Slow 4G | chiffrer la latence d'embedding et de réponse avant de choisir le modèle |

### 4.2 Étapes de réalisation (ordre, avec vérifications)

| # | Étape | Contenu | Vérification |
|---|---|---|---|
| 4.1 | Socle BDD | Installer **pgvector** sur PostgreSQL ; migration Flyway : `CREATE EXTENSION vector`, tables `kb_documents` / `kb_chunks`, index HNSW ; bascule `ddl-auto` → `validate` | `psql` : extension présente, colonnes, `EXPLAIN` d'un index |
| 4.2 | Entités JPA | `KbDocument`, `KbChunk` + type Hibernate pour `vector` (type pgvector dédié) ; jamais de `show-sql` | `mvn compile` + sondes |
| 4.3 | Ingestion PDF | Upload **ADMIN uniquement** (multipart, taille max, MIME, `sha256`, idempotent) ; extraction du texte (PDFBox/Tika) ; fallback OCR si corpus scanné (**décision à prendre sur le corpus réel**) | probe : upload → extraction → `pages > 0` |
| 4.4 | Découpage | Segments ≈ 512 tokens avec recouvrement, par page (la citation doit renvoyer à une page) ; normalisation FR/AR — **réutiliser** la logique `tokenize` du front, à porter côté back | unitaire sur un PDF de référence |
| 4.5 | Indexation | Job batch idempotent (ré-indexer à chaque nouveau document), mesure du coût : temps par page, coût machine | temps/index document enregistré au journal |
| 4.6 | Recherche hybride | `GET /api/v1/chat/search?q=&lang=` : BM25/FTS + similarité cosinus, fusion (RRF), résultat **paginé ≤ 10 éléments** avec `document`, `page`, `score` | sondes : requête FR, requête AR, variantes |
| 4.7 | API de réponse | `POST /api/v1/chat/answer` : recherche → composition **avec citations obligatoires** (source, page) + renvoi des Q/R officielles correspondantes ; mode « sans LLM » = extrait tel quel | sondes : réponse tracée, refus propre si aucune source |
| 4.8 | Widget front | `src/features/chat/` + route `chat` lazy : FR/AR + RTL, streaming éventuel, sources affichées, `role="log"` + `aria-live`, disclaimer (« fondé sur les documents officiels, sources citées »), aucune donnée personnelle, **aucun SDK externe**, chunk ≤ 15 kB (budgets) | `npm run verify` + harnais CDP FR/AR + `dir=rtl` + 0 erreur console |
| 4.9 | Garde-fous | Rate limit par session, audit des questions **sans** PII, aucun prompt/jeton journalisé, refus des documents hors liste blanche | revue + probes |
| 4.10 | Mesure & docs | Journal (section dédiée), `budgets.md` (latence réponse, payload recherche, poids du chunk chat), tableau AVANT/APRÈS, Lighthouse du widget | `npm run verify` vert |

### 4.3 Prérequis, risques et budgets à définir

- **Corpus PDF** : à fournir (aucun dans le dossier), avec sa provenance, son
  volume et son niveau de risque PII.
- **Hébergement** : où tournent l'embedding et, éventuellement, le LLM (CPU 4×
  est le cadre de mesure actuel).
- **Dépendances nouvelles** : pgvector + driver, extraction PDF, éventuellement
  ONNX Runtime — **présentation obligatoire** avant installation (règle projet).
- **Budgets à fixer** avant codage : latence d'une réponse, taille de l'index,
  poids du chunk chat, temps d'indexation par document.
- **Données de test interdites** : aucun PDF ni embedding de test ne doit être
  laissé en base après validation (comme pour `ZZTEST-%` / `VERIFY ownership%`).

---

## Règles transverses (inchangées, applicables à toutes les phases)

1. Réponses en français ; toutes les chaînes dans `src/config/i18n.ts`, FR/AR +
   RTL partout, `.tnum`.
2. TypeScript strict, zéro `any` ; `npm run verify` vert sans nouvelle erreur
   ni nouveau warning ; éditions ciblées additives (ne pas écraser le projet
   Spring Boot).
3. A11y WCAG 2.1 AA ; aucun `dangerouslySetInnerHTML`.
4. **Aucune donnée personnelle** affichée, copiée, stockée, exportée ou
   journalisée (numéro de compte, nom, situation personnelle).
5. **Aucune optimisation sans gain mesuré** ; tout changement est consigné au
   `journal.md` avec AVANT/APRÈS.
6. Aucune dépendance runtime nouvelle sans présentation ; outillage dev après
   présentation.
7. Budgets : JS initial ≤ 150 kB gzip, LCP ≤ 2,0 s, INP ≤ 100 ms,
   CLS ≤ 0,05, écran ouvert < 300 ms ; mesures en Slow 4G + CPU 4×.

---

## Annexe — environnement local de build (vérifié le 18/10)

| Élément | Valeur |
|---|---|
| JDK | `JAVA_HOME=%USERPROFILE%\.jdks\ms-17.0.20.1` (17.0.20.1) |
| Maven | `mvnw.cmd` **inutilisable ici** : le chemin du projet contient `(2)`, ce qui déclenche l'erreur cmd `'}' was unexpected at this time`. Utiliser une distribution déjà présente : `%USERPROFILE%\.m2\wrapper\dists\apache-maven-3.9.2-bin\3238cb54\apache-maven-3.9.2\bin\mvn.cmd` (celle que vise le wrapper), en mode `-o` (hors ligne). Sur CI (Linux, chemin sans parenthèses), `./mvnw` fonctionne. |
| Réseau | `~/.m2/settings.xml` pointe le proxy `10.125.1.242:3128` — **injoignable** : aucun téléchargement Maven possible en local. D'où l'épinglage dans le `pom.xml` de surefire **3.5.6** et JUnit **6.0.3**, seules versions complètes du cache local. |
| Tests back | base dédiée **`db_security_ci`** (créée le 18/10) : `SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/db_security_ci` + `POSTGRES_PASSWORD=postgres` + `mvn -o -B -ntp test`. **Ne jamais** lancer les tests contre `db_security` (base de développement). |
| PostgreSQL | `C:\Program Files\PostgreSQL 18\bin\psql.exe`, superuser `postgres` / `postgres`. |
