<div align="center">

<p>
  <a href="README.md"><img src="https://img.shields.io/badge/English-0F766E?style=for-the-badge" alt="English"></a>
  <a href="README.fr.md"><img src="https://img.shields.io/badge/Fran%C3%A7ais-94A3B8?style=for-the-badge" alt="Français"></a>
</p>

# Front End — Agent & Service Desk Portal

**React/TypeScript web interface for managing user questions, official answers, and source-grounded document assistance.**

`React 18 · TypeScript · Vite · Tailwind CSS · FR / AR (RTL)`

</div>

---

## Overview

This module is the **front end** of the *Agent & Service Desk Portal* monorepo. It provides an operational interface for agents, supervisors, and administrators:

- **Quick entry** of user questions, with client-side DLP checks and suggestions;
- **Q&A Assistant** (chatbot) grounded on published official Q&As and approved PDF documents, with streaming, no-source refusal, and smalltalk mode;
- **Official answers**: browse, search, detail, publish, and report;
- **Operations**: ranking, pipeline, dashboard, data quality;
- **Administration**: users, categories, PDF documents (knowledge base), forms, DLP, thresholds, shortcuts, and **chatbot configuration** (name, FR/AR welcome message, suggestions, behavior).

The interface is **bilingual (French/Arabic)** with live switching and full **RTL** layout.

> **Scope**: this folder contains the front end only. The Spring Boot API, PostgreSQL/pgvector, RAG, and BPMN flows are documented in the [root README](../README.md) and in [`../chatbot-backend/readme.md`](../chatbot-backend/readme.md).

---

## Contents

