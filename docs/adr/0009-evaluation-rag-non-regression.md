# ADR-0009 — Évaluation RAG étiquetée et garde-fou de non-régression en CI

- **Statut** : Acceptée
- **Date** : 2026-12-27
- **Portée** : `scripts/rag-eval/`, `docs/evaluation/`, `.github/workflows/ci.yml`, `ChatServiceImpl`, `ChatServiceImplTest`

## Contexte

Le moteur de réponse reposait sur 48 tests JUnit et 8 scénarios E2E smoke, mais aucune mesure ne vérifiait de bout en bout la **justesse attendue** de l'assistant sur un jeu de questions étiquetées :

- les seuils de pertinence, la normalisation, la détection de langue et les règles de smalltalk peuvent évoluer sans que personne ne voie une régression fonctionnelle ;
- les exigences du produit sont pourtant vérifiables objectivement : mode de réponse (`OFFICIAL_QA`, `NO_ANSWER`, `SMALLTALK`), langue détectée (FR/AR), Q/R officielle citée, absence de toute source pour un refus, brouillons jamais exposés ;
- le rate limit (20 questions/minute/utilisateur) et l'usage du compte `agent@demo.example` par les tests Playwright interdisent de réutiliser ce compte pour une campagne d'évaluation ;
- le premier passage du jeu de questions a d'ailleurs révélé un défaut réel : la salutation arabe « سلام » n'était pas reconnue comme smalltalk et déclenchait un `NO_ANSWER`.

## Décision

1. **Jeu de données étiqueté versionné** (`scripts/rag-eval/dataset.jsonl`, 19 questions) :
   - 10 `OFFICIAL_QA` : Q/R publiées en français et en arabe, dont une reformulation (« Je voudrais une copie de ma facture ») ;
   - 3 `SMALLTALK` : salutations FR/AR, dont « سلام » ;
   - 6 `NO_ANSWER` : 2 questions hors corpus et 4 questions dont la Q/R existe au statut brouillon (non exposée).
   Chaque ligne porte `id`, `question`, `lang`, `expectMode`, `expectLang`, `expectQaIds` (une des Q/R acceptées doit être citée) et `tags`.
2. **Harnais Python sans dépendance** (`scripts/rag-eval/run.py`, bibliothèque standard uniquement) : il s'authentifie sur l'API réelle, appelle `POST /api/v1/chat/answer`, vérifie le mode, la langue, les Q/R citées, la présence de sources pour les réponses sourcées et leur absence pour `NO_ANSWER`/`SMALLTALK`, puis produit un rapport Markdown et un JSON (latences moyenne/p95, détail par question). Cadencement automatique à 20 appels / 61 s et seuil `--min-accuracy` (1.0 par défaut) pilotant le code de sortie.
3. **Compte dédié** : `agent2@demo.example` par défaut, pour ne pas consommer le quota de `agent@demo.example` utilisé par Playwright (la limite est comptée par utilisateur).
4. **Intégration CI** dans le job `e2e` (renommé « E2E & RAG ») : après le démarrage du backend et le seed, avant Playwright, l'évaluation s'exécute avec `continue-on-error` ; le rapport est publié en artefact et dans le résumé du run ; un **gate final** fait échouer le job si l'évaluation n'a pas réussi. Les tests E2E continuent de tourner même en cas d'écart RAG, pour conserver les deux signaux.
5. **Rapport de référence versionné** : `docs/evaluation/rag-eval-report.md` et `.json` (dernier run local : 19/19, 100 %, latence moyenne ≈ 29 ms, p95 ≈ 40 ms, embeddings désactivés).
6. **Correctif issu de l'évaluation** : ajout de « سلام » aux salutations arabes reconnues (`ChatServiceImpl`) et test unitaire dédié (`ChatServiceImplTest`), portant la suite backend à 49 tests.

## Conséquences

- **Positives** : indicateur de qualité objectif et reproductible, non-régression bloquante en CI, rapport lisible par un recruteur ou un intégrateur, zéro dépendance à installer, ajout d'un cas = une ligne JSONL, défaut réel corrigé et couvert.
- **Coûts / vigilance** :
  - le jeu est lié au seed de démonstration (identifiants de Q/R) : toute modification du seed doit être répercutée dans `dataset.jsonl` ;
  - exécuté avec `KB_EMBEDDING_ENABLED=false` en CI et localement : le chemin vectoriel pgvector n'est pas couvert par ce jeu (il l'est par `RetrievalServiceIntegrationTest` et les tests E2E) ;
  - le harnais mesure la conformité aux attentes (mode, langue, citation) et non la qualité rédactionnelle d'une reformulation LLM ;
  - les latences mesurées côté client sur une base de démonstration ne préjugent pas des performances en charge réelle.

## Alternatives écartées

- **Framework d'évaluation LLM (Ragas, DeepEval, LLM-as-judge)** : dépendances lourdes, résultats non déterministes, modèle externe à fournir ; surdimensionné pour des attentes vérifiables par règles.
- **Tests JUnit uniquement** : ne couvrent ni la chaîne HTTP réelle, ni la sécurité JWT, ni le seed SQL, ni le compte de démonstration ; le harnais complète les tests JUnit sans les remplacer.
- **Checklist manuelle** : non reproductible et non bloquante en CI.
- **Réutiliser `agent@demo.example`** : collision avec le quota de 20 questions/minute consommé par les tests E2E.
