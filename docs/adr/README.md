<p align="right">
  <a href="README.md"><img src="https://img.shields.io/badge/English-0F766E?style=for-the-badge" alt="English"></a>
  <a href="README.fr.md"><img src="https://img.shields.io/badge/Fran%C3%A7ais-94A3B8?style=for-the-badge" alt="Français"></a>
</p>

# Architecture Decision Records (ADR)

This folder records the key architecture decisions of **Agent & Service Desk Portal**: context, chosen decision, consequences, and rejected alternatives. Each decision is dated and numbered; a later decision may supersede it (status “Superseded by ADR-XXXX”). Individual records below are written in French.

## Index

| No. | Decision | Status | Date |
|---|---|---|---|
| [ADR-0001](0001-reponse-sourcee-rag-extractif.md) | Strictly grounded answers and extractive RAG by default | Accepted | 2026-12-27 |
| [ADR-0002](0002-recherche-hybride-pgvector.md) | Hybrid search: Q&A first, then pgvector + full text | Accepted | 2026-12-27 |
| [ADR-0003](0003-streaming-sse.md) | SSE streaming for the assistant | Accepted | 2026-12-27 |
| [ADR-0004](0004-securite-rbac-dlp-audit.md) | Secure by default: RBAC, DLP at input, PII-free audit, rate limiting | Accepted | 2026-12-27 |
| [ADR-0005](0005-approbation-documents-rag.md) | Human approval of PDFs before RAG exposure | Accepted | 2026-12-27 |
| [ADR-0006](0006-licence-proprietaire.md) | Proprietary “All Rights Reserved” license | Accepted | 2026-12-27 |
| [ADR-0007](0007-tests-e2e-playwright-ci.md) | Playwright E2E tests on the real stack, root CI, and Docker Compose | Accepted | 2026-12-27 |
| [ADR-0008](0008-observabilite-actuator-openapi.md) | Actuator observability and OpenAPI 3 with springdoc 3 | Accepted | 2026-12-27 |
| [ADR-0009](0009-evaluation-rag-non-regression.md) | Labeled RAG evaluation and CI non-regression gate | Accepted | 2026-12-27 |

## Format

Each record follows the same structure:

1. **Context** — the problem and constraints.
2. **Decision** — what was chosen.
3. **Consequences** — positive effects, costs, and watch points.
4. **Rejected alternatives** — options considered and why they were not chosen.

## Statuses

- **Accepted**: active decision, implemented in code.
- **Superseded by ADR-XXXX**: kept for history.
- **Proposed**: pending decision.