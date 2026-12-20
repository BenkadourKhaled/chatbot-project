-- ============================================================
-- CNAS — Notification demo: attribue les questions existantes.
--
-- La propriété (« user_id ») est renseignée automatiquement pour
-- toute question créée depuis l'interface. Les lignes insérées par
-- SQL (jeu de démonstration) n'ont pas d'auteur : ce script les
-- attribue au compte agent afin que les notifications « changement
-- de statut de mes saisies » / « publiée en Q/R » soient testables.
--
-- Idempotent : ne touche que les lignes sans propriétaire.
-- Exécution :
--   psql -U postgres -d db_security -f seed-notification-ownership.sql
-- ============================================================

BEGIN;

UPDATE questions q
SET user_id = u.id
FROM _user u
WHERE u.email = 'agent@cnas.dz'
  AND q.user_id IS NULL;

COMMIT;
