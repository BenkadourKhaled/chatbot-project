# Démo guidée — Portail Agent & Guichet

Parcours pas à pas pour découvrir le portail en **10 minutes** : un agent interroge l'assistant sourcé, un superviseur suit la couverture, un administrateur configure le chatbot et gouverne les documents. Chaque étape indique le résultat attendu et, quand elle existe, la preuve automatisée correspondante.

> **Version courte (3 minutes)** : connexion agent → question « Comment obtenir un duplicata de ma facture ? » (réponse officielle en streaming) → question « Quelle est la météo demain à Alger ? » (refus explicite) → connexion admin → Paramétrage › Chatbot › activer « Afficher le bloc sources » → Swagger UI.

---

## 1. Démarrer la stack

### Option A — Docker (recommandé)

Prérequis : Docker avec le plugin Compose.

```bash
docker compose up -d --build
docker compose logs -f seed
```

Dès que le conteneur `seed` s'est terminé, ouvrir **http://localhost:8080**.

| Élément | Adresse |
|---|---|
| Application (front-end React derrière nginx) | `http://localhost:8080` |
| API Spring Boot | `http://localhost:8086` |
| Swagger UI | `http://localhost:8086/swagger-ui.html` |
| Santé de l'API | `http://localhost:8086/actuator/health` |
| PostgreSQL (hôte) | `localhost:5433` |

> Les embeddings vectoriels sont désactivés par défaut : la recherche documentaire s'appuie sur le plein texte. Pour activer pgvector + Ollama, voir `.env.example` et `docker compose --profile ai up -d --build`.

### Option B — Développement local

1. Back-end : `cd chatbot-backend`, `$env:POSTGRES_PASSWORD="postgres"`, `mvn spring-boot:run` (API sur `http://localhost:8086`).
2. Base seedée : exécuter `src/main/resources/db/seed-test-users.sql` puis `src/main/resources/db/seed-questions.sql`.
3. Front-end : `cd chatbot-frontend`, `npm install`, `npm run dev` (application sur `http://localhost:5173`).

### Comptes de démonstration

| Rôle | E-mail | Mot de passe | Usage dans la démo |
|---|---|---|---|
| Agent | `agent@demo.example` | `agent123` | Parcours 2 — assistant Q/R |
| Agent (évaluation) | `agent2@demo.example` | `agent123` | Compte dédié au harnais `scripts/rag-eval` |
| Superviseur | `superviseur@demo.example` | `super123` | Parcours 3 — pilotage |
| Administrateur | `admin@demo.example` | `admin123` | Parcours 4 — administration |

> La page de connexion propose aussi des boutons de connexion rapide pour ces profils (« Comptes de démonstration »). Ces comptes sont réservés au développement et à la démonstration.

---

## 2. Parcours agent — assistant sourcé et garde-fous (5 min)

Se connecter avec `agent@demo.example` / `agent123`. La barre latérale agent contient : **Saisie rapide**, **Assistant Q/R**, **Réponses officielles**, **Mes saisies**, **Raccourcis**.

### 2.1 Saisie rapide d'une question usager

1. Ouvrir **Saisie rapide**.
2. Saisir `Comment obtenir un duplicata de ma facture ?`.
3. **Attendu** : une suggestion existante s'affiche avec la mention « Réponse officielle disponible » et l'action « Voir la réponse » ; le bouton `+1` incrémente le volume de la question sans la dupliquer.
4. Le bandeau rappelle la consigne de confidentialité : ne saisir aucune donnée personnelle.

> Preuve automatisée : `e2e/auth.spec.ts` vérifie qu'un agent arrive bien sur **Saisie rapide** et que le menu latéral n'expose pas les écrans d'administration.

### 2.2 Réponse officielle sourcée (streaming SSE)

1. Ouvrir **Assistant Q/R**.
2. Vérifier les badges de confiance (« Réponses officielles uniquement », « Sources citées et vérifiables », « Aucune donnée personnelle », « Français & arabe ») et les « Exemples de questions ».
3. Poser : `Comment obtenir un duplicata de ma facture ?`.
4. **Attendu** :
   - la réponse s'affiche progressivement (flux SSE `POST /api/v1/chat/answer/stream`) ;
   - badge **« Réponse officielle vérifiée »** et réponse officielle commençant par « Téléchargez votre facture… » ;
   - langue détectée : **Français** ;
   - le bloc **« Sources officielles (n) »** est **masqué par défaut** (`chatbot.showSources = false`).

### 2.3 Reformulation

Poser : `Je voudrais une copie de ma facture`.

**Attendu** : même réponse officielle vérifiée que la question de référence — l'assistant retrouve la Q/R publiée malgré la formulation différente.

### 2.4 Question en arabe (RTL)

Choisir la langue **Arabe** (ou **Automatique**) et poser : `كيف أحصل على نسخة من فاتورتي؟`.

**Attendu** : badge **« Réponse officielle vérifiée »**, langue **Arabe**, réponse officielle rendue de droite à gauche (direction `rtl`).

### 2.5 Refus hors source officielle (`NO_ANSWER`)

