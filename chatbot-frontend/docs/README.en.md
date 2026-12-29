<p align="right">
  <a href="README.md"><img src="https://img.shields.io/badge/Lire%20en-Fran%C3%A7ais-0F766E?style=for-the-badge" alt="Lire en français"></a>
</p>

# Front-End Documentation — Portail Agent & Guichet

This section contains the technical and functional documentation for the front-end module (`chatbot-frontend/`).

> For the overall architecture, the PostgreSQL/pgvector database, RAG, and end-to-end BPMN flows, see the [root README](../../README.en.md).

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

Screenshots are available in [`screenshots/`](screenshots/) and are included in the [front-end README](../README.en.md) and the [root README](../../README.en.md).

## Documentation conventions

- **No personal data** in documentation, screenshots, or examples.
- Screenshots are taken with demo accounts.
- Documents are maintained in French by default (product content is bilingual FR/AR); English READMEs are provided for international readers.
- Any functional change must update the relevant README and, when useful, the corresponding BPMN in the root README.