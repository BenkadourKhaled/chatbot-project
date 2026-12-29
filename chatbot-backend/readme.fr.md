<p align="right">
  <a href="readme.md"><img src="https://img.shields.io/badge/English-94A3B8?style=for-the-badge" alt="English"></a>
  <a href="readme.fr.md"><img src="https://img.shields.io/badge/Fran%C3%A7ais-0F766E?style=for-the-badge" alt="Français"></a>
</p>

# API Back-End — Portail Agent & Guichet

API REST Spring Boot qui porte l'authentification, la gestion des utilisateurs/référentiels et les services métier du portail : questions usagers, réponses officielles, notifications, base documentaire (PDF) et assistant de réponse sourcée.

> Vue d'ensemble, architecture, base PostgreSQL/pgvector, RAG et BPMN : voir le [README racine](../README.fr.md).

---

## Rôle du module

Le back-end est la source de vérité du système. Il :
- authentifie les utilisateurs et applique les autorisations (JWT, rôles/privilèges) ;
- expose les API métier consommées par le front-end React ;
- persiste les données dans PostgreSQL ;
- ingère et indexe les documents PDF (extraction/OCR, découpage, embeddings) ;
- répond aux questions de l'assistant uniquement à partir de sources officielles (Q/R publiées, documents approuvés), avec refus explicite en l'absence de source.

---

## Fonctionnalités

| Domaine | Description |
|---|---|
| **Authentification** | Connexion, émission/renouvellement de JWT (refresh token), déconnexion, cookies HTTP-only. |
| **Autorisations** | Contrôle d'accès par rôles (`ADMIN`, `USER`) et privilèges sur chaque endpoint. |
| **Utilisateurs** | Création, mise à jour, rôle, activation/désactivation, réinitialisation de mot de passe. |
| **Catégories** | Référentiel métier (liste, recherche, création, mise à jour, suppression). |
| **Questions** | Saisie, recherche paginée, mise à jour, statistiques/couverture. |
| **Réponses officielles (Q/R)** | Consultation, recherche, création/mise à jour, publication, signalements. |
| **Notifications** | Flux in-app par utilisateur, marquage lu / tout marquer lu. |
| **Base documentaire (KB)** | Import PDF, extraction texte/OCR, découpage, embeddings pgvector, approbation avant exposition. |
| **Assistant (chat)** | Réponse sourcée (Q/R publiées + PDF approuvés), modes `OFFICIAL_QA` / `EXTRACTIVE` / `LLM` (optionnel) / `NO_ANSWER` / `SMALLTALK`, streaming SSE. |

---

## Stack technique

| Composant | Technologie | Rôle |
|---|---|---|
| Langage | Java 17 | Socle applicatif |
| Framework | Spring Boot 4.0.1 | API REST, configuration, intégration |
| Sécurité | Spring Security 7, jjwt 0.11.5 | JWT, filtres, RBAC |
| Persistance | Spring Data JPA, Hibernate | Accès relationnel |
| Base de données | PostgreSQL + pgvector | Données métier + vecteurs |
| Migrations | Flyway | Versionnement du schéma |
| PDF / OCR | Apache PDFBox, Tess4J / Tesseract | Extraction texte et OCR (fra/ara) |
| Embeddings | Ollama (`bge-m3`, 1024 dims) | Vectorisation des segments |
| Doc API | SpringDoc OpenAPI 3.3.1 | Swagger UI + spécification `/v3/api-docs` (compatible Spring Boot 4) |
| Observabilité | Spring Boot Actuator | Santé publique, sondes liveness/readiness, info admin |
| Build | Maven | Compilation, tests, packaging |

---

## Prérequis

- JDK 17+
- Maven 3.9+ (ou wrapper `mvnw`)
- PostgreSQL 12+ avec les extensions `vector` (pgvector) et `pg_trgm`
- Ollama avec le modèle d'embedding `bge-m3` (indexation/recherche vectorielle)
- Tesseract OCR (optionnel, pour PDF scannés ; données `tessdata/` fournies) avec langues `fra` et `ara`

