# ADR-0002 — Recherche hybride Q/R puis pgvector + plein texte

- **Statut** : Acceptée
- **Date** : 2026-12-27
- **Portée** : `chatbot-backend` (retrieval, migrations `V2` à `V5`), PostgreSQL + pgvector

## Contexte

Le corpus est double : des Q/R officielles (formulations FR, AR, darija, variantes) et des documents PDF découpés en segments. Les questions des usagers sont reformulées, parfois en arabe ou en darija, et peuvent contenir des fautes. Une recherche purement lexicale rate les paraphrases ; une recherche purement vectorielle exige un service d'embeddings disponible et peut remonter des passages hors sujet.

## Décision

1. **Deux étages successifs.**
   - **Étage 1 — Q/R officielles** : correspondance sur les formulations et variantes (normalisation, trigrammes `pg_trgm`, score et couverture) contre les Q/R au statut `published`. Seuils par défaut : `qa-min-score: 0.45`, `qa-min-coverage: 0.50`.
   - **Étage 2 — Documents approuvés** : recherche hybride sur `kb_chunks` (PDF `approved=true`) combinant **pgvector** (`vector(1024)`, index HNSW `vector_cosine_ops`, `m=16`, `ef_construction=64`) et **plein texte** (`tsvector` générés en `french` et `arabic`, index GIN), avec seuil de similarité `vector-min-similarity: 0.40` et au plus `max-context-chunks: 8` passages.
2. **Tout reste dans PostgreSQL.** Les index `pg_trgm`, GIN et HNSW sont créés par les migrations Flyway (`V2` à `V5`), sans moteur de recherche supplémentaire.
3. **Embeddings optionnels.** Le modèle `bge-m3` (1024 dimensions) est servi par Ollama ; `KB_EMBEDDING_ENABLED=false` permet de fonctionner sans lui (recherche lexicale seule).
4. **Recherche documentaire réservée aux documents approuvés** (voir ADR-0005).

## Conséquences

- **Positives** : une seule base à exploiter et sauvegarder ; recherche FR/AR native ; dégradation maîtrisée si Ollama est indisponible ; seuils réglables par configuration.
- **Coûts / vigilance** : dimension 1024 imposée par `bge-m3` (changer de modèle impose une migration et une réindexation) ; HNSW consume mémoire et s'ajuste via `ef_search` ; les index trigrammes ne couvrent pas les colonnes de type tableau (`variants`).

## Alternatives écartées

- **Moteur externe (Elasticsearch, OpenSearch, Qdrant)** : complexité d'exploitation et de sauvegarde disproportionnée pour un déploiement mono-base.
- **Vecteurs seuls** : rappel insuffisant sur les références et numéros exacts, dépendance totale à Ollama.
- **Plein texte seul** : rate les reformulations et la darija.
