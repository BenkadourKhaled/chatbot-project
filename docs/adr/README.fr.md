<p align="right">
  <a href="README.md"><img src="https://img.shields.io/badge/English-94A3B8?style=for-the-badge" alt="English"></a>
  <a href="README.fr.md"><img src="https://img.shields.io/badge/Fran%C3%A7ais-0F766E?style=for-the-badge" alt="Français"></a>
</p>

# Décisions d'architecture (ADR)

Ce dossier consigne les décisions d'architecture structurantes du **Portail Agent & Guichet** : le contexte, la décision retenue, ses conséquences et les alternatives écartées. Chaque décision est datée et numérotée ; une décision ultérieure peut la remplacer (statut « Remplacée par ADR-XXXX »).

## Index

| N° | Décision | Statut | Date |
|---|---|---|---|
| [ADR-0001](0001-reponse-sourcee-rag-extractif.md) | Réponse strictement sourcée et RAG extractif par défaut | Acceptée | 2026-12-27 |
| [ADR-0002](0002-recherche-hybride-pgvector.md) | Recherche hybride Q/R puis pgvector + plein texte | Acceptée | 2026-12-27 |
| [ADR-0003](0003-streaming-sse.md) | Streaming SSE pour l'assistant | Acceptée | 2026-12-27 |
| [ADR-0004](0004-securite-rbac-dlp-audit.md) | Sécurité par défaut : RBAC, DLP à la saisie, audit sans PII, limitation de débit | Acceptée | 2026-12-27 |
| [ADR-0005](0005-approbation-documents-rag.md) | Approbation humaine des PDF avant exposition au RAG | Acceptée | 2026-12-27 |
| [ADR-0006](0006-licence-proprietaire.md) | Licence propriétaire « All Rights Reserved » | Acceptée | 2026-12-27 |
| [ADR-0007](0007-tests-e2e-playwright-ci.md) | Tests E2E Playwright sur stack réelle, CI à la racine et Docker Compose | Acceptée | 2026-12-27 |
| [ADR-0008](0008-observabilite-actuator-openapi.md) | Observabilité Actuator et OpenAPI 3 avec springdoc 3 | Acceptée | 2026-12-27 |
| [ADR-0009](0009-evaluation-rag-non-regression.md) | Évaluation RAG étiquetée et garde-fou de non-régression en CI | Acceptée | 2026-12-27 |

## Format

Chaque fiche suit le même plan :

1. **Contexte** — le problème et les contraintes.
2. **Décision** — ce qui a été choisi.
3. **Conséquences** — effets positifs, coûts et points de vigilance.
4. **Alternatives écartées** — options étudiées et raisons du rejet.

## Statuts

- **Acceptée** : décision en vigueur, appliquée par le code.
- **Remplacée par ADR-XXXX** : conservée pour l'historique.
- **Proposée** : à arbitrer.
