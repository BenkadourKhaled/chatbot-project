# ADR-0008 — Observabilité Actuator et OpenAPI 3 avec springdoc 3

- **Statut** : Acceptée
- **Date** : 2026-12-27
- **Portée** : `pom.xml`, `application.yml`, `SecurityConfiguration`, `Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml`, `PlatformEndpointsTest`

## Contexte

Deux manques ont été constatés lors de la mise en place de la CI et de Docker :

1. **Aucune sonde applicative.** Le healthcheck Docker se contentait d'ouvrir une socket TCP sur le port 8086 : il ne vérifiait ni la base de données ni l'état réel de l'application. `/actuator/health` n'existait pas.
2. **Documentation OpenAPI inopérante.** `springdoc-openapi` 2.2.0 (ligne Spring Framework 6) échouait au démarrage de la génération sur Spring Framework 7 / Spring Boot 4 (`NoSuchMethodError` sur `ControllerAdviceBean`) : `/v3/api-docs` répondait `500`, et Swagger UI était inutilisable.

## Décision

1. **Spring Boot Actuator** avec une exposition minimale : `management.endpoints.web.exposure.include: health,info` (les autres endpoints — `env`, `beans`, `metrics`, `heapdump`… — restent masqués).
2. **Santé publique, détail protégé** :
   - `GET /actuator/health`, `/actuator/health/liveness` et `/actuator/health/readiness` sont publics et ne renvoient que le statut global (`{"status":"UP"}`) ;
   - le détail des composants (base de données, espace disque) est réservé au rôle `ADMIN` (`show-details: when_authorized`, `roles: ADMIN`) ;
   - `/actuator/info` est réservé à `ADMIN` ; toute autre route `/actuator/**` exige `ADMIN` dans la chaîne de sécurité.
3. **Healthcheck applicatif** : l'image Docker installe `curl` et déclare un `HEALTHCHECK` sur `GET /actuator/health` (`"status":"UP"`) ; Docker Compose hérite de ce healthcheck, et la CI attend le même signal avant de lancer le seed et les tests E2E.
4. **Métadonnées de build** : le plugin `spring-boot-maven-plugin` génère `META-INF/build-info.properties` (`build-info`), exposé avec `info.app.*` par `/actuator/info`.
5. **Montée de springdoc vers 3.3.1**, ligne compatible Spring Boot 4 : `/v3/api-docs` publie une spécification OpenAPI 3.1 (36 chemins) et `/swagger-ui.html` est fonctionnel. La disponibilité de ces endpoints est verrouillée par `PlatformEndpointsTest` (MockMvc + sécurité réelle).
6. **Pas d'endpoint public supplémentaire** : seuls les endpoints nécessaires aux sondes et à la documentation sont ouverts.

## Conséquences

- **Positives** : santé fiable (vérifie la base), sondes Kubernetes-ready, image auto-surveillée, documentation interactive exploitable par un recruteur ou un intégrateur, non-régression couverte par les tests.
- **Coûts / vigilance** : `curl` ajouté à l'image runtime ; `/actuator/health` dépend de PostgreSQL (une base indisponible passe l'application en `DOWN`, comportement voulu pour la disponibilité) ; pas encore de métriques Prometheus ni de tracing (hors périmètre).

## Alternatives écartées

- **Rester sur springdoc 2.x** : incompatible Spring Boot 4, aurait imposé un retour à Spring Boot 3.
- **Spécification OpenAPI statique écrite à la main** : se désynchronise du code ; la génération automatique + test est plus fiable.
- **Exposer tous les endpoints Actuator** : fuite d'informations (variables, beans, configuration) sans besoin opérationnel.
- **Healthcheck TCP seul** : ne détecte pas une base indisponible ou un contexte dégradé.
