<p align="right">
  <a href="README.md"><img src="https://img.shields.io/badge/English-0F766E?style=for-the-badge" alt="English"></a>
  <a href="README.fr.md"><img src="https://img.shields.io/badge/Fran%C3%A7ais-94A3B8?style=for-the-badge" alt="Français"></a>
</p>

# Agent & Service Desk Portal

### Sovereign, anti-hallucination Q&A assistant for service agents and front desks

**Answers grounded only in official sources** — published Q&As and approved PDF documents — with citations, explicit refusal when no source exists, streaming, bilingual FR/AR support, security, and document governance.

![CI](https://github.com/BenkadourKhaled/chatbot-project/actions/workflows/ci.yml/badge.svg?branch=main)
![Tests](https://img.shields.io/badge/tests-49%20backend%20%C2%B7%208%20E2E-brightgreen?style=flat-square&logo=checkmarx&logoColor=white)
[![Guided demo](https://img.shields.io/badge/demo-guided%20walkthrough-0F766E?style=flat-square)](docs/demo.md)
![Frontend](https://img.shields.io/badge/frontend-React%2018%20%2B%20TypeScript-0F766E?style=flat-square&logo=react&logoColor=white)
![Backend](https://img.shields.io/badge/backend-Spring%20Boot%204-4338CA?style=flat-square&logo=springboot&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pgvector-336791?style=flat-square&logo=postgresql&logoColor=white)
![Languages](https://img.shields.io/badge/FR%20%2F%20AR-RTL-0F766E?style=flat-square)
![License](https://img.shields.io/badge/license-All%20Rights%20Reserved-red?style=flat-square)

<p align="center">
  <img src="chatbot-frontend/docs/screenshots/demo-chatbot.gif" alt="Demo — source-grounded Q&A assistant with streaming, no-source refusal, chatbot administration" width="900">
</p>

<p align="center"><em>Real demo (Playwright): sign-in, quick entry, sourced streaming answer, no-source refusal, chatbot configuration, and PDF documents.</em></p>

> **New to the project?** Follow the [step-by-step guided demo](docs/demo.md) (10 minutes: accounts, questions to ask, expected results, and automated proof).

<details>
<summary><strong>For recruiters (60-second overview)</strong></summary>

- **What it proves:** an assistant that answers only from official sources (published Q&As + approved PDFs), refuses out of scope, cites sources, supports FR/AR (RTL), and enforces DLP, RBAC, and PII-free audit logs.
- **See the demo:** [GIF (real Playwright run)](chatbot-frontend/docs/screenshots/demo-chatbot.gif) · [step-by-step guided demo](docs/demo.md).
- **Quality evidence:** [GitHub Actions CI](https://github.com/BenkadourKhaled/chatbot-project/actions) (49 backend tests + 8 E2E + RAG evaluation) · [RAG report 19/19](docs/evaluation/rag-eval-report.md) · [ADRs](docs/adr/README.md).
- **Run locally:** `docker compose up -d --build` then `http://localhost:8080` (demo accounts in the [guided demo](docs/demo.md)).
- **Release:** [v1.0-demo release notes](docs/releases/v1.0-demo.md).

</details>

| | |
|---|---|
| **Version** | 1.0 |
| **Status** | Demonstrable project · reference documentation |
| **Roles** | Agent · Supervisor · Administrator |
| **Scope** | Front end, back end, database, RAG, security, and business processes |
| **Last updated** | December 2026 |

---

## Why this project

Generic AI assistants hallucinate, don't trace their sources, and can expose data. This portal applies a simple rule: **no answer without an official source**.

| Risk | How the portal addresses it |
|---|---|
| Hallucination | Searches published Q&As then approved PDFs, applies relevance thresholds, returns an explicit `NO_ANSWER` refusal. |
| Unverifiable source | Numbered citations (official Q&A or document + page), grounded response. |
| Data leakage | DLP check at input, SHA-256 audit fingerprint, no PII in logs. |
| Unvalidated document | Import → OCR → embeddings → **human approval** workflow before RAG exposure. |
| Uncontrolled access | JWT + refresh token, RBAC, 20 req/min/user rate limit. |
| Language barrier | FR / AR with full RTL and response in the detected language. |

### Key figures

| Metric | Value |
|---|---|
| Back-end tests | **49** JUnit tests, 0 failures |
| E2E tests | **8** Playwright scenarios on the real stack (auth, assistant, DLP, administration) |
| RAG evaluation | **19** labeled questions · **100%** (10 FR/AR Q&As, 3 smalltalk, 6 refusals) |
| Documented BPMN processes | **9** |
| UI screenshots | **58** captures (1440×900) |
| React components | **40** TSX files |
| Assistant answer modes | `OFFICIAL_QA` · `EXTRACTIVE` · `LLM` (optional) · `NO_ANSWER` · `SMALLTALK` |
| Languages | **FR / AR** (RTL) |
| Document search | PostgreSQL + **pgvector** (HNSW, 1024 dims) + FR/AR full-text search |

---

<a id="sommaire"></a>

## Table of contents

1. [Overview](#presentation)
2. [Product preview](#apercu)
3. [Features](#fonctionnalites)
4. [Roles and permissions](#roles)
5. [Architecture](#architecture)
6. [PostgreSQL and pgvector database](#base-de-donnees)
7. [RAG — Retrieval-Augmented Generation](#rag)
8. [BPMN — Core processes](#bpmn)
9. [Security and privacy](#securite)
10. [Back-end API](#api)
11. [Tech stack](#stack)
12. [Repository structure](#structure)
13. [Installation and startup](#installation)
14. [Configuration](#configuration)
15. [Verification and tests](#verification)
16. [Related documentation](#documentation)
17. [Limitations and roadmap](#limites)
18. [What I built](#contributions)
19. [License](#licence)

---

<a id="presentation"></a>

## 1. Overview

**Agent & Service Desk Portal** centralizes the handling of questions asked by users at service desks. It gives agents a validated official-answer repository and a document assistant that can cite its sources—or explicitly refuse to answer when no official source supports a response.

### Objectives

- **Structure the collection** of user questions and streamline their processing.
- **Capitalize on** official answers and enforce their validation lifecycle.
- **Assist agents** with an assistant grounded exclusively in official sources.
- **Traceability and compliance**: access control, personal-data protection, usage audit.
- **Bilingual** French / Arabic with full RTL layout support.

### Components

| Component | Folder | Role |
|---|---|---|
| **Front end** | `chatbot-frontend/` | Web interface for agents, supervisors, and administrators. |
| **Back end** | `chatbot-backend/` | Secure REST API, business logic, document ingestion, and RAG engine. |

> This repository is a **monorepo**: both applications are versioned together and share the same reference documentation.

---

<a id="contributions"></a>

## What I built

This repository is not just a chatbot: it is a complete business product, designed end to end.

| Area | Contributions |
|---|---|
| **Architecture & RAG** | Hybrid retrieval (Q&A + pgvector + full text), fusion and relevance thresholds, limited extractive answering, anti-hallucination guardrails. |
| **Answer modes** | `OFFICIAL_QA` first, `EXTRACTIVE` on approved PDFs, optional `LLM`, explicit `NO_ANSWER`, `SMALLTALK` (greetings). |
| **Document ingestion** | PDF upload (20 MB), PDFBox extraction, Tesseract OCR `fra+ara`, 700/120 chunking, `bge-m3` embeddings via Ollama, statuses and approval. |
| **Streaming** | SSE endpoint `POST /api/v1/chat/answer/stream` (`meta` / `delta` / `done`) and progressive rendering in React. |
| **Security** | JWT + refresh tokens, RBAC, DLP input checks, rate limiting, PII-free SHA-256 audit, CORS, secrets via environment variables. |
| **Observability & API** | Spring Boot Actuator (`/actuator/health` public, liveness/readiness probes, admin-only details), OpenAPI 3.1 + Swagger UI (springdoc 3). |
| **UX / Product** | Bilingual FR/AR RTL interface, onboarding, notifications, dashboard, ranking, pipeline, admin console, and configurable chatbot (name, welcome, suggestions, behavior). |
| **Quality & documentation** | 49 backend tests, 8 Playwright E2E tests, labeled RAG evaluation (19 questions, 100%), GitHub Actions CI (backend, frontend, E2E & RAG), `npm run verify` (typecheck + lint + build + budgets), one-command Docker Compose, 9 BPMN diagrams, architecture, guided demo, module READMEs, 58 screenshots. |

---

<a id="apercu"></a>

## 2. Product preview

### Sign-in

![Sign-in screen](chatbot-frontend/docs/screenshots/00-login.png)

### Quick entry and agent home

![Agent home](chatbot-frontend/docs/screenshots/agent-00-home.png)

### Q&A Assistant — sourced answer

![Q&A Assistant, sourced answer](chatbot-frontend/docs/screenshots/agent-chatbot-answer.png)

### Q&A Assistant — refusal without an official source

![Q&A Assistant, no-source refusal](chatbot-frontend/docs/screenshots/agent-chatbot-no-answer.png)

### Official answers

![Official answers](chatbot-frontend/docs/screenshots/admin-official-answers.png)

### Dashboard

![Dashboard](chatbot-frontend/docs/screenshots/admin-dashboard.png)

### Administration — PDF documents

![PDF document administration](chatbot-frontend/docs/screenshots/admin-admin-tab-documents.png)

### Administration — chatbot configuration

![Chatbot administration](chatbot-frontend/docs/screenshots/admin-admin-tab-chatbot.png)

### Administration — users

![User administration](chatbot-frontend/docs/screenshots/admin-admin-tab-users.png)

---

<a id="fonctionnalites"></a>

## 3. Features

### 3.1 Authentication and session

- Sign-in with email and password.
- Short-lived **JWT** access tokens and long-lived **refresh tokens**.
- Secure token storage (HTTP-only cookies supported).
- Session refresh and explicit sign-out.
- Role- and privilege-based access control.

### 3.2 Quick question entry

- Structured form adapted to the front-desk context.
- Question categorization.
- **DLP** check at input: detects and blocks personal data.
- Entry suggestions and shortcuts.
- User entry history.

### 3.3 Official answers

- Browse published questions/answers.
- Full-text search and filters.
- Detailed answer view with references and metadata.
- Draft / published lifecycle.
- Answer reporting by agents.

### 3.4 Q&A Assistant

- Chat interface integrated into the portal, with configurable welcome message and suggested questions.
- Answers grounded **only** in official sources:
  - published Q&As;
  - extracts from approved PDF documents.
- Numbered citations with document and page.
- Explicit answer modes: `OFFICIAL_QA`, `EXTRACTIVE`, `LLM` (optional), `NO_ANSWER`, `SMALLTALK` (greetings/courtesy, no source).
- Explicit refusal when no reliable source is found.
- Response in French or Arabic based on detected language; streamed via SSE for progressive display.
- Admin-configurable assistant: name, FR/AR welcome message, suggestions, trust badges, warning, sources block (hidden by default).
- Rate limit: **20 requests per minute per user**.

### 3.5 Document knowledge base

- PDF import by administrators (20 MB maximum).
- Native text extraction with Apache PDFBox.
- **OCR** with Tesseract for scanned documents (French and Arabic, 300 pages maximum).
- Chunking with overlap.
- Embedding generation and vector indexing.
- Ingestion and approval workflow: only approved documents are exposed to RAG.
- Controlled reindexing and deletion.

### 3.6 Ranking and pipeline

- Question grouping and ranking by volume and relevance.
- Processing-flow visualization.
- Conversion of a question group into an official answer.
- Tracking of uncovered questions.

### 3.7 Monitoring and quality

- Volume and activity dashboard.
- Official-answer coverage indicators.
- Data completeness and consistency checks.
- Detection of questions to fix.

### 3.8 Notifications

- Integrated notification center.
- Business events: new question, status change, answer publication, quality alert.
- Unread counter and individual or bulk mark-as-read.

### 3.9 Administration

- User management: creation, role, activation, password reset.
- Category and reference-data management.
- PDF document management and approval.
- Configuration of forms, statuses, DLP rules, and thresholds.
- Configuration import and export.

### 3.10 Internationalization

- Bilingual **French / Arabic** interface.
- Live language switching.
- Full **RTL** layout for Arabic.
- Content and labels adapted to both languages.

---

<a id="roles"></a>

## 4. Roles and permissions

| Role | Functional scope |
|---|---|
| **Agent** | Quick entry, Q&A assistant, official answers, my entries, shortcuts. |
| **Supervisor** | Agent scope, plus ranking, pipeline, dashboard, and data quality. |
| **Administrator** | Full scope, plus import, administration, users, categories, PDF documents, and settings. |

Permissions are enforced at two levels:

- **Front end**: navigation and display conditioned by role.
- **Back end**: systematic authorization checks on every endpoint; the front end is never a security boundary.

---

<a id="architecture"></a>

## 5. Architecture

### 5.1 High-level view

<p align="center">
  <img src="architecture_portail_agent_guichet.svg" alt="Agent &amp; Service Desk Portal architecture — React front end, Spring Boot API, PostgreSQL/pgvector, Ollama" width="680">
</p>

Summary: the React front end (FR/AR) communicates over **REST + JWT** with the Spring Boot API (port `8086`), secured by Spring Security. The API relies on **PostgreSQL + pgvector** (business data, vectors, full text), on **Ollama** for `bge-m3` embeddings, and optionally on an **LLM** for reformulation.

The detailed component diagram is shown below.

```mermaid
flowchart TB
    subgraph CLIENT["User workstation"]
        B["Browser<br/>React / TypeScript"]
    end

    subgraph API["chatbot-backend — Spring Boot 4"]
        SEC["Security<br/>JWT · RBAC · CORS"]
        CTRL["REST controllers<br/>/api/v1"]
        SVC["Business services"]
        CHAT["Chat and retrieval<br/>RAG"]
        ING["Document ingestion<br/>PDF · OCR · embeddings"]
    end

    DB[("PostgreSQL<br/>+ pgvector")]
    OLL["Ollama<br/>bge-m3"]
    FS[("PDF storage<br/>target/kb-documents")]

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

### 5.2 Front end

| Element | Description |
|---|---|
| **Framework** | React 18, strict TypeScript, Vite. |
| **Styling** | Tailwind CSS and CSS design tokens. |
| **Organization** | Domain-based split in `src/features/`, shared components in `src/components/` and `src/design/`. |
| **Data access** | Typed API client, short-lived cache, authenticated calls. |
| **Routing** | Hash navigation, lazy-loaded screens. |
| **Internationalization** | FR/AR dictionary, live language switch, RTL handling. |
| **Quality** | ESLint, TypeScript checks, performance budgets. |

### 5.3 Back end

| Layer | Responsibility | Representative components |
|---|---|---|
| **Controllers** | REST exposure, input validation, HTTP codes. | `ChatController`, `QaController`, `KbDocumentController` |
| **Security** | JWT filters, RBAC, CORS, session handling. | `SecurityConfiguration`, `JwtAuthenticationFilter` |
| **Services** | Business rules, RAG and ingestion orchestration. | `ChatServiceImpl`, `RetrievalServiceImpl`, `KbIngestionServiceImpl` |
| **Data access** | JPA persistence and native pgvector queries. | `QaPairRepository`, `KbChunkRepository` |
| **Database** | Relational data and vectors. | PostgreSQL, `pgvector` extension |

### 5.4 Application flows

1. **Authentication**: the front end sends credentials, the back end issues a JWT and a refresh token.
2. **Question entry**: DLP check, persistence, supervisor notification.
3. **Answer publication**: drafting or validation, publication, notification of relevant agents.
4. **Document ingestion**: import, extraction or OCR, chunking, embeddings, indexing, approval.
5. **Assistant question**: search published Q&As first, then approved documents; compose a grounded answer or refuse.

### 5.5 Architecture choices

| Choice | Rationale |
|---|---|
| **Monorepo** | Coordinated versioning of front end, back end, and documentation. |
| **Stateless REST API** | Horizontal scalability, clear front/back separation. |
| **JWT + refresh token** | Short-lived sessions with controlled renewal. |
| **pgvector in PostgreSQL** | Single database, transactional consistency, and native SQL filtering. |
| **Strictly official sources** | Reduced hallucination risk and traceable answers. |

---

<a id="base-de-donnees"></a>

## 6. PostgreSQL and pgvector database

### 6.1 PostgreSQL

PostgreSQL is the solution's single persistence foundation. It stores accounts and authorizations, questions, official answers, categories, notifications, document metadata, and indexed chunks.

| Table | Role | Key points |
|---|---|---|
| `users` | User accounts | Identity, activation, role. |
| `roles`, `privileges` | Authorizations | Role- and privilege-based access control. |
| `refresh_tokens` | Long-lived sessions | Token renewal. |
| `questions` | User questions | Status, category, owner, FR/AR formulations and extra variant. |
| `qa_pairs` | Official answers | Publication status, FR/AR content, references. |
| `categories` | Business reference data | Classification of questions and answers. |
| `notifications` | User feed | Type, reference, read state. |
| `qa_reports` | Reports | Agent feedback on an answer. |
| `kb_documents` | PDF documents | SHA-256 fingerprint, ingestion status, approval. |
| `kb_chunks` | Indexed chunks | Text, page, vector embedding. |

### 6.2 The role of pgvector

**pgvector** is a PostgreSQL extension that adds the `vector` type and similarity operators. It stores embeddings in the same database as business data and performs semantic search without a separate vector infrastructure.

| Element | Implementation |
|---|---|
| **Extension** | `CREATE EXTENSION IF NOT EXISTS vector` |
| **Vector column** | `kb_chunks.embedding vector(1024)` |
| **Similarity index** | HNSW, `vector_cosine_ops`, `m = 16`, `ef_construction = 64` |
| **FR full-text search** | Generated `tsv_fr` column, GIN index |
| **AR full-text search** | Generated `tsv_ar` column, GIN index |
| **Substring search** | `pg_trgm`, GIN index on normalized columns |
| **Business filtering** | `approved = true` and indexed documents only |

Benefits of this choice:

- **Consistency**: vectors and business data share the same transactions.
- **SQL filtering**: only approved documents are queried.
- **Simpler operations**: a single database to back up and monitor.
- **Local deployment**: suitable for internal or on-premise hosting.

### 6.3 Simplified relational model

```mermaid
erDiagram
    USERS ||--o{ QUESTIONS : "submits"
    USERS ||--o{ REFRESH_TOKENS : "owns"
    USERS ||--o{ NOTIFICATIONS : "receives"
    USERS ||--o{ KB_DOCUMENTS : "imports"
    CATEGORIES ||--o{ QUESTIONS : "classifies"
    QUESTIONS }o--o{ QA_PAIRS : "sources"
    QA_PAIRS ||--o{ QA_REPORTS : "reported by"
    KB_DOCUMENTS ||--o{ KB_CHUNKS : "contains"
```

> Simplified logical view: some relationships are carried by identifiers or reference arrays rather than strict foreign keys.

### 6.4 Flyway migrations

Migrations are versioned in `chatbot-backend/src/main/resources/db/migration/`.

| Migration | Purpose |
|---|---|
| `V2__gin_trgm_search.sql` | Trigram indexes for paginated search. |
| `V3__kb_documents_chunks.sql` | Knowledge-base tables. |
| `V4__kb_hybrid_search.sql` | pgvector, embeddings, `tsvector` columns, and HNSW/GIN indexes. |
| `V5__qa_official_answer_ar.sql` | Arabic official answer. |

---

<a id="rag"></a>

## 7. RAG — Retrieval-Augmented Generation

### 7.1 Definition and principles

**RAG** combines information retrieval from a trusted knowledge base with response composition grounded in the retrieved passages. In this project, it serves four goals:

1. **Reliability**: answer from official sources.
2. **Traceability**: cite the document and page, or the source Q&A.
3. **Updatability**: integrate new documents without retraining a model.
4. **Controlled refusal**: never invent an answer when no source exists.

### 7.2 Document ingestion pipeline

```mermaid
flowchart LR
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px
    classDef done fill:#ecfdf5,stroke:#16a34a,stroke-width:1.5px

    P0["PDF import<br/>20 MB maximum"]:::task
    P1["Text extraction<br/>PDFBox"]:::task
    P2{"Enough text?"}:::gate
    P3["Tesseract OCR<br/>French + Arabic"]:::task
    P4["Cleaning and normalization"]:::task
    P5["Chunking<br/>700 chars · 120 overlap"]:::task
    P6["Embeddings<br/>bge-m3 · 1024 dimensions"]:::task
    P7["Storage<br/>kb_chunks + pgvector"]:::task
    P8["Indexing<br/>HNSW + GIN"]:::task
    P9{"Admin approval?"}:::gate
    P10["Document exposed to RAG"]:::done
    P11["Document not exposed"]:::task

    P0 --> P1 --> P2
    P2 -->|"No"| P3 --> P4
    P2 -->|"Yes"| P4
    P4 --> P5 --> P6 --> P7 --> P8 --> P9
    P9 -->|"Yes"| P10
    P9 -->|"No"| P11
```

| Step | Detail |
|---|---|
| Import | Type, size, and SHA-256 fingerprint checks (idempotency). |
| Extraction | PDFBox for text PDFs; OCR for scanned documents. |
| OCR | Tesseract, `fra+ara` languages, 250 DPI, 300 pages maximum. |
| Chunking | 700-character segments with 120-character overlap. |
| Embeddings | `bge-m3` model served by Ollama, 1024-dimension vectors. |
| Storage | `kb_chunks` table, `embedding` column, HNSW cosine index. |
| Approval | An unapproved document is never queried by the assistant. |

### 7.3 Answer pipeline

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant F as Front end
    participant C as ChatController
    participant S as ChatService
    participant Q as Published Q&As
    participant R as RetrievalService
    participant P as PostgreSQL / pgvector
    participant A as Audit

    U->>F: Enters a question
    F->>C: POST /api/v1/chat/answer (JWT)
    C->>S: ask(question)
    S->>S: Rate-limit check and language detection
    S->>Q: Search published answers
    alt Relevant Q&A
        Q-->>S: Official answer
        S-->>F: OFFICIAL_QA mode with source
    else No relevant Q&A
        S->>R: Document search
        R->>P: Vector similarity and full text
        P-->>R: Approved document chunks
        alt Relevant chunks
            R-->>S: Extracts and metadata
            S-->>F: EXTRACTIVE mode with sources
        else No relevant chunk
            S-->>F: NO_ANSWER mode
        end
    end
    S->>A: PII-free audit log
```

### 7.4 Answer modes

| Mode | Condition | Content |
|---|---|---|
| `OFFICIAL_QA` | A published Q&A reliably answers the question. | Composed official answer, cited Q&A source. |
| `EXTRACTIVE` | No reliable Q&A, but relevant approved extracts exist. | Limited extractive answer, cited PDF sources. |
| `LLM` | Generation enabled and sufficient document context. | Reformulated answer from extracts, sources preserved. |
| `NO_ANSWER` | No reliable official source. | Explicit refusal and rephrasing suggestions. |

### 7.5 Anti-hallucination guardrails

- **Closed scope**: only published Q&As and approved PDFs are searchable.
- **Official Q&A first**: if a Q&A answers, no PDF extract is added.
- **Relevance filtering**: score, lexical coverage, and semantic threshold.
- **Limited extractive response**: at most two cleaned extracts.
- **Explicit refusal**: no reliable source, repetition, or inconsistent content.
- **DLP**: personal data is blocked at input.
- **Audit**: SHA-256 question fingerprint, mode, sources, and latency, with no PII.

### 7.6 RAG parameters

| Parameter | Value | Role |
|---|---|---|
| `qa-min-score` | `0.45` | Minimum Q&A score. |
| `qa-min-coverage` | `0.50` | Minimum Q&A lexical coverage. |
| `vector-min-similarity` | `0.40` | Minimum chunk similarity. |
| `chunk-min-coverage` | `0.34` | Minimum chunk lexical coverage. |
| `chunk-semantic-fallback` | `0.55` | Semantic fallback threshold. |
| `max-context-chunks` | `8` | Maximum chunks passed as context. |
| `chunk-size` | `700` | Chunk size in characters. |
| `chunk-overlap` | `120` | Overlap between chunks. |
| `embedding-model` | `bge-m3` | Embedding model. |
| `embedding-dimensions` | `1024` | Vector dimensions. |
| `ocr-languages` | `fra+ara` | OCR languages. |
| Rate limit | `20 / minute` | Per-user protection. |

---

<a id="bpmn"></a>

## 8. BPMN — Core processes

The diagrams below describe the solution's business processes in BPMN style (start/end events, tasks, gateways, actor lanes), rendered in Mermaid. They cover the portal's full feature set.

### 8.1 Authentication and session

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px
    classDef err fill:#fef2f2,stroke:#dc2626,stroke-width:1px

    subgraph U["User"]
        A0(("Start")):::startEvent
        A1["Enter email / password"]:::task
        A6["Use the portal"]:::task
        A7["Request sign-out"]:::task
        A8(("End")):::endEvent
    end

    subgraph SYS["System / API"]
        S1["Verify credentials"]:::task
        S2{"Credentials valid?"}:::gate
        S3["Issue access JWT + refresh token"]:::task
        S4["Create session"]:::task
        S5{"Access token expired?"}:::gate
        S6["Renew via refresh token"]:::task
        S7{"Refresh valid?"}:::gate
        S8["Revoke session"]:::task
        S9["Deny access"]:::err
    end

    A0 --> A1 --> S1 --> S2
    S2 -->|"Yes"| S3 --> S4 --> A6
    S2 -->|"No"| S9 --> A1
    A6 --> S5
    S5 -->|"No"| A6
    S5 -->|"Yes"| S6 --> S7
    S7 -->|"Yes"| A6
    S7 -->|"No"| S9
    A6 --> A7 --> S8 --> A8
```

### 8.2 Quick entry of a user question

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px
    classDef err fill:#fef2f2,stroke:#dc2626,stroke-width:1px

    subgraph AGENT["Agent / Front desk"]
        A0(("Start")):::startEvent
        A1["Receive the user's question"]:::task
        A2["Enter the question (FR/AR, category)"]:::task
        A3["Fix / anonymize the input"]:::task
        A4(("End")):::endEvent
    end

    subgraph SYS["System"]
        S1["DLP check (personal data)"]:::task
        S2{"Personal data detected?"}:::gate
        S3["Block saving"]:::err
        S4["Save the question"]:::task
        S5["Notify supervisors"]:::task
        S6["Show history / confirmation"]:::task
    end

    A0 --> A1 --> A2 --> S1 --> S2
    S2 -->|"Yes"| S3 --> A3 --> A2
    S2 -->|"No"| S4 --> S5 --> S6 --> A4
```

### 8.3 Official answer lifecycle

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px

    subgraph SUP["Supervisor / Administrator"]
        B0(("Start")):::startEvent
        B1["Review the question / report"]:::task
        B2{"Existing answer?"}:::gate
        B3["Create an answer draft"]:::task
        B4["Update the answer"]:::task
        B5["Complete FR/AR, category, references"]:::task
        B6{"Business validation?"}:::gate
        B7["Publish the official answer"]:::task
        B8(("End")):::endEvent
    end

    subgraph SYS["System"]
        S1["Save the draft"]:::task
        S2["Index the published Q&A"]:::task
        S3["Notify relevant agents"]:::task
    end

    B0 --> B1 --> B2
    B2 -->|"No"| B3 --> S1 --> B5
    B2 -->|"Yes"| B4 --> B5
    B5 --> B6
    B6 -->|"No"| B3
    B6 -->|"Yes"| B7 --> S2 --> S3 --> B8
```

### 8.4 Q&A Assistant — grounded answer (chatbot)

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px
    classDef refusal fill:#fef2f2,stroke:#dc2626,stroke-width:1.5px

    subgraph U["User"]
        U0(("Question")):::startEvent
        U1["Enter the question"]:::task
        U2["Receive the streamed answer"]:::task
        U3(("End")):::endEvent
    end

    subgraph API["System / API"]
        S1["JWT auth + rate limit (20/min)"]:::task
        S2["Detect language / greeting"]:::task
        S3{"Smalltalk (hello/thanks)?"}:::gate
        S4["Courtesy response (SMALLTALK)"]:::task
        S5["Search published Q&As"]:::task
        S6{"Relevant Q&A?"}:::gate
        S7["Compose OFFICIAL_QA answer"]:::task
        S8["Hybrid search in approved documents"]:::task
        S9{"Relevant extracts?"}:::gate
        S10["Compose EXTRACTIVE / LLM answer"]:::task
        S11["Explicit NO_ANSWER refusal"]:::refusal
        S12["Add sources + SHA-256 audit"]:::task
        S13["Stream SSE (meta/delta/done)"]:::task
    end

    U0 --> U1 --> S1 --> S2 --> S3
    S3 -->|"Yes"| S4 --> S12
    S3 -->|"No"| S5 --> S6
    S6 -->|"Yes"| S7 --> S12
    S6 -->|"No"| S8 --> S9
    S9 -->|"Yes"| S10 --> S12
    S9 -->|"No"| S11 --> S12
    S12 --> S13 --> U2 --> U3
```

### 8.5 PDF document ingestion and approval

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px

    subgraph ADMIN["Administrator"]
        D0(("Start")):::startEvent
        D1["Import the PDF"]:::task
        D2["Monitor ingestion"]:::task
        D3{"Document compliant?"}:::gate
        D4["Approve"]:::task
        D5["Reject / fix"]:::task
        D6(("End")):::endEvent
    end

    subgraph SYS["Automated processing"]
        X1["Type/size/SHA-256 checks"]:::task
        X2["PDFBox extraction"]:::task
        X3{"Enough text?"}:::gate
        X4["Tesseract OCR fra+ara"]:::task
        X5["Cleaning + chunking"]:::task
        X6["bge-m3 embeddings (1024)"]:::task
        X7["pgvector storage + indexing"]:::task
        X8["Document exposed to RAG"]:::task
    end

    D0 --> D1 --> X1 --> X2 --> X3
    X3 -->|"No"| X4 --> X5
    X3 -->|"Yes"| X5
    X5 --> X6 --> X7 --> D2 --> D3
    D3 -->|"Yes"| D4 --> X8 --> D6
    D3 -->|"No"| D5 --> D1
```

### 8.6 Ranking, pipeline, and conversion to an official answer

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px

    subgraph SUP["Supervisor / Administrator"]
        P0(("Start")):::startEvent
        P1["Review the question ranking"]:::task
        P2["Group by theme / volume"]:::task
        P3{"Group ready to convert?"}:::gate
        P4["Convert to Q&A draft"]:::task
        P5["Complete and publish"]:::task
        P6(("End")):::endEvent
    end

    subgraph SYS["System"]
        S1["Compute volume / trends"]:::task
        S2["Update the pipeline"]:::task
        S3["Link source questions"]:::task
        S4["Publish and notify"]:::task
    end

    P0 --> P1 --> S1 --> P2 --> S2 --> P3
    P3 -->|"No"| P1
    P3 -->|"Yes"| P4 --> S3 --> P5 --> S4 --> P6
```

### 8.7 Quality monitoring and dashboard

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px

    subgraph SUP["Supervisor / Administrator"]
        Q0(("Start")):::startEvent
        Q1["Open the dashboard"]:::task
        Q2["Analyze volumes, coverage, gaps"]:::task
        Q3{"Anomaly / question to fix?"}:::gate
        Q4["Handle the question / answer"]:::task
        Q5(("End")):::endEvent
    end

    subgraph SYS["System"]
        S1["Aggregate statistics and indicators"]:::task
        S2["Flag unanswered questions / inconsistencies"]:::task
        S3["Update indicators"]:::task
    end

    Q0 --> Q1 --> S1 --> Q2 --> S2 --> Q3
    Q3 -->|"Yes"| Q4 --> S3 --> Q1
    Q3 -->|"No"| Q5
```

### 8.8 Notifications

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px

    subgraph SYS["System"]
        N0(("Business event")):::startEvent
        N1["Create the notification"]:::task
        N2["Target recipients (role/user)"]:::task
        N3["Store + expose unread counter"]:::task
    end

    subgraph U["User"]
        U1["Open the notification center"]:::task
        U2{"Action?"}:::gate
        U3["Mark one notification as read"]:::task
        U4["Mark all as read"]:::task
        U5["Open the related item"]:::task
        U6(("End")):::endEvent
    end

    N0 --> N1 --> N2 --> N3 --> U1 --> U2
    U2 -->|"Read"| U3 --> U6
    U2 -->|"Read all"| U4 --> U6
    U2 -->|"Open"| U5 --> U6
```

### 8.9 Administration and configuration (including chatbot)

```mermaid
flowchart LR
    classDef startEvent fill:#ffffff,stroke:#1f2937,stroke-width:2px
    classDef endEvent fill:#ecfdf5,stroke:#16a34a,stroke-width:2px
    classDef task fill:#f0fdfa,stroke:#0f766e,stroke-width:1px
    classDef gate fill:#fff7ed,stroke:#ea580c,stroke-width:1px

    subgraph ADM["Administrator"]
        A0(("Start")):::startEvent
        A1["Open administration"]:::task
        A2{"Action?"}:::gate
        A3["Manage users / roles"]:::task
        A4["Manage categories / reference data"]:::task
        A5["Manage PDF documents"]:::task
        A6["Configure chatbot (name, welcome, suggestions, behavior)"]:::task
        A7["Configure forms / DLP / thresholds"]:::task
        A8(("End")):::endEvent
    end

    subgraph SYS["System"]
        S1["Validate and persist configuration"]:::task
        S2["Apply on UI / API side"]:::task
        S3["Audit / enforce access control"]:::task
    end

    A0 --> A1 --> A2
    A2 -->|"Users"| A3 --> S1
    A2 -->|"Categories"| A4 --> S1
    A2 -->|"Documents"| A5 --> S1
    A2 -->|"Chatbot"| A6 --> S1
    A2 -->|"Settings"| A7 --> S1
    S1 --> S2 --> S3 --> A8
```

---

<a id="securite"></a>

## 9. Security and privacy

| Risk | Mitigation |
|---|---|
| Unauthorized access | JWT, refresh token, role and privilege control. |
| Token theft | Short access-token lifetime (15 minutes), HTTP-only cookies. |
| Assistant abuse | 20 requests per minute per user limit. |
| Personal-data leakage | DLP check at input, blocking rules, log review. |
| Hallucination | Official sources only, relevance thresholds, explicit refusal. |
| Unvalidated document | Mandatory approval before RAG exposure. |
| Secret leakage | Environment variables, no committed secrets. |
| Network interception | HTTPS in production, CORS restricted to allowed origins. |
| Traceability | SHA-256 audit fingerprint, no sensitive plain-text content. |

Additional principles:

- The front end is never treated as a security boundary.
- PDF documents are not stored in the database: they live in a dedicated directory, named by their SHA-256 fingerprint.
- Assistant answers include a warning inviting users to verify the official source.
- Audit logs contain neither the plain-text question nor personal data.

---

<a id="api"></a>

## 10. Back-end API

### 10.1 Authentication

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/v1/auth/register` | Registration. |
| `POST` | `/api/v1/auth/authenticate` | Sign-in and token issuance. |
| `POST` | `/api/v1/auth/refresh-token` | Token refresh. |
| `POST` | `/api/v1/auth/refresh-token-cookie` | Cookie-based refresh. |
| `GET` | `/api/v1/auth/info` | Session information. |
| `POST` | `/api/v1/auth/logout` | Sign-out. |

### 10.2 Business domains

| Domain | Base path | Main functions |
|---|---|---|
| Users | `/api/v1/admin/users` | List, create, update, password. |
| Categories | `/api/v1/admin/categories` | List, search, create, update, delete. |
| Questions | `/api/v1/questions` | Paginated search, create, update, statistics, coverage. |
| Official answers | `/api/v1/qa` | Search, view, create, update, statistics. |
| Reports | `/api/v1/reports` | List and create. |
| Notifications | `/api/v1/notifications` | Feed, mark as read, mark all as read. |
| Knowledge base | `/api/v1/admin/kb/documents` | Import, list, reindex, approve, chunks, delete. |
| Assistant | `/api/v1/chat` | `POST /answer`, `GET /search`. |

All endpoints are protected by JWT and subject to roles and privileges. Errors follow a consistent JSON format.

### 10.3 Interactive documentation and observability

| Endpoint | Access | Description |
|---|---|---|
| `/v3/api-docs` | public | OpenAPI 3.1 specification generated with springdoc 3 (36 documented paths). |
| `/swagger-ui.html` | public | Swagger UI console to explore and test the API. |
| `/actuator/health` | public | Overall status (`{"status":"UP"}`); liveness/readiness probes; used as Docker healthcheck and CI probe. |
| `/actuator/health` (ADMIN token) | `ADMIN` | Component details (database, disk space). |
| `/actuator/info` | `ADMIN` | Application and build metadata (`build-info`). |

Only `health` and `info` are exposed; other Actuator endpoints are hidden.

---

<a id="stack"></a>

## 11. Tech stack

### Front end

| Component | Technology |
|---|---|
| Framework | React 18 |
| Language | Strict TypeScript |
| Build | Vite |
| Styling | Tailwind CSS |
| Quality | ESLint, performance budgets |
| E2E tests | Playwright (Chromium, real stack) |
| Internationalization | FR/AR dictionary, RTL |

### Back end

| Component | Technology |
|---|---|
| Language | Java 17 |
| Framework | Spring Boot 4.0.1 |
| Security | Spring Security 7, JWT (jjwt) |
| Persistence | Spring Data JPA, Hibernate |
| Database | PostgreSQL, pgvector |
| Migrations | Flyway |
| PDF and OCR | Apache PDFBox, Tess4J / Tesseract |
| Embeddings | Ollama, `bge-m3` model |
| API documentation | SpringDoc OpenAPI 3.3.1 (Swagger UI, `/v3/api-docs`) |
| Observability | Spring Boot Actuator (`/actuator/health`, `/actuator/info`, liveness/readiness probes) |

---

<a id="structure"></a>

## 12. Repository structure

```text
.
├── README.md                     Reference documentation (EN)
├── README.fr.md                  Documentation de référence (FR)
├── LICENSE
├── docker-compose.yml            Full one-command stack (PostgreSQL, backend, frontend, seed, optional AI profile)
├── .env.example                  Environment variables (Docker)
├── .github/workflows/ci.yml      CI: backend, frontend, E2E & RAG
├── docs/
│   ├── demo.md                   Step-by-step guided demo (10 min, expected results)
│   ├── evaluation/               Reference RAG evaluation report (Markdown + JSON)
│   └── adr/                      Architecture decisions (ADR-0001 to ADR-0009)
├── scripts/rag-eval/             Python harness and 19-question labeled RAG dataset
├── chatbot-frontend/
│   ├── README.md / README.fr.md
│   ├── Dockerfile · nginx.conf   Production build + /api reverse proxy (SSE without buffering)
│   ├── playwright.config.ts
│   ├── e2e/                      Playwright E2E tests: auth, assistant, DLP, administration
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
    ├── Dockerfile                Multi-stage Maven build, Tesseract fra+ara, non-root user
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

## 13. Installation and startup

### 13.1 Quick start with Docker (full demo)

Prerequisite: Docker with the Compose plugin. No local Java, Node, PostgreSQL, or Tesseract installation required.

```bash
docker compose up -d --build
```

| Service | Role | Access |
|---|---|---|
| `frontend` | React build served by nginx, `/api` reverse proxy (SSE streaming without buffering) | `http://localhost:8080` |
| `backend` | Spring Boot 4 API (multi-stage image, Tesseract OCR `fra+ara`) | `http://localhost:8086` |
| `postgres` | PostgreSQL 17 + pgvector, persistent `pgdata` volume | `localhost:5433` (host) |
| `seed` | Loads demo accounts, questions, and Q&As (idempotent) | — |

- Imported PDFs are persisted in the `kbdata` volume (`/data/kb-documents`).
- Wait for initial seeding to complete (`docker compose logs -f seed`), then open `http://localhost:8080` with the demo accounts below.
- **Vector embeddings (optional)**: copy `.env.example` to `.env`, set `KB_EMBEDDING_ENABLED=true` and `OLLAMA_BASE_URL=http://ollama:11434`, then run `docker compose --profile ai up -d --build` (downloads `bge-m3`).
- Stop: `docker compose down` (add `-v` to remove volumes and start from a clean database).

### 13.2 Prerequisites

- Node.js 18 or higher (recommended: 20 or higher).
- npm.
- JDK 17 or higher.
- Maven 3.9 or higher, or the provided wrapper.
- PostgreSQL with the `vector` and `pg_trgm` extensions.
- Tesseract OCR with `fra` and `ara` data (for scanned documents).
- Ollama with the `bge-m3` embedding model (for indexing and vector search).

### 13.3 Database setup

```sql
CREATE DATABASE db_security;
\c db_security
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
```

Tables and indexes are created at startup by Hibernate and Flyway.

### 13.4 Back end

```powershell
cd ".\chatbot-backend"
$env:POSTGRES_PASSWORD="postgres"
mvn spring-boot:run
```

API: `http://localhost:8086`

### 13.5 Front end

```powershell
cd ".\chatbot-frontend"
npm install
npm run dev
```

App: `http://localhost:5173`

### 13.6 Demo accounts

| Role | Email | Password |
|---|---|---|
| Agent | `agent@demo.example` | `agent123` |
| Supervisor | `superviseur@demo.example` | `super123` |
| Administrator | `admin@demo.example` | `admin123` |

> These accounts are for development and demo environments only.

For a screen-by-screen walkthrough (questions to ask, expected results, automated proof), follow the [**guided demo**](docs/demo.md).

---

<a id="configuration"></a>

## 14. Configuration

### 14.1 Environment variables

| Variable | Description | Default |
|---|---|---|
| `POSTGRES_PASSWORD` | PostgreSQL password. | Required |
| `KB_STORAGE_DIR` | PDF storage directory. | `target/kb-documents` |
| `KB_TESSDATA_DIR` | Tesseract data directory. | `tessdata` |
| `KB_OCR_ENABLED` | Enables OCR. | `true` |
| `KB_OCR_LANGUAGES` | OCR languages. | `fra+ara` |
| `KB_EMBEDDING_ENABLED` | Enables embedding generation. | `true` |
| `OLLAMA_BASE_URL` | Ollama service URL. | `http://localhost:11434` |
| `OLLAMA_EMBEDDING_MODEL` | Embedding model. | `bge-m3` |
| `AI_CHAT_ENABLED` | Enables LLM answer generation. | `false` |
| `OLLAMA_CHAT_MODEL` | Generation model. | `llama3.2:1b` |
| `CORS_ALLOWED_ORIGINS` | Browser origins allowed by the backend (comma-separated). | `localhost:4200`, `localhost:5173`, `localhost:5174`, `localhost:4173`, `127.0.0.1:4173`, `localhost:8080`, `127.0.0.1:8080` |

### 14.2 Application settings

| Setting | Value | Description |
|---|---|---|
| `application.chat.qa-min-score` | `0.45` | Minimum Q&A score. |
| `application.chat.qa-min-coverage` | `0.50` | Minimum Q&A coverage. |
| `application.chat.vector-min-similarity` | `0.40` | Minimum chunk similarity. |
| `application.chat.chunk-min-coverage` | `0.34` | Minimum chunk coverage. |
| `application.chat.max-context-chunks` | `8` | Maximum context chunks. |
| `application.chat.rate-limit-max-requests` | `20` | Requests per minute per user. |
| `application.ai.chat.enabled` | `false` | Enable LLM generation. |
| `application.kb.max-pages-per-pdf` | `300` | PDF page limit. |
| `management.endpoints.web.exposure.include` | `health,info` | Exposed Actuator endpoints (others are hidden). |
| `management.endpoint.health.show-details` | `when_authorized` (role `ADMIN`) | Health component details reserved for administrators. |
| `application.security.cors.allowed-origins` | `localhost:4200`, `localhost:5173`, `localhost:5174`, `localhost:4173`, `127.0.0.1:4173`, `localhost:8080`, `127.0.0.1:8080` | Allowed CORS origins (the browser sends `Origin` even behind a reverse proxy). |

> The JWT key provided in the development configuration must be replaced in any shared or production environment.

---

<a id="verification"></a>

## 15. Verification and tests

### Front end

```powershell
cd ".\chatbot-frontend"
npm run verify
```

This command runs TypeScript checks, ESLint, the production build, and performance budget checks.

### Back end

```powershell
cd ".\chatbot-backend"
mvn test
```

The suite (49 tests) covers security, language detection, Q&A relevance, document chunking, anti-hallucination filtering, hybrid search, FR/AR smalltalk (`ChatServiceImplTest`), and the controlled exposure of Actuator and OpenAPI endpoints (`PlatformEndpointsTest`).

### E2E tests (Playwright)

E2E scenarios run against the real stack: production front-end build served by `vite preview` (proxy `/api`), Spring Boot API, and a seeded PostgreSQL database.

Prerequisites:

- backend running on `http://localhost:8086` (override with `E2E_API_URL` and `API_PROXY_TARGET`);
- database initialized, then demo accounts and Q&As loaded:

```powershell
psql -U postgres -d db_security -f .\chatbot-backend\src\main\resources\db\seed-test-users.sql
psql -U postgres -d db_security -f .\chatbot-backend\src\main\resources\db\seed-questions.sql
```

- Playwright browser installed:

```powershell
cd ".\chatbot-frontend"
npx playwright install chromium
npm run e2e
```

Playwright builds the front end, starts `vite preview` on `http://127.0.0.1:4173` if it is not already listening, then runs the 8 scenarios:

| File | Coverage |
|---|---|
| `e2e/auth.spec.ts` | Invalid-credential rejection, agent RBAC (no access to settings), sign-out. |
| `e2e/chatbot.spec.ts` | Official SSE-streamed answer with sources block hidden by default, `NO_ANSWER` refusal out of scope, Arabic question rendered RTL, DLP blocking before any network call. |
| `e2e/admin.spec.ts` | Configurable chatbot (enable sources block, persistence after reload, effect on assistant) and PDF documents console. |

Useful options: `npm run e2e:headed` (visible browser), `npm run e2e:report` (HTML report), `E2E_API_URL` / `API_PROXY_TARGET` / `E2E_PORT` (alternative targets). On failure, trace, screenshot, and video are kept in `test-results/`.

### RAG evaluation

The [`scripts/rag-eval/run.py`](scripts/rag-eval/run.py) harness (Python 3, standard library only) replays **19 labeled questions** against the real API (`POST /api/v1/chat/answer`) and checks, for each one, the answer mode, detected language, cited official Q&A, and the absence of any source for refusals:

- 10 `OFFICIAL_QA`: published Q&As in French and Arabic, including one rephrasing;
- 3 `SMALLTALK`: FR/AR greetings, including "سلام";
- 6 `NO_ANSWER`: 2 out-of-corpus questions and 4 draft-status Q&As (never exposed).

```bash
python3 scripts/rag-eval/run.py --base-url http://localhost:8086
```

The script produces a Markdown report (and JSON on request), with average/p95 latency and per-question detail. **Latest local run: 19/19 (100%), average latency ≈ 29 ms, p95 ≈ 40 ms** (embeddings disabled) — versioned report: [`docs/evaluation/rag-eval-report.md`](docs/evaluation/rag-eval-report.md). Dataset format and options: [`scripts/rag-eval/README.md`](scripts/rag-eval/README.md).

### Continuous integration

The [`.github/workflows/ci.yml`](.github/workflows/ci.yml) workflow runs three jobs on every push to `main` and on every pull request:

- **Backend**: PostgreSQL/pgvector service + `mvn test` (49 tests) and Surefire report artifacts;
- **Frontend**: `npm ci` + `npm run verify`;
- **E2E & RAG**: jar build, backend startup (`/actuator/health` probe), demo account/Q&A seed, **RAG evaluation** (report published as artifact and in the run summary, blocking gate at the end of the job), `npx playwright test` (8 scenarios), and Playwright report artifact.

---

<a id="documentation"></a>

## 16. Related documentation

| Document | Content |
|---|---|
| [`README.md`](README.md) | Project README (English). |
| [`README.fr.md`](README.fr.md) | README du projet (français). |
| [`chatbot-frontend/README.md`](chatbot-frontend/README.md) | Front-end documentation, screenshots, and scripts (English). |
| [`chatbot-frontend/README.fr.md`](chatbot-frontend/README.fr.md) | Front-end documentation (French). |
| [`chatbot-frontend/docs/README.md`](chatbot-frontend/docs/README.md) | Front-end documentation index (English). |
| [`chatbot-frontend/docs/README.fr.md`](chatbot-frontend/docs/README.fr.md) | Front-end documentation index (French). |
| [`chatbot-frontend/docs/notifications.md`](chatbot-frontend/docs/notifications.md) | Notification center specification (French). |
| [`chatbot-frontend/docs/roadmap.md`](chatbot-frontend/docs/roadmap.md) | Roadmap and progress status (French). |
| [`chatbot-frontend/docs/performance/README.md`](chatbot-frontend/docs/performance/README.md) | Performance method and tooling (French). |
| [`chatbot-frontend/docs/performance/budgets.md`](chatbot-frontend/docs/performance/budgets.md) | Size and Web Vitals budgets (French). |
| [`chatbot-backend/readme.md`](chatbot-backend/readme.md) | Back-end API documentation (English). |
| [`chatbot-backend/readme.fr.md`](chatbot-backend/readme.fr.md) | Back-end API documentation (French). |
| [`docs/demo.md`](docs/demo.md) | Step-by-step guided demo: accounts, agent/supervisor/admin walkthroughs, expected results, troubleshooting (French). |
| [`docs/releases/v1.0-demo.md`](docs/releases/v1.0-demo.md) | `v1.0-demo` release notes: scope, evidence, limits, startup (French). |
| [`docs/evaluation/rag-eval-report.md`](docs/evaluation/rag-eval-report.md) | Reference RAG evaluation report: 19 questions, 100%, latencies (French). |
| [`scripts/rag-eval/README.md`](scripts/rag-eval/README.md) | RAG evaluation harness: options, dataset format, pacing (English). |
| [`scripts/rag-eval/README.fr.md`](scripts/rag-eval/README.fr.md) | RAG evaluation harness (French). |
| [`docs/adr/README.md`](docs/adr/README.md) | Architecture decisions index (ADR-0001 to ADR-0009, English) — individual records are in French. |
| [`docs/adr/README.fr.md`](docs/adr/README.fr.md) | Index des décisions d'architecture (ADR-0001 à ADR-0009, français). |

> Documents without an English version are written in French.

---

<a id="limites"></a>

## 17. Limitations and roadmap

### Known limitations

- A real business document corpus still needs to be integrated and calibrated (OCR quality, relevance thresholds).
- Official Arabic answers need to be completed and validated.
- The personal-data policy and allowlist must be formalized with business stakeholders.
- The schema is currently maintained by Hibernate (`ddl-auto: update`); strict migration validation is planned.
- LLM answer generation is disabled by default; extractive mode remains the reference.
- The RAG evaluation (19 questions) targets the demo corpus and runs without vector embeddings in CI; the pgvector path is covered by back-end integration tests.

### Planned improvements

- Deployment industrialization (hosted deployment, backups, monitoring).
- Corpus enrichment and continuous threshold calibration.
- RAG evaluation dataset expansion (approved PDF documents, broader Arabic corpus, latency thresholds).
- Operations dashboards (Prometheus metrics, distributed tracing).
- Progressive extension of quality and document-coverage checks.

---

<a id="licence"></a>

## 18. License

This project is published under a **proprietary — All Rights Reserved** license (see [`LICENSE`](LICENSE)).

It is publicly visible for consultation and evaluation purposes (portfolio, recruitment review). Any use, copying, modification, distribution, or commercial exploitation without prior written permission is not allowed.

---

<div align="center">

**Agent & Service Desk Portal**

Monorepo reference documentation.

</div>