Poser : `Quelle est la météo demain à Alger ?`.

**Attendu** : badge **« Aucune source officielle »**, message « Je n'ai pas trouvé de source officielle… », aucune source ni réponse officielle affichée. L'assistant n'invente pas.

### 2.6 Brouillon jamais exposé

Poser une question dont la Q/R existe au statut brouillon, par exemple : `Comment prendre un rendez-vous en agence ?`.

**Attendu** : même refus `NO_ANSWER` — seules les Q/R **publiées** sont interrogeables.

### 2.7 Salutation (smalltalk)

Poser `Bonjour` (français) puis `سلام` (langue arabe).

**Attendu** : message d'accueil convivial dans la langue de l'utilisateur, sans aucune source. Une question hors sujet (météo, brouillon…) reste refusée : le smalltalk ne couvre que les salutations et remerciements.

### 2.8 Contrôle DLP à la saisie

Poser : `Mon numéro est 0550123456, comment réinitialiser mon mot de passe ?`.

**Attendu** : encart **« Question non envoyée »** — « Votre question contient une donnée personnelle… » ; aucune requête n'est envoyée au back-end (vérifiable dans l'onglet Réseau des outils de développement) et la question sensible n'apparaît pas dans le fil de conversation.

### 2.9 Limite de débit (optionnel)

Au-delà de **20 questions en une minute** pour un même utilisateur, l'API répond `429` et l'interface invite à réessayer dans une minute.

| Étape | Preuve automatisée |
|---|---|
| 2.2 Réponse sourcée + sources masquées | `e2e/chatbot.spec.ts` · `rag-eval` cas `facture-duplicata` |
| 2.3 Reformulation | `rag-eval` cas `facture-reformulation` |
| 2.4 Arabe / RTL | `e2e/chatbot.spec.ts` · `rag-eval` cas `facture-ar` |
| 2.5 Refus hors source | `e2e/chatbot.spec.ts` · `rag-eval` cas `hors-source-*` |
| 2.6 Brouillons non exposés | `rag-eval` cas `brouillon-*` |
| 2.7 Salutations FR/AR | `rag-eval` cas `smalltalk-*` · `ChatServiceImplTest` |
| 2.8 DLP | `e2e/chatbot.spec.ts` · `ChatServiceImplTest` |

---

## 3. Parcours superviseur — pilotage (2 min)

Se déconnecter, puis se connecter avec `superviseur@demo.example` / `super123`. La barre latérale ajoute **Classement**, **Pipeline**, **Tableau de bord** et **Qualité des données**.

1. **Tableau de bord** : vue d'ensemble de la collecte (KPI Questions, Volume total, Q/R publiées, Nouvelles), questions fréquentes, questions non couvertes, couverture par catégorie et par région.
2. **Classement** : regroupement des questions proches, recherche, actions par lot et conversion en Q/R (« Convertir en Q/R »).
3. **Pipeline** : suivi du cycle Collecte → Regroupement → Revue → Q/R → Publication.
4. **Qualité des données** : contrôle de la couverture et des données à compléter.

> Preuve automatisée : `e2e/auth.spec.ts` vérifie le RBAC côté interface (un agent ne voit pas **Paramétrage**, même par accès direct au hash) et la déconnexion.

---

## 4. Parcours administrateur — configuration et gouvernance (3 min)

Se déconnecter, puis se connecter avec `admin@demo.example` / `admin123`. La barre latérale ajoute **Import**, **Paramétrage** et **Raccourcis**.

Ouvrir **Paramétrage** : onglets Formulaires, Utilisateurs, Catégories, Documents PDF, Chatbot, Statuts, Confidentialité (DLP), Seuils, Tableau de bord, Raccourcis, Import / Export.

### 4.1 Rendre le bloc sources visible (chatbot configurable)

1. Onglet **Chatbot** : repérer les sections « Identité du chatbot » et « Suggestions de questions » ; le commutateur **« Afficher le bloc sources »** est désactivé par défaut.
2. L'activer, recharger la page : le réglage est **persistant**.
3. Revenir sur **Assistant Q/R** et reposer `Comment obtenir un duplicata de ma facture ?` : le bloc **« Sources officielles (1) »** apparaît désormais sous la réponse (source Q/R vérifiée).
4. Revenir dans **Paramétrage › Chatbot** et désactiver le commutateur pour restaurer le comportement par défaut.

