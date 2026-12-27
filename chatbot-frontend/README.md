<div align="center">

# Portail Agent & Guichet

**Application web interne de gestion des questions usagers, des réponses officielles et de l'assistance documentaire.**

`React 18 · TypeScript · Vite · Tailwind CSS · FR / AR`

</div>

---

## Présentation

Le **Portail Agent & Guichet** centralise le traitement des questions posées au guichet :

- saisie rapide des questions usagers ;
- consultation des réponses officielles publiées ;
- assistant documentaire sourcé (Q/R publiées et documents PDF approuvés) ;
- classement, pipeline de validation et contrôle qualité ;
- administration (utilisateurs, catégories, documents PDF, DLP, paramètres).

L'interface est **bilingue français / arabe** avec prise en charge complète du sens de lecture **RTL**.

> **Architecture** : ce dossier contient le **front-end** du monorepo. L'API Spring Boot, la base PostgreSQL/pgvector et le moteur RAG sont documentés dans le [README racine](../README.md) et dans [`../chatbot-backend/readme.md`](../chatbot-backend/readme.md).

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
| **Saisie rapide** | Enregistrement structuré des questions usagers au guichet. |
| **Réponses officielles** | Consultation des Q/R publiées, recherche et vue détaillée. |
| **Assistant Q/R** | Réponse fondée uniquement sur les sources officielles (Q/R publiées et PDF approuvés). Sources citées, mode de réponse explicite (`OFFICIAL_QA`, `EXTRACTIVE`, `LLM`, `NO_ANSWER`), refus en l'absence de source. |
| **Classement et pipeline** | Regroupement des questions, conversion en Q/R, suivi du cycle de validation. |
| **Qualité des données** | Indicateurs et contrôles de complétude et de cohérence. |
| **Administration** | Formulaires, utilisateurs, catégories, documents PDF (import, OCR, indexation, approbation avant exposition au chatbot), DLP, seuils, configuration import/export. |
| **Notifications** | Centre de notifications in-app pour les événements métier. |
| **Sécurité et confidentialité** | Authentification JWT, contrôle d'accès par rôle, garde DLP côté saisie (aucune donnée personnelle dans les questions). |
| **Internationalisation** | Français / Arabe, interface RTL, bascule de langue. |

---

## Stack technique

| Composant | Technologie |
|---|---|
| UI | React 18, TypeScript |
| Build | Vite |
| Styles | Tailwind CSS, design tokens CSS |
| Routage | Navigation par hash (SPA) |
| Données | Appels API typés, cache client |
| Qualité | ESLint, TypeScript strict, budgets de performance |
| i18n | Dictionnaire FR/AR intégré |

---

## Démarrage rapide

### Prérequis

- Node.js 18 ou supérieur (recommandé : 20 ou supérieur).
- npm.
- API back-end accessible (par défaut `http://localhost:8086`).

### Installation

```bash
npm install
```

### Lancement en développement

```bash
npm run dev
```

Application disponible sur `http://localhost:5173`.

### Build de production

```bash
npm run build
npm run preview
```

---

## Comptes de démonstration

| Rôle | Adresse e-mail | Mot de passe | Accès |
|---|---|---|---|
| Agent | `agent@demo.example` | `agent123` | Saisie, chatbot, réponses officielles, mes saisies, raccourcis |
| Superviseur | `superviseur@demo.example` | `super123` | Accès agent, plus classement, pipeline, tableau de bord et qualité |
| Administrateur | `admin@demo.example` | `admin123` | Accès complet, plus import, paramétrage et administration |

> Ces comptes sont destinés aux environnements de développement et de démonstration.

---

## Structure du projet

```text
src/
  components/        Composants transverses (Header, Sidebar, Onboarding...)
  config/            Configuration, i18n, providers
  design/            Composants UI (Button, Dialog, Toast, Badge...)
  features/          Écrans métier (chatbot, admin-settings, dashboard...)
  lib/
    api/             Clients API typés
    ...              Utilitaires (auth, routes, cache, format, DLP)
  mocks/             Données et handlers MSW (développement)
docs/
  screenshots/       Captures d'interface
  performance/       Budgets, baseline et journal de performance
  notifications.md   Spécification du centre de notifications
  roadmap.md         Feuille de route
```

---

## Scripts disponibles

| Commande | Description |
|---|---|
| `npm run dev` | Démarre le serveur de développement Vite. |
| `npm run build` | Génère le build de production. |
| `npm run preview` | Prévisualise le build de production. |
| `npm run typecheck` | Vérifie les types TypeScript. |
| `npm run lint` | Analyse ESLint. |
| `npm run verify` | Vérification complète (typecheck, lint, build et budgets). |

---

## Documentation

- [README racine du monorepo](../README.md)
- [Index de la documentation](docs/README.md)
- [Notifications](docs/notifications.md)
- [Performance](docs/performance/README.md)
- [Budgets de performance](docs/performance/budgets.md)
- [Feuille de route](docs/roadmap.md)
- [Documentation back-end](../chatbot-backend/readme.md)

---

## Sécurité

- Ne pas versionner de secrets (`.env`, clés, jetons).
- Les questions saisies ne doivent contenir **aucune donnée personnelle** (NIR, numéro de sécurité sociale, coordonnées personnelles).
- Les documents PDF exposés à l'assistant doivent être validés et approuvés côté administration.
- Le front-end applique les règles d'interface, mais la sécurité est garantie par le back-end.
