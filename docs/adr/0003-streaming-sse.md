# ADR-0003 — Streaming SSE pour l'assistant

- **Statut** : Acceptée
- **Date** : 2026-12-27
- **Portée** : `ChatController` (`POST /api/v1/chat/answer/stream`), `Chatbot.tsx`, `nginx.conf`, proxy Vite

## Contexte

Une réponse sourcée peut être longue (extrait de PDF, réponse bilingue). Attendre la fin du calcul avant d'afficher quoi que ce soit dégrade la perception de réactivité, en particulier sur les connexions lentes. L'application est servie par Vite en développement et par nginx en Docker, derrière un proxy `/api`.

## Décision

1. **Endpoint dédié en `text/event-stream`** : `POST /api/v1/chat/answer/stream` (authentifié) renvoie un `SseEmitter` et émet des événements nommés :
   - `meta` : mode de réponse, langue détectée, sources, réponses officielles, questions de suivi, avertissement, latence ;
   - `delta` : fragments successifs du texte de la réponse ;
   - `done` : réponse complète ;
   - `error` : erreur de flux.
2. **Client `fetch` + lecture du flux.** Le front lit le flux avec `fetch` et `ReadableStream` (pas `EventSource`, qui ne permet pas de `POST` avec en-tête `Authorization`), annule la requête au démontage ou à la question suivante (`AbortController`).
3. **Proxy sans mise en tampon.** Le proxy `/api` de Vite et `proxy_buffering off` dans `nginx.conf` laissent passer les événements au fil de l'eau.
4. **Endpoint JSON conservé** (`POST /api/v1/chat/answer`) pour les clients simples et les tests.

## Conséquences

- **Positives** : affichage progressif, latence perçue réduite, un seul aller-retour HTTP, compatible avec le JWT en en-tête.
- **Coûts / vigilance** : les proxys doivent désactiver le buffering (sinon tout arrive à la fin) ; le composant gère l'abandon et les erreurs de flux ; les tests E2E vérifient l'en-tête `Content-Type: text/event-stream` et la fin du streaming.

## Alternatives écartées

- **`EventSource`** : limité à `GET`, pas d'en-tête `Authorization` exploitable.
- **WebSocket** : surdimensionné pour un flux requête/réponse unique, introduit un état serveur supplémentaire.
- **Réponse JSON unique** : plus simple, mais moins réactive et pas de retour visuel pendant la recherche.
