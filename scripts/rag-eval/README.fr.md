<p align="right">
  <a href="README.md"><img src="https://img.shields.io/badge/English-94A3B8?style=for-the-badge" alt="English"></a>
  <a href="README.fr.md"><img src="https://img.shields.io/badge/Fran%C3%A7ais-0F766E?style=for-the-badge" alt="Français"></a>
</p>

# Évaluation RAG

Harnais de non-régression du moteur de réponse : il rejoue un jeu de questions étiquetées contre l'API réelle (`POST /api/v1/chat/answer`) et vérifie, pour chacune :

- le **mode de réponse** (`OFFICIAL_QA`, `NO_ANSWER`, `SMALLTALK`…) ;
- la **langue détectée** (FR/AR) ;
- la **Q/R officielle citée** lorsqu'une source précise est attendue ;
- l'**absence de source** pour les refus (`NO_ANSWER`) et les salutations (`SMALLTALK`).

Le jeu couvre les Q/R publiées (FR et AR), une reformulation, les salutations FR/AR, des questions hors corpus et des Q/R au statut brouillon qui ne doivent jamais être exposées.

## Prérequis

- API Spring Boot démarrée (par défaut `http://localhost:8086`) ;
- base initialisée et seedée avec `chatbot-backend/src/main/resources/db/seed-test-users.sql` et `seed-questions.sql` ;
- Python 3.9+ (bibliothèque standard uniquement, aucune dépendance à installer).

## Exécution

```bash
python3 scripts/rag-eval/run.py
```

Options utiles :

| Option | Défaut | Rôle |
|---|---|---|
| `--base-url` | `http://localhost:8086` | URL de l'API |
| `--email` / `--password` | `agent2@demo.example` / `agent123` | Compte de démonstration utilisé (distinct du compte `agent@demo.example` des tests E2E, la limite de 20 questions/minute étant comptée par utilisateur) |
| `--dataset` | `scripts/rag-eval/dataset.jsonl` | Jeu de questions |
| `--report` | `rag-eval-report.md` | Rapport Markdown généré |
| `--json` | — | Rapport JSON optionnel |
| `--min-accuracy` | `1.0` | Seuil de réussite exigé (code de sortie 1 en dessous) |
| `--max-per-window` / `--window-seconds` | `20` / `61` | Cadence maximale (limite backend : 20 questions/minute/utilisateur) |

Le script espace automatiquement les appels si le jeu dépasse 20 questions. En CI (job `e2e`), il s'exécute après le démarrage du backend et le seed, avant les tests Playwright, et le rapport est publié dans le résumé du run et en artefact.

Le dernier rapport local est versionné dans [`docs/evaluation/rag-eval-report.md`](../../docs/evaluation/rag-eval-report.md).

## Format du jeu de données (`dataset.jsonl`)

Une question par ligne :

```json
{
  "id": "facture-duplicata",
  "question": "Comment obtenir un duplicata de ma facture ?",
  "lang": "fr",
  "expectMode": "OFFICIAL_QA",
  "expectLang": "fr",
  "expectQaIds": ["f146b0d5-7039-4baa-bdf8-38d23a89ffa4"],
  "tags": ["q/r publiée", "facturation"]
}
```

| Champ | Obligatoire | Description |
|---|---|---|
| `id` | oui | Identifiant unique du cas |
| `question` | oui | Question envoyée à l'API |
| `lang` | non | Langue demandée (`fr`, `ar`, `auto`) |
| `expectMode` | oui | Mode de réponse attendu |
| `expectLang` | non | Langue détectée attendue |
| `expectQaIds` | non | Une des Q/R officielles acceptées (au moins une doit être citée) |
| `tags` | non | Étiquettes libres pour le rapport |

## Rapport

Le rapport Markdown contient la synthèse (taux de réussite, latences moyenne/p95, réussite par mode attendu), le détail par question et la liste des écarts constatés. Les latences sont mesurées côté client (requête HTTP complète).