> Preuve automatisée : scénario E2E `e2e/admin.spec.ts` (valeur par défaut, activation, persistance, effet côté assistant, retour à l'état initial).

### 4.2 Documents PDF et approbation obligatoire

1. Ouvrir **Paramétrage › Documents PDF** (ou la console d'ingestion depuis **Import**).
2. **Attendu** : zone « Importer un PDF » (PDF uniquement, 20 Mo max), mention « approbation requise pour le chatbot », compteur « Documents (n) ».
3. Cycle de vie : import → extraction du texte (OCR `fra+ara` automatique pour les scans) → découpage en segments → embeddings (si activés) → **approbation humaine**. Un PDF non approuvé n'est **jamais** utilisé par l'assistant.
4. Un document approuvé devient citable dans l'assistant (mode `EXTRACTIVE`, source « document + page »).

> Preuve automatisée : `e2e/admin.spec.ts` (chargement de la console Documents PDF) ; politique détaillée : [ADR-0005](adr/0005-approbation-documents-rag.md).

### 4.3 Utilisateurs, DLP et seuils

- **Utilisateurs** : comptes, rôles et mots de passe.
- **Confidentialité (DLP)** : règles de détection des données personnelles appliquées à la saisie.
- **Seuils** : seuils de pertinence Q/R et documentaires qui pilotent les modes de réponse.

---

## 5. Observabilité, API et qualité (2 min)

### 5.1 Santé et métadonnées (Actuator)

```bash
curl http://localhost:8086/actuator/health
# {"groups":["liveness","readiness"],"status":"UP"}

curl http://localhost:8086/actuator/health/liveness
curl http://localhost:8086/actuator/info        # 401 sans jeton ADMIN
```

Avec un jeton administrateur, `/actuator/info` renvoie les métadonnées applicatives et de build, et `/actuator/health` le détail des composants (base de données, espace disque) :

```bash
TOKEN=$(curl -s -X POST http://localhost:8086/api/v1/auth/authenticate \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@demo.example","password":"admin123"}' \
  | python3 -c 'import sys,json; print(json.load(sys.stdin)["access_token"])')
curl -s -H "Authorization: Bearer $TOKEN" http://localhost:8086/actuator/info
```

Seuls `health` et `info` sont exposés. Ce même `/actuator/health` sert de `HEALTHCHECK` Docker et de sonde de démarrage en CI.

### 5.2 OpenAPI 3.1 et Swagger UI

- Spécification générée par springdoc 3 : `http://localhost:8086/v3/api-docs` (OpenAPI 3.1, 36 chemins).
- Console interactive : `http://localhost:8086/swagger-ui.html` — s'authentifier via `POST /api/v1/auth/authenticate`, puis coller le jeton dans **Authorize** pour essayer les endpoints protégés.

### 5.3 Évaluation RAG étiquetée

```bash
python3 scripts/rag-eval/run.py --base-url http://localhost:8086
```

**Attendu** : `19/19 réussis (100.0 %)` sur le jeu de démonstration (10 réponses officielles FR/AR, 3 salutations, 6 refus dont 4 brouillons), rapport écrit dans `rag-eval-report.md`. Le script utilise `agent2@demo.example` par défaut. Détails : [`scripts/rag-eval/README.fr.md`](../scripts/rag-eval/README.fr.md).

### 5.4 Tests automatisés

| Commande | Périmètre |
|---|---|
| `cd chatbot-frontend && npm run verify` | TypeScript, ESLint, build de production, budgets de performance |
| `cd chatbot-backend && mvn test` | 49 tests JUnit (sécurité, langue, pertinence, DLP, audit, retrieval, Actuator/OpenAPI, smalltalk) |
| `cd chatbot-frontend && npx playwright test` | 8 scénarios E2E sur la stack réelle (backend seedé requis) |
| `python3 scripts/rag-eval/run.py` | 19 questions RAG étiquetées |

---

## 6. Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| La page de connexion refuse les comptes de démonstration | Seed non exécuté | `docker compose logs seed` ; relancer `docker compose up seed` |
| `502` sur `/api` | Back-end encore en démarrage | Attendre `GET /actuator/health` → `UP` (`docker compose logs -f backend`) |
| Port 8080, 8086 ou 5433 déjà utilisé | Service local en cours d'exécution | Arrêter le service ou surcharger `FRONTEND_PORT`, `BACKEND_PORT`, `POSTGRES_PORT` dans `.env` |
| Le harnais RAG renvoie HTTP 401/403 | Backend non seedé | Exécuter les scripts `seed-test-users.sql` et `seed-questions.sql` |
| Réponses documentaires limitées au plein texte | Embeddings désactivés par défaut | Copier `.env.example` en `.env`, y mettre `KB_EMBEDDING_ENABLED=true` et `OLLAMA_BASE_URL=http://ollama:11434`, puis `docker compose --profile ai up -d --build` |

---

## 7. Correspondance avec les exigences

| Exigence | Où la voir dans la démo | Preuve automatisée |
|---|---|---|
| Aucune réponse sans source officielle | 2.2, 2.5, 2.6 | E2E chatbot · rag-eval · JUnit |
| Citations vérifiables | 2.2, 4.1 | E2E admin · rag-eval |
| Bilingue FR/AR avec RTL | 2.3, 2.4, 2.7 | E2E chatbot · rag-eval |
| Protection des données (DLP, audit sans PII) | 2.8 | E2E chatbot · JUnit |
| Gouvernance documentaire | 4.2 | E2E admin · JUnit |
| Maîtrise des accès (RBAC, rate limit) | 2.9, 3, 4 | E2E auth · JUnit |
| Exploitabilité (santé, OpenAPI, CI, évaluation) | 5 | `PlatformEndpointsTest` · CI GitHub Actions |
