# Performance — comment mesurer et garder l'application rapide

Trois documents de référence :

- `baseline.md` — état initial mesuré et goulots d'étranglement.
- `journal.md` — chaque optimisation conservée, avant/après.
- `budgets.md` — les cibles et leur statut.

Outils additionnels : `nginx.conf` (extrait d'exploitation),
`bundle-report.html` et `lighthouse/` (rapports générés à la demande).

---

## 1. Mesurer

```powershell
npm run build            # build production
npm run size:check       # poids par chunk vs budgets (échoue si dépassement)
npm run size:payload     # poids des RÉPONSES API au volume cible (50 000 lignes, gzip)
npm run build:analyze    # docs/performance/bundle-report.html (10 plus gros modules)
npm run lh               # Lighthouse mobile Slow 4G / CPU 4x, écran d'entrée
npm run dev:msw          # dev avec le corpus synthétique de 50 000 lignes (MSW, dev uniquement)
```

`npm run size:payload` mesure les octets **réellement servis** par chaque
endpoint sur le corpus de `src/mocks/dataset.ts` (déterministe, **aucune donnée
personnelle**). C'est la mesure de référence de la couche de données : à volume
cible, le coût dominant est le payload, pas le JavaScript.

`npm run dev:msw` sert ce même corpus depuis le navigateur
(`src/mocks/handlers.ts`), ce qui permet de profiler les écrans au volume cible
sans peupler PostgreSQL. Le harnais n'est atteint que par un `import()` dynamique
derrière `VITE_MSW === 'on'` : il ne peut pas entrer dans un build de production
(contrôle : aucune référence `msw` dans `dist/`).

Lighthouse démarre `vite preview` tout seul. Les écrans applicatifs étant
derrière l'authentification, `npm run lh` mesure l'écran d'entrée. Pour mesurer
un écran authentifié :

```powershell
# 1. backend + build
npm run build
npm run preview -- --port 4174
# 2. se connecter une fois dans Chrome sur http://localhost:4174
# 3. DevTools > Lighthouse > Mobile + Slow 4G + CPU 4x, sur #quick-entry, #ranking, #official-answers, #dashboard
```

Répéter 5 fois et retenir la médiane.

## 2. Les règles à ne pas casser

1. **Toute nouvelle route** : ajouter un loader typé dans `src/lib/routes.ts`,
   l'enregistrer dans `prefetchable`, et l'utiliser via `lazy()` dans `App.tsx`.
   Ne jamais réintroduire d'import statique d'écran.
2. **Ajouter un écran** ne doit pas faire grossir le chunk d'entrée : vérifier
   avec `npm run size:check`.
3. **Polices** : ne jamais réintroduire de CDN. Regénérer avec `npm run fonts`.
4. **Aucune donnée personnelle** dans un cache, un `localStorage`, un log de
   performance ou un rapport : seuls les référentiels (config, catégories, Q/R
   publiées) peuvent être mis en cache.
5. **Nouvelle dépendance** : présenter le besoin, les alternatives natives et
   l'impact poids avant de l'ajouter (règle du brief).
6. **Mémoïser seulement avec une mesure** : commenter le gain au-dessus du
   `useMemo`/`memo` concerné.
7. **Traductions** : toute nouvelle chaîne va dans `src/config/i18n.ts` (FR et
   AR), jamais en dur.
8. **Zod reste différé** : `src/config/schema.ts` ne doit être atteint que par un
   `import()` dynamique (`ConfigProvider.tsx`, `AdminSettings`). Ne jamais
   l'importer en statique depuis un module chargé au démarrage — `defaults.ts`,
   `labelSuggestions.ts`, `dlp.ts` et `officialAnswersDefaults.ts` doivent rester
   indépendants du schéma. Toute évolution de la forme du schéma impose
   d'incrémenter `CONFIG_VERSION` dans `ConfigProvider.tsx`, sinon les
   configurations existantes ne sont plus revalidées.
   Contrôle : `npm run size:check` affiche Zod en « chunks différés » ; il ne doit
   jamais apparaître parmi les chunk de route, ni être préchargé dans
   `dist/index.html`.
9. **Jamais de table entière côté client** : un écran lit une **page** des
   endpoints paginés (`/questions/search`, `/qa/search`) ou des **agrégats**
   (`/questions/stats`), jamais la collection complète. Les endpoints non
   paginés (`GET /questions`, `GET /qa`) restent le temps de la bascule et sont
   **non conformes** tant qu'un écran les utilise. Contrôle :
   `npm run size:payload` — la première page doit rester sous 20 kB gzip au
   volume cible ; un écart de trois ordres de grandeur signale un retour à la
   table entière. Corollaire : quand un écran migre vers un endpoint paginé, son
   entrée quitte `prefetchCommonData()` **dans le même changement** ; le
   réchauffement ne doit précharger à terme que des réponses courtes (~2 kB), et
   jamais une table en régime établi.

## 3. Ajouter une entrée au budget

Modifier `scripts/check-bundle-size.mjs` (`BUDGETS`) **et** `budgets.md` dans le
même changement, avec la valeur mesurée qui justifie le nouveau seuil.

## 4. En intégration continue

`npm run verify` enchaîne `typecheck && lint && build && size:check` ; il échoue
si un budget est dépassé, si le typage casse ou si le lint remonte une erreur.

## 5. Service worker et mode hors ligne

> **Statut (18/10) : non livré.** Le mode hors ligne n'existe pas encore dans
> le code — `src/` ne contient aucune inscription de service worker et
> `public/` n'a que le worker MSW de développement (`mockServiceWorker.js`,
> outil de test, pas un SW applicatif). C'est l'item 7 de `baseline.md`
> (« 4.7 Service worker », ⏳).

L'objectif reste un mode hors ligne applicatif : le service worker de pré-cache
de l'enveloppe (code, styles, polices) et les directives de cache Nginx sont
décrits dans `nginx.conf`. **Ne jamais** mettre en cache une réponse
d'API contenant des données utilisateur : seuls les référentiels explicitement
autorisés peuvent l'être.
