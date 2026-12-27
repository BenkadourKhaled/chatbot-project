#!/usr/bin/env python3
"""Harnais d'évaluation du RAG — Portail Agent & Guichet.

Rejoue un jeu de questions étiquetées contre l'API réelle
(`POST /api/v1/chat/answer`) et compare le mode de réponse, la langue
détectée et la Q/R officielle citée aux attentes du dataset.

Bibliothèque standard uniquement (aucune dépendance à installer).

Exemple :
    python3 scripts/rag-eval/run.py
    python3 scripts/rag-eval/run.py --base-url http://localhost:8086 \
        --report rag-eval-report.md --json rag-eval-report.json

Code de sortie : 0 si le taux de réussite atteint `--min-accuracy`
(1.0 par défaut), 1 sinon.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.request
from collections import Counter, deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

SCRIPT_DIR = Path(__file__).resolve().parent
DEFAULT_DATASET = SCRIPT_DIR / "dataset.jsonl"
ALLOWED_MODES = {"OFFICIAL_QA", "EXTRACTIVE", "LLM", "NO_ANSWER", "SMALLTALK"}
# Limite backend : 20 questions / minute / utilisateur (ChatRateLimiter).
DEFAULT_MAX_PER_WINDOW = 20
DEFAULT_WINDOW_SECONDS = 61.0


class EvalError(RuntimeError):
    """Erreur bloquante (API injoignable, authentification refusée, dataset invalide)."""


class Pacer:
    """Espace les appels pour rester sous la limite de débit du backend."""

    def __init__(self, max_requests: int, window_seconds: float) -> None:
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.sent: deque[float] = deque()

    def wait(self) -> None:
        while self.sent and time.monotonic() - self.sent[0] > self.window_seconds:
            self.sent.popleft()
        if len(self.sent) >= self.max_requests:
            sleep_for = self.window_seconds - (time.monotonic() - self.sent[0])
            if sleep_for > 0:
                print(f"  … pause {sleep_for:.0f} s (limite de {self.max_requests} questions/minute)")
                time.sleep(sleep_for)
            while self.sent and time.monotonic() - self.sent[0] > self.window_seconds:
                self.sent.popleft()
        self.sent.append(time.monotonic())


def call_json(
    url: str,
    payload: dict[str, Any] | None = None,
    token: str | None = None,
    timeout: float = 30.0,
) -> dict[str, Any]:
    data = None if payload is None else json.dumps(payload, ensure_ascii=False).encode("utf-8")
    headers = {"Accept": "application/json"}
    if payload is not None:
        headers["Content-Type"] = "application/json"
    if token:
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(url, data=data, headers=headers, method="POST" if payload is not None else "GET")
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            raw = response.read().decode("utf-8")
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as error:
        body = error.read().decode("utf-8", errors="replace")[:300]
        raise EvalError(f"{request.get_method()} {url} → HTTP {error.code} : {body}") from error
    except urllib.error.URLError as error:
        raise EvalError(f"API injoignable sur {url} ({error.reason})") from error
    except json.JSONDecodeError as error:
        raise EvalError(f"Réponse non JSON de {url} : {error}") from error


def login(base_url: str, email: str, password: str, timeout: float) -> str:
    data = call_json(
        f"{base_url}/api/v1/auth/authenticate",
        {"email": email, "password": password},
        timeout=timeout,
    )
    token = data.get("access_token") or data.get("token")
    if not token:
        raise EvalError("Authentification réussie mais aucun jeton d'accès dans la réponse.")
    return str(token)


def load_dataset(path: Path) -> list[dict[str, Any]]:
    cases: list[dict[str, Any]] = []
    seen: set[str] = set()
    for number, raw_line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1):
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        try:
            case = json.loads(line)
        except json.JSONDecodeError as error:
            raise EvalError(f"{path.name}:{number} — JSON invalide ({error})") from error
        missing = [key for key in ("id", "question", "expectMode") if not case.get(key)]
        if missing:
            raise EvalError(f"{path.name}:{number} — champs manquants : {', '.join(missing)}")
        if case["expectMode"] not in ALLOWED_MODES:
            raise EvalError(f"{path.name}:{number} — mode attendu inconnu : {case['expectMode']}")
        if case["id"] in seen:
            raise EvalError(f"{path.name}:{number} — identifiant dupliqué : {case['id']}")
        seen.add(case["id"])
        cases.append(case)
    if not cases:
        raise EvalError(f"Dataset vide : {path}")
    return cases


def evaluate_case(
    base_url: str,
    token: str,
    case: dict[str, Any],
    pacer: Pacer,
    timeout: float,
) -> dict[str, Any]:
    payload: dict[str, Any] = {"question": case["question"]}
    if case.get("lang"):
        payload["lang"] = case["lang"]

    pacer.wait()
    started = time.perf_counter()
    response = call_json(f"{base_url}/api/v1/chat/answer", payload, token=token, timeout=timeout)
    latency_ms = round((time.perf_counter() - started) * 1000, 1)

    got_mode = str(response.get("answerMode", ""))
    got_lang = str(response.get("detectedLang", ""))
    answer = str(response.get("answer", ""))
    sources = response.get("sources") or []
    official = response.get("officialAnswers") or []
    qa_ids = [str(item.get("qaId")) for item in official if item.get("qaId")]

    failures: list[str] = []
    expect_mode = str(case["expectMode"])
    if got_mode != expect_mode:
        failures.append(f"mode attendu {expect_mode}, obtenu {got_mode or '∅'}")
    expect_lang = case.get("expectLang")
    if expect_lang and got_lang != expect_lang:
        failures.append(f"langue attendue {expect_lang}, obtenue {got_lang or '∅'}")
    if not answer.strip():
        failures.append("réponse vide")
    expect_qa_ids = case.get("expectQaIds") or []
    if expect_qa_ids:
        if not qa_ids:
            failures.append("aucune Q/R officielle citée")
        elif not any(qa_id in expect_qa_ids for qa_id in qa_ids):
            failures.append(f"Q/R citée {qa_ids[0]} hors attente {expect_qa_ids}")
        if not sources:
            failures.append("aucune source retournée")
    if expect_mode in ("NO_ANSWER", "SMALLTALK"):
        if sources:
            failures.append(f"{len(sources)} source(s) retournée(s) alors qu'aucune n'est attendue")
        if official:
            failures.append("réponse officielle retournée alors qu'aucune n'est attendue")

    return {
        "id": case["id"],
        "question": case["question"],
        "tags": case.get("tags", []),
        "expectedMode": expect_mode,
        "gotMode": got_mode,
        "expectedLang": expect_lang or "",
        "gotLang": got_lang,
        "expectedQaIds": expect_qa_ids,
        "qaIds": qa_ids,
        "sources": len(sources),
        "latencyMs": latency_ms,
        "answerPreview": answer[:160],
        "ok": not failures,
        "failures": failures,
    }


def percentile(values: list[float], ratio: float) -> float:
    if not values:
        return 0.0
    ordered = sorted(values)
    index = min(len(ordered) - 1, max(0, int(round(ratio * (len(ordered) - 1)))))
    return ordered[index]


def build_summary(results: list[dict[str, Any]]) -> dict[str, Any]:
    total = len(results)
    passed = sum(1 for item in results if item["ok"])
    latencies = [float(item["latencyMs"]) for item in results]
    by_mode: dict[str, dict[str, Any]] = {}
    for mode in sorted({item["expectedMode"] for item in results}):
        items = [item for item in results if item["expectedMode"] == mode]
        ok = sum(1 for item in items if item["ok"])
        by_mode[mode] = {"total": len(items), "passed": ok}
    return {
        "total": total,
        "passed": passed,
        "failed": total - passed,
        "accuracy": round(passed / total, 4) if total else 0.0,
        "latencyMs": {
            "avg": round(sum(latencies) / len(latencies), 1) if latencies else 0.0,
            "p95": round(percentile(latencies, 0.95), 1),
            "max": round(max(latencies), 1) if latencies else 0.0,
        },
        "byExpectedMode": by_mode,
        "byTag": dict(Counter(tag for item in results for tag in item["tags"])),
    }


def render_markdown(meta: dict[str, Any], summary: dict[str, Any], results: list[dict[str, Any]]) -> str:
    lines: list[str] = []
    lines.append("# Évaluation RAG — rapport")
    lines.append("")
    lines.append(f"- **Date** : {meta['generatedAt']}")
    lines.append(f"- **API** : `{meta['baseUrl']}`")
    lines.append(f"- **Jeu de données** : `{meta['dataset']}` ({summary['total']} questions)")
    lines.append(f"- **Compte d'évaluation** : `{meta['email']}`")
    lines.append("")
    lines.append("## Synthèse")
    lines.append("")
    lines.append("| Indicateur | Valeur |")
    lines.append("|---|---|")
    lines.append(f"| Questions évaluées | {summary['total']} |")
    lines.append(f"| Réussies | {summary['passed']} |")
    lines.append(f"| Échecs | {summary['failed']} |")
    lines.append(f"| Taux de réussite | **{summary['accuracy'] * 100:.1f} %** |")
    lines.append(f"| Latence moyenne | {summary['latencyMs']['avg']:.1f} ms |")
    lines.append(f"| Latence p95 | {summary['latencyMs']['p95']:.1f} ms |")
    lines.append("")
    lines.append("### Par mode attendu")
    lines.append("")
    lines.append("| Mode attendu | Cas | Réussis | Taux |")
    lines.append("|---|---:|---:|---:|")
    for mode, stats in summary["byExpectedMode"].items():
        rate = stats["passed"] / stats["total"] * 100 if stats["total"] else 0.0
        lines.append(f"| `{mode}` | {stats['total']} | {stats['passed']} | {rate:.0f} % |")
    lines.append("")
    lines.append("## Détail des questions")
    lines.append("")
    lines.append("| # | Identifiant | Mode attendu | Mode obtenu | Langue | Sources | Latence | Résultat |")
    lines.append("|---:|---|---|---|---|---:|---:|---|")
    for index, item in enumerate(results, start=1):
        verdict = "✅ OK" if item["ok"] else "❌ ÉCHEC"
        lines.append(
            f"| {index} | `{item['id']}` | `{item['expectedMode']}` | `{item['gotMode'] or '∅'}` "
            f"| `{item['gotLang'] or '∅'}` | {item['sources']} | {item['latencyMs']:.0f} ms | {verdict} |"
        )
    lines.append("")
    failures = [item for item in results if not item["ok"]]
    if failures:
        lines.append("## Échecs")
        lines.append("")
        for item in failures:
            lines.append(f"### `{item['id']}`")
            lines.append("")
            lines.append(f"- **Question** : {item['question']}")
            lines.append(f"- **Attendu** : `{item['expectedMode']}` / langue `{item['expectedLang']}`")
            lines.append(f"- **Obtenu** : `{item['gotMode']}` / langue `{item['gotLang']}`")
            for failure in item["failures"]:
                lines.append(f"- **Écart** : {failure}")
            lines.append(f"- **Extrait de réponse** : {item['answerPreview']}")
            lines.append("")
    else:
        lines.append("Aucun écart détecté sur ce jeu de questions.")
        lines.append("")
    return "\n".join(lines)


def parse_args(argv: list[str]) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Évaluation du RAG (modes, langue, Q/R citée).")
    parser.add_argument("--base-url", default="http://localhost:8086", help="URL de l'API (défaut : http://localhost:8086)")
    # Compte dédié : `agent@demo.example` est réservé aux tests E2E, et la limite
    # de débit (20 questions/minute/utilisateur) est comptée par utilisateur.
    parser.add_argument("--email", default="agent2@demo.example", help="Compte de démonstration (défaut : agent2@demo.example)")
    parser.add_argument("--password", default="agent123", help="Mot de passe du compte (défaut : agent123)")
    parser.add_argument("--dataset", type=Path, default=DEFAULT_DATASET, help="Jeu de questions JSONL")
    parser.add_argument("--report", type=Path, default=Path("rag-eval-report.md"), help="Rapport Markdown à écrire")
    parser.add_argument("--json", type=Path, default=None, help="Rapport JSON optionnel")
    parser.add_argument("--min-accuracy", type=float, default=1.0, help="Seuil de réussite exigé (défaut : 1.0)")
    parser.add_argument("--timeout", type=float, default=30.0, help="Délai réseau par requête en secondes")
    parser.add_argument("--max-per-window", type=int, default=DEFAULT_MAX_PER_WINDOW, help="Cadence max par fenêtre")
    parser.add_argument("--window-seconds", type=float, default=DEFAULT_WINDOW_SECONDS, help="Durée de la fenêtre de cadence")
    return parser.parse_args(argv)


def main(argv: list[str]) -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")  # type: ignore[attr-defined]
    except Exception:  # noqa: BLE001 — console sans reconfiguration possible
        pass

    args = parse_args(argv)
    base_url = args.base_url.rstrip("/")
    try:
        dataset = args.dataset
        if not dataset.is_absolute() and not dataset.exists():
            dataset = SCRIPT_DIR / dataset
        cases = load_dataset(dataset)
        token = login(base_url, args.email, args.password, args.timeout)
        pacer = Pacer(args.max_per_window, args.window_seconds)
        results: list[dict[str, Any]] = []
        print(f"Évaluation RAG : {len(cases)} questions contre {base_url}")
        for case in cases:
            result = evaluate_case(base_url, token, case, pacer, args.timeout)
            results.append(result)
            status = "OK " if result["ok"] else "KO "
            print(f"[{status}] {result['id']:<26} {result['gotMode']:<12} {result['latencyMs']:>7.0f} ms")
            for failure in result["failures"]:
                print(f"       ↳ {failure}")
    except EvalError as error:
        print(f"ERREUR : {error}", file=sys.stderr)
        return 2

    summary = build_summary(results)
    meta = {
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "baseUrl": base_url,
        "dataset": dataset.name,
        "email": args.email,
    }
    report = render_markdown(meta, summary, results)
    args.report.parent.mkdir(parents=True, exist_ok=True)
    args.report.write_text(report, encoding="utf-8")
    if args.json is not None:
        args.json.parent.mkdir(parents=True, exist_ok=True)
        args.json.write_text(
            json.dumps({"meta": meta, "summary": summary, "cases": results}, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )
    print(
        f"Résultat : {summary['passed']}/{summary['total']} réussis "
        f"({summary['accuracy'] * 100:.1f} %), latence moyenne {summary['latencyMs']['avg']:.0f} ms, "
        f"p95 {summary['latencyMs']['p95']:.0f} ms"
    )
    print(f"Rapport : {args.report}")
    return 0 if summary["accuracy"] >= args.min_accuracy else 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
