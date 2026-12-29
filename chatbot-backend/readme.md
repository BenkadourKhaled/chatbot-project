<p align="right">
  <a href="readme.md"><img src="https://img.shields.io/badge/English-0F766E?style=for-the-badge" alt="English"></a>
  <a href="readme.fr.md"><img src="https://img.shields.io/badge/Fran%C3%A7ais-94A3B8?style=for-the-badge" alt="Français"></a>
</p>

# Back-End API — Agent & Service Desk Portal

Spring Boot REST API that powers authentication, user/reference management, and the portal's business services: user questions, official answers, notifications, the document knowledge base (PDF), and the source-grounded answer assistant.

> Overview, architecture, PostgreSQL/pgvector database, RAG, and BPMN: see the [root README](../README.md).

---

## Module role

The back end is the system's source of truth. It:

- authenticates users and enforces authorizations (JWT, roles/privileges);
- exposes the business APIs consumed by the React front end;
- persists data in PostgreSQL;
- ingests and indexes PDF documents (extraction/OCR, chunking, embeddings);
- answers assistant questions only from official sources (published Q&As, approved documents), with an explicit refusal when no source is available.

---

## Features

| Area | Description |
|---|---|
| **Authentication** | Sign-in, JWT issuance/refresh (refresh token), sign-out, HTTP-only cookies. |
| **Authorization** | Role/privilege-based access control applied to endpoints. |
| **Users** | User and role/privilege administration. |
| **Questions** | User question capture and tracking. |
| **Official answers** | Validated Q&A repository (draft/published). |
| **Notifications** | API for reading and tracking user notifications. |
| **Knowledge base** | PDF import, extraction/OCR, chunking, embeddings, approval, reindexing. |
| **Q&A assistant** | Grounded answer (official Q&A or approved document extract), explicit refusal without a source, audit, rate limiting. |
| **Observability** | Spring Boot Actuator: public health (Docker/CI probe) and admin-only info. |

---

## Technical stack

| Component | Technology | Role |
|---|---|---|
| Language / framework | Java 17, Spring Boot 4 | REST API and business services |
| Security | Spring Security, JWT | Authentication and authorization |
| Data access | Spring Data JPA / Hibernate | ORM and persistence |
| Database | PostgreSQL + `pgvector` / `pg_trgm` | Relational storage, vectors, full-text search |
| Migrations | Flyway | Schema versioning |
| PDF / OCR | Apache PDFBox, Tess4J / Tesseract (`fra+ara`) | Text extraction and OCR |
| Embeddings | Ollama (`bge-m3` by default) | Vector generation (optional) |
| API docs | SpringDoc OpenAPI 3.3.1 (Swagger UI, `/v3/api-docs`) | Interactive API documentation (compatible with Spring Boot 4) |
| Observability | Spring Boot Actuator | Public health, liveness/readiness probes, admin-only info |
| Build | Maven | Compilation, tests, packaging |

---

## Prerequisites

- JDK 17+
- Maven 3.9+ (or the provided wrapper)
- PostgreSQL with the `vector` and `pg_trgm` extensions
- Tesseract OCR with `fra` and `ara` data
- (Optional) Ollama to generate embeddings

---

## Configuration

Main configuration: `src/main/resources/application.yml`.

| Variable | Default | Description |
|---|---|---|
| `POSTGRES_PASSWORD` | — | PostgreSQL password (required) |
| `JWT_SECRET_KEY` | dev value | JWT secret key (replace outside local dev) |
| `KB_STORAGE_DIR` | `target/kb-documents` | PDF storage directory |
| `KB_TESSDATA_DIR` | `tessdata` | Tesseract data directory |
| `KB_OCR_ENABLED` | `true` | Enables OCR |
| `KB_EMBEDDING_ENABLED` | `true` | Enables embeddings (Ollama) |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama URL |
| `OLLAMA_EMBEDDING_MODEL` | `bge-m3` | Embedding model |
| `AI_CHAT_ENABLED` | `false` | Enables LLM reformulation (`LLM` mode, optional) |
| `OLLAMA_CHAT_MODEL` | `llama3.2:1b` | Ollama chat model when `AI_CHAT_ENABLED=true` |
| `CORS_ALLOWED_ORIGINS` | see `application.yml` | Allowed browser origins (comma-separated) |

