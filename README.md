<div align="center">

# CNAS ? Portail Agent & Guichet

**Solution interne de gestion des questions usagers, des r?ponses officielles et d'assistance documentaire sourc?e (RAG).**

`Front-end React/TypeScript` ? `Back-end Spring Boot` ? `PostgreSQL + pgvector` ? `RAG` ? `FR / AR`

</div>

---

## Table des mati?res

- [Pr?sentation](#pr?sentation)
- [Aper?u de la solution](#aper?u-de-la-solution)
- [Fonctionnalit?s](#fonctionnalit?s)
- [R?les et acc?s](#r?les-et-acc?s)
- [Architecture d?taill?e](#architecture-d?taill?e)
- [Base de donn?es PostgreSQL + pgvector](#base-de-donn?es-postgresql--pgvector)
- [RAG ? Retrieval-Augmented Generation](#rag--retrieval-augmented-generation)
- [BPMN ? Processus fonctionnels fondamentaux](#bpmn--processus-fonctionnels-fondamentaux)
- [Stack technique](#stack-technique)
- [Structure du d?p?t](#structure-du-d?p?t)
- [Installation et d?marrage](#installation-et-d?marrage)
- [Configuration](#configuration)
- [API back-end (vue d'ensemble)](#api-back-end-vue-densemble)
- [S?curit? et confidentialit?](#s?curit?-et-confidentialit?)
- [V?rification](#v?rification)
- [Documentation associ?e](#documentation-associ?e)

---

## Pr?sentation

Le **Portail Agent & Guichet CNAS** centralise le traitement des questions pos?es par les usagers au guichet. La solution permet de :

- enregistrer les questions de mani?re structur?e ;
- consulter et publier des r?ponses officielles valid?es ;
- r?pondre aux agents via un assistant documentaire fond? sur des sources officielles (RAG) ;
- suivre la qualit?, le classement et le cycle de validation des questions ;
- administrer les utilisateurs, les cat?gories, les documents PDF et les param?tres de la plateforme.

La solution est compos?e de deux applications :

| Composant | Dossier | R?le |
|---|---|---|
| **Front-end** | `chatbot-frontend/` | Interface web (agent, superviseur, administrateur), bilingue FR/AR. |
| **Back-end** | `chatbot-backend/` | API REST s?curis?e, logique m?tier, ingestion documentaire, recherche vectorielle, chat sourc?. |

---

## Aper?u de la solution

### Connexion

![?cran de connexion](chatbot-frontend/docs/screenshots/00-login.png)

### Accueil / Saisie rapide

![Accueil agent](chatbot-frontend/docs/screenshots/agent-00-home.png)

### Assistant CNAS (r?ponse sourc?e)

![Assistant CNAS - r?ponse](chatbot-frontend/docs/screenshots/agent-chatbot-answer.png)

### Assistant CNAS (refus sans source officielle)

![Assistant CNAS - refus](chatbot-frontend/docs/screenshots/agent-chatbot-no-answer.png)

### R?ponses officielles

![R?ponses officielles](chatbot-frontend/docs/screenshots/admin-official-answers.png)

### D?tail d'une r?ponse officielle

![D?tail r?ponse officielle](chatbot-frontend/docs/screenshots/admin-official-answers-detail.png)

### Tableau de bord

![Tableau de bord](chatbot-frontend/docs/screenshots/admin-dashboard.png)

### Classement

![Classement](chatbot-frontend/docs/screenshots/admin-ranking.png)

### Pipeline de traitement

![Pipeline](chatbot-frontend/docs/screenshots/admin-pipeline.png)

### Qualit? des donn?es

![Qualit? des donn?es](chatbot-frontend/docs/screenshots/admin-data-quality.png)

### Administration ? Documents PDF

![Administration documents PDF](chatbot-frontend/docs/screenshots/admin-admin-tab-documents.png)

### Administration ? Utilisateurs

![Administration utilisateurs](chatbot-frontend/docs/screenshots/admin-admin-tab-users.png)

---

## Fonctionnalit?s

### 1. Authentification et gestion de session
- Connexion par email/mot de passe.
- Authentification JWT (jeton d'acc?s + refresh token).
- Session s?curis?e c?t? API (cookies HTTP-only pris en charge).
- D?connexion et renouvellement de jeton.
- Contr?le d'acc?s par r?le.

### 2. Saisie rapide des questions
- Enregistrement structur? des questions pos?es au guichet.
- Champs m?tier configurables (formulaires).
- Cat?gorisation des questions.
- Contr?le DLP c?t? saisie : blocage des donn?es personnelles (NIR, num?ro de s?curit? sociale, coordonn?es personnelles, etc.).
- Suggestions/raccourcis pour acc?l?rer la saisie.

### 3. R?ponses officielles (Q/R)
- Consultation des r?ponses officielles publi?es.
- Recherche et filtrage.
- Vue d?taill?e d'une r?ponse officielle.
- Gestion du cycle de publication (brouillon/publication selon workflow).
- Tra?abilit? des r?ponses (r?f?rence, cat?gorie, m?tadonn?es).

### 4. Assistant CNAS (chatbot documentaire)
- Interface de question/r?ponse int?gr?e au portail.
- R?ponses bas?es **uniquement** sur des sources officielles :
  - r?ponses officielles (Q/R) publi?es ;
  - extraits de documents PDF approuv?s.
- Citation des sources dans la r?ponse.
- Modes de r?ponse explicites :
  - `OFFICIAL_QA` : r?ponse issue d'une Q/R officielle ;
  - `EXTRACTIVE` : r?ponse extraite de documents approuv?s ;
  - `NO_ANSWER` : refus explicite quand aucune source officielle ne permet de r?pondre.
- Protection anti-hallucination : pas de r?ponse invent?e sans source.
- R?ponse en fran?ais/arabe selon le contexte.

### 5. Base documentaire PDF (administration)
- Import de documents PDF par l'administrateur.
- Extraction du texte.
- OCR pour les documents scann?s (Tesseract/Tess4J, donn?es `tessdata`).
- D?coupage (chunking) et indexation.
- Indexation vectorielle (pgvector) pour la recherche s?mantique.
- Workflow d'approbation : seuls les documents approuv?s peuvent ?tre utilis?s par l'assistant.
- R?indexation / gestion du cycle d'ingestion.

### 6. Classement et traitement des questions
- Classement des questions (volume, priorit?, regroupement).
- Vue d?taill?e pour analyse.
- Conversion/regroupement vers des r?ponses officielles selon le processus m?tier.
- Suivi des questions non couvertes.

### 7. Pipeline de validation
- Visualisation du flux de traitement des questions.
- Suivi des ?tapes jusqu'? la publication.
- Vue de pilotage pour les superviseurs/administrateurs.

### 8. Tableau de bord
- Indicateurs de suivi (volumes, ?tats, activit?).
- Vue de synth?se pour le pilotage op?rationnel.

### 9. Qualit? des donn?es
- Contr?les de compl?tude et coh?rence.
- D?tection des questions ? corriger (cat?gorie manquante, formulation incompl?te, etc.).
- Aide ? la mise en conformit? des donn?es.

### 10. Mes saisies
- Consultation des questions saisies par l'utilisateur.
- Suivi de l'?tat de traitement.

### 11. Notifications
- Centre de notifications in-app.
- Notifications li?es aux ?v?nements m?tier (nouvelle question, changement de statut, publication, qualit?).
- Marquage lu / gestion du flux.

### 12. Administration
- **Utilisateurs** : cr?ation, modification, activation/d?sactivation, r?le, r?initialisation de mot de passe.
- **Cat?gories** : gestion du r?f?rentiel.
- **Documents PDF** : import, consultation, approbation, indexation.
- **Formulaires** : configuration des champs.
- **Statuts / workflow** : param?trage du cycle de traitement.
- **DLP** : r?gles de confidentialit?.
- **Seuils** : param?tres de pilotage.
- **Import / Export** : op?rations de configuration.

### 13. Internationalisation
- Interface bilingue **fran?ais / arabe**.
- Bascule de langue.
- Support RTL pour l'arabe.
- Libell?s et contenus d'interface adapt?s aux deux langues.

---

## R?les et acc?s

| R?le | Acc?s principal |
|---|---|
| **Agent** | Saisie rapide, assistant CNAS, r?ponses officielles, mes saisies, raccourcis. |
| **Superviseur** | Acc?s agent + classement, pipeline, tableau de bord, qualit? des donn?es. |
| **Administrateur** | Acc?s complet + import, administration, utilisateurs, cat?gories, documents PDF, param?tres. |

Les autorisations sont appliqu?es c?t? front (navigation) et c?t? back-end (r?les/privil?ges sur les endpoints).

---

## Architecture d?taill?e

### Vue d'ensemble

```text
???????????????????????????????????????????????????????????????????????????????
?                              UTILISATEURS                                   ?
?                  Agent  ?  Superviseur  ?  Administrateur                    ?
???????????????????????????????????????????????????????????????????????????????
                                ? HTTPS (navigateur)
                                ?
???????????????????????????????????????????????????????????????????????????????
? FRONT-END  (chatbot-frontend)                                               ?
? React 18 + TypeScript + Vite + Tailwind                                    ?
? ??????????????? ???????????????? ???????????????? ????????????????????????? ?
? ? Auth / JWT  ? ? Saisie & Q/R ? ? Admin / DLP  ? ? Assistant CNAS (chat) ? ?
? ??????????????? ???????????????? ???????????????? ????????????????????????? ?
?        ???????????????????????????????????????????????????????              ?
?                         Client API typ? (fetch + JWT)                      ?
???????????????????????????????????????????????????????????????????????????????
                                ? REST JSON /api/v1 (JWT Bearer + cookie)
                                ?
???????????????????????????????????????????????????????????????????????????????
? BACK-END  (chatbot-backend)                                                 ?
? Spring Boot 4 ? Spring Security 7 ? Java 17                                 ?
?                                                                             ?
?  ????????????????  ??????????????????  ????????????????  ????????????????  ?
?  ? S?curit?     ?  ? M?tier         ?  ? Ingestion KB ?  ? Chat / RAG   ?  ?
?  ? JWT, RBAC,   ?  ? Questions, Q/R ?  ? PDF, OCR,    ?  ? Retrieval,   ?  ?
?  ? refresh,     ?  ? Cat?gories,    ?  ? chunking,    ?  ? garde-fous,  ?  ?
?  ? CORS         ?  ? Notifs, Admin  ?  ? embeddings   ?  ? citations    ?  ?
?  ????????????????  ??????????????????  ????????????????  ????????????????  ?
?         ????????????????????????????????????????????????????????           ?
?                            Spring Data JPA / JDBC                           ?
???????????????????????????????????????????????????????????????????????????????
               ?                              ?                  ?
               ?                              ?                  ?
????????????????????????????    ????????????????????????  ????????????????????
? PostgreSQL               ?    ? pgvector (extension) ?  ? Ollama (local)   ?
? Donn?es m?tier :         ?    ? Indexation vectorielle?  ? Mod?le embeddings?
? users, roles, questions, ?    ? des chunks PDF       ?  ? (nomic-embed-*)  ?
? qa_pairs, categories,    ?    ? Similarit? cosinus   ?  ?                  ?
? notifications, kb_docs   ?    ? (recherche s?mantique)?  ?                  ?
????????????????????????????    ????????????????????????  ????????????????????
```

### Couches back-end

| Couche | Responsabilit? | Exemples |
|---|---|---|
| **Controller (API REST)** | Exposition des endpoints `/api/v1/*`, validation d'entr?e, codes HTTP. | `ChatController`, `QaController`, `KbDocumentController` |
| **Security** | Authentification JWT, filtres, RBAC, CORS, gestion refresh token. | `JwtAuthenticationFilter`, `SecurityConfiguration` |
| **Service (m?tier)** | R?gles m?tier, orchestration RAG, ingestion, notifications. | `ChatServiceImpl`, `RetrievalServiceImpl`, `KbIngestionServiceImpl` |
| **Repository / Data** | Acc?s PostgreSQL (JPA + requ?tes natives pour pgvector/recherche). | `QaPairRepository`, `KbChunkRepository` |
| **Base de donn?es** | Persistance relationnelle + vecteurs. | PostgreSQL + extension `pgvector` |

### Flux principaux

1. **Authentification** : le front envoie les identifiants ? le back valide et ?met un JWT (et refresh token) ? le front appelle l'API avec le jeton.
2. **Saisie question** : l'agent enregistre une question ? contr?le DLP ? stockage en base ? notification superviseur/admin.
3. **Publication Q/R** : superviseur/admin cr?e ou valide une r?ponse officielle ? statut publi? ? disponible pour la recherche et le chatbot.
4. **Ingestion PDF** : admin importe un PDF ? extraction texte/OCR ? d?coupage ? embeddings ? stockage vecteurs ? approbation ? expos? au RAG.
5. **Question chatbot** : utilisateur pose une question ? recherche Q/R + recherche vectorielle documents approuv?s ? composition de r?ponse sourc?e ou refus.

---

## Base de donn?es PostgreSQL + pgvector

### R?le de PostgreSQL

PostgreSQL est le socle de persistance unique de la solution. Il stocke :

- les comptes, r?les/privil?ges et jetons de rafra?chissement ;
- les questions usagers et leur statut ;
- les r?ponses officielles (Q/R) publi?es/brouillons ;
- les cat?gories et r?f?rentiels ;
- les notifications ;
- les m?tadonn?es des documents PDF (`kb_documents`) ;
- les segments de texte extraits (`kb_chunks`) et leurs embeddings.

### R?le de pgvector

**pgvector** est une extension PostgreSQL qui ajoute le type `vector` et des op?rateurs de similarit?. Elle permet de stocker les embeddings (vecteurs num?riques) directement dans PostgreSQL et d'effectuer des recherches de similarit? sans base vectorielle s?par?e.

**Pourquoi pgvector ici :**

- une seule base ? exploiter (m?tier + vecteurs) ;
- coh?rence transactionnelle avec les donn?es m?tier ;
- filtrage SQL natif (ex. ne chercher que les chunks de documents **approuv?s**) ;
- d?ploiement simple en environnement local/on-premise.

### Mod?le de donn?es (vue logique)

```text
users / roles / privileges / refresh_tokens
   ?
   ??? questions (saisies usager, statut, cat?gorie, owner)
   ?
   ??? qa_pairs (r?ponses officielles, publi?e/brouillon, FR/AR, sources)
   ?
   ??? notifications (destinataire, type, ref, lu/non lu)
   ?
   ??? categories
   ?
   ??? kb_documents (PDF import?, statut ingestion, approbation)
          ?
          ??? kb_chunks (texte extrait, page, index, embedding vector)
```

### Donn?es vectorielles (RAG)

| Table | Contenu | R?le |
|---|---|---|
| `kb_documents` | M?tadonn?es du PDF (nom, hash, statut, approbation, langue, etc.) | Gouvernance du document. Un document non approuv? n'est jamais utilis? par le chat. |
| `kb_chunks` | Segments de texte + num?ro de page + embedding (`vector`) | Unit? de recherche s?mantique. |

**Principe de recherche :**

- la question utilisateur est transform?e en embedding ;
- PostgreSQL/pgvector calcule la similarit? (distance cosinus / produit scalaire selon requ?te) avec les embeddings des chunks ;
- la requ?te filtre sur les documents approuv?s ;
- les meilleurs extraits sont renvoy?s au service de r?ponse, avec leurs m?tadonn?es (document, page).

### Migrations

Les migrations SQL sont versionn?es via **Flyway** (`chatbot-backend/src/main/resources/db/migration/`), notamment :

- `V2__gin_trgm_search.sql` : recherche textuelle (trigrammes)
- `V3__kb_documents_chunks.sql` : tables base documentaire
- `V4__kb_hybrid_search.sql` : recherche hybride (texte + vecteur)
- `V5__qa_official_answer_ar.sql` : r?ponse officielle arabe

---

## RAG ? Retrieval-Augmented Generation

### D?finition

Le **RAG (Retrieval-Augmented Generation)** est une architecture qui combine :

1. **Retrieval (r?cup?ration)** : rechercher les passages pertinents dans une base de connaissances fiable ;
2. **Augmented (augmentation)** : fournir ces passages comme contexte factuel ;
3. **Generation (g?n?ration/composition)** : produire une r?ponse fond?e sur ce contexte, avec sources.

Dans ce projet, l'objectif du RAG est de fournir des r?ponses **fiables, tra?ables et non hallucin?es** aux agents CNAS.

### Pourquoi le RAG dans ce projet

- Les r?ponses doivent provenir de sources officielles CNAS.
- Les documents ?voluent (nouvelles notes, proc?dures PDF) : la base documentaire peut ?tre mise ? jour sans r?entra?ner un mod?le.
- Chaque r?ponse doit pouvoir ?tre justifi?e par une source (Q/R publi?e ou extrait PDF approuv?).
- En absence de source, le syst?me doit refuser de r?pondre plut?t qu'inventer.

### Pipeline d'ingestion (offline / administration)

```text
PDF import? (admin)
   ?
   ?? 1. Extraction texte (PDFBox)
   ?     ?? si scan/image : OCR (Tesseract / Tess4J, fra+ara)
   ?
   ?? 2. Nettoyage / normalisation du texte
   ?
   ?? 3. Chunking (d?coupage en segments exploitables)
   ?
   ?? 4. Embedding de chaque chunk (Ollama, mod?le d'embedding)
   ?
   ?? 5. Stockage en base (kb_documents + kb_chunks + vecteur pgvector)
   ?
   ?? 6. Validation / approbation admin
         ?? seuls les documents APPROUV?S sont interrogeables par le chat
```

### Pipeline de r?ponse (en ligne / utilisateur)

```text
Question utilisateur
   ?
   ?? 1. Contr?les (authentification, rate limit, garde DLP/entr?e)
   ?
   ?? 2. D?tection de langue (FR/AR)
   ?
   ?? 3. Recherche de Q/R officielle publi?e pertinente
   ?     ?? matching/pertinence sur les r?ponses officielles
   ?
   ?? 4. Recherche documentaire (si n?cessaire)
   ?     ?? embedding de la question
   ?     ?? recherche hybride/s?mantique dans pgvector (chunks approuv?s)
   ?     ?? filtrage par pertinence/couverture
   ?
   ?? 5. D?cision de r?ponse
   ?     ?? source Q/R fiable      -> OFFICIAL_QA
   ?     ?? extrait doc fiable     -> EXTRACTIVE
   ?     ?? aucune source fiable   -> NO_ANSWER (refus explicite)
   ?
   ?? 6. Composition de la r?ponse + citations (sources, pages)
   ?
   ?? 7. Audit (m?tadonn?es, hash de question, mode, sources) sans PII
```

### Garde-fous anti-hallucination

- **P?rim?tre des sources** : uniquement Q/R publi?es et documents approuv?s.
- **Pas de g?n?ration libre non sourc?e** : la r?ponse doit s'appuyer sur des sources r?cup?r?es.
- **Filtrage de pertinence** : les chunks peu pertinents sont ?cart?s (seuils/couverture).
- **Mode explicite** : le front affiche le mode (`OFFICIAL_QA`, `EXTRACTIVE`, `NO_ANSWER`).
- **Refus clair** : si aucune source officielle ne correspond, l'assistant indique qu'il ne peut pas r?pondre.
- **DLP** : les donn?es personnelles ne doivent pas ?tre inject?es dans les questions.
- **Audit sans PII** : journalisation par identifiants/hashes, pas de texte sensible en clair.

---

## BPMN ? Processus fonctionnels fondamentaux

Le diagramme ci-dessous repr?sente le processus m?tier principal (saisie, traitement, validation, publication et r?ponse assist?e).

```mermaid
flowchart LR
    classDef event fill:#fff,stroke:#333,stroke-width:1.5px;
    classDef task fill:#eff6ff,stroke:#2563eb,stroke-width:1px;
    classDef gateway fill:#fff7ed,stroke:#ea580c,stroke-width:1px;
    classDef endok fill:#ecfdf5,stroke:#16a34a,stroke-width:1.5px;
    classDef endno fill:#fef2f2,stroke:#dc2626,stroke-width:1.5px;

    subgraph L1[Agent / Guichet]
        A1((D?but)):::event --> A2[Recevoir la question usager]:::task
        A2 --> A3[Saisir la question dans le portail]:::task
        A3 --> A4{Donn?e personnelle d?tect?e ?}:::gateway
        A4 -- Oui --> A5[Corriger / anonymiser la saisie]:::task --> A3
        A4 -- Non --> A6[Enregistrer la question]:::task
        A6 --> A7[Consulter r?ponses officielles / assistant]:::task
        A7 --> A8{R?ponse officielle disponible ?}:::gateway
        A8 -- Oui --> A9[Communiquer la r?ponse sourc?e]:::task --> A10((Fin)):::endok
        A8 -- Non --> A11[Marquer pour traitement]:::task
    end

    subgraph L2[Superviseur / Admin]
        A11 --> B1[Analyser et classer la question]:::task
        B1 --> B2[Contr?ler qualit? et cat?gorie]:::task
        B2 --> B3{R?ponse officielle ? cr?er / mettre ? jour ?}:::gateway
        B3 -- Oui --> B4[R?diger la r?ponse officielle]:::task
        B4 --> B5[Valider et publier la Q/R]:::task
        B5 --> B6[Notifier les utilisateurs concern?s]:::task --> B7((Q/R publi?e)):::endok
        B3 -- Non --> B8[Cl?turer / suivre dans le pipeline]:::task --> B9((Fin traitement)):::event
    end

    subgraph L3[Syst?me / Back-end]
        A6 -.-> S1[Stocker question + audit]:::task
        A7 -.-> S2[Recherche Q/R + RAG vectoriel]:::task
        S2 -.-> S3{Source fiable trouv?e ?}:::gateway
        S3 -- Oui --> S4[R?ponse sourc?e OFFICIAL_QA / EXTRACTIVE]:::task
        S3 -- Non --> S5[Refus explicite NO_ANSWER]:::task
        B5 -.-> S6[Indexation / disponibilit? pour recherche]:::task
    end
```

### BPMN ? Processus d'ingestion documentaire (PDF)

```mermaid
flowchart LR
    classDef event fill:#fff,stroke:#333,stroke-width:1.5px;
    classDef task fill:#eff6ff,stroke:#2563eb,stroke-width:1px;
    classDef gateway fill:#fff7ed,stroke:#ea580c,stroke-width:1px;
    classDef endok fill:#ecfdf5,stroke:#16a34a,stroke-width:1.5px;
    classDef endno fill:#fef2f2,stroke:#dc2626,stroke-width:1.5px;

    subgraph P1[Administrateur]
        D1((D?but)):::event --> D2[Importer le PDF]:::task
        D2 --> D3[Lancer extraction / indexation]:::task
        D3 --> D4[Contr?ler le r?sultat]:::task
        D4 --> D5{Document valide ?}:::gateway
        D5 -- Oui --> D6[Approuver le document]:::task --> D7((Disponible pour RAG)):::endok
        D5 -- Non --> D8[Rejeter / corriger / r?importer]:::task --> D9((Non expos?)):::endno
    end

    subgraph P2[Syst?me / Back-end]
        D3 -.-> X1[Extraction texte PDF]:::task
        X1 -.-> X2{PDF scann? ?}:::gateway
        X2 -- Oui --> X3[OCR Tesseract fra/ara]:::task --> X4[Nettoyage texte]:::task
        X2 -- Non --> X4
        X4 -.-> X5[Chunking]:::task
        X5 -.-> X6[G?n?ration embeddings]:::task
        X6 -.-> X7[Stockage kb_chunks + vecteurs pgvector]:::task
        X7 -.-> X8[Statut index?]:::task
        D6 -.-> X9[Flag approuv? = autoris? pour le chat]:::task
    end
```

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

## Structure du d?p?t

```text
.
??? README.md                              # Documentation principale (ce fichier)
??? .gitignore
??? chatbot-frontend/                      # Front-end
?   ??? README.md
?   ??? docs/
?   ?   ??? README.md
?   ?   ??? screenshots/
?   ?   ??? notifications.md
?   ?   ??? roadmap.md
?   ?   ??? performance/
?   ??? src/
?       ??? components/
?       ??? config/
?       ??? design/
?       ??? features/
?       ??? lib/
??? chatbot-backend/                       # Back-end
    ??? readme.md
    ??? pom.xml
    ??? src/
        ??? main/java/dz/benkadourkhaled/security/
        ?   ??? config/
        ?   ??? controller/
        ?   ??? entities/
        ?   ??? payload/
        ?   ??? repository/
        ?   ??? service/
        ??? main/resources/
        ?   ??? application.yml
        ?   ??? db/migration/
        ??? test/
```

---

## Installation et d?marrage

### Pr?requis

- Node.js 18+ (recommand? 20+)
- npm
- JDK 17+
- Maven 3.9+ (ou wrapper Maven)
- PostgreSQL (avec extension `pgvector`)
- Tesseract OCR (optionnel, pour OCR PDF)
- Ollama (optionnel selon configuration, pour embeddings/chat local)

### 1) D?marrer le back-end

```powershell
cd ".\chatbot-backend"
$env:POSTGRES_PASSWORD="postgres"
mvn spring-boot:run
```

API disponible sur : `http://localhost:8086`

### 2) D?marrer le front-end

```powershell
cd ".\chatbot-frontend"
npm install
npm run dev
```

Application disponible sur : `http://localhost:5173`

### Comptes de d?monstration

| R?le | Email | Mot de passe |
|---|---|---|
| Agent | `agent@cnas.dz` | `agent123` |
| Superviseur | `superviseur@cnas.dz` | `super123` |
| Administrateur | `admin@cnas.dz` | `admin123` |

---

## Configuration

### Back-end (`application.yml`)

Param?tres principaux :

- **Base de donn?es** : `spring.datasource.*`
- **JWT** : `application.security.jwt.*` (cl? secr?te, expiration, cookies)
- **Flyway** : migrations SQL au d?marrage
- **CORS** : origines autoris?es pour le front local
- **IA / Ollama** : `application.ai.ollama.*` (mod?le, URL, timeouts)

Variable sensible :

```powershell
$env:POSTGRES_PASSWORD="votre_mot_de_passe"
```

### Front-end

- API cible configur?e c?t? client (`http://localhost:8086` en local).
- Les captures et la documentation sont dans `chatbot-frontend/docs/`.

---

## API back-end (vue d'ensemble)

### Authentification

| M?thode | Endpoint | Description |
|---|---|---|
| POST | `/api/v1/auth/register` | Inscription |
| POST | `/api/v1/auth/authenticate` | Connexion |
| POST | `/api/v1/auth/refresh-token` | Renouvellement du jeton |
| POST | `/api/v1/auth/logout` | D?connexion |
| GET | `/api/v1/auth/info` | Informations d'authentification |

### Domaines m?tier

| Domaine | Base | Exemples de fonctions |
|---|---|---|
| Utilisateurs admin | `/api/v1/admin/users` | Liste, cr?ation, mise ? jour, r?initialisation mot de passe |
| Cat?gories | `/api/v1/categories` | CRUD cat?gories |
| Questions | `/api/v1/questions` | Recherche pagin?e, cr?ation, mise ? jour, statistiques |
| R?ponses officielles | `/api/v1/qa` | Recherche, publication, consultation, statistiques |
| Signalements | `/api/v1/reports` | Signalement de Q/R |
| Notifications | `/api/v1/notifications` | Lecture, compteur non lu, marquage lu |
| Base documentaire | `/api/v1/kb` | Import PDF, listing, approbation, indexation |
| Chat | `/api/v1/chat` | R?ponse sourc?e ? une question |

> Les endpoints sont prot?g?s par JWT et soumis aux r?les/privil?ges.

---

## S?curit? et confidentialit?

- **Authentification** : JWT + refresh token.
- **Autorisations** : r?les `ADMIN` / `USER` et privil?ges.
- **DLP** : contr?le c?t? saisie pour ?viter l'introduction de donn?es personnelles.
- **Journalisation** : les audits chat ne stockent pas la question en clair (identifiant + hash).
- **Documents** : seuls les PDF approuv?s sont expos?s ? l'assistant.
- **Secrets** : ne pas versionner les mots de passe, cl?s JWT ou jetons.
- **CORS** : origines explicitement configur?es.

---

## V?rification

### Front-end

```powershell
cd ".\chatbot-frontend"
npm run verify
```

### Back-end

```powershell
cd ".\chatbot-backend"
mvn test
```

---

## Documentation associ?e

- Front-end : [`chatbot-frontend/README.md`](chatbot-frontend/README.md)
- Index documentation front : [`chatbot-frontend/docs/README.md`](chatbot-frontend/docs/README.md)
- Notifications : [`chatbot-frontend/docs/notifications.md`](chatbot-frontend/docs/notifications.md)
- Performance : [`chatbot-frontend/docs/performance/README.md`](chatbot-frontend/docs/performance/README.md)
- Feuille de route : [`chatbot-frontend/docs/roadmap.md`](chatbot-frontend/docs/roadmap.md)
- Back-end : [`chatbot-backend/readme.md`](chatbot-backend/readme.md)
