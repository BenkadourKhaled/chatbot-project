# Évaluation RAG — rapport

- **Date** : 2026-12-27T14:39:51Z
- **API** : `http://localhost:8087`
- **Jeu de données** : `dataset.jsonl` (19 questions)
- **Compte d'évaluation** : `agent2@demo.example`

## Synthèse

| Indicateur | Valeur |
|---|---|
| Questions évaluées | 19 |
| Réussies | 19 |
| Échecs | 0 |
| Taux de réussite | **100.0 %** |
| Latence moyenne | 28.9 ms |
| Latence p95 | 40.3 ms |

### Par mode attendu

| Mode attendu | Cas | Réussis | Taux |
|---|---:|---:|---:|
| `NO_ANSWER` | 6 | 6 | 100 % |
| `OFFICIAL_QA` | 10 | 10 | 100 % |
| `SMALLTALK` | 3 | 3 | 100 % |

## Détail des questions

| # | Identifiant | Mode attendu | Mode obtenu | Langue | Sources | Latence | Résultat |
|---:|---|---|---|---|---:|---:|---|
| 1 | `facture-duplicata` | `OFFICIAL_QA` | `OFFICIAL_QA` | `fr` | 1 | 40 ms | ✅ OK |
| 2 | `facture-reformulation` | `OFFICIAL_QA` | `OFFICIAL_QA` | `fr` | 1 | 38 ms | ✅ OK |
| 3 | `abonnement-renouvellement` | `OFFICIAL_QA` | `OFFICIAL_QA` | `fr` | 1 | 26 ms | ✅ OK |
| 4 | `reclamation-delai` | `OFFICIAL_QA` | `OFFICIAL_QA` | `fr` | 2 | 23 ms | ✅ OK |
| 5 | `compte-creation` | `OFFICIAL_QA` | `OFFICIAL_QA` | `fr` | 1 | 30 ms | ✅ OK |
| 6 | `mot-de-passe` | `OFFICIAL_QA` | `OFFICIAL_QA` | `fr` | 1 | 24 ms | ✅ OK |
| 7 | `paiements-moyens` | `OFFICIAL_QA` | `OFFICIAL_QA` | `fr` | 1 | 24 ms | ✅ OK |
| 8 | `commande-suivi` | `OFFICIAL_QA` | `OFFICIAL_QA` | `fr` | 1 | 24 ms | ✅ OK |
| 9 | `facture-ar` | `OFFICIAL_QA` | `OFFICIAL_QA` | `ar` | 1 | 25 ms | ✅ OK |
| 10 | `abonnement-ar` | `OFFICIAL_QA` | `OFFICIAL_QA` | `ar` | 1 | 25 ms | ✅ OK |
| 11 | `smalltalk-bonjour` | `SMALLTALK` | `SMALLTALK` | `fr` | 0 | 20 ms | ✅ OK |
| 12 | `smalltalk-ar` | `SMALLTALK` | `SMALLTALK` | `ar` | 0 | 20 ms | ✅ OK |
| 13 | `smalltalk-salam` | `SMALLTALK` | `SMALLTALK` | `ar` | 0 | 24 ms | ✅ OK |
| 14 | `hors-source-bitcoin` | `NO_ANSWER` | `NO_ANSWER` | `fr` | 0 | 46 ms | ✅ OK |
| 15 | `hors-source-meteo` | `NO_ANSWER` | `NO_ANSWER` | `fr` | 0 | 31 ms | ✅ OK |
| 16 | `brouillon-retour` | `NO_ANSWER` | `NO_ANSWER` | `fr` | 0 | 28 ms | ✅ OK |
| 17 | `brouillon-incident` | `NO_ANSWER` | `NO_ANSWER` | `fr` | 0 | 37 ms | ✅ OK |
| 18 | `brouillon-coordonnees` | `NO_ANSWER` | `NO_ANSWER` | `fr` | 0 | 28 ms | ✅ OK |
| 19 | `brouillon-rendez-vous` | `NO_ANSWER` | `NO_ANSWER` | `fr` | 0 | 37 ms | ✅ OK |

Aucun écart détecté sur ce jeu de questions.
