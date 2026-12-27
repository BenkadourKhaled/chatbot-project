# ADR-0001 — Réponse strictement sourcée et RAG extractif par défaut

- **Statut** : Acceptée
- **Date** : 2026-12-27
- **Portée** : `chatbot-backend` (moteur de réponse `ChatServiceImpl`), `chatbot-frontend` (assistant Q/R)

## Contexte

Les agents et les guichets répondent aux usagers sur des sujets réglementés (facturation, réclamations, contrats). Une réponse inventée ou non traçable expose l'organisation et l'usager. Les Q/R officielles validées et les documents PDF approuvés constituent le corpus de référence, mais un modèle de langage génératif branché sans garde-fou peut produire des réponses plausibles sans source.

## Décision

1. **Aucune réponse sans source officielle.** Le moteur applique une hiérarchie stricte de modes : `OFFICIAL_QA` (Q/R publiée correspondante), puis `EXTRACTIVE` (extrait de PDF approuvé), puis `LLM` (optionnel, désactivé par défaut via `AI_CHAT_ENABLED=false`), puis `NO_ANSWER` et `SMALLTALK` (salutations).
2. **Refus explicite (`NO_ANSWER`).** Lorsqu'aucune source ne dépasse les seuils de pertinence, l'assistant refuse de répondre (« Je n'ai pas trouvé de source officielle permettant de répondre à cette question avec certitude… ») au lieu d'extrapoler.
3. **Réponse extractive par défaut.** En mode `EXTRACTIVE`, la réponse est construite à partir des passages retrouvés et accompagnée de citations numérotées (Q/R officielle ou document + page). Le LLM, s'il est activé, reste contraint par le contexte fourni.
4. **Bilinguisme.** La langue de la question est détectée (FR/AR) et la réponse est produite dans cette langue ; le rendu arabe est en RTL.

## Conséquences

- **Positives** : traçabilité complète des réponses, pas d'hallucination en configuration par défaut, conformité attendue par les métiers, fonctionnement sans dépendance à un LLM externe.
- **Coûts / vigilance** : couverture limitée au corpus publié (les questions hors corpus sont refusées) ; qualité dépendante de la rédaction des Q/R et de l'OCR des PDF ; le mode LLM optionnel exige un Ollama disponible et une validation métier des réponses générées.

## Alternatives écartées

- **LLM génératif par défaut** : risque d'hallucination et de fuite de données, coût d'exploitation, pas de garantie de source.
- **Réponse « au mieux » avec avertissement** : rejetée, car un avertissement n'empêche pas un agent de réutiliser une réponse fausse.
- **Recherche plein texte seule** : ne couvre pas les reformulations ni le bilinguisme FR/AR (voir ADR-0002).