> Do not commit any secret. The default JWT key is for local development only.

---

## Run locally

From `chatbot-backend/`:

```powershell
$env:POSTGRES_PASSWORD="postgres"
mvn spring-boot:run
```

Or with the wrapper:

```powershell
$env:POSTGRES_PASSWORD="postgres"
.\mvnw.cmd spring-boot:run
```

API available at: `http://localhost:8086`.

---

## API documentation

OpenAPI configuration is defined in `config/OpenAPIConfiguration.java` (springdoc-openapi 3.3.1, compatible with Spring Framework 7 / Spring Boot 4). Once the API is running:

- Swagger UI: `http://localhost:8086/swagger-ui.html`
- OpenAPI 3.1 specification: `http://localhost:8086/v3/api-docs`

---

## Observability

| Endpoint | Access | Content |
|---|---|---|
| `GET /actuator/health` | public | Overall status (`{"status":"UP"}`); used by the Docker healthcheck and CI. |
| `GET /actuator/health/liveness` · `/readiness` | public | Liveness and readiness probes. |
| `GET /actuator/health` (with `ADMIN` token) | `ADMIN` | Component details (database, disk space). |
| `GET /actuator/info` | `ADMIN` | Application and build metadata (`build-info`). |

Only `health` and `info` are exposed (`management.endpoints.web.exposure.include`). `CHAT_AUDIT` logs remain PII-free (user identifier, SHA-256 question fingerprint, mode, latency).

---

## Main endpoints

| Area | Base path | Examples |
|---|---|---|
| Auth | `/api/v1/auth` | `/authenticate`, `/refresh-token`, `/logout` |
| Chat / RAG | `/api/v1/chat` | `POST /answer` (sourced answer) |
| Official Q&As | `/api/v1/qa` | search, publication, CRUD |
| Questions | `/api/v1/questions` | capture, tracking, statistics |
| Knowledge base (admin) | `/api/v1/admin/kb` | PDF import, list, approval, reindexing, deletion |
| Admin | `/api/v1/admin/*` | users, categories, reference data |

The full, up-to-date list is available through Swagger UI.

---

## Project structure

```text
chatbot-backend/
  pom.xml
  readme.md
  readme.fr.md
  src/
    main/
      java/dz/benkadourkhaled/security/
        config/        Security, OpenAPI, beans
        controller/    REST endpoints
        entities/      JPA entities
        exception/     Business exceptions
        handlers/      API error handling
        payload/       Request/response DTOs
        repository/    Data access (JPA)
        service/       Business interfaces and implementations
        validation/    Validators
      resources/
        application.yml
        db/migration/  Flyway migrations
    test/
      java/dz/benkadourkhaled/security/
        ...            Unit and integration tests
```

---

## Tests

```bash
mvn test
```

The suite (49 tests) covers security, language detection, Q&A relevance, document chunking, anti-hallucination filtering, hybrid search, French/Arabic smalltalk (`ChatServiceImplTest`), and the controlled exposure of Actuator and the OpenAPI specification (`PlatformEndpointsTest`).

For end-to-end functional non-regression (answer mode, language, cited Q&A, refusals), see the RAG evaluation harness: [`scripts/rag-eval/run.py`](../scripts/rag-eval/run.py) and its [README](../scripts/rag-eval/README.md).

---

## Security

- Do not commit secrets (passwords, JWT keys, tokens).
- Change the JWT key (`application.security.jwt.secret-key`) for any shared/production environment.
- Chat audit logs contain no PII (user identifier + question hash).
- PDF documents must only be exposed to the chatbot after validation/approval.
- Assistant responses are limited to official sources; when no reliable source is found, the API returns an explicit refusal.