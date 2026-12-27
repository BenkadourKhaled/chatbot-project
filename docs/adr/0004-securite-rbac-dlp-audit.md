# ADR-0004 — Sécurité par défaut : RBAC, DLP à la saisie, audit sans PII, limitation de débit

- **Statut** : Acceptée
- **Date** : 2026-12-27
- **Portée** : `SecurityConfiguration`, `ChatController`, `ChatRateLimiter`, `ChatAuditService`, `dlp.ts`, `auth.ts`

## Contexte

Le portail manipule des questions d'usagers (qui peuvent contenir des données personnelles : numéro de téléphone, e-mail, numéro de compte) et des documents internes. Les accès sont répartis entre agents, superviseurs et administrateurs. Les journaux d'exploitation ne doivent pas devenir une fuite de données.

## Décision

1. **Authentification et autorisation** : JWT d'accès (15 min) + refresh token (15 jours), mots de passe hachés en BCrypt. Contrôle d'accès par rôles (`USER`, `SUPERVISOR`, `ADMIN`) et privilèges (`READ_PRIVILEGE`, `WRITE_PRIVILEGE`, `DELETE_PRIVILEGE`), vérifié côté serveur (`@PreAuthorize`, `SecurityFilterChain`) et reflété côté interface (matrice de routes et barre latérale).
2. **CORS restreint** : liste blanche d'origines via `application.security.cors.allowed-origins` / `CORS_ALLOWED_ORIGINS` (Vite, preview E2E, nginx Docker).
3. **DLP à la saisie** : les règles de détection sont configurables (admin) et appliquées dans le navigateur avant tout appel réseau (`checkDlp`). Une règle `block` empêche l'envoi (« Question non envoyée ») et la question sensible n'entre pas dans le fil ; une règle `warn` avertit sans bloquer. Règles par défaut : numéro de compte `\d{4}[-\s]?\d{3}[-\s]?\d{3}` (blocage), téléphone `0[567]\d{8}` et e-mail (avertissement).
4. **Limitation de débit** : 20 questions par minute et par utilisateur (ou par adresse IP si non authentifié), fenêtre fixe en mémoire (`ChatRateLimiter`), réponse `429`.
5. **Audit sans PII** : chaque réponse journalise un événement `CHAT_AUDIT` avec l'identifiant utilisateur, l'empreinte **SHA-256** de la question normalisée, sa longueur, la langue, le mode, la Q/R source, la catégorie, le nombre de sources et la latence — jamais le texte de la question.
6. **Secrets par variables d'environnement** : le mot de passe de la base et la configuration JWT sont surchargeables ; aucun secret réel n'est versionné.

## Conséquences

- **Positives** : défense en profondeur (UI + API), aucune PII dans les journaux, protection contre les rafales et l'abus, rôles étanches.
- **Coûts / vigilance** : la limitation de débit est en mémoire et donc propre à chaque instance (un cache partagé serait requis pour un déploiement multi-instances) ; la DLP côté client est contournable par un appel direct à l'API — elle protège l'usage normal, pas un attaquant authentifié ; la clé JWT de développement doit être remplacée en production.

## Alternatives écartées

- **DLP uniquement serveur** : trop tardive (la donnée a déjà transité) et moins pédagogique pour l'agent.
- **Limitation de débit par passerelle uniquement** : non disponible dans tous les déploiements ; le garde-fou applicatif reste utile.
- **Journaliser la question complète pour la qualité** : rejeté pour des raisons de confidentialité ; l'empreinte SHA-256 permet de dédupliquer les questions sans les exposer.
