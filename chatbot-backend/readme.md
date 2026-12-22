# CNAS — API Back-End (Sécurité & Gestion)

API REST Spring Boot assurant l'authentification, la gestion des utilisateurs et référentiels, et les services métier du portail agent/guichet CNAS : questions, réponses officielles, notifications, base documentaire et assistant de réponse sourcée.

> Documentation d'architecture, de la base PostgreSQL/pgvector, du RAG et des processus BPMN : [README racine](../README.md).

## Fonctionnalités

- **Authentification JWT** : connexion, renouvellement de jeton (refresh token), déconnexion, cookies HTTP-only.
- **Autorisations** : contrôle d'accès par rôles (`ADMIN`, `USER`) et privilèges.
- **Administration** : gestion des comptes utilisateurs (création, rôle, activation/désactivation, réinitialisation de mot de passe) et des catégories.
- **Questions / Réponses officielles** : saisie des questions, recherche paginée, publication de réponses officielles (Q/R), signalements.
- **Notifications** : flux de notifications in-app par utilisateur.
- **Base documentaire (RAG)** : import de PDF, extraction de texte/OCR, découpage, indexation vectorielle (pgvector) et approbation avant exposition.
- **Assistant (chat)** : réponse fondée sur les Q/R publiées et les documents approuvés, avec sources citées et refus explicite en l'absence de source officielle.

## Stack technique

| Composant | Technologie |
|---|---|
| Langage | Java 17 |
| Framework | Spring Boot 4.0.1, Spring Security 7 |
| Persistance | Spring Data JPA, PostgreSQL |
| Migrations | Flyway |
| Authentification | JWT (jjwt 0.11.5), refresh token en base |
| Recherche vectorielle | pgvector (PostgreSQL) |
| PDF / OCR | Apache PDFBox, Tess4J |
| Documentation API | SpringDoc OpenAPI |
| Build | Maven |

## Prérequis

- JDK 17+
- Maven 3.9+ (ou wrapper `mvnw`)
- PostgreSQL 12+ avec les extensions `vector` (pgvector) et `pg_trgm`
- Ollama avec le modèle d'embedding `bge-m3` (indexation et recherche vectorielle)
- Tesseract OCR (optionnel, pour l'OCR des PDF scannés ; données `tessdata/` fournies)

## Configuration

La configuration principale se trouve dans `src/main/resources/application.yml`.

Variables d'environnement utiles :

| Variable | Description |
|---|---|
| `POSTGRES_PASSWORD` | Mot de passe PostgreSQL (requis) |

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

## Documentation API

La documentation OpenAPI/Swagger (si activée dans l'environnement) est exposée par SpringDoc :

```text
http://localhost:8086/swagger-ui.html
```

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
| Chat | `/api/v1/chat` | `POST /answer`, `GET /search` |

> Les routes sont protégées par JWT et par rôles/privilèges selon le domaine.

## Assistant documentaire (RAG)

- **Sources** : Q/R publiées et documents PDF approuvés uniquement.
- **Modes de réponse** : `OFFICIAL_QA`, `EXTRACTIVE`, `LLM` (optionnel), `NO_ANSWER`.
- **Indexation** : pgvector (`vector(1024)`, index HNSW cosinus) et recherche plein texte français/arabe.
- **Ingestion** : PDFBox, OCR Tesseract `fra+ara`, découpage 700/120, embeddings `bge-m3` via Ollama.
- **Garde-fous** : seuils de pertinence, refus explicite sans source, audit sans donnée personnelle.
- **Limite de débit** : 20 requêtes par minute et par utilisateur.

Détail complet : [README racine — RAG](../README.md#rag).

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

## Tests

```bash
mvn test
```

## Sécurité

- Ne pas committer de secrets (mots de passe, clés JWT, jetons).
- Changer la clé JWT (`application.security.jwt.secret-key`) pour tout environnement partagé.
- Les journaux d'audit chat ne contiennent pas de PII (identifiant utilisateur + hash de question).
- Les documents PDF ne doivent être exposés au chatbot qu'après validation/approbation.