---

## Configuration

La configuration principale se trouve dans `src/main/resources/application.yml`. Les secrets et paramètres d'environnement doivent être fournis par variables d'environnement (aucun secret versionné).

| Variable | Défaut | Description |
|---|---|---|
| `POSTGRES_PASSWORD` | *(requis)* | Mot de passe PostgreSQL |
| `KB_STORAGE_DIR` | `target/kb-documents` | Répertoire de stockage des PDF importés |
| `KB_TESSDATA_DIR` | `tessdata` | Répertoire des données linguistiques Tesseract |
| `KB_OCR_ENABLED` | `true` | Active l'OCR des PDF sans couche texte |
| `KB_OCR_LANGUAGES` | `fra+ara` | Langues OCR Tesseract |
| `KB_EMBEDDING_ENABLED` | `true` | Active le calcul des embeddings à l'indexation |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | URL du service Ollama |
| `OLLAMA_EMBEDDING_MODEL` | `bge-m3` | Modèle d'embedding (vecteurs 1024 dimensions) |
| `AI_CHAT_ENABLED` | `false` | Active la reformulation par LLM (mode `LLM`, optionnel) |
| `OLLAMA_CHAT_MODEL` | `llama3.2:1b` | Modèle de chat Ollama lorsque `AI_CHAT_ENABLED=true` |
| `CORS_ALLOWED_ORIGINS` | voir `application.yml` | Origines navigateur autorisées (séparées par des virgules) |

Exemple (PowerShell) :

```powershell
$env:POSTGRES_PASSWORD="votre_mot_de_passe"
```

Exemple (Linux/macOS) :

```bash
export POSTGRES_PASSWORD="votre_mot_de_passe"
```

Base de données par défaut :

- URL : `jdbc:postgresql://localhost:5432/db_security`
- Utilisateur : `postgres`

---

## Démarrage

```bash
mvn clean package -DskipTests
mvn spring-boot:run
```

Ou avec le wrapper :

```bash
./mvnw spring-boot:run
```

L'API est disponible sur `http://localhost:8086`.

---

## Documentation API

La configuration OpenAPI est définie dans `config/OpenAPIConfiguration.java` (springdoc-openapi 3.3.1, compatible Spring Framework 7 / Spring Boot 4). Une fois l'API démarrée :

- Swagger UI : `http://localhost:8086/swagger-ui.html`
- Spécification OpenAPI 3.1 : `http://localhost:8086/v3/api-docs`

---

## Observabilité

| Endpoint | Accès | Contenu |
|---|---|---|
| `GET /actuator/health` | public | État global (`{"status":"UP"}`) ; utilisé par le healthcheck Docker et la CI. |
| `GET /actuator/health/liveness` · `/readiness` | public | Sondes de vivacité et de disponibilité. |
| `GET /actuator/health` (jeton `ADMIN`) | `ADMIN` | Détail des composants (base de données, espace disque). |
| `GET /actuator/info` | `ADMIN` | Métadonnées applicatives et de build (`build-info`). |

Seuls `health` et `info` sont exposés (`management.endpoints.web.exposure.include`). Les journaux d'audit `CHAT_AUDIT` restent sans PII (identifiant utilisateur, empreinte SHA-256 de la question, mode, latence).

---

## Endpoints principaux

### Authentification (`/api/v1/auth`)

| Méthode | Endpoint | Description |
|---|---|---|
| `POST` | `/api/v1/auth/register` | Inscription |
| `POST` | `/api/v1/auth/authenticate` | Connexion (jetons JWT) |
| `POST` | `/api/v1/auth/refresh-token` | Renouvellement du jeton |
| `POST` | `/api/v1/auth/refresh-token-cookie` | Renouvellement via cookie |
| `POST` | `/api/v1/auth/logout` | Déconnexion |
| `GET` | `/api/v1/auth/info` | Informations d'authentification |

