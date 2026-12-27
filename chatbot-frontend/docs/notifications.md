# Centre de notifications — Portail Agent & Guichet

Cloche dans l'en-tête + panneau déroulant : l'utilisateur voit ce qui a bougé
sur **ses** saisies et sur la qualité des données, sans quitter son écran.

- Front : `src/features/notifications/NotificationBell.tsx`,
  `src/lib/api/notifications.ts` (montée dans `src/components/Header.tsx`).
- Back : `Notification` / `NotificationRepository` / `NotificationService`
  (+impl) / `NotificationController`, paquetage `dz.benkadourkhaled.security`.

---

## 1. Événements et destinataires

| Type (`type`) | Émis quand | Destinataire | Lien profond |
|---|---|---|---|
| `QA_PUBLISHED` | un Q/R passe à `published` (`QaServiceImpl.create/update`) | **propriétaire(s)** des questions sources (`source_question_ids`) | `#official-answers?id=<qa>` |
| `STATUS_CHANGED` | le statut d'une question change (`QuestionServiceImpl.patch`) | **propriétaire** de la question | `#my-entries` |
| `NEW_QUESTION` | une question est créée (`QuestionServiceImpl.create`) | **superviseurs + administrateurs** | `#pipeline` |
| `DATA_QUALITY` | question créée sans catégorie, ou sans formulation AR ou variante complémentaire ; ou volume ≥ 5 avec statut `NEW` | **superviseurs + administrateurs** | `#data-quality` |

Règles complémentaires :

- L'**acteur** d'une action n'est jamais notifié de sa propre action (créer une
  question en tant que superviseur ne s'auto-notifie pas).
- Un passage à `PUBLISHED` ne produit **pas** de `STATUS_CHANGED` : `QA_PUBLISHED`
  porte un lien plus précis ; les deux doubleraient la notification d'une même
  action.
- Les **doublons** ne déclenchent pas de notification à la création : la
  détection coûterait une requête par ligne (imports de 50 000 lignes). Ils
  restent visibles dans l'écran **Qualité des données**, qui les calcule en SQL.

## 2. Contrat HTTP

| Méthode | Chemin | Réponse |
|---|---|---|
| `GET` | `/api/v1/notifications?limit=30` | `{ items: Notification[], unread: number }` |
| `POST` | `/api/v1/notifications/{id}/read` | `204` |
| `POST` | `/api/v1/notifications/read-all` | `204` |

```jsonc
// Notification
{
  "id": "uuid",
  "type": "DATA_QUALITY",          // STATUS_CHANGED | QA_PUBLISHED | NEW_QUESTION | DATA_QUALITY
  "ref_type": "question",          // question | qa
  "ref_id": "uuid",                // cible du lien profond
  "label": "Renouvellement d'abonnement",  // instantané du libellé métier
  "status": "NEW",                 // statut résultant (STATUS_CHANGED / NEW_QUESTION)
  "issue": "no-category",          // code d'anomalie (DATA_QUALITY)
  "created_at": "2026-10-15T09:12:00Z",
  "read": false
}
```

- Toutes les routes sont **clôturées sur l'identifiant de l'appelant** : aucun
  paramètre ne permet d'adresser les notifications d'un autre utilisateur.
- `limit` est borné à 100 (défaut 30).
- Le champ `user_id` n'est **jamais** exposé.

## 3. Modèle de données

Table `notifications` (créée par `ddl-auto: update`), une ligne **par
destinataire** :

`id (uuid)`, `user_id (bigint, not null)`, `type (text, not null)`,
`ref_type (text)`, `ref_id (uuid)`, `label (text)`, `status (text)`,
`issue (text)`, `created_at (timestamptz)`, `read_at (timestamptz)`.

Index : `(user_id, created_at)` pour le flux, `(user_id, read_at)` pour le
compteur non-lu et le « tout marquer comme lu ».

Propriété des questions : `questions.user_id (bigint, nullable)`, renseigné
**depuis le jeton** à la création (jamais depuis le corps de la requête). Les
lignes plus anciennes restent à `NULL` et ne génèrent donc pas d'événement.

### Anti-bruit (deux garde-fous)

1. **Regroupement tant que non lu** — avant d'insérer, on cherche une
   notification **non lue** de même portée : `(user, type, ref_id)` pour
   `STATUS_CHANGED` / `QA_PUBLISHED`, `(user, type)` pour `NEW_QUESTION`,
   `(user, type, issue)` pour `DATA_QUALITY`. Si elle existe, la ligne est
   **rafraîchie** (libellé + horodatage) au lieu d'en créer une seconde. Conséquence :
   une rafale de « +1 » ou d'import ne produit **qu'une** ligne non lue par
   portée, et le compteur reste honnête (1).
2. **Garde de rafale en mémoire (20 s)** — pendant un import, `questionCreated`
   est appelé une fois par ligne ; au-delà de 20 s, la même portée est ignorée
   **sans requête SQL**. Sans ce garde, 50 000 lignes exécuteraient chacune une
   lecture pour chaque superviseur.

