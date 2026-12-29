<p align="right">
  <a href="README.md"><img src="https://img.shields.io/badge/English-94A3B8?style=for-the-badge" alt="English"></a>
  <a href="README.fr.md"><img src="https://img.shields.io/badge/Fran%C3%A7ais-0F766E?style=for-the-badge" alt="Français"></a>
</p>

# Documentation Front-End — Portail Agent & Guichet

Cette section regroupe la documentation technique et fonctionnelle du module front-end (`chatbot-frontend/`).

> Pour l'architecture globale, la base PostgreSQL/pgvector, le RAG et les BPMN de bout en bout, voir le [README racine](../../README.fr.md).

## Sommaire

| Document | Description |
|---|---|
| [Notifications](notifications.md) | Spécification du centre de notifications : événements, contrat API, modèle de données et comportement UI. |
| [Feuille de route](roadmap.md) | Plan de livraison, phases, décisions et état d'avancement. |
| [Performance — Guide](performance/README.md) | Méthode de mesure, règles de performance et outillage. |
| [Performance — Budgets](performance/budgets.md) | Budgets de poids, payload API et Web Vitals. |
| [Performance — Baseline](performance/baseline.md) | Mesures de référence. |
| [Performance — Journal](performance/journal.md) | Historique des optimisations et changements mesurés. |

## Captures d'interface

Les captures d'écran sont disponibles dans [`screenshots/`](screenshots/) et sont intégrées dans le [README du front-end](../README.fr.md) et le [README racine](../../README.fr.md).

## Conventions de documentation

- **Aucune donnée personnelle** dans la documentation, les captures ou les exemples.
- Les captures sont réalisées sur des comptes de démonstration.
- Les READMEs principaux sont disponibles en anglais (version par défaut) et en français ; les autres documents sont maintenus en français (contenu produit bilingue FR/AR).
- Toute évolution fonctionnelle doit mettre à jour le README concerné et, si utile, le BPMN correspondant dans le README racine.
