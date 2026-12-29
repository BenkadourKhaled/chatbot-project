<p align="right">
  <a href="README.md"><img src="https://img.shields.io/badge/English-94A3B8?style=for-the-badge" alt="English"></a>
  <a href="README.fr.md"><img src="https://img.shields.io/badge/Fran%C3%A7ais-0F766E?style=for-the-badge" alt="Français"></a>
</p>

# Portail Agent & Guichet

### Assistant Q/R souverain et anti-hallucination pour agents et guichets

**Réponses uniquement sourcées** sur les Q/R officielles publiées et les documents PDF approuvés — citations, refus explicite hors source, streaming, bilingue FR/AR, sécurité et gouvernance documentaire.

![CI](https://github.com/BenkadourKhaled/chatbot-project/actions/workflows/ci.yml/badge.svg?branch=main)
![Tests](https://img.shields.io/badge/tests-49%20backend%20%C2%B7%208%20E2E-brightgreen?style=flat-square&logo=checkmarx&logoColor=white)
[![Démo guidée](https://img.shields.io/badge/d%C3%A9mo-guid%C3%A9e%20pas%20%C3%A0%20pas-0F766E?style=flat-square)](docs/demo.md)
![Frontend](https://img.shields.io/badge/frontend-React%2018%20%2B%20TypeScript-0F766E?style=flat-square&logo=react&logoColor=white)
![Backend](https://img.shields.io/badge/backend-Spring%20Boot%204-4338CA?style=flat-square&logo=springboot&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-336791?style=flat-square&logo=postgresql&logoColor=white)
![Langues](https://img.shields.io/badge/FR%20%2F%20AR-RTL-0F766E?style=flat-square)
![Licence](https://img.shields.io/badge/licence-All%20Rights%20Reserved-red?style=flat-square)

<p align="center">
  <img src="chatbot-frontend/docs/screenshots/demo-chatbot.gif" alt="Démonstration — assistant Q/R sourcé en streaming, refus hors source, administration du chatbot" width="900">
</p>

<p align="center"><em>Démo réelle (Playwright) : connexion, saisie rapide, réponse sourcée en streaming, refus hors source, configuration du chatbot et documents PDF.</em></p>

> **Vous découvrez le projet ?** Suivez la [démo guidée pas à pas](docs/demo.md) (10 minutes : comptes, questions à poser, résultats attendus et preuves automatisées).

<details>
<summary><strong>Pour un recruteur (aperçu en 60 s)</strong></summary>

- **Ce que ça prouve** : un assistant qui ne répond qu'à partir de sources officielles (Q/R publiées + PDF approuvés), refuse hors source, cite ses sources, gère FR/AR (RTL), DLP, RBAC et audit sans PII.
- **Voir la démo** : [GIF (parcours réel Playwright)](chatbot-frontend/docs/screenshots/demo-chatbot.gif) · [démo guidée pas à pas](docs/demo.md).
- **Preuves qualité** : [CI GitHub Actions](https://github.com/BenkadourKhaled/chatbot-project/actions) (49 tests backend + 8 E2E + évaluation RAG) · [rapport RAG 19/19](docs/evaluation/rag-eval-report.md) · [ADR](docs/adr/README.fr.md).
- **Lancer en local** : `docker compose up -d --build` puis `http://localhost:8080` (comptes de démo dans la [démo guidée](docs/demo.md)).
- **Version** : [notes de version v1.0-demo](docs/releases/v1.0-demo.md).

</details>

| | |
|---|---|
| **Version** | 1.0 |
| **Statut** | Projet démontrable · documentation de référence |
| **Rôles** | Agent · Superviseur · Administrateur |
| **Périmètre** | Front-end, back-end, base de données, RAG, sécurité et processus métier |
| **Dernière mise à jour** | Décembre 2026 |

---

## Pourquoi ce projet

Les assistants IA classiques inventent, ne tracent pas leurs sources et exposent les données. Ce portail applique une règle simple : **aucune réponse sans source officielle**.

| Risque | Réponse du portail |
|---|---|
| Hallucination | Recherche des Q/R publiées puis des PDF approuvés, seuils de pertinence, refus explicite `NO_ANSWER`. |
| Source non vérifiable | Citations numérotées (Q/R officielle ou document + page), réponse sourcée. |
| Fuite de données | Contrôle DLP à la saisie, audit par empreinte SHA-256, aucune PII dans les journaux. |
| Document non validé | Workflow import → OCR → embeddings → **approbation** avant exposition au RAG. |
| Accès non maîtrisé | JWT + refresh token, RBAC, rate limit 20 req/min/utilisateur. |
| Barrière de langue | FR / AR avec RTL complet et réponse dans la langue détectée. |

### Chiffres clés

| Indicateur | Valeur |
|---|---|
| Tests back-end | **49** tests JUnit, 0 échec |
| Tests E2E | **8** scénarios Playwright sur la stack réelle (auth, assistant, DLP, administration) |
| Évaluation RAG | **19** questions étiquetées · **100 %** (10 Q/R FR/AR, 3 salutations, 6 refus) |
| Processus BPMN documentés | **9** |
| Captures d'interface | **58** captures (1440×900) |
| Composants React | **40** fichiers TSX |
| Modes de réponse assistant | `OFFICIAL_QA` · `EXTRACTIVE` · `LLM` (optionnel) · `NO_ANSWER` · `SMALLTALK` |
| Langues | **FR / AR** (RTL) |
| Recherche documentaire | PostgreSQL + **pgvector** (HNSW, 1024 dims) + plein texte FR/AR |

---

<a id="sommaire"></a>

## Sommaire

1. [Présentation](#presentation)
2. [Aperçu de la solution](#apercu)
3. [Fonctionnalités](#fonctionnalites)
4. [Rôles et permissions](#roles)
5. [Architecture](#architecture)
6. [Base de données PostgreSQL et pgvector](#base-de-donnees)
7. [RAG — Retrieval-Augmented Generation](#rag)
8. [BPMN — Processus fondamentaux](#bpmn)
9. [Sécurité et confidentialité](#securite)
10. [API back-end](#api)
11. [Stack technique](#stack)
12. [Structure du dépôt](#structure)
13. [Installation et démarrage](#installation)
14. [Configuration](#configuration)
15. [Vérification et tests](#verification)
16. [Documentation associée](#documentation)
17. [Limites et évolutions](#limites)
18. [Ce que j'ai conçu](#contributions)
19. [Licence](#licence)

---

<a id="presentation"></a>

## 1. Présentation

Le **Portail Agent & Guichet** centralise le traitement des questions posées par les usagers au guichet. Il fournit aux agents une base de réponses officielles validées et un assistant documentaire capable de citer ses sources, ou de refuser de répondre lorsqu'aucune source officielle ne permet de le faire.

### Objectifs

- **Structurer la collecte** des questions usagers et faciliter leur traitement.
- **Capitaliser** les réponses officielles et garantir leur cycle de validation.
- **Assister les agents** avec un assistant fondé exclusivement sur des sources officielles.
- **Traçabilité et conformité** : contrôle des accès, protection des données personnelles, audit des usages.
- **Bilinguisme** français / arabe avec prise en charge complète du sens de lecture RTL.

### Composants

| Composant | Dossier | Rôle |
|---|---|---|
| **Front-end** | `chatbot-frontend/` | Interface web des agents, superviseurs et administrateurs. |
| **Back-end** | `chatbot-backend/` | API REST sécurisée, logique métier, ingestion documentaire et moteur RAG. |

> Ce dépôt est un **monorepo** : les deux applications sont versionnées ensemble et partagent la même documentation de référence.

---

<a id="contributions"></a>

## Ce que j'ai conçu

Ce dépôt n'est pas un simple chatbot : c'est un produit métier complet, conçu de bout en bout.

| Domaine | Contributions |
|---|---|
| **Architecture & RAG** | Retrieval hybride Q/R + pgvector + plein texte, fusion et seuils de pertinence, réponse extractive limitée, garde-fous anti-hallucination. |
| **Modes de réponse** | `OFFICIAL_QA` prioritaire, `EXTRACTIVE` sur PDF approuvés, `LLM` optionnel, `NO_ANSWER` explicite, `SMALLTALK` (salutations). |
| **Ingestion documentaire** | Upload PDF (20 Mo), extraction PDFBox, OCR Tesseract `fra+ara`, découpage 700/120, embeddings `bge-m3` via Ollama, statuts et approbation. |
| **Streaming** | Endpoint SSE `POST /api/v1/chat/answer/stream` (`meta` / `delta` / `done`) et rendu progressif côté React. |
| **Sécurité** | JWT + refresh tokens, RBAC, contrôle DLP à la saisie, rate limiting, audit SHA-256 sans PII, CORS, secrets par variables d'environnement. |
| **Observabilité & API** | Spring Boot Actuator (`/actuator/health` public, sondes liveness/readiness, détail réservé à l'admin), OpenAPI 3.1 + Swagger UI (springdoc 3). |
| **UX / Produit** | Interface bilingue FR/AR RTL, onboarding, notifications, tableau de bord, classement, pipeline, centre d'administration et chatbot configurable (nom, accueil, suggestions, comportement). |
| **Qualité & documentation** | 49 tests backend, 8 tests E2E Playwright, évaluation RAG étiquetée (19 questions, 100 %), CI GitHub Actions (backend, frontend, E2E & RAG), `npm run verify` (typecheck + lint + build + budgets), Docker Compose en une commande, 9 BPMN, architecture, démo guidée, READMEs modules, 58 captures. |

---

<a id="apercu"></a>

## 2. Aperçu de la solution

### Connexion

![Écran de connexion](chatbot-frontend/docs/screenshots/00-login.png)

### Saisie rapide et accueil agent

![Accueil agent](chatbot-frontend/docs/screenshots/agent-00-home.png)

### Assistant Q/R — réponse sourcée

![Assistant Q/R, réponse sourcée](chatbot-frontend/docs/screenshots/agent-chatbot-answer.png)

### Assistant Q/R — refus sans source officielle

![Assistant Q/R, refus sans source](chatbot-frontend/docs/screenshots/agent-chatbot-no-answer.png)

### Réponses officielles

![Réponses officielles](chatbot-frontend/docs/screenshots/admin-official-answers.png)

### Tableau de bord

![Tableau de bord](chatbot-frontend/docs/screenshots/admin-dashboard.png)

### Administration — documents PDF

![Administration des documents PDF](chatbot-frontend/docs/screenshots/admin-admin-tab-documents.png)

### Administration — configuration du chatbot

![Administration du chatbot](chatbot-frontend/docs/screenshots/admin-admin-tab-chatbot.png)

### Administration — utilisateurs

![Administration des utilisateurs](chatbot-frontend/docs/screenshots/admin-admin-tab-users.png)

---

<a id="fonctionnalites"></a>

## 3. Fonctionnalités

### 3.1 Authentification et session

- Connexion par adresse e-mail et mot de passe.
- Jetons **JWT** d'accès à courte durée et **refresh token** de longue durée.
- Stockage sécurisé des jetons (cookies HTTP-only pris en charge).
- Renouvellement de session et déconnexion explicite.
- Contrôle d'accès par rôle et par privilège.

### 3.2 Saisie rapide des questions

- Formulaire structuré adapté au contexte guichet.
- Catégorisation des questions.
- Contrôle **DLP** à la saisie : détection et blocage des données personnelles.
- Suggestions et raccourcis de saisie.
- Historique des saisies de l'utilisateur.

### 3.3 Réponses officielles

- Consultation des questions/réponses publiées.
- Recherche plein texte et filtres.
- Vue détaillée d'une réponse, avec références et métadonnées.
- Cycle de vie brouillon / publié.
- Signalement d'une réponse par les agents.

### 3.4 Assistant Q/R

- Interface de dialogue intégrée au portail, avec accueil configurable et suggestions de questions.
- Réponses fondées **uniquement** sur des sources officielles :
  - questions/réponses publiées ;
  - extraits de documents PDF approuvés.
- Citations numérotées avec document et page.
- Modes de réponse explicites : `OFFICIAL_QA`, `EXTRACTIVE`, `LLM` (optionnel), `NO_ANSWER`, `SMALLTALK` (salutations/politesse, sans source).
- Refus explicite en l'absence de source fiable.
- Réponse en français ou en arabe selon la langue détectée ; diffusion en streaming (SSE) pour un affichage progressif.
- Assistant configurable côté administration : nom, message d’accueil FR/AR, suggestions, badges de confiance, avertissement, bloc sources (masqué par défaut).
- Limitation de débit : **20 requêtes par minute et par utilisateur**.

### 3.5 Base documentaire

- Import de PDF par les administrateurs (20 Mo maximum).
- Extraction native du texte avec Apache PDFBox.
- **OCR** Tesseract pour les documents scannés (français et arabe, 300 pages maximum).
- Découpage en segments avec chevauchement.
- Génération d'embeddings et indexation vectorielle.
- Workflow d'ingestion et d'approbation : seuls les documents approuvés sont exposés au RAG.
- Réindexation et suppression contrôlées.

### 3.6 Classement et pipeline

- Regroupement et classement des questions par volume et pertinence.
- Visualisation du flux de traitement.
- Conversion d'un groupe de questions en réponse officielle.
- Suivi des questions non couvertes.

### 3.7 Pilotage et qualité

- Tableau de bord des volumes et de l'activité.
- Indicateurs de couverture des réponses officielles.
- Contrôles de complétude et de cohérence des données.
- Détection des questions à corriger.

### 3.8 Notifications

- Centre de notifications intégré.
- Événements métier : nouvelle question, changement de statut, publication d'une réponse, alerte qualité.
- Compteur de non-lus et marquage individuel ou global.

### 3.9 Administration

- Gestion des utilisateurs : création, rôle, activation, réinitialisation de mot de passe.
- Gestion des catégories et des référentiels.
- Gestion des documents PDF et de leur approbation.
- Paramétrage des formulaires, statuts, règles DLP et seuils.
- Import et export de configuration.

### 3.10 Internationalisation

- Interface bilingue **français / arabe**.
- Bascule de langue à chaud.
- Mise en page **RTL** complète pour l'arabe.
- Contenus et libellés adaptés aux deux langues.

---

<a id="roles"></a>

## 4. Rôles et permissions

| Rôle | Périmètre fonctionnel |
|---|---|
| **Agent** | Saisie rapide, assistant Q/R, réponses officielles, mes saisies, raccourcis. |
| **Superviseur** | Périmètre agent, plus classement, pipeline, tableau de bord et qualité des données. |
| **Administrateur** | Périmètre complet, plus import, administration, utilisateurs, catégories, documents PDF et paramètres. |

Les permissions sont appliquées à deux niveaux :

- **Front-end** : navigation et affichage conditionnés par le rôle.
- **Back-end** : contrôle systématique des autorisations sur chaque endpoint ; le front ne constitue jamais une barrière de sécurité.

---

<a id="architecture"></a>

## 5. Architecture

### 5.1 Vue d'ensemble

<p align="center">
  <img src="architecture_portail_agent_guichet.svg" alt="Architecture du Portail Agent &amp; Guichet — front-end React, API Spring Boot, PostgreSQL/pgvector, Ollama" width="680">
</p>

Synthèse : le front-end React (FR/AR) communique en **REST + JWT** avec l'API Spring Boot (port `8086`), sécurisée par Spring Security. L'API s'appuie sur **PostgreSQL + pgvector** (données métier, vecteurs, plein texte), sur **Ollama** pour les embeddings `bge-m3` et, de manière optionnelle, sur un **LLM** pour la reformulation.

Le schéma détaillé des composants est présenté ci-dessous.

```mermaid
flowchart TB
    subgraph CLIENT["Poste utilisateur"]
        B["Navigateur<br/>React / TypeScript"]
    end

    subgraph API["chatbot-backend — Spring Boot 4"]
        SEC["Sécurité<br/>JWT · RBAC · CORS"]
        CTRL["Contrôleurs REST<br/>/api/v1"]
        SVC["Services métier"]
        CHAT["Chat et retrieval<br/>RAG"]
        ING["Ingestion documentaire<br/>PDF · OCR · embeddings"]
    end

    DB[("PostgreSQL<br/>+ pgvector")]
    OLL["Ollama<br/>bge-m3"]
    FS[("Stockage PDF<br/>target/kb-documents")]

    B -->|"HTTPS · JSON · JWT"| SEC
    SEC --> CTRL
    CTRL --> SVC
    SVC --> CHAT
    SVC --> ING
    SVC --> DB
    CHAT --> DB
    CHAT --> OLL
    ING --> DB
    ING --> OLL
    ING --> FS
```

### 5.2 Front-end

| Élément | Description |
|---|---|
| **Framework** | React 18, TypeScript strict, Vite. |
| **Styles** | Tailwind CSS et design tokens CSS. |
| **Organisation** | Découpage par domaine dans `src/features/`, composants transverses dans `src/components/` et `src/design/`. |
| **Accès aux données** | Client API typé, cache à durée de vie courte, appels authentifiés. |
| **Routage** | Navigation par hash, chargement différé des écrans. |
| **Internationalisation** | Dictionnaire FR/AR, bascule de langue et gestion RTL. |
| **Qualité** | ESLint, vérification TypeScript, budgets de performance. |

### 5.3 Back-end

| Couche | Responsabilité | Composants représentatifs |
|---|---|---|
| **Contrôleurs** | Exposition REST, validation des entrées, codes HTTP. | `ChatController`, `QaController`, `KbDocumentController` |
| **Sécurité** | Filtres JWT, RBAC, CORS, gestion des sessions. | `SecurityConfiguration`, `JwtAuthenticationFilter` |
| **Services** | Règles métier, orchestration du RAG et de l'ingestion. | `ChatServiceImpl`, `RetrievalServiceImpl`, `KbIngestionServiceImpl` |
| **Accès aux données** | Persistance JPA et requêtes natives pgvector. | `QaPairRepository`, `KbChunkRepository` |
| **Base de données** | Données relationnelles et vecteurs. | PostgreSQL, extension `pgvector` |

### 5.4 Flux applicatifs

1. **Authentification** : le front transmet les identifiants, le back délivre un JWT et un refresh token.
2. **Saisie d'une question** : contrôle DLP, persistance, notification des superviseurs.
3. **Publication d'une réponse** : rédaction ou validation, publication, notification des agents concernés.
4. **Ingestion documentaire** : import, extraction ou OCR, découpage, embeddings, indexation, approbation.
5. **Question à l'assistant** : recherche dans les Q/R publiées, puis dans les documents approuvés, composition d'une réponse sourcée ou refus.

### 5.5 Choix d'architecture

| Choix | Justification |
|---|---|
| **Monorepo** | Versionnement coordonné du front, du back et de la documentation. |
| **API REST stateless** | Scalabilité horizontale, séparation nette front/back. |
| **JWT + refresh token** | Sessions courtes et renouvellement maîtrisé. |
| **pgvector dans PostgreSQL** | Une seule base, cohérence transactionnelle et filtrage SQL natif. |
| **Sources strictement officielles** | Réduction du risque d'hallucination et traçabilité des réponses. |

---

<a id="base-de-donnees"></a>

## 6. Base de données PostgreSQL et pgvector

### 6.1 PostgreSQL

PostgreSQL est le socle de persistance unique de la solution. Il stocke les comptes et autorisations, les questions, les réponses officielles, les catégories, les notifications, les métadonnées des documents et les segments indexés.

| Table | Rôle | Points clés |
|---|---|---|
| `users` | Comptes utilisateurs | Identité, activation, rôle. |
| `roles`, `privileges` | Autorisations | Contrôle d'accès par rôle et privilège. |
| `refresh_tokens` | Sessions longues | Renouvellement des jetons. |
| `questions` | Questions usagers | Statut, catégorie, propriétaire, formulations FR/AR et variante complémentaire. |
| `qa_pairs` | Réponses officielles | Statut de publication, contenu FR/AR, références. |
| `categories` | Référentiel métier | Classement des questions et réponses. |
| `notifications` | Flux utilisateur | Type, référence, état de lecture. |
| `qa_reports` | Signalements | Retour des agents sur une réponse. |
| `kb_documents` | Documents PDF | Empreinte SHA-256, statut d'ingestion, approbation. |
| `kb_chunks` | Segments indexés | Texte, page, embedding vectoriel. |

### 6.2 Rôle de pgvector

**pgvector** est une extension PostgreSQL qui ajoute le type `vector` et les opérateurs de similarité. Elle permet de stocker les embeddings dans la même base que les données métier et d'effectuer des recherches sémantiques sans infrastructure vectorielle séparée.

| Élément | Implémentation |
|---|---|
| **Extension** | `CREATE EXTENSION IF NOT EXISTS vector` |
| **Colonne vectorielle** | `kb_chunks.embedding vector(1024)` |
| **Index de similarité** | HNSW, `vector_cosine_ops`, `m = 16`, `ef_construction = 64` |
| **Recherche plein texte FR** | Colonne générée `tsv_fr`, index GIN |
| **Recherche plein texte AR** | Colonne générée `tsv_ar`, index GIN |
| **Recherche par sous-chaîne** | `pg_trgm`, index GIN sur les colonnes normalisées |
| **Filtrage métier** | `approved = true` et documents indexés uniquement |

Avantages de ce choix :

- **Cohérence** : les vecteurs et les données métier partagent les mêmes transactions.
- **Filtrage SQL** : seuls les documents approuvés sont interrogés.
- **Exploitation simplifiée** : une seule base à sauvegarder et à superviser.
- **Déploiement local** : adapté à un hébergement interne ou on-premise.

### 6.3 Modèle relationnel simplifié

```mermaid
erDiagram
    USERS ||--o{ QUESTIONS : "saisit"
    USERS ||--o{ REFRESH_TOKENS : "possède"
    USERS ||--o{ NOTIFICATIONS : "reçoit"
    USERS ||--o{ KB_DOCUMENTS : "importe"
    CATEGORIES ||--o{ QUESTIONS : "classe"
    QUESTIONS }o--o{ QA_PAIRS : "sources"
    QA_PAIRS ||--o{ QA_REPORTS : "signalée par"
    KB_DOCUMENTS ||--o{ KB_CHUNKS : "contient"
```

> Vue logique simplifiée : certaines relations sont portées par des identifiants ou des tableaux de références plutôt que par des clés étrangères strictes.

### 6.4 Migrations Flyway

Les migrations sont versionnées dans `chatbot-backend/src/main/resources/db/migration/`.

| Migration | Objet |
|---|---|
| `V2__gin_trgm_search.sql` | Index trigrammes pour la recherche paginée. |
| `V3__kb_documents_chunks.sql` | Tables de la base documentaire. |
| `V4__kb_hybrid_search.sql` | pgvector, embeddings, colonnes `tsvector` et index HNSW/GIN. |
| `V5__qa_official_answer_ar.sql` | Réponse officielle en arabe. |

---

<a id="rag"></a>

## 7. RAG — Retrieval-Augmented Generation

### 7.1 Définition et principes

Le **RAG** combine la recherche d'informations dans une base de connaissances fiable avec la composition d'une réponse fondée sur les passages retrouvés. Dans ce projet, il poursuit quatre objectifs :

1. **Fiabilité** : répondre à partir de sources officielles.
2. **Traçabilité** : citer le document et la page, ou la Q/R source.
3. **Mise à jour** : intégrer de nouveaux documents sans réentraîner de modèle.
4. **Refus maîtrisé** : ne jamais inventer une réponse en l'absence de source.

### 7.2 Pipeline d'ingestion documentaire

```mermaid
flowchart LR
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px
    classDef done fill:#ecfdf5,stroke:#16a34a,stroke-width:1.5px

    P0["Import du PDF<br/>20 Mo maximum"]:::task
    P1["Extraction du texte<br/>PDFBox"]:::task
    P2{"Texte suffisant ?"}:::gate
    P3["OCR Tesseract<br/>français + arabe"]:::task
    P4["Nettoyage et normalisation"]:::task
    P5["Découpage<br/>700 caractères · chevauchement 120"]:::task
    P6["Embeddings<br/>bge-m3 · 1024 dimensions"]:::task
    P7["Stockage<br/>kb_chunks + pgvector"]:::task
    P8["Indexation<br/>HNSW + GIN"]:::task
    P9{"Approbation<br/>administrateur ?"}:::gate
    P10["Document exposé au RAG"]:::done
    P11["Document non exposé"]:::task

    P0 --> P1 --> P2
    P2 -->|"Non"| P3 --> P4
    P2 -->|"Oui"| P4
    P4 --> P5 --> P6 --> P7 --> P8 --> P9
    P9 -->|"Oui"| P10
    P9 -->|"Non"| P11
```

| Étape | Détail |
|---|---|
| Import | Contrôle du type, de la taille et de l'empreinte SHA-256 (idempotence). |
| Extraction | PDFBox pour les PDF texte ; OCR pour les documents scannés. |
| OCR | Tesseract, langues `fra+ara`, 250 DPI, 300 pages maximum. |
| Découpage | Segments de 700 caractères avec 120 caractères de chevauchement. |
| Embeddings | Modèle `bge-m3` servi par Ollama, vecteurs de 1024 dimensions. |
| Stockage | Table `kb_chunks`, colonne `embedding`, index HNSW cosinus. |
| Approbation | Un document non approuvé n'est jamais interrogé par l'assistant. |

### 7.3 Pipeline de réponse

```mermaid
sequenceDiagram
    autonumber
    actor U as Utilisateur
    participant F as Front-end
    participant C as ChatController
    participant S as ChatService
    participant Q as Q/R publiées
    participant R as RetrievalService
    participant P as PostgreSQL / pgvector
    participant A as Audit

    U->>F: Saisit une question
    F->>C: POST /api/v1/chat/answer (JWT)
    C->>S: ask(question)
    S->>S: Contrôle du débit et détection de langue
    S->>Q: Recherche dans les réponses publiées
    alt Q/R pertinente
        Q-->>S: Réponse officielle
        S-->>F: Mode OFFICIAL_QA avec source
    else Aucune Q/R pertinente
        S->>R: Recherche documentaire
        R->>P: Similarité vectorielle et plein texte
        P-->>R: Segments de documents approuvés
        alt Segments pertinents
            R-->>S: Extraits et métadonnées
            S-->>F: Mode EXTRACTIVE avec sources
        else Aucun segment pertinent
            S-->>F: Mode NO_ANSWER
        end
    end
    S->>A: Journalisation sans donnée personnelle
```

### 7.4 Modes de réponse

| Mode | Condition | Contenu |
|---|---|---|
| `OFFICIAL_QA` | Une Q/R publiée répond de manière fiable. | Réponse officielle composée, source Q/R citée. |
| `EXTRACTIVE` | Aucune Q/R fiable, mais des extraits approuvés pertinents. | Réponse extractive limitée, sources PDF citées. |
| `LLM` | Génération activée et contexte documentaire suffisant. | Réponse reformulée à partir des extraits, sources conservées. |
| `NO_ANSWER` | Aucune source officielle fiable. | Refus explicite et suggestions de reformulation. |

### 7.5 Garde-fous anti-hallucination

- **Périmètre fermé** : seules les Q/R publiées et les PDF approuvés sont interrogeables.
- **Priorité à la Q/R officielle** : si une Q/R répond, aucun extrait PDF n'est ajouté.
- **Filtrage de pertinence** : score, couverture lexicale et seuil sémantique.
- **Réponse extractive limitée** : deux extraits nettoyés au maximum.
- **Refus explicite** : absence de source fiable, répétition ou contenu incohérent.
- **DLP** : les données personnelles sont bloquées à l'entrée.
- **Audit** : empreinte SHA-256 de la question, mode, sources et latence, sans PII.

### 7.6 Paramètres RAG

| Paramètre | Valeur | Rôle |
|---|---|---|
| `qa-min-score` | `0.45` | Score minimal d'une Q/R. |
| `qa-min-coverage` | `0.50` | Couverture lexicale minimale d'une Q/R. |
| `vector-min-similarity` | `0.40` | Similarité minimale d'un segment. |
| `chunk-min-coverage` | `0.34` | Couverture lexicale minimale d'un segment. |
| `chunk-semantic-fallback` | `0.55` | Seuil de repli sémantique. |
| `max-context-chunks` | `8` | Nombre maximal de segments transmis. |
| `chunk-size` | `700` | Taille d'un segment, en caractères. |
| `chunk-overlap` | `120` | Chevauchement entre segments. |
| `embedding-model` | `bge-m3` | Modèle d'embedding. |
| `embedding-dimensions` | `1024` | Dimension des vecteurs. |
| `ocr-languages` | `fra+ara` | Langues OCR. |
| Limite de débit | `20 / minute` | Protection par utilisateur. |

---

<a id="bpmn"></a>

## 8. BPMN — Processus fondamentaux

Les diagrammes ci-dessous décrivent les processus métier de la solution au format BPMN (événements de début/fin, tâches, passerelles, couloirs par acteur), rendus en Mermaid. Ils couvrent l'ensemble des fonctionnalités du portail.

### 8.1 Authentification et session

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px
    classDef err fill:#fef2f2,stroke:#dc2626,stroke-width:1px

    subgraph U["Utilisateur"]
        A0(("Début")):::startEvent
        A1["Saisir e-mail / mot de passe"]:::task
        A6["Utiliser le portail"]:::task
        A7["Demander la déconnexion"]:::task
        A8(("Fin")):::endEvent
    end

    subgraph SYS["Système / API"]
        S1["Vérifier les identifiants"]:::task
        S2{"Identifiants valides ?"}:::gate
        S3["Émettre JWT d'accès + refresh token"]:::task
        S4["Créer la session"]:::task
        S5{"Jeton d'accès expiré ?"}:::gate
        S6["Renouveler via refresh token"]:::task
        S7{"Refresh valide ?"}:::gate
        S8["Révoquer la session"]:::task
        S9["Refuser l'accès"]:::err
    end

    A0 --> A1 --> S1 --> S2
    S2 -->|"Oui"| S3 --> S4 --> A6
    S2 -->|"Non"| S9 --> A1
    A6 --> S5
    S5 -->|"Non"| A6
    S5 -->|"Oui"| S6 --> S7
    S7 -->|"Oui"| A6
    S7 -->|"Non"| S9
    A6 --> A7 --> S8 --> A8
```

### 8.2 Saisie rapide d'une question usager

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px
    classDef err fill:#fef2f2,stroke:#dc2626,stroke-width:1px

    subgraph AGENT["Agent / Guichet"]
        A0(("Début")):::startEvent
        A1["Recevoir la question de l'usager"]:::task
        A2["Saisir la question (FR/AR, catégorie)"]:::task
        A3["Corriger / anonymiser la saisie"]:::task
        A4(("Fin")):::endEvent
    end

    subgraph SYS["Système"]
        S1["Contrôle DLP (données personnelles)"]:::task
        S2{"Donnée personnelle détectée ?"}:::gate
        S3["Bloquer l'enregistrement"]:::err
        S4["Enregistrer la question"]:::task
        S5["Notifier les superviseurs"]:::task
        S6["Afficher l'historique / confirmation"]:::task
    end

    A0 --> A1 --> A2 --> S1 --> S2
    S2 -->|"Oui"| S3 --> A3 --> A2
    S2 -->|"Non"| S4 --> S5 --> S6 --> A4
```

### 8.3 Cycle de vie d'une réponse officielle

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px

    subgraph SUP["Superviseur / Administrateur"]
        B0(("Début")):::startEvent
        B1["Analyser la question / le signalement"]:::task
        B2{"Réponse existante ?"}:::gate
        B3["Créer un brouillon de réponse"]:::task
        B4["Mettre à jour la réponse"]:::task
        B5["Compléter FR/AR, catégorie, références"]:::task
        B6{"Validation métier ?"}:::gate
        B7["Publier la réponse officielle"]:::task
        B8(("Fin")):::endEvent
    end

    subgraph SYS["Système"]
        S1["Enregistrer le brouillon"]:::task
        S2["Indexer la Q/R publiée"]:::task
        S3["Notifier les agents concernés"]:::task
    end

    B0 --> B1 --> B2
    B2 -->|"Non"| B3 --> S1 --> B5
    B2 -->|"Oui"| B4 --> B5
    B5 --> B6
    B6 -->|"Non"| B3
    B6 -->|"Oui"| B7 --> S2 --> S3 --> B8
```

### 8.4 Assistant Q/R — réponse sourcée (chatbot)

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px
    classDef refusal fill:#fef2f2,stroke:#dc2626,stroke-width:1.5px

    subgraph U["Utilisateur"]
        U0(("Question")):::startEvent
        U1["Saisir la question"]:::task
        U2["Recevoir la réponse en streaming"]:::task
        U3(("Fin")):::endEvent
    end

    subgraph API["Système / API"]
        S1["Auth JWT + contrôle débit (20/min)"]:::task
        S2["Détecter langue / salutation"]:::task
        S3{"Smalltalk (bonjour/merci) ?"}:::gate
        S4["Réponse de politesse (SMALLTALK)"]:::task
        S5["Rechercher Q/R publiées"]:::task
        S6{"Q/R pertinente ?"}:::gate
        S7["Composer réponse OFFICIAL_QA"]:::task
        S8["Recherche hybride documents approuvés"]:::task
        S9{"Extraits pertinents ?"}:::gate
        S10["Composer réponse EXTRACTIVE / LLM"]:::task
        S11["Refus explicite NO_ANSWER"]:::refusal
        S12["Ajouter sources + audit SHA-256"]:::task
        S13["Diffuser SSE (meta/delta/done)"]:::task
    end

    U0 --> U1 --> S1 --> S2 --> S3
    S3 -->|"Oui"| S4 --> S12
    S3 -->|"Non"| S5 --> S6
    S6 -->|"Oui"| S7 --> S12
    S6 -->|"Non"| S8 --> S9
    S9 -->|"Oui"| S10 --> S12
    S9 -->|"Non"| S11 --> S12
    S12 --> S13 --> U2 --> U3
```

### 8.5 Ingestion et approbation d'un document PDF

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px

    subgraph ADMIN["Administrateur"]
        D0(("Début")):::startEvent
        D1["Importer le PDF"]:::task
        D2["Suivre l'ingestion"]:::task
        D3{"Document conforme ?"}:::gate
        D4["Approuver"]:::task
        D5["Rejeter / corriger"]:::task
        D6(("Fin")):::endEvent
    end

    subgraph SYS["Traitement automatique"]
        X1["Contrôle type/taille/SHA-256"]:::task
        X2["Extraction PDFBox"]:::task
        X3{"Texte suffisant ?"}:::gate
        X4["OCR Tesseract fra+ara"]:::task
        X5["Nettoyage + découpage"]:::task
        X6["Embeddings bge-m3 (1024)"]:::task
        X7["Stockage pgvector + indexation"]:::task
        X8["Document exposé au RAG"]:::task
    end

    D0 --> D1 --> X1 --> X2 --> X3
    X3 -->|"Non"| X4 --> X5
    X3 -->|"Oui"| X5
    X5 --> X6 --> X7 --> D2 --> D3
    D3 -->|"Oui"| D4 --> X8 --> D6
    D3 -->|"Non"| D5 --> D1
```

### 8.6 Classement, pipeline et conversion en réponse officielle

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px

    subgraph SUP["Superviseur / Administrateur"]
        P0(("Début")):::startEvent
        P1["Consulter le classement des questions"]:::task
        P2["Regrouper par thème / volume"]:::task
        P3{"Groupe prêt à convertir ?"}:::gate
        P4["Convertir en brouillon de Q/R"]:::task
        P5["Compléter et publier"]:::task
        P6(("Fin")):::endEvent
    end

    subgraph SYS["Système"]
        S1["Calculer volume / tendances"]:::task
        S2["Mettre à jour le pipeline"]:::task
        S3["Lier les questions sources"]:::task
        S4["Publier et notifier"]:::task
    end

    P0 --> P1 --> S1 --> P2 --> S2 --> P3
    P3 -->|"Non"| P1
    P3 -->|"Oui"| P4 --> S3 --> P5 --> S4 --> P6
```

### 8.7 Pilotage qualité et tableau de bord

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px

    subgraph SUP["Superviseur / Administrateur"]
        Q0(("Début")):::startEvent
        Q1["Ouvrir le tableau de bord"]:::task
        Q2["Analyser volumes, couverture, lacunes"]:::task
        Q3{"Anomalie / question à corriger ?"}:::gate
        Q4["Traiter la question / réponse"]:::task
        Q5(("Fin")):::endEvent
    end

    subgraph SYS["Système"]
        S1["Agréger statistiques et indicateurs"]:::task
        S2["Signaler questions sans réponse / incohérences"]:::task
        S3["Mettre à jour les indicateurs"]:::task
    end

    Q0 --> Q1 --> S1 --> Q2 --> S2 --> Q3
    Q3 -->|"Oui"| Q4 --> S3 --> Q1
    Q3 -->|"Non"| Q5
```

### 8.8 Notifications

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px

    subgraph SYS["Système"]
        N0(("Événement métier")):::startEvent
        N1["Créer la notification"]:::task
        N2["Cibler les destinataires (rôle/utilisateur)"]:::task
        N3["Stocker + exposer le compteur non-lus"]:::task
    end

    subgraph U["Utilisateur"]
        U1["Consulter le centre de notifications"]:::task
        U2{"Action ?"}:::gate
        U3["Marquer une notification comme lue"]:::task
        U4["Tout marquer comme lu"]:::task
        U5["Ouvrir l'élément concerné"]:::task
        U6(("Fin")):::endEvent
    end

    N0 --> N1 --> N2 --> N3 --> U1 --> U2
    U2 -->|"Lire"| U3 --> U6
    U2 -->|"Tout lire"| U4 --> U6
    U2 -->|"Ouvrir"| U5 --> U6
```

### 8.9 Administration et configuration (dont chatbot)

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px

    subgraph ADM["Administrateur"]
        A0(("Début")):::startEvent
        A1["Ouvrir l'administration"]:::task
        A2{"Action ?"}:::gate
        A3["Gérer utilisateurs / rôles"]:::task
        A4["Gérer catégories / référentiels"]:::task
        A5["Gérer documents PDF"]:::task
        A6["Configurer le chatbot (nom, accueil, suggestions, comportement)"]:::task
        A7["Configurer formulaires / DLP / seuils"]:::task
        A8(("Fin")):::endEvent
    end

    subgraph SYS["Système"]
        S1["Valider et persister la configuration"]:::task
        S2["Appliquer côté interface / API"]:::task
        S3["Journaliser / contrôler les accès"]:::task
    end

    A0 --> A1 --> A2
    A2 -->|"Utilisateurs"| A3 --> S1
    A2 -->|"Catégories"| A4 --> S1
    A2 -->|"Documents"| A5 --> S1
    A2 -->|"Chatbot"| A6 --> S1
    A2 -->|"Paramètres"| A7 --> S1
    S1 --> S2 --> S3 --> A8
```

---

---

<a id="securite"></a>

## 9. Sécurité et confidentialité

| Risque | Mesure |
|---|---|
| Accès non autorisé | JWT, refresh token, contrôle des rôles et privilèges. |
| Vol de jeton | Durée d'accès courte (15 minutes), cookies HTTP-only. |
| Abus de l'assistant | Limitation à 20 requêtes par minute et par utilisateur. |
| Fuite de données personnelles | Contrôle DLP à la saisie, règles de blocage, revue des journaux. |
| Hallucination | Sources officielles uniquement, seuils de pertinence, refus explicite. |
| Document non validé | Approbation obligatoire avant exposition au RAG. |
| Fuite de secrets | Variables d'environnement, aucun secret versionné. |
| Écoute réseau | HTTPS en production, CORS restreint aux origines autorisées. |
| Traçabilité | Audit par empreinte SHA-256, sans contenu sensible en clair. |

Principes complémentaires :

- Le front-end n'est jamais considéré comme une frontière de sécurité.
- Les documents PDF ne sont pas stockés en base : ils résident dans un répertoire dédié, nommés par leur empreinte SHA-256.
- Les réponses de l'assistant comportent un avertissement invitant à vérifier la source officielle.
- Les journaux d'audit ne contiennent ni question en clair ni donnée personnelle.

---

<a id="api"></a>

## 10. API back-end

### 10.1 Authentification

| Méthode | Endpoint | Description |
|---|---|---|
| `POST` | `/api/v1/auth/register` | Inscription. |
| `POST` | `/api/v1/auth/authenticate` | Connexion et délivrance des jetons. |
| `POST` | `/api/v1/auth/refresh-token` | Renouvellement du jeton. |
| `POST` | `/api/v1/auth/refresh-token-cookie` | Renouvellement via cookie. |
| `GET` | `/api/v1/auth/info` | Informations sur la session. |
| `POST` | `/api/v1/auth/logout` | Déconnexion. |

### 10.2 Domaines métier

| Domaine | Base | Fonctions principales |
|---|---|---|
| Utilisateurs | `/api/v1/admin/users` | Liste, création, mise à jour, mot de passe. |
| Catégories | `/api/v1/admin/categories` | Liste, recherche, création, mise à jour, suppression. |
| Questions | `/api/v1/questions` | Recherche paginée, création, mise à jour, statistiques, couverture. |
| Réponses officielles | `/api/v1/qa` | Recherche, consultation, création, mise à jour, statistiques. |
| Signalements | `/api/v1/reports` | Liste et création. |
| Notifications | `/api/v1/notifications` | Flux, marquage lu, tout marquer comme lu. |
| Base documentaire | `/api/v1/admin/kb/documents` | Import, liste, réindexation, approbation, segments, suppression. |
| Assistant | `/api/v1/chat` | `POST /answer`, `GET /search`. |

Tous les endpoints sont protégés par JWT et soumis aux rôles et privilèges. Les erreurs suivent un format JSON uniforme.

### 10.3 Documentation interactive et observabilité

| Endpoint | Accès | Description |
|---|---|---|
| `/v3/api-docs` | public | Spécification OpenAPI 3.1 générée par springdoc 3 (36 chemins documentés). |
| `/swagger-ui.html` | public | Console Swagger UI pour explorer et tester l'API. |
| `/actuator/health` | public | État global (`{"status":"UP"}`) ; sondes `/actuator/health/liveness` et `/actuator/health/readiness` ; sert de healthcheck Docker et de sonde CI. |
| `/actuator/health` (jeton ADMIN) | `ADMIN` | Détail des composants (base de données, espace disque). |
| `/actuator/info` | `ADMIN` | Métadonnées applicatives et de build (`build-info`). |

Seuls `health` et `info` sont exposés ; les autres endpoints Actuator sont masqués.

---

<a id="stack"></a>

## 11. Stack technique

### Front-end

| Composant | Technologie |
|---|---|
| Framework | React 18 |
| Langage | TypeScript strict |
| Build | Vite |
| Styles | Tailwind CSS |
| Qualité | ESLint, budgets de performance |
| Tests E2E | Playwright (Chromium, stack réelle) |
| Internationalisation | Dictionnaire FR/AR, RTL |

### Back-end

| Composant | Technologie |
|---|---|
| Langage | Java 17 |
| Framework | Spring Boot 4.0.1 |
| Sécurité | Spring Security 7, JWT (jjwt) |
| Persistance | Spring Data JPA, Hibernate |
| Base de données | PostgreSQL, pgvector |
| Migrations | Flyway |
| PDF et OCR | Apache PDFBox, Tess4J / Tesseract |
| Embeddings | Ollama, modèle `bge-m3` |
| Documentation API | SpringDoc OpenAPI 3.3.1 (Swagger UI, `/v3/api-docs`) |
| Observabilité | Spring Boot Actuator (`/actuator/health`, `/actuator/info`, sondes liveness/readiness) |

---

<a id="structure"></a>

## 12. Structure du dépôt

```text
.
├── README.md                     Documentation de référence (EN)
├── README.fr.md                  Documentation de référence (FR)
├── LICENSE
├── docker-compose.yml            Stack complète en une commande (PostgreSQL, backend, frontend, seed, profil IA optionnel)
├── .env.example                  Variables d'environnement (Docker)
├── .github/workflows/ci.yml      CI : backend, frontend, E2E & RAG
├── docs/
│   ├── demo.md                   Démo guidée pas à pas (10 min, résultats attendus)
│   ├── evaluation/               Rapport d'évaluation RAG de référence (Markdown + JSON)
│   └── adr/                      Décisions d'architecture (ADR-0001 à ADR-0009)
├── scripts/rag-eval/             Harnais Python et jeu de 19 questions RAG étiquetées
├── chatbot-frontend/
│   ├── README.md / README.fr.md
│   ├── Dockerfile · nginx.conf   Build de production + reverse proxy /api (SSE sans buffering)
│   ├── playwright.config.ts
│   ├── e2e/                      Tests E2E Playwright : auth, assistant, DLP, administration
│   ├── docs/
│   │   ├── README.md / README.fr.md
│   │   ├── notifications.md
│   │   ├── roadmap.md
│   │   ├── performance/
│   │   └── screenshots/
│   └── src/
│       ├── components/
│       ├── config/
│       ├── design/
│       ├── features/
│       └── lib/
└── chatbot-backend/
    ├── readme.md / readme.fr.md
    ├── Dockerfile                Build multi-stage Maven, Tesseract fra+ara, utilisateur non-root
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

<a id="installation"></a>

## 13. Installation et démarrage

### 13.1 Démarrage rapide avec Docker (démo complète)

Prérequis : Docker avec le plugin Compose. Aucune installation locale de Java, Node, PostgreSQL ou Tesseract n'est nécessaire.

```bash
docker compose up -d --build
```

| Service | Rôle | Accès |
|---|---|---|
| `frontend` | Build React servi par nginx, reverse proxy `/api` (streaming SSE sans buffering) | `http://localhost:8080` |
| `backend` | API Spring Boot 4 (image multi-stage, OCR Tesseract `fra+ara`) | `http://localhost:8086` |
| `postgres` | PostgreSQL 17 + pgvector, volume persistant `pgdata` | `localhost:5433` (hôte) |
| `seed` | Charge les comptes, questions et Q/R de démonstration (idempotent) | — |

- Les PDF importés sont persistés dans le volume `kbdata` (`/data/kb-documents`).
- Attendre la fin du chargement initial (`docker compose logs -f seed`), puis ouvrir `http://localhost:8080` avec les comptes de démonstration ci-dessous.
- **Embeddings vectoriels (optionnel)** : copier `.env.example` en `.env`, y mettre `KB_EMBEDDING_ENABLED=true` et `OLLAMA_BASE_URL=http://ollama:11434`, puis lancer `docker compose --profile ai up -d --build` (télécharge `bge-m3`).
- Arrêt : `docker compose down` (ajouter `-v` pour effacer les volumes et repartir d'une base vierge).

### 13.2 Prérequis

- Node.js 18 ou supérieur (recommandé : 20 ou supérieur).
- npm.
- JDK 17 ou supérieur.
- Maven 3.9 ou supérieur, ou le wrapper fourni.
- PostgreSQL avec les extensions `vector` et `pg_trgm`.
- Tesseract OCR avec les données `fra` et `ara` (OCR des documents scannés).
- Ollama avec le modèle d'embedding `bge-m3` (indexation et recherche vectorielle).

### 13.3 Préparation de la base

```sql
CREATE DATABASE db_security;
\c db_security
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
```

Les tables et index sont créés au démarrage par Hibernate et Flyway.

### 13.4 Back-end

```powershell
cd ".\chatbot-backend"
$env:POSTGRES_PASSWORD="postgres"
mvn spring-boot:run
```

API : `http://localhost:8086`

### 13.5 Front-end

```powershell
cd ".\chatbot-frontend"
npm install
npm run dev
```

Application : `http://localhost:5173`

### 13.6 Comptes de démonstration

| Rôle | Adresse e-mail | Mot de passe |
|---|---|---|
| Agent | `agent@demo.example` | `agent123` |
| Superviseur | `superviseur@demo.example` | `super123` |
| Administrateur | `admin@demo.example` | `admin123` |

> Ces comptes sont destinés exclusivement aux environnements de développement et de démonstration.

Pour une visite guidée écran par écran (questions à poser, résultats attendus, preuves automatisées), suivre la [**démo guidée**](docs/demo.md).

---

<a id="configuration"></a>

## 14. Configuration

### 14.1 Variables d'environnement

| Variable | Description | Valeur par défaut |
|---|---|---|
| `POSTGRES_PASSWORD` | Mot de passe PostgreSQL. | Requis |
| `KB_STORAGE_DIR` | Répertoire de stockage des PDF. | `target/kb-documents` |
| `KB_TESSDATA_DIR` | Répertoire des données Tesseract. | `tessdata` |
| `KB_OCR_ENABLED` | Active l'OCR. | `true` |
| `KB_OCR_LANGUAGES` | Langues OCR. | `fra+ara` |
| `KB_EMBEDDING_ENABLED` | Active la génération d'embeddings. | `true` |
| `OLLAMA_BASE_URL` | URL du service Ollama. | `http://localhost:11434` |
| `OLLAMA_EMBEDDING_MODEL` | Modèle d'embedding. | `bge-m3` |
| `AI_CHAT_ENABLED` | Active la génération de réponse par LLM. | `false` |
| `OLLAMA_CHAT_MODEL` | Modèle de génération. | `llama3.2:1b` |
| `CORS_ALLOWED_ORIGINS` | Origines navigateur autorisées par le backend (séparées par des virgules). | `localhost:4200`, `localhost:5173`, `localhost:5174`, `localhost:4173`, `127.0.0.1:4173`, `localhost:8080`, `127.0.0.1:8080` |

### 14.2 Paramètres applicatifs

| Paramètre | Valeur | Description |
|---|---|---|
| `server.port` | `8086` | Port de l'API. |
| `spring.datasource.url` | `jdbc:postgresql://localhost:5432/db_security` | Base de données. |
| `application.security.jwt.expiration` | `900000` | Durée du jeton d'accès, en millisecondes. |
| `application.security.jwt.refresh-token.expiration` | `1296000000` | Durée du refresh token, en millisecondes. |
| `spring.servlet.multipart.max-file-size` | `20MB` | Taille maximale d'un PDF. |
| `application.kb.ocr-max-pages` | `300` | Nombre maximal de pages OCR. |
| `application.kb.chunk-size` | `700` | Taille des segments. |
| `application.kb.chunk-overlap` | `120` | Chevauchement des segments. |
| `application.ai.embedding-dimensions` | `1024` | Dimension des vecteurs. |
| `management.endpoints.web.exposure.include` | `health,info` | Endpoints Actuator exposés (les autres sont masqués). |
| `management.endpoint.health.show-details` | `when_authorized` (rôle `ADMIN`) | Détail des composants de santé réservé aux administrateurs. |
| `application.security.cors.allowed-origins` | `localhost:4200`, `localhost:5173`, `localhost:5174`, `localhost:4173`, `127.0.0.1:4173`, `localhost:8080`, `127.0.0.1:8080` | Origines CORS acceptées (le navigateur envoie `Origin` même derrière le reverse proxy). |

> La clé JWT fournie dans la configuration de développement doit être remplacée dans tout environnement partagé ou de production.

---

<a id="verification"></a>

## 15. Vérification et tests

### Front-end

```powershell
cd ".\chatbot-frontend"
npm run verify
```

Cette commande exécute la vérification TypeScript, ESLint, le build de production et le contrôle des budgets de performance.

### Back-end

```powershell
cd ".\chatbot-backend"
mvn test
```

La suite (49 tests) couvre notamment la sécurité, la détection de langue, la pertinence des Q/R, le découpage documentaire, le filtrage anti-hallucination, la recherche hybride, les salutations FR/AR (`ChatServiceImplTest`) et l'exposition contrôlée des endpoints Actuator et OpenAPI (`PlatformEndpointsTest`).

### Tests E2E (Playwright)

Les scénarios E2E s'exécutent contre la vraie stack : build de production du front-end servi par `vite preview` (proxy `/api`), API Spring Boot et PostgreSQL seedé.

Prérequis :

- backend démarré sur `http://localhost:8086` (surchargeable via `E2E_API_URL` et `API_PROXY_TARGET`) ;
- base initialisée, puis comptes et Q/R de démonstration chargés :

```powershell
psql -U postgres -d db_security -f .\chatbot-backend\src\main\resources\db\seed-test-users.sql
psql -U postgres -d db_security -f .\chatbot-backend\src\main\resources\db\seed-questions.sql
```

- navigateur Playwright installé :

```powershell
cd ".\chatbot-frontend"
npx playwright install chromium
npm run e2e
```

Playwright construit le front-end, démarre `vite preview` sur `http://127.0.0.1:4173` s'il n'écoute pas déjà, puis exécute les 8 scénarios :

| Fichier | Couverture |
|---|---|
| `e2e/auth.spec.ts` | Refus d'identifiants invalides, RBAC agent (pas d'accès au paramétrage), déconnexion. |
| `e2e/chatbot.spec.ts` | Réponse officielle en streaming SSE avec bloc sources masqué par défaut, refus `NO_ANSWER` hors source, question en arabe rendue en RTL, blocage DLP avant appel réseau. |
| `e2e/admin.spec.ts` | Chatbot configurable (activation du bloc sources, persistance au rechargement, effet côté assistant) et console Documents PDF. |

Options utiles : `npm run e2e:headed` (navigateur visible), `npm run e2e:report` (rapport HTML), `E2E_API_URL` / `API_PROXY_TARGET` / `E2E_PORT` (cibles alternatives). En cas d'échec, trace, capture et vidéo sont conservées dans `test-results/`.

### Évaluation RAG

Le harnais [`scripts/rag-eval/run.py`](scripts/rag-eval/run.py) (Python 3, bibliothèque standard uniquement) rejoue **19 questions étiquetées** contre l'API réelle (`POST /api/v1/chat/answer`) et vérifie pour chacune le mode de réponse, la langue détectée, la Q/R officielle citée et l'absence de toute source pour les refus :

- 10 `OFFICIAL_QA` : Q/R publiées en français et en arabe, dont une reformulation ;
- 3 `SMALLTALK` : salutations FR/AR, dont « سلام » ;
- 6 `NO_ANSWER` : 2 questions hors corpus et 4 Q/R au statut brouillon (jamais exposées).

```bash
python3 scripts/rag-eval/run.py --base-url http://localhost:8086
```

Le script produit un rapport Markdown (et JSON sur demande), avec latences moyenne/p95 et détail par question. **Dernier run local : 19/19 (100 %), latence moyenne ≈ 29 ms, p95 ≈ 40 ms** (embeddings désactivés) — rapport versionné : [`docs/evaluation/rag-eval-report.md`](docs/evaluation/rag-eval-report.md). Format du jeu et options : [`scripts/rag-eval/README.fr.md`](scripts/rag-eval/README.fr.md).

### Intégration continue

Le workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) exécute trois jobs à chaque push sur `main` et sur chaque pull request :

- **Backend** : PostgreSQL/pgvector en service + `mvn test` (49 tests) et rapports Surefire en artefact ;
- **Frontend** : `npm ci` + `npm run verify` ;
- **E2E & RAG** : build du jar, démarrage du backend (sonde `/actuator/health`), seed des comptes et Q/R, **évaluation RAG** (rapport publié en artefact et dans le résumé du run, gate bloquant en fin de job), `npx playwright test` (8 scénarios) et rapport Playwright en artefact.

---

<a id="documentation"></a>

## 16. Documentation associée

| Document | Contenu |
|---|---|
| [`README.md`](README.md) | Project README (English). |
| [`README.fr.md`](README.fr.md) | README du projet (français). |
| [`chatbot-frontend/README.md`](chatbot-frontend/README.md) | Documentation du front-end, captures et scripts (EN). |
| [`chatbot-frontend/README.fr.md`](chatbot-frontend/README.fr.md) | Documentation du front-end (FR). |
| [`chatbot-frontend/docs/README.md`](chatbot-frontend/docs/README.md) | Index de la documentation front-end (EN). |
| [`chatbot-frontend/docs/README.fr.md`](chatbot-frontend/docs/README.fr.md) | Index de la documentation front-end (FR). |
| [`chatbot-frontend/docs/notifications.md`](chatbot-frontend/docs/notifications.md) | Spécification du centre de notifications. |
| [`chatbot-frontend/docs/roadmap.md`](chatbot-frontend/docs/roadmap.md) | Feuille de route et état d'avancement. |
| [`chatbot-frontend/docs/performance/README.md`](chatbot-frontend/docs/performance/README.md) | Méthode et outils de performance. |
| [`chatbot-frontend/docs/performance/budgets.md`](chatbot-frontend/docs/performance/budgets.md) | Budgets de poids et de Web Vitals. |
| [`chatbot-backend/readme.md`](chatbot-backend/readme.md) | Documentation de l'API back-end (EN). |
| [`chatbot-backend/readme.fr.md`](chatbot-backend/readme.fr.md) | Documentation de l'API back-end (FR). |
| [`docs/demo.md`](docs/demo.md) | Démo guidée pas à pas : comptes, parcours agent/superviseur/admin, résultats attendus, dépannage. |
| [`docs/releases/v1.0-demo.md`](docs/releases/v1.0-demo.md) | Notes de version `v1.0-demo` (périmètre, preuves, limites, démarrage). |
| [`docs/evaluation/rag-eval-report.md`](docs/evaluation/rag-eval-report.md) | Rapport de référence de l'évaluation RAG (19 questions, 100 %, latences). |
| [`scripts/rag-eval/README.md`](scripts/rag-eval/README.md) | Harnais d'évaluation RAG : options, format du jeu de questions, cadence (EN). |
| [`scripts/rag-eval/README.fr.md`](scripts/rag-eval/README.fr.md) | Harnais d'évaluation RAG : options, format du jeu de questions, cadence (FR). |
| [`docs/adr/README.md`](docs/adr/README.md) | Index des décisions d'architecture (ADR-0001 à ADR-0009, EN) — fiches détaillées en français. |
| [`docs/adr/README.fr.md`](docs/adr/README.fr.md) | Décisions d'architecture (ADR-0001 à ADR-0009) : RAG sourcé, pgvector, SSE, sécurité, approbation documentaire, licence, E2E/CI, observabilité/OpenAPI, évaluation RAG. |

---

<a id="limites"></a>

## 17. Limites et évolutions

### Limites connues

- Le corpus documentaire métier réel doit être intégré et calibré (qualité OCR, seuils de pertinence).
- Les réponses officielles en arabe doivent être complétées et validées.
- La politique de données personnelles et la liste blanche doivent être formalisées avec les métiers.
- Le schéma est actuellement maintenu par Hibernate (`ddl-auto: update`) ; une validation stricte des migrations est prévue.
- La génération de réponse par LLM est désactivée par défaut ; le mode extractif reste la référence.
- L'évaluation RAG (19 questions) porte sur le corpus de démonstration et s'exécute sans embeddings vectoriels en CI ; le chemin pgvector est couvert par les tests d'intégration back-end.

### Évolutions prévues

- Industrialisation du déploiement (déploiement hébergé, sauvegardes, supervision).
- Enrichissement du corpus et calibration continue des seuils.
- Extension du jeu d'évaluation RAG (documents PDF approuvés, corpus arabe élargi, seuils de latence).
- Tableaux de bord d'exploitation (métriques Prometheus, traces distribuées).
- Extension progressive des contrôles de qualité et de couverture documentaire.

---

<a id="licence"></a>

## Licence

Ce projet est publié sous licence **propriétaire — Tous droits réservés** (voir [`LICENSE`](LICENSE)).

Il est visible publiquement à des fins de consultation et d'évaluation (portfolio, revue de recrutement). Toute utilisation, copie, modification, distribution ou exploitation commerciale sans autorisation écrite préalable n'est pas autorisée.

---

<div align="center">

**Portail Agent & Guichet**

Documentation de référence du monorepo.

</div>
