<div align="center">

# Portail Agent & Guichet — CNAS

**Application web interne de gestion des questions usagers, des réponses officielles et de l'assistance documentaire.**

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![i18n](https://img.shields.io/badge/i18n-FR%20%7C%20AR-0f766e)](#internationalisation)

</div>

---

## Présentation

Le **Portail Agent & Guichet** centralise le traitement des questions posées au guichet CNAS :

- saisie rapide des questions usagers ;
- consultation des réponses officielles publiées ;
- assistant documentaire sourcé (Q/R publiées + documents PDF approuvés) ;
- classement, pipeline de validation et contrôle qualité ;
- administration (utilisateurs, catégories, documents PDF, DLP, paramètres).

L'interface est **bilingue français/arabe** avec prise en charge complète du sens de lecture **RTL**.

> **Architecture** : ce dépôt contient le **front-end**. L'API (Spring Boot / JWT / PostgreSQL) est gérée dans un dépôt back-end séparé.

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

### Connexion

![Écran de connexion](docs/screenshots/00-login.png)

### Boîte de bienvenue (premier écran uniquement)

La boîte de bienvenue s'affiche uniquement lors de la première arrivée sur l'interface (saisie rapide), puis disparaît après fermeture ou changement d'écran.

| Agent | Superviseur | Administrateur |
|---|---|---|
| ![Bienvenue - Agent](docs/screenshots/agent-quick-entry-onboarding.png) | ![Bienvenue - Superviseur](docs/screenshots/supervisor-quick-entry-onboarding.png) | ![Bienvenue - Admin](docs/screenshots/admin-quick-entry-onboarding.png) |

### Agent

| Accueil / Saisie rapide | Assistant CNAS (vide) |
|---|---|
| ![Agent - Accueil](docs/screenshots/agent-00-home.png) | ![Agent - Chatbot vide](docs/screenshots/agent-chatbot-empty.png) |

| Assistant CNAS (réponse sourcée) | Assistant CNAS (hors sujet / refus) |
|---|---|
| ![Agent - Chatbot réponse](docs/screenshots/agent-chatbot-answer.png) | ![Agent - Chatbot refus](docs/screenshots/agent-chatbot-no-answer.png) |

| Réponses officielles | Mes saisies |
|---|---|
| ![Agent - Réponses officielles](docs/screenshots/agent-official-answers.png) | ![Agent - Mes saisies](docs/screenshots/agent-my-entries.png) |

| Raccourcis | |
|---|---|
| ![Agent - Raccourcis](docs/screenshots/agent-shortcuts.png) | |

### Superviseur

| Accueil / Saisie rapide | Assistant CNAS |
|---|---|
| ![Superviseur - Accueil](docs/screenshots/supervisor-00-home.png) | ![Superviseur - Chatbot](docs/screenshots/supervisor-chatbot-answer.png) |

| Réponses officielles | Détail d'une réponse officielle |
|---|---|
| ![Superviseur - Réponses officielles](docs/screenshots/supervisor-official-answers.png) | ![Superviseur - Détail réponse](docs/screenshots/supervisor-official-answers-detail.png) |

| Mes saisies | Classement |
|---|---|
| ![Superviseur - Mes saisies](docs/screenshots/supervisor-my-entries.png) | ![Superviseur - Classement](docs/screenshots/supervisor-ranking.png) |

| Classement (détail) | Pipeline |
|---|---|
| ![Superviseur - Classement détail](docs/screenshots/supervisor-ranking-detail.png) | ![Superviseur - Pipeline](docs/screenshots/supervisor-pipeline.png) |

| Tableau de bord | Qualité des données |
|---|---|
| ![Superviseur - Tableau de bord](docs/screenshots/supervisor-dashboard.png) | ![Superviseur - Qualité des données](docs/screenshots/supervisor-data-quality.png) |

| Raccourcis | |
|---|---|
| ![Superviseur - Raccourcis](docs/screenshots/supervisor-shortcuts.png) | |

### Administrateur

| Accueil / Saisie rapide | Assistant CNAS |
|---|---|
| ![Admin - Accueil](docs/screenshots/admin-00-home.png) | ![Admin - Chatbot](docs/screenshots/admin-chatbot-answer.png) |

| Réponses officielles | Détail d'une réponse officielle |
|---|---|
| ![Admin - Réponses officielles](docs/screenshots/admin-official-answers.png) | ![Admin - Détail réponse](docs/screenshots/admin-official-answers-detail.png) |

| Mes saisies | Classement |
|---|---|
| ![Admin - Mes saisies](docs/screenshots/admin-my-entries.png) | ![Admin - Classement](docs/screenshots/admin-ranking.png) |

| Classement (détail) | Pipeline |
|---|---|
| ![Admin - Classement détail](docs/screenshots/admin-ranking-detail.png) | ![Admin - Pipeline](docs/screenshots/admin-pipeline.png) |

| Tableau de bord | Qualité des données |
|---|---|
| ![Admin - Tableau de bord](docs/screenshots/admin-dashboard.png) | ![Admin - Qualité des données](docs/screenshots/admin-data-quality.png) |

| Import | Notifications |
|---|---|
| ![Admin - Import](docs/screenshots/admin-import.png) | ![Admin - Notifications](docs/screenshots/admin-notifications.png) |

| Raccourcis | |
|---|---|
| ![Admin - Raccourcis](docs/screenshots/admin-shortcuts.png) | |

#### Administration — Paramétrage

| Formulaires | Utilisateurs |
|---|---|
| ![Admin - Formulaires](docs/screenshots/admin-admin-tab-forms.png) | ![Admin - Utilisateurs](docs/screenshots/admin-admin-tab-users.png) |

| Ajout d'un utilisateur | Catégories |
|---|---|
| ![Admin - Ajout utilisateur](docs/screenshots/admin-users-add-dialog.png) | ![Admin - Catégories](docs/screenshots/admin-admin-tab-categories.png) |

| Documents PDF | Statuts |
|---|---|
| ![Admin - Documents PDF](docs/screenshots/admin-admin-tab-documents.png) | ![Admin - Statuts](docs/screenshots/admin-admin-tab-workflow.png) |

| Confidentialité (DLP) | Seuils |
|---|---|
| ![Admin - DLP](docs/screenshots/admin-admin-tab-dlp.png) | ![Admin - Seuils](docs/screenshots/admin-admin-tab-thresholds.png) |

| Tableau de bord (paramètres) | Raccourcis (paramètres) |
|---|---|
| ![Admin - Dashboard param.](docs/screenshots/admin-admin-tab-dashboard.png) | ![Admin - Raccourcis param.](docs/screenshots/admin-admin-tab-shortcuts.png) |

| Import / Export | |
|---|---|
| ![Admin - Config](docs/screenshots/admin-admin-tab-config.png) | |

---

## Fonctionnalités

| Domaine | Détails |
|---|---|
| **Saisie rapide** | Enregistrement structuré des questions usagers au guichet. |
| **Réponses officielles** | Consultation des Q/R publiées, recherche et vue détaillée. |
| **Assistant CNAS** | Réponse fondée uniquement sur les sources officielles (Q/R publiées et PDF approuvés). Sources citées, mode de réponse explicite (`OFFICIAL_QA`, `EXTRACTIVE`, `NO_ANSWER`), refus en l'absence de source. |
| **Classement & pipeline** | Regroupement des questions, conversion en Q/R, suivi du cycle de validation. |
| **Qualité des données** | Indicateurs et contrôles de complétude/cohérence. |
| **Administration** | Formulaires, utilisateurs, catégories, documents PDF (import, OCR/indexation, approbation avant exposition au chatbot), DLP, seuils, configuration import/export. |
| **Notifications** | Centre de notifications in-app pour les événements métier. |
| **Sécurité & confidentialité** | Authentification JWT, contrôle d'accès par rôle, garde DLP côté saisie (pas de données personnelles dans les questions). |
| **Internationalisation** | Français / Arabe, interface RTL, bascule de langue. |

---

## Stack technique

- **UI** : React 18, TypeScript, Vite
- **Styles** : Tailwind CSS, design tokens CSS
- **Routage** : navigation par hash (SPA)
- **État / données** : appels API typés, cache client
- **Qualité** : ESLint, TypeScript strict, budgets de performance
- **i18n** : dictionnaire FR/AR intégré

---

## Démarrage rapide

### Prérequis

- Node.js 18+ (recommandé : 20+)
- npm
- API back-end accessible (par défaut `http://localhost:8086`)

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

| Rôle | Email | Mot de passe | Accès |
|---|---|---|---|
| Agent | `agent@cnas.dz` | `agent123` | Saisie, chatbot, réponses officielles, mes saisies, raccourcis |
| Superviseur | `superviseur@cnas.dz` | `super123` | Accès agent + classement, pipeline, tableau de bord, qualité |
| Administrateur | `admin@cnas.dz` | `admin123` | Accès complet + import, paramétrage, administration |

> Ces comptes sont destinés aux environnements de développement/démo.

---

## Structure du projet

```text
src/
  components/        Composants transverses (Header, Sidebar, Onboarding...)
  config/            Configuration, i18n, provider de config
  design/            Composants UI (Button, Dialog, Toast, Badge...)
  features/          Écrans métier (chatbot, admin-settings, dashboard...)
  lib/
    api/             Clients API typés
    ...              utilitaires (auth, routes, cache, format, dlp)
  mocks/             Données/handlers MSW (développement)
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
| `npm run dev` | Démarre le serveur de développement Vite |
| `npm run build` | Génère le build de production |
| `npm run preview` | Prévisualise le build de production |
| `npm run typecheck` | Vérifie les types TypeScript |
| `npm run lint` | Analyse ESLint |
| `npm run verify` | Vérification complète (typecheck + lint + build + budgets) |

---

## Documentation

- [Index documentation](docs/README.md)
- [Notifications](docs/notifications.md)
- [Performance](docs/performance/README.md)
- [Budgets de performance](docs/performance/budgets.md)
- [Feuille de route](docs/roadmap.md)

---

## Sécurité

- Ne pas committer de secrets (`.env`, clés, tokens).
- Les questions saisies ne doivent contenir **aucune donnée personnelle** (NIR, numéro de sécurité sociale, coordonnées personnelles).
- Les documents PDF exposés à l'assistant doivent être validés/approuvés côté administration.