- [Preview](#preview)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Quick start](#quick-start)
- [Demo accounts](#demo-accounts)
- [Project structure](#project-structure)
- [Available scripts](#available-scripts)
- [E2E tests](#e2e-tests)
- [Documentation](#documentation)

---

## Preview

Screenshots taken with demo accounts, at 1440 × 900 resolution, using demo data with no personal information.

### Sign-in

![Sign-in screen](docs/screenshots/00-login.png)

### Welcome box (first screen only)

The welcome box is shown only the first time the quick-entry screen is opened, then disappears after it is closed or the screen changes.

**Agent**

![Welcome box — Agent](docs/screenshots/agent-quick-entry-onboarding.png)

**Supervisor**

![Welcome box — Supervisor](docs/screenshots/supervisor-quick-entry-onboarding.png)

**Administrator**

![Welcome box — Administrator](docs/screenshots/admin-quick-entry-onboarding.png)

### Agent

**Home / Quick entry**

![Agent — Home / Quick entry](docs/screenshots/agent-00-home.png)

**Q&A Assistant — empty conversation**

![Agent — Q&A Assistant (empty)](docs/screenshots/agent-chatbot-empty.png)

**Q&A Assistant — sourced answer (streaming)**

![Agent — Q&A Assistant (sourced answer)](docs/screenshots/agent-chatbot-answer.png)

**Q&A Assistant — refusal when no source exists**

![Agent — Q&A Assistant (off-topic, refusal)](docs/screenshots/agent-chatbot-no-answer.png)

**Official answers**

![Agent — Official answers](docs/screenshots/agent-official-answers.png)

**My entries**

![Agent — My entries](docs/screenshots/agent-my-entries.png)

**Shortcuts**

![Agent — Shortcuts](docs/screenshots/agent-shortcuts.png)

### Supervisor

**Home / Quick entry**

![Supervisor — Home / Quick entry](docs/screenshots/supervisor-00-home.png)

**Q&A Assistant**

![Supervisor — Q&A Assistant](docs/screenshots/supervisor-chatbot-answer.png)

**Official answers**

![Supervisor — Official answers](docs/screenshots/supervisor-official-answers.png)

**Official answer detail**

![Supervisor — Official answer detail](docs/screenshots/supervisor-official-answers-detail.png)

**My entries**

![Supervisor — My entries](docs/screenshots/supervisor-my-entries.png)

**Ranking**

![Supervisor — Ranking](docs/screenshots/supervisor-ranking.png)

**Ranking (detail)**

![Supervisor — Ranking (detail)](docs/screenshots/supervisor-ranking-detail.png)

**Pipeline**

![Supervisor — Pipeline](docs/screenshots/supervisor-pipeline.png)

**Dashboard**

![Supervisor — Dashboard](docs/screenshots/supervisor-dashboard.png)

**Data quality**

![Supervisor — Data quality](docs/screenshots/supervisor-data-quality.png)

**Shortcuts**

![Supervisor — Shortcuts](docs/screenshots/supervisor-shortcuts.png)

### Administrator

**Home / Quick entry**

![Administrator — Home / Quick entry](docs/screenshots/admin-00-home.png)

**Q&A Assistant**

![Administrator — Q&A Assistant](docs/screenshots/admin-chatbot-answer.png)

**Official answers**

![Administrator — Official answers](docs/screenshots/admin-official-answers.png)

**Official answer detail**

![Administrator — Official answer detail](docs/screenshots/admin-official-answers-detail.png)

**My entries**

![Administrator — My entries](docs/screenshots/admin-my-entries.png)

**Ranking**

![Administrator — Ranking](docs/screenshots/admin-ranking.png)

**Ranking (detail)**

![Administrator — Ranking (detail)](docs/screenshots/admin-ranking-detail.png)

**Pipeline**

![Administrator — Pipeline](docs/screenshots/admin-pipeline.png)

**Dashboard**

![Administrator — Dashboard](docs/screenshots/admin-dashboard.png)

**Data quality**

![Administrator — Data quality](docs/screenshots/admin-data-quality.png)

**Import**

![Administrator — Import](docs/screenshots/admin-import.png)

**Notifications**

![Administrator — Notifications](docs/screenshots/admin-notifications.png)

**Shortcuts**

![Administrator — Shortcuts](docs/screenshots/admin-shortcuts.png)

### Administration — Settings

**Forms**

![Administrator — Forms](docs/screenshots/admin-admin-tab-forms.png)

**Users**

![Administrator — Users](docs/screenshots/admin-admin-tab-users.png)

**Add a user**

![Administrator — Add a user](docs/screenshots/admin-users-add-dialog.png)

**Categories**

![Administrator — Categories](docs/screenshots/admin-admin-tab-categories.png)

**Chatbot (configurable)**

![Administrator — Chatbot configuration](docs/screenshots/admin-admin-tab-chatbot.png)

**PDF documents**

![Administrator — PDF documents](docs/screenshots/admin-admin-tab-documents.png)

**Statuses**

![Administrator — Statuses](docs/screenshots/admin-admin-tab-workflow.png)

**Privacy (DLP)**

![Administrator — Privacy (DLP)](docs/screenshots/admin-admin-tab-dlp.png)

**Thresholds**

![Administrator — Thresholds](docs/screenshots/admin-admin-tab-thresholds.png)

**Dashboard (settings)**

![Administrator — Dashboard (settings)](docs/screenshots/admin-admin-tab-dashboard.png)

**Shortcuts (settings)**

![Administrator — Shortcuts (settings)](docs/screenshots/admin-admin-tab-shortcuts.png)

**Import / Export**

![Administrator — Import / Export](docs/screenshots/admin-admin-tab-config.png)

---

## Features

| Area | Details |
|---|---|
| **Authentication** | Email/password sign-in, JWT session, token refresh, sign-out. |
| **Quick entry** | Structured form, categorization, client-side DLP checks, suggestions, entry history. |
| **Q&A Assistant (chatbot)** | Grounded answers (published Q&As + approved PDFs), citations, explicit refusal without a source, smalltalk (greetings), SSE streaming display, FR/AR. Admin-configurable: name, FR/AR welcome message, suggestions, trust badges, warning, sources block (hidden by default). |
| **Official answers** | Search, filters, detail, draft/published lifecycle, reporting. |
| **Ranking & pipeline** | Question grouping, trends, conversion into official answers. |
| **Dashboard & quality** | Activity/coverage indicators, detection of anomalies and questions to fix. |
| **Notifications** | Notification center, unread counter, mark as read / mark all as read. |
| **Administration** | Forms, users, categories, PDF documents (import, OCR, indexing, approval), DLP, thresholds, shortcuts, configuration (import/export), **chatbot settings**. |
| **Internationalization** | French/Arabic, live switching, full RTL layout. |
| **Accessibility & UI** | Consistent components, keyboard navigation, contrast, responsive (mobile/tablet/desktop). |

---

## Tech stack

| Component | Technology | Role |
|---|---|---|
| Framework | React 18 | User interface |
| Language | TypeScript (strict) | Static typing |
| Build | Vite | Development and bundling |
| Styling | Tailwind CSS + design tokens | Design system |
| Routing | Hash routing (`src/router.tsx`) | Navigation without server dependency |
| Data | Typed API client (`src/lib/api/`) | Authenticated REST calls |
| Quality | ESLint, `tsc --noEmit`, performance budgets | Verification and non-regression |

---

## Quick start

### Prerequisites

- Node.js 18+ (recommended: 20+)
- npm
- Back-end API available at `http://localhost:8086` (see [`../chatbot-backend/readme.md`](../chatbot-backend/readme.md))

### Install

```powershell
cd ".\chatbot-frontend"
npm install
```

### Run in development

```powershell
npm run dev
```

App: `http://localhost:5173` (proxy `/api` → `http://localhost:8086`).

### Production build

```powershell
npm run build
npm run preview
```

---

## Demo accounts

| Role | Email | Password | Scope |
|---|---|---|---|
| Agent | `agent@demo.example` | `agent123` | Entry, chatbot, official answers, my entries, shortcuts |
| Supervisor | `superviseur@demo.example` | `super123` | Agent scope + ranking, pipeline, dashboard, quality |
| Administrator | `admin@demo.example` | `admin123` | Full scope + administration and settings |

> Demo accounts only (local/demo environment).

---

## Project structure

```text
chatbot-frontend/
  docs/                  Documentation, screenshots, performance
  e2e/                   Playwright E2E tests (auth, assistant, administration)
  public/                Static assets
  scripts/               Checks (budgets, sizes, etc.)
  src/
    components/          Reusable UI components
    config/              Config schema, defaults, i18n, labels
    design/              Tokens and global styles
    features/            Business screens (chatbot, admin-settings, dashboard...)
    lib/                 API client, auth, utilities
    app/                 Application shell
    router.tsx           Routing
    main.tsx             Entry point
```

---

## Available scripts

| Command | Description |
|---|---|
| `npm run dev` | Vite development server |
| `npm run build` | Production build |
| `npm run preview` | Build preview |
| `npm run typecheck` | TypeScript check (`tsc --noEmit`) |
| `npm run lint` | ESLint |
| `npm run size:check` | Size budget check |
| `npm run verify` | Full chain: typecheck + lint + build + size:check |
| `npm run e2e` | Playwright E2E tests (real stack: backend + seeded DB required, see below) |
| `npm run e2e:headed` | E2E tests with a visible browser |
| `npm run e2e:report` | Opens the latest Playwright HTML report |

---

## E2E tests

The E2E tests (`e2e/`) verify the deployed application end to end with Playwright (Chromium): authentication and RBAC, Q&A assistant (official SSE streaming answer, `NO_ANSWER` refusal, Arabic RTL answer, DLP blocking), administration (configurable chatbot, sources block, PDF documents console).

Prerequisites:

- Spring Boot backend reachable at `http://localhost:8086` (override: `E2E_API_URL`, `API_PROXY_TARGET`);
- database initialized and seeded with `chatbot-backend/src/main/resources/db/seed-test-users.sql` and `seed-questions.sql`;
- browser installed: `npx playwright install chromium`.

```powershell
npm run e2e
```

Playwright builds the front end, starts `vite preview` on `http://127.0.0.1:4173` (proxy `/api` to the backend) if needed, then runs the 8 scenarios. Reports are generated in `playwright-report/` and failure artifacts in `test-results/` (ignored by Git).

## Documentation

- [Root README](../README.md) — overall architecture, database, RAG, BPMN, API.
- [Architecture decisions (ADR)](../docs/adr/README.md) — key decisions and rejected alternatives.
- [Back end](../chatbot-backend/readme.md) — Spring Boot API.
- [Front-end docs](docs/README.md) — documentation index.
- [Notifications](docs/notifications.md) — notification center specification.
- [Roadmap](docs/roadmap.md) — plan and progress.
- [Performance](docs/performance/README.md) — method, budgets, baseline, journal.