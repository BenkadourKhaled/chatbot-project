<div align="center">

<p>
  <a href="README.md"><img src="https://img.shields.io/badge/English-94A3B8?style=for-the-badge" alt="English"></a>
  <a href="README.fr.md"><img src="https://img.shields.io/badge/Fran%C3%A7ais-0F766E?style=for-the-badge" alt="Français"></a>
</p>

# Front-End — Portail Agent & Guichet

**Interface web React/TypeScript pour la gestion des questions usagers, des réponses officielles et de l'assistance documentaire sourcée.**

`React 18 · TypeScript · Vite · Tailwind CSS · FR / AR (RTL)`

</div>

---

## Présentation

Ce module constitue le **front-end** du monorepo *Portail Agent & Guichet*. Il fournit une interface opérationnelle pour les agents, superviseurs et administrateurs :

- **Saisie rapide** des questions usagers, avec contrôle DLP côté interface et suggestions ;
- **Assistant Q/R** (chatbot) sourcé sur les réponses officielles publiées et les documents PDF approuvés, avec streaming, refus sans source et mode smalltalk ;
- **Réponses officielles** : consultation, recherche, détail, publication et signalement ;
- **Pilotage** : classement, pipeline, tableau de bord, qualité des données ;
- **Administration** : utilisateurs, catégories, documents PDF (KB), formulaires, DLP, seuils, raccourcis, et **configuration du chatbot** (nom, accueil FR/AR, suggestions, comportement).

L'interface est **bilingue français/arabe** avec bascule à chaud et mise en page **RTL** complète.

> **Périmètre** : ce dossier contient uniquement le front-end. L'API Spring Boot, PostgreSQL/pgvector, le RAG et les BPMN sont documentés dans le [README racine](../README.fr.md) et dans [`../chatbot-backend/readme.fr.md`](../chatbot-backend/readme.fr.md).

---

## Sommaire

