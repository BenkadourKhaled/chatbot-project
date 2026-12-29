# ADR-0006 — Licence propriétaire « All Rights Reserved »

- **Statut** : Acceptée
- **Date** : 2026-12-27
- **Portée** : `LICENSE`, `README.md` / `README.fr.md`

## Contexte

Le dépôt est publié sur GitHub pour être consulté et évalué (portfolio, revue de recrutement). Le titulaire souhaite que le code reste visible sans que quiconque puisse se l'approprier, le réutiliser ou l'exploiter commercialement sans autorisation. Une licence libre permissive (MIT) aurait autorisé toute réutilisation, y compris commerciale, avec simple conservation de la mention de copyright.

## Décision

Adopter une licence **propriétaire « All Rights Reserved »** (`LICENSE`) :

- consultation et évaluation autorisées (portfolio, revue de recrutement) ;
- toute copie, modification, distribution, réutilisation ou exploitation commerciale soumise à autorisation écrite préalable du titulaire ;
- le code source reste visible publiquement, sans conférer de droits d'usage au-delà de la consultation.

## Conséquences

- **Positives** : protection des intérêts du titulaire, cohérence avec un usage de vitrine professionnelle, clarté pour les recruteurs.
- **Coûts / vigilance** : le dépôt n'est pas « open source » au sens de l'OSI ; toute contribution externe ou réutilisation (démonstration, client) nécessite un accord écrit ; GitHub n'affiche pas l'étiquette de licence standard.

## Alternatives écartées

- **MIT** : demandée initialement, mais autorise explicitement la réutilisation et la revente — contraire à l'objectif poursuivi.
- **Apache 2.0 / GPL** : même écueil pour Apache (usage commercial libre) ; la GPL impose des obligations de publication qui ne correspondent pas au besoin.
- **Aucune licence** : ambiguïté juridique, la majorité des recruteurs et outils attendent une licence explicite.