**Rétention** : purge opportuniste (au plus une fois par 6 h) des lignes de plus
de **90 jours** — un flux d'activité, pas une archive.

## 4. Comportement front

- **Interrogation** : `GET /notifications?limit=30` au montage puis toutes les
  **60 s**, **suspendue quand l'onglet est masqué** (`document.hidden`), et
  rafraîchie immédiatement au retour (`visibilitychange`).
- **Cache** : réponse passée par `src/lib/api/cache.ts` (TTL 20 s) ; les
  marquages « lu » invalident le préfixe `notifications:`. Le badge est mis à
  jour de façon **optimiste** au clic, sans attendre le serveur.
- **Liens profonds** : voir le tableau §1 ; `QA_PUBLISHED` utilise
  `openQaDetail()` (`#official-answers?id=…`) et ouvre donc directement la fiche.
  Si l'utilisateur n'a pas accès à la route cible, la notification est marquée
  lue et le panneau se ferme (pas de navigation).
- **Langue** : aucun libellé n'est stocké en base. Le front compose la phrase
  depuis `src/config/i18n.ts` (`notifications.*`) et affiche le libellé métier
  (snapshot serveur) sur une seconde ligne. Le statut et le code d'anomalie sont
  résolus par les libellés **déjà existants** (`config.statuses`,
  `data-quality.*`).

### Accessibilité (WCAG 2.1 AA)

- Bouton : `aria-label` incluant le nombre non lu, `aria-expanded`,
  `aria-haspopup="true"`.
- Panneau : `role="region"` + `aria-label`, focus déplacé à l'ouverture,
  fermeture par `Échap` (focus rendu à la cloche) ou clic extérieur.
- Compteur non lu annoncé via une zone `role="status" aria-live="polite"`
  **uniquement quand il change** (une interrogation sans nouveauté reste muette).
- Icônes `aria-hidden`, indicateur « non lu » purement visuel non annoncé.
- Utilise exclusivement des utilitaires logiques (`end-*`, `text-start`) : le
  panneau est correct en RTL.

## 5. Données personnelles

Aucune donnée personnelle ne transite ni n'est stockée : le contenu est un
**libellé métier** (texte de la question collectée, déjà filtré par la DLP à la
saisie), un code de statut, un code d'anomalie et des identifiants opaques. Ni
nom d'agent, ni numéro de compte, ni information personnelle. Les sondes vérifient que
la réponse n'expose que les clés attendues.

## 6. Vérifier

Comptes de test (base `db_security`), voir
`spring-boot-.../src/main/resources/db/seed-test-users.sql` :

| Compte | Mot de passe | Rôle | Voit |
|---|---|---|---|
| `agent@demo.example` | `agent123` | agent | `STATUS_CHANGED`, `QA_PUBLISHED` |
| `superviseur@demo.example` | `super123` | superviseur | `NEW_QUESTION`, `DATA_QUALITY` |
| `admin@demo.example` | `admin123` | admin | `NEW_QUESTION`, `DATA_QUALITY` |

> **Transport** : le back authentifie **d'abord par le cookie `jwt`**, le
> `Authorization: Bearer` n'étant qu'un repli (`JwtAuthenticationFilter`).
> Le front n'envoie jamais de cookie (`credentials: 'omit'`) et s'appuie donc sur
> l'en-tête. Tout client de test doit faire pareil, sinon un cookie laissé par un
> autre compte prend le dessus et fausse le diagnostic.

Le jeu de démonstration n'a pas d'auteur : `seed-notification-ownership.sql`
attribue les questions existantes au compte agent (idempotent) pour que
« changement de statut de mes saisies » soit testable.

Parcours manuel : se connecter en **agent**, saisir une question (sans catégorie)
→ se reconnecter en **superviseur** : la cloche doit afficher 2 non-lues
(`NEW_QUESTION` + `DATA_QUALITY`). En superviseur, passer la question en
`IN_REVIEW` puis publier un Q/R → l'agent reçoit `STATUS_CHANGED` puis
`QA_PUBLISHED` (dont le clic ouvre la fiche).

## 7. Coût mesuré

| Indicateur | Valeur |
|---|---|
| `GET /notifications` (30 éléments) | 559–997 B brut, **≈ 0,3 kB gzip** |
| Fréquence | 1 requête / 60 s, **nulle** onglet masqué |
| Poids dans le bundle d'entrée | **+2,9 kB gzip** (76,78 → 79,67 kB / 150) |

## 8. Limites connues

- Les notifications sont **propres à la base locale** : aucun envoi par e-mail ni
  push système (choix explicite : centre in-app uniquement).
- Pas de « marquer comme non lu » ni de suppression côté utilisateur (la purge
  est temporelle).
- Les questions antérieures à l'introduction de `user_id` ne génèrent pas de
  notification « propriétaire » (auteur inconnu).
