<<<<<<< HEAD
<div align="center">

# CNAS — Portail Agent & Guichet

**Solution interne de gestion des questions usagers, des réponses officielles et d'assistance documentaire sourcée.**

`Front-end React/TypeScript` · `Back-end Spring Boot` · `PostgreSQL` · `FR / AR`

</div>

---

## Table des matières

- [Présentation](#présentation)
- [Aperçu de la solution](#aperçu-de-la-solution)
- [Fonctionnalités](#fonctionnalités)
- [Rôles et accès](#rôles-et-accès)
- [Parcours utilisateur](#parcours-utilisateur)
- [Assistant documentaire (RAG)](#assistant-documentaire-rag)
- [Architecture](#architecture)
- [Stack technique](#stack-technique)
- [Structure du dépôt](#structure-du-dépôt)
- [Installation et démarrage](#installation-et-démarrage)
- [Configuration](#configuration)
- [API back-end (vue d'ensemble)](#api-back-end-vue-densemble)
- [Sécurité et confidentialité](#sécurité-et-confidentialité)
- [Vérification](#vérification)
- [Documentation associée](#documentation-associée)

---

## Présentation

Le **Portail Agent & Guichet CNAS** centralise le traitement des questions posées par les usagers au guichet. La solution permet de :

- enregistrer les questions de manière structurée ;
- consulter et publier des réponses officielles validées ;
- répondre aux agents via un assistant documentaire fondé sur des sources officielles ;
- suivre la qualité, le classement et le cycle de validation des questions ;
- administrer les utilisateurs, les catégories, les documents PDF et les paramètres de la plateforme.

La solution est composée de deux applications :

| Composant | Dossier | Rôle |
|---|---|---|
| **Front-end** | `chatbot-frontend/` | Interface web (agent, superviseur, administrateur), bilingue FR/AR. |
| **Back-end** | `chatbot-backend/` | API REST sécurisée, logique métier, base documentaire, chat sourcé. |

---

## Aperçu de la solution

### Connexion

![Écran de connexion](chatbot-frontend/docs/screenshots/00-login.png)

### Accueil / Saisie rapide

![Accueil agent](chatbot-frontend/docs/screenshots/agent-00-home.png)

### Assistant CNAS (réponse sourcée)

![Assistant CNAS - réponse](chatbot-frontend/docs/screenshots/agent-chatbot-answer.png)

### Assistant CNAS (refus sans source officielle)

![Assistant CNAS - refus](chatbot-frontend/docs/screenshots/agent-chatbot-no-answer.png)

### Réponses officielles

![Réponses officielles](chatbot-frontend/docs/screenshots/admin-official-answers.png)

### Détail d'une réponse officielle

![Détail réponse officielle](chatbot-frontend/docs/screenshots/admin-official-answers-detail.png)

### Tableau de bord

![Tableau de bord](chatbot-frontend/docs/screenshots/admin-dashboard.png)

### Classement

![Classement](chatbot-frontend/docs/screenshots/admin-ranking.png)

### Pipeline de traitement

![Pipeline](chatbot-frontend/docs/screenshots/admin-pipeline.png)

### Qualité des données

![Qualité des données](chatbot-frontend/docs/screenshots/admin-data-quality.png)

### Administration — Documents PDF

![Administration documents PDF](chatbot-frontend/docs/screenshots/admin-admin-tab-documents.png)

### Administration — Utilisateurs

![Administration utilisateurs](chatbot-frontend/docs/screenshots/admin-admin-tab-users.png)

---

## Fonctionnalités

### 1. Authentification et gestion de session

- Connexion par email/mot de passe.
- Authentification JWT (jeton d'accès + refresh token).
- Session sécurisée côté API (cookies HTTP-only pris en charge).
- Déconnexion et renouvellement de jeton.
- Contrôle d'accès par rôle.

### 2. Saisie rapide des questions

- Enregistrement structuré des questions posées au guichet.
- Champs métier configurables (formulaires).
- Catégorisation des questions.
- Contrôle DLP côté saisie : blocage des données personnelles (NIR, numéro de sécurité sociale, coordonnées personnelles, etc.).
- Suggestions/raccourcis pour accélérer la saisie.

### 3. Réponses officielles (Q/R)

- Consultation des réponses officielles publiées.
- Recherche et filtrage.
- Vue détaillée d'une réponse officielle.
- Gestion du cycle de publication (brouillon/publication selon workflow).
- Traçabilité des réponses (référence, catégorie, métadonnées).

### 4. Assistant CNAS (chatbot documentaire)

- Interface de question/réponse intégrée au portail.
- Réponses basées **uniquement** sur des sources officielles :
  - réponses officielles (Q/R) publiées ;
  - extraits de documents PDF approuvés.
- Citation des sources dans la réponse.
- Modes de réponse explicites :
  - `OFFICIAL_QA` : réponse issue d'une Q/R officielle ;
  - `EXTRACTIVE` : réponse extraite de documents approuvés ;
  - `NO_ANSWER` : refus explicite quand aucune source officielle ne permet de répondre.
- Protection anti-hallucination : pas de réponse inventée sans source.
- Réponse en français/arabe selon le contexte.

### 5. Base documentaire PDF (administration)

- Import de documents PDF par l'administrateur.
- Extraction du texte.
- OCR pour les documents scannés (Tesseract/Tess4J, données `tessdata`).
- Découpage (chunking) et indexation.
- Indexation vectorielle (pgvector) pour la recherche sémantique.
- Workflow d'approbation : seuls les documents approuvés peuvent être utilisés par l'assistant.
- Réindexation / gestion du cycle d'ingestion.

### 6. Classement et traitement des questions

- Classement des questions (volume, priorité, regroupement).
- Vue détaillée pour analyse.
- Conversion/regroupement vers des réponses officielles selon le processus métier.
- Suivi des questions non couvertes.

### 7. Pipeline de validation

- Visualisation du flux de traitement des questions.
- Suivi des étapes jusqu'à la publication.
- Vue de pilotage pour les superviseurs/administrateurs.

### 8. Tableau de bord

- Indicateurs de suivi (volumes, états, activité).
- Vue de synthèse pour le pilotage opérationnel.

### 9. Qualité des données

- Contrôles de complétude et cohérence.
- Détection des questions à corriger (catégorie manquante, formulation incomplète, etc.).
- Aide à la mise en conformité des données.

### 10. Mes saisies

- Consultation des questions saisies par l'utilisateur.
- Suivi de l'état de traitement.

### 11. Notifications

- Centre de notifications in-app.
- Notifications liées aux événements métier (nouvelle question, changement de statut, publication, qualité).
- Marquage lu / gestion du flux.

### 12. Administration

- **Utilisateurs** : création, modification, activation/désactivation, rôle, réinitialisation de mot de passe.
- **Catégories** : gestion du référentiel.
- **Documents PDF** : import, consultation, approbation, indexation.
- **Formulaires** : configuration des champs.
- **Statuts / workflow** : paramétrage du cycle de traitement.
- **DLP** : règles de confidentialité.
- **Seuils** : paramètres de pilotage.
- **Import / Export** : opérations de configuration.

### 13. Internationalisation

- Interface bilingue **français / arabe**.
- Bascule de langue.
- Support RTL pour l'arabe.
- Libellés et contenus d'interface adaptés aux deux langues.

---

## Rôles et accès

| Rôle | Accès principal |
|---|---|
| **Agent** | Saisie rapide, assistant CNAS, réponses officielles, mes saisies, raccourcis. |
| **Superviseur** | Accès agent + classement, pipeline, tableau de bord, qualité des données. |
| **Administrateur** | Accès complet + import, administration, utilisateurs, catégories, documents PDF, paramètres. |

Les autorisations sont appliquées côté front (navigation) et côté back-end (rôles/privilèges sur les endpoints).

---

## Parcours utilisateur

### Agent

1. Se connecter au portail.
2. Saisir une question usager (saisie rapide).
3. Consulter les réponses officielles.
4. Utiliser l'assistant CNAS pour obtenir une réponse sourcée.
5. Suivre ses saisies.

### Superviseur

1. Suivre les indicateurs (tableau de bord).
2. Contrôler la qualité des données.
3. Classer/regrouper les questions.
4. Suivre le pipeline jusqu'à la publication.

### Administrateur

1. Gérer les utilisateurs et les catégories.
2. Importer et approuver les documents PDF.
3. Paramétrer les formulaires, règles DLP et seuils.
4. Superviser les traitements et la qualité.

---

## Assistant documentaire (RAG)

L'assistant CNAS est conçu pour répondre de manière fiable et traçable.

### Principes

- **Source obligatoire** : une réponse n'est fournie que si une source officielle correspond.
- **Sources citées** : les réponses affichent leurs références.
- **Pas d'invention** : en absence de source, l'assistant retourne un refus explicite.
- **Périmètre contrôlé** : seuls les documents approuvés et les Q/R publiées sont utilisés.

### Chaîne de traitement

1. Réception de la question utilisateur.
2. Détection/résolution de la langue.
3. Recherche de réponses officielles pertinentes (Q/R).
4. Recherche d'extraits documentaires pertinents (PDF approuvés indexés).
5. Composition de la réponse avec sources.
6. Retour du mode de réponse (`OFFICIAL_QA`, `EXTRACTIVE`, `NO_ANSWER`).

### Ingestion documentaire

1. Import PDF (admin).
2. Extraction texte / OCR si nécessaire.
3. Découpage en segments.
4. Génération d'embeddings.
5. Indexation en base (pgvector).
6. Approbation avant exposition au chatbot.

---

## Architecture

```text
[Navigateur]
    |
    |  HTTP/JSON (JWT)
    v
[Front-end React/Vite]  ---->  [Back-end Spring Boot API]
  chatbot-frontend/                         chatbot-backend/
                                         |
                                         +--> PostgreSQL (métier + auth + notifications)
                                         +--> pgvector (indexation documentaire)
                                         +--> Tesseract/OCR (extraction PDF scannés)
                                         +--> Service d'embeddings (Ollama, selon configuration)
```

### Responsabilités

- **Front-end** : interface, validation de saisie, expérience utilisateur, affichage des sources.
- **Back-end** : sécurité, règles métier, persistance, recherche, ingestion documentaire, composition des réponses.

---

## Stack technique

### Front-end

- React 18
- TypeScript
- Vite
- Tailwind CSS
- ESLint / TypeScript strict

### Back-end

- Java 17
- Spring Boot 4.0.1
- Spring Security 7
- Spring Data JPA / Hibernate
- PostgreSQL
- Flyway
- JWT (jjwt)
- pgvector
- Apache PDFBox
- Tess4J / Tesseract
- SpringDoc OpenAPI

---

## Structure du dépôt

```text
.
├── README.md                              # Présent document (vue globale)
├── chatbot-frontend/                               # Front-end
│   ├── README.md
│   ├── docs/
│   │   ├── README.md
│   │   ├── screenshots/
│   │   ├── notifications.md
│   │   ├── roadmap.md
│   │   └── performance/
│   └── src/
│       ├── components/
│       ├── config/
│       ├── design/
│       ├── features/
│       └── lib/
└── chatbot-backend/     # Back-end
    ├── readme.md
    ├── pom.xml
    └── src/
        ├── main/java/dz/benkadourkhaled/security/
        │   ├── config/
        │   ├── controller/
        │   ├── entities/
        │   ├── payload/
        │   ├── repository/
        │   └── service/
        ├── main/resources/
        │   ├── application.yml
        │   └── db/migration/
        └── test/
```

---

## Installation et démarrage

### Prérequis

- Node.js 18+ (recommandé 20+)
- npm
- JDK 17+
- Maven 3.9+ (ou wrapper Maven)
- PostgreSQL (avec `pgvector` pour les fonctions RAG)
- Tesseract OCR (optionnel, pour OCR PDF)

### 1) Démarrer le back-end

```powershell
cd ".\chatbot-backend"
$env:POSTGRES_PASSWORD="postgres"
mvn spring-boot:run
```

API disponible sur : `http://localhost:8086`

### 2) Démarrer le front-end

```powershell
cd ".\project"
npm install
npm run dev
```

Application disponible sur : `http://localhost:5173`

### Comptes de démonstration

| Rôle | Email | Mot de passe |
|---|---|---|
| Agent | `agent@cnas.dz` | `agent123` |
| Superviseur | `superviseur@cnas.dz` | `super123` |
| Administrateur | `admin@cnas.dz` | `admin123` |

---

## Configuration

### Back-end (`application.yml`)

Paramètres principaux :

- **Base de données** : `spring.datasource.*`
- **JWT** : `application.security.jwt.*` (clé secrète, expiration, cookies)
- **Flyway** : migrations SQL au démarrage
- **CORS** : origines autorisées pour le front local
- **Chat/Ollama** : `application.ai.ollama.*` (modèle, URL, timeouts)

Variable sensible :

```powershell
$env:POSTGRES_PASSWORD="votre_mot_de_passe"
```

### Front-end

- API cible configurée côté client (`http://localhost:8086` en local).
- Les captures et la documentation sont dans `chatbot-frontend/docs/`.

---

## API back-end (vue d'ensemble)

### Authentification

| Méthode | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/auth/register` | Inscription |
| POST | `/api/v1/auth/authenticate` | Connexion |
| POST | `/api/v1/auth/refresh-token` | Renouvellement du jeton |
| POST | `/api/v1/auth/logout` | Déconnexion |
| GET | `/api/v1/auth/info` | Informations d'authentification |

### Domaines métier

| Domaine | Base | Exemples de fonctions |
|---|---|---|
| Utilisateurs admin | `/api/v1/admin/users` | Liste, création, mise à jour, réinitialisation mot de passe |
| Catégories | `/api/v1/categories` | CRUD catégories |
| Questions | `/api/v1/questions` | Recherche paginée, création, mise à jour, statistiques |
| Réponses officielles | `/api/v1/qa` | Recherche, publication, consultation, statistiques |
| Signalements | `/api/v1/reports` | Signalement de Q/R |
| Notifications | `/api/v1/notifications` | Lecture, compteur non lu, marquage lu |
| Base documentaire | `/api/v1/kb` | Import PDF, listing, approbation, indexation |
| Chat | `/api/v1/chat` | Réponse sourcée à une question |

> Les endpoints sont protégés par JWT et soumis aux rôles/privilèges.

---

## Sécurité et confidentialité

- **Authentification** : JWT + refresh token.
- **Autorisations** : rôles `ADMIN` / `USER` et privilèges.
- **DLP** : contrôle côté saisie pour éviter l'introduction de données personnelles.
- **Journalisation** : les audits chat ne stockent pas la question en clair (identifiant + hash).
- **Documents** : seuls les PDF approuvés sont exposés à l'assistant.
- **Secrets** : ne pas versionner les mots de passe, clés JWT ou jetons.
- **CORS** : origines explicitement configurées.

---

## Vérification

### Front-end

```powershell
cd ".\project"
npm run verify
```

### Back-end

```powershell
cd ".\chatbot-backend"
mvn test
```

---

## Documentation associée

- Front-end : [`chatbot-frontend/README.md`](chatbot-frontend/README.md)
- Index documentation front : [`chatbot-frontend/docs/README.md`](chatbot-frontend/docs/README.md)
- Notifications : [`chatbot-frontend/docs/notifications.md`](chatbot-frontend/docs/notifications.md)
- Performance : [`chatbot-frontend/docs/performance/README.md`](chatbot-frontend/docs/performance/README.md)
- Feuille de route : [`chatbot-frontend/docs/roadmap.md`](chatbot-frontend/docs/roadmap.md)
- Back-end : [`chatbot-backend/readme.md`](chatbot-backend/readme.md)
=======
# chatbot-project

>>>>>>> c84acdba62d7764829fd991f08d09281347c8ba1