- [Aperçu](#aperçu)
- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Démarrage rapide](#démarrage-rapide)
- [Comptes de démonstration](#comptes-de-démonstration)
- [Structure du projet](#structure-du-projet)
- [Scripts disponibles](#scripts-disponibles)
- [Documentation](#documentation)

---

## Aperçu

Captures réalisées sur les comptes de démonstration, en résolution 1440 × 900, avec des données de démonstration sans donnée personnelle.

### Connexion

![Écran de connexion](docs/screenshots/00-login.png)

### Boîte de bienvenue (premier écran uniquement)

La boîte de bienvenue s'affiche uniquement lors de la première arrivée sur l'écran de saisie rapide, puis disparaît après fermeture ou changement d'écran.

**Agent**

![Boîte de bienvenue — Agent](docs/screenshots/agent-quick-entry-onboarding.png)

**Superviseur**

![Boîte de bienvenue — Superviseur](docs/screenshots/supervisor-quick-entry-onboarding.png)

**Administrateur**

![Boîte de bienvenue — Administrateur](docs/screenshots/admin-quick-entry-onboarding.png)

### Agent

**Accueil / Saisie rapide**

![Agent — Accueil / Saisie rapide](docs/screenshots/agent-00-home.png)

**Assistant Q/R — discussion vide**

![Agent — Assistant Q/R (discussion vide)](docs/screenshots/agent-chatbot-empty.png)

**Assistant Q/R — réponse sourcée (streaming)**

![Agent — Assistant Q/R (réponse sourcée)](docs/screenshots/agent-chatbot-answer.png)

**Assistant Q/R — refus en l'absence de source**

![Agent — Assistant Q/R (hors sujet, refus)](docs/screenshots/agent-chatbot-no-answer.png)

**Réponses officielles**

![Agent — Réponses officielles](docs/screenshots/agent-official-answers.png)

**Mes saisies**

![Agent — Mes saisies](docs/screenshots/agent-my-entries.png)

**Raccourcis**

![Agent — Raccourcis](docs/screenshots/agent-shortcuts.png)

### Superviseur

**Accueil / Saisie rapide**

![Superviseur — Accueil / Saisie rapide](docs/screenshots/supervisor-00-home.png)

**Assistant Q/R**

![Superviseur — Assistant Q/R](docs/screenshots/supervisor-chatbot-answer.png)

**Réponses officielles**

![Superviseur — Réponses officielles](docs/screenshots/supervisor-official-answers.png)

**Détail d'une réponse officielle**

![Superviseur — Détail d'une réponse officielle](docs/screenshots/supervisor-official-answers-detail.png)

**Mes saisies**

![Superviseur — Mes saisies](docs/screenshots/supervisor-my-entries.png)

**Classement**

![Superviseur — Classement](docs/screenshots/supervisor-ranking.png)

**Classement (détail)**

![Superviseur — Classement (détail)](docs/screenshots/supervisor-ranking-detail.png)

**Pipeline**

![Superviseur — Pipeline](docs/screenshots/supervisor-pipeline.png)

**Tableau de bord**

![Superviseur — Tableau de bord](docs/screenshots/supervisor-dashboard.png)

**Qualité des données**

![Superviseur — Qualité des données](docs/screenshots/supervisor-data-quality.png)

**Raccourcis**

![Superviseur — Raccourcis](docs/screenshots/supervisor-shortcuts.png)

### Administrateur

**Accueil / Saisie rapide**

![Administrateur — Accueil / Saisie rapide](docs/screenshots/admin-00-home.png)

**Assistant Q/R**

![Administrateur — Assistant Q/R](docs/screenshots/admin-chatbot-answer.png)

**Réponses officielles**

![Administrateur — Réponses officielles](docs/screenshots/admin-official-answers.png)

**Détail d'une réponse officielle**

![Administrateur — Détail d'une réponse officielle](docs/screenshots/admin-official-answers-detail.png)

**Mes saisies**

![Administrateur — Mes saisies](docs/screenshots/admin-my-entries.png)

**Classement**

![Administrateur — Classement](docs/screenshots/admin-ranking.png)

**Classement (détail)**

![Administrateur — Classement (détail)](docs/screenshots/admin-ranking-detail.png)

**Pipeline**

![Administrateur — Pipeline](docs/screenshots/admin-pipeline.png)

**Tableau de bord**

![Administrateur — Tableau de bord](docs/screenshots/admin-dashboard.png)

**Qualité des données**

![Administrateur — Qualité des données](docs/screenshots/admin-data-quality.png)

**Import**

![Administrateur — Import](docs/screenshots/admin-import.png)

**Notifications**

![Administrateur — Notifications](docs/screenshots/admin-notifications.png)

**Raccourcis**

![Administrateur — Raccourcis](docs/screenshots/admin-shortcuts.png)

### Administration — Paramétrage

**Formulaires**

![Administrateur — Formulaires](docs/screenshots/admin-admin-tab-forms.png)

**Utilisateurs**

![Administrateur — Utilisateurs](docs/screenshots/admin-admin-tab-users.png)

**Ajout d'un utilisateur**

![Administrateur — Ajout d'un utilisateur](docs/screenshots/admin-users-add-dialog.png)

**Catégories**

![Administrateur — Catégories](docs/screenshots/admin-admin-tab-categories.png)

**Administration — chatbot (configurable)**

![Administrateur — Configuration du chatbot](docs/screenshots/admin-admin-tab-chatbot.png)

**Documents PDF**

![Administrateur — Documents PDF](docs/screenshots/admin-admin-tab-documents.png)

**Statuts**

![Administrateur — Statuts](docs/screenshots/admin-admin-tab-workflow.png)

**Confidentialité (DLP)**

![Administrateur — Confidentialité (DLP)](docs/screenshots/admin-admin-tab-dlp.png)

**Seuils**

![Administrateur — Seuils](docs/screenshots/admin-admin-tab-thresholds.png)

**Tableau de bord (paramètres)**

![Administrateur — Tableau de bord (paramètres)](docs/screenshots/admin-admin-tab-dashboard.png)

**Raccourcis (paramètres)**

![Administrateur — Raccourcis (paramètres)](docs/screenshots/admin-admin-tab-shortcuts.png)

**Import / Export**

![Administrateur — Import / Export](docs/screenshots/admin-admin-tab-config.png)

---

## Fonctionnalités

| Domaine | Détails |
|---|---|
| **Authentification** | Connexion e-mail/mot de passe, session JWT, rafraîchissement de jeton, déconnexion. |
| **Saisie rapide** | Formulaire structuré, catégorisation, contrôle DLP à la saisie, suggestions, historique des saisies. |
| **Assistant Q/R (chatbot)** | Réponses sourcées (Q/R publiées + PDF approuvés), citations, refus explicite sans source, smalltalk (salutations), affichage en streaming (SSE), FR/AR. Configurable par l'admin : nom, message d'accueil FR/AR, suggestions, badges de confiance, avertissement, bloc sources (masqué par défaut). |
| **Réponses officielles** | Recherche, filtres, détail, cycle brouillon/publié, signalement. |
| **Classement & pipeline** | Regroupement des questions, tendances, conversion en réponse officielle. |
| **Tableau de bord & qualité** | Indicateurs d'activité/couverture, détection d'anomalies et de questions à corriger. |
| **Notifications** | Centre de notifications, compteur non-lus, marquage lu / tout marquer lu. |
| **Administration** | Formulaires, utilisateurs, catégories, documents PDF (import, OCR, indexation, approbation), DLP, seuils, raccourcis, configuration (import/export), **paramétrage du chatbot**. |
| **Internationalisation** | Français/arabe, bascule à chaud, mise en page RTL complète. |
| **Accessibilité & UI** | Composants cohérents, navigation clavier, contrastes, responsive (mobile/tablette/desktop). |

---

## Stack technique

| Composant | Technologie | Rôle |
|---|---|---|
| Framework | React 18 | Interface utilisateur |
| Langage | TypeScript (strict) | Typage statique |
| Build | Vite | Développement et bundling |
| Styles | Tailwind CSS + design tokens | Design system |
| Routage | Hash routing (`src/router.tsx`) | Navigation sans dépendance serveur |
| Données | Client API typé (`src/lib/api/`) | Appels REST authentifiés |
| Qualité | ESLint, `tsc --noEmit`, budgets de performance | Vérification et non-régression |

---

## Démarrage rapide

### Prérequis

- Node.js 18+ (recommandé : 20+)
- npm
- API back-end disponible sur `http://localhost:8086` (voir [`../chatbot-backend/readme.fr.md`](../chatbot-backend/readme.fr.md))

### Installation

```powershell
cd ".\chatbot-frontend"
npm install
```

### Lancer en développement

```powershell
npm run dev
```

Application : `http://localhost:5173` (proxy `/api` → `http://localhost:8086`).

### Build de production

```powershell
npm run build
npm run preview
```

---

## Comptes de démonstration

| Rôle | E-mail | Mot de passe | Périmètre |
|---|---|---|---|
| Agent | `agent@demo.example` | `agent123` | Saisie, chatbot, réponses officielles, mes saisies, raccourcis |
| Superviseur | `superviseur@demo.example` | `super123` | Périmètre agent + classement, pipeline, tableau de bord, qualité |
| Administrateur | `admin@demo.example` | `admin123` | Périmètre complet + administration et paramétrage |

> Comptes de démonstration uniquement (environnement local/démo).

---

## Structure du projet

```text
chatbot-frontend/
  docs/                  Documentation, captures, performance
  e2e/                   Tests E2E Playwright (auth, assistant, administration)
  public/                Ressources statiques
  scripts/               Vérifications (budgets, tailles, etc.)
  src/
    components/          Composants UI réutilisables
    config/              Schéma de config, valeurs par défaut, i18n, labels
    design/              Tokens et styles globaux
    features/            Écrans métier (chatbot, admin-settings, dashboard...)
    lib/                 API client, auth, utilitaires
    app/                 Shell applicatif
    router.tsx           Routage
    main.tsx             Point d'entrée
```

---

## Scripts disponibles

| Commande | Description |
|---|---|
| `npm run dev` | Serveur de développement Vite |
| `npm run build` | Build de production |
| `npm run preview` | Prévisualisation du build |
| `npm run typecheck` | Vérification TypeScript (`tsc --noEmit`) |
| `npm run lint` | ESLint |
| `npm run size:check` | Contrôle des budgets de taille |
| `npm run verify` | Chaîne complète : typecheck + lint + build + size:check |
| `npm run e2e` | Tests E2E Playwright (stack réelle : backend + base seedée requis, voir ci-dessous) |
| `npm run e2e:headed` | Tests E2E avec navigateur visible |
| `npm run e2e:report` | Ouvre le dernier rapport HTML Playwright |

---

## Tests E2E

Les tests E2E (`e2e/`) vérifient l'application déployée de bout en bout avec Playwright (Chromium) : authentification et RBAC, assistant Q/R (réponse officielle en streaming SSE, refus `NO_ANSWER`, réponse arabe RTL, blocage DLP), administration (chatbot configurable, bloc sources, console Documents PDF).

Prérequis :

- backend Spring Boot joignable sur `http://localhost:8086` (surcharge : `E2E_API_URL`, `API_PROXY_TARGET`) ;
- base initialisée puis seedée avec `chatbot-backend/src/main/resources/db/seed-test-users.sql` et `seed-questions.sql` ;
- navigateur installé : `npx playwright install chromium`.

```powershell
npm run e2e
```

Playwright construit le front-end, démarre `vite preview` sur `http://127.0.0.1:4173` (proxy `/api` vers le backend) si nécessaire, puis exécute les 8 scénarios. Les rapports sont générés dans `playwright-report/` et les artefacts d'échec dans `test-results/` (ignorés par Git).

## Documentation

- [README racine](../README.fr.md) — architecture globale, base de données, RAG, BPMN, API.
- [Décisions d'architecture (ADR)](../docs/adr/README.fr.md) — choix structurants et alternatives écartées.
- [Back-end](../chatbot-backend/readme.fr.md) — API Spring Boot.
- [Docs front-end](docs/README.fr.md) — index de la documentation.
- [Notifications](docs/notifications.md) — spécification du centre de notifications.
- [Feuille de route](docs/roadmap.md) — plan et avancement.
- [Performance](docs/performance/README.md) — méthode, budgets, baseline, journal.
