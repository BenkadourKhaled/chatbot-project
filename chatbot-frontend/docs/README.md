<p align="right">
  <a href="README.md"><img src="https://img.shields.io/badge/English-0F766E?style=for-the-badge" alt="English"></a>
  <a href="README.fr.md"><img src="https://img.shields.io/badge/Fran%C3%A7ais-94A3B8?style=for-the-badge" alt="Français"></a>
</p>

# Front-End Documentation — Agent & Service Desk Portal

This section contains the technical and functional documentation for the front-end module (`chatbot-frontend/`).

> For the overall architecture, the PostgreSQL/pgvector database, RAG, and end-to-end BPMN flows, see the [root README](../../README.md).

## Contents

| Document | Description |
|---|---|
| [Notifications](notifications.md) | Notification center specification: events, API contract, data model, and UI behavior. |
| [Roadmap](roadmap.md) | Delivery plan, phases, decisions, and progress status. |
| [Performance — Guide](performance/README.md) | Measurement method, performance rules, and tooling. |
| [Performance — Budgets](performance/budgets.md) | Size, API payload, and Web Vitals budgets. |
| [Performance — Baseline](performance/baseline.md) | Reference measurements. |
| [Performance — Journal](performance/journal.md) | History of optimizations and measured changes. |

## Interface screenshots

Screenshots are available in [`screenshots/`](screenshots/) and are included in the [front-end README](../README.md) and the [root README](../../README.md).

## Documentation conventions

- **No personal data** in documentation, screenshots, or examples.
- Screenshots are taken with demo accounts.
- Main READMEs are available in English (default) and French; other documents are maintained in French (product content is bilingual FR/AR).
- Any functional change must update the relevant README and, when useful, the corresponding BPMN in the root README.