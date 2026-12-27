# ADR-0007 — Tests E2E Playwright sur stack réelle, CI à la racine et Docker Compose

- **Statut** : Acceptée
- **Date** : 2026-12-27
- **Portée** : `.github/workflows/ci.yml`, `docker-compose.yml`, `chatbot-frontend/playwright.config.ts`, `chatbot-frontend/e2e/`, `chatbot-backend/Dockerfile`, `chatbot-frontend/Dockerfile`

## Contexte

Le dépôt ne comportait qu'une suite de tests backend (JUnit) et une vérification statique du front (`npm run verify`). Aucun test ne prouvait qu'un parcours utilisateur complet fonctionnait, ni que le front et l'API dialoguaient correctement (CORS, proxy, SSE, authentification). Par ailleurs, deux workflows CI coexistaient dans les sous-dossiers et il n'existait pas de démarrage en une commande.

## Décision

1. **Tests E2E Playwright (Chromium)** contre la **vraie stack** : build de production du front servi par `vite preview` (proxy `/api`), API Spring Boot et PostgreSQL seedé. Pas de mock réseau : les jetons JWT, les requêtes SQL, le streaming SSE et le contrôle CORS sont exercés tels quels.
2. **8 scénarios « smoke »** organisés par domaine : `auth.spec.ts` (identifiants invalides, RBAC agent, déconnexion), `chatbot.spec.ts` (réponse officielle en SSE avec bloc sources masqué par défaut, refus `NO_ANSWER`, question arabe en RTL, blocage DLP avant appel réseau), `admin.spec.ts` (configuration du chatbot, persistance du bloc sources, console Documents PDF).
3. **Un seul worker** (`workers: 1`) pour rester sous la limite de 20 questions/minute et garder des résultats déterministes ; traces, captures et vidéos conservées en cas d'échec.
4. **CI unique à la racine** (`.github/workflows/ci.yml`) avec trois jobs : **backend** (PostgreSQL/pgvector en service, `mvn test`, 44 tests), **frontend** (`npm ci`, `npm run verify`), **e2e** (jar backend, attente de démarrage, seed des comptes et Q/R, `npx playwright install --with-deps chromium`, `npx playwright test`, rapport en artefact).
5. **Docker Compose** pour une démonstration en une commande : `docker compose up -d --build` (PostgreSQL, backend, front nginx, service `seed` idempotent) et profil optionnel `ai` (Ollama + téléchargement de `bge-m3`).
6. **CORS configurable** (`CORS_ALLOWED_ORIGINS`) pour autoriser preview, Vite et nginx.

## Conséquences

- **Positives** : filet de sécurité sur les parcours critiques, détection des régressions d'intégration (CORS, SSE, RBAC), démonstration reproductible pour un recruteur ou un client.
- **Coûts / vigilance** : le job E2E ajoute environ 2 minutes de CI et dépend de PostgreSQL, Playwright et Chromium ; la suite suppose les données de démonstration (`seed-test-users.sql`, `seed-questions.sql`) ; les tests E2E restent des smoke tests, pas une couverture exhaustive.

## Alternatives écartées

- **Tests unitaires front (Vitest/Jest) seuls** : rapides mais ne vérifient pas l'intégration réelle (backend, JWT, CORS, SSE).
- **MSW / mocks d'API** : utiles en développement, mais un mock aurait masqué le défaut CORS qui bloquait la connexion derrière le proxy.
- **Cypress** : solution valable, mais Playwright offre une meilleure isolation multi-contexte et une installation légère en CI.
- **Workflows par sous-dossier** : dupliqués et impossibles à coordonner pour un test E2E qui traverse les deux applications.