### Ressources métier

| Domaine | Base de route | Description |
|---|---|---|
| Utilisateurs (admin) | `/api/v1/admin/users` | Gestion des comptes |
| Catégories (admin) | `/api/v1/admin/categories` | Référentiel des catégories |
| Questions | `/api/v1/questions` | Questions usagers (recherche, création, mise à jour) |
| Réponses officielles | `/api/v1/qa` | Q/R publiées et recherche |
| Signalements | `/api/v1/reports` | Signalements de Q/R |
| Notifications | `/api/v1/notifications` | Notifications utilisateur |
| Documents KB (admin) | `/api/v1/admin/kb/documents` | Import, indexation, approbation des PDF |
| Chat | `/api/v1/chat` | `POST /answer`, `POST /answer/stream` (SSE), `GET /search` |

> Les routes sont protégées par JWT et par rôles/privilèges selon le domaine. Les erreurs suivent un format JSON uniforme.

---

## Assistant documentaire (RAG)

- **Sources** : Q/R publiées et documents PDF approuvés uniquement.
- **Modes de réponse** : `OFFICIAL_QA`, `EXTRACTIVE`, `LLM` (optionnel), `NO_ANSWER`, `SMALLTALK`.
- **Indexation** : pgvector (`vector(1024)`, index HNSW cosinus) et recherche plein texte français/arabe.
- **Ingestion** : PDFBox, OCR Tesseract `fra+ara`, découpage 700/120, embeddings `bge-m3` via Ollama.
- **Garde-fous** : seuils de pertinence, refus explicite sans source, audit sans donnée personnelle.
- **Limite de débit** : 20 requêtes par minute et par utilisateur.
- **Streaming** : `POST /api/v1/chat/answer/stream` diffuse la réponse en SSE (`meta`/`delta`/`done`).

Détail complet : [README racine — RAG](../README.fr.md#rag) et [BPMN](../README.fr.md#bpmn).

---

## Structure du projet

```text
src/
  main/
    java/dz/benkadourkhaled/security/
      config/        Configuration sécurité, JWT, Flyway, propriétés
      controller/    Contrôleurs REST
      entities/      Entités JPA
      enums/         Énumérations
      exception/     Exceptions métier
      handlers/      Gestion des erreurs API
      payload/       DTO requêtes/réponses
      repository/    Accès aux données (JPA)
      service/       Interfaces et implémentations métier
      validation/    Validateurs
    resources/
      application.yml
      db/migration/  Migrations Flyway
  test/
    java/dz/benkadourkhaled/security/
      ...            Tests unitaires et intégration
```

---

## Tests

```bash
mvn test
```

La suite (49 tests) couvre notamment la sécurité, la détection de langue, la pertinence des Q/R, le découpage documentaire, le filtrage anti-hallucination, la recherche hybride, les salutations FR/AR (`ChatServiceImplTest`), ainsi que l'exposition contrôlée d'Actuator et la publication de la spécification OpenAPI (`PlatformEndpointsTest`).

Pour la non-régression fonctionnelle de bout en bout (mode de réponse, langue, Q/R citée, refus), voir le harnais d'évaluation RAG : [`scripts/rag-eval/run.py`](../scripts/rag-eval/run.py) et son [README](../scripts/rag-eval/README.fr.md).

---

## Sécurité

- Ne pas committer de secrets (mots de passe, clés JWT, jetons).
- Changer la clé JWT (`application.security.jwt.secret-key`) pour tout environnement partagé/production.
- Les journaux d'audit chat ne contiennent pas de PII (identifiant utilisateur + hash de question).
- Les documents PDF ne doivent être exposés au chatbot qu'après validation/approbation.
- Les réponses de l'assistant sont limitées aux sources officielles ; en l'absence de source fiable, l'API retourne un refus explicite.
