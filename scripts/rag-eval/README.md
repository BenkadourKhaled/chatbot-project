<p align="right">
  <a href="README.md"><img src="https://img.shields.io/badge/English-0F766E?style=for-the-badge" alt="English"></a>
  <a href="README.fr.md"><img src="https://img.shields.io/badge/Fran%C3%A7ais-94A3B8?style=for-the-badge" alt="Français"></a>
</p>

# RAG Evaluation

Non-regression harness for the answer engine: it replays a labeled question set against the real API (`POST /api/v1/chat/answer`) and checks, for each case:

- the **answer mode** (`OFFICIAL_QA`, `NO_ANSWER`, `SMALLTALK`…);
- the **detected language** (FR/AR);
- the **cited official Q&A** when a specific source is expected;
- the **absence of sources** for refusals (`NO_ANSWER`) and greetings (`SMALLTALK`).

The dataset covers published Q&As (FR and AR), one rephrasing, FR/AR greetings, out-of-corpus questions, and draft-status Q&As that must never be exposed.

## Prerequisites

- Spring Boot API running (default `http://localhost:8086`);
- database initialized and seeded with `chatbot-backend/src/main/resources/db/seed-test-users.sql` and `seed-questions.sql`;
- Python 3.9+ (standard library only, no dependency to install).

## Run

```bash
python3 scripts/rag-eval/run.py
```

Useful options:

| Option | Default | Purpose |
|---|---|---|
| `--base-url` | `http://localhost:8086` | API URL |
| `--email` / `--password` | `agent2@demo.example` / `agent123` | Demo account used (separate from the `agent@demo.example` account used by E2E tests, since the 20 questions/minute limit is per user) |
| `--dataset` | `scripts/rag-eval/dataset.jsonl` | Question dataset |
| `--report` | `rag-eval-report.md` | Generated Markdown report |
| `--json` | — | Optional JSON report |
| `--min-accuracy` | `1.0` | Required pass rate (exit code 1 below it) |
| `--max-per-window` / `--window-seconds` | `20` / `61` | Maximum pacing (backend limit: 20 questions/minute/user) |

The script automatically spaces calls when the dataset exceeds 20 questions. In CI (`e2e` job), it runs after backend startup and seeding, before Playwright tests, and the report is published in the run summary and as an artifact.

The latest local report is versioned in [`docs/evaluation/rag-eval-report.md`](../../docs/evaluation/rag-eval-report.md).

## Dataset format (`dataset.jsonl`)

One question per line:

```json
{
  "id": "facture-duplicata",
  "question": "Comment obtenir un duplicata de ma facture ?",
  "lang": "fr",
  "expectMode": "OFFICIAL_QA",
  "expectLang": "fr",
  "expectQaIds": ["f146b0d5-7039-4baa-bdf8-38d23a89ffa4"],
  "tags": ["published q&a", "billing"]
}
```

| Field | Required | Description |
|---|---|---|
| `id` | yes | Unique case identifier |
| `question` | yes | Question sent to the API |
| `lang` | no | Requested language (`fr`, `ar`, `auto`) |
| `expectMode` | yes | Expected answer mode |
| `expectLang` | no | Expected detected language |
| `expectQaIds` | no | Accepted official Q&A IDs (at least one must be cited) |
| `tags` | no | Free-form tags for the report |

## Report

The Markdown report contains the summary (pass rate, average/p95 latency, pass rate by expected mode), per-question detail, and the list of observed mismatches. Latencies are measured client-side (full HTTP request).