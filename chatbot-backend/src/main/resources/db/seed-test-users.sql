-- ============================================================
-- Jeu d'utilisateurs de test pour le back-end sécurité.
--
-- Insère DIRECTEMENT dans la base `db_security` :
--   * les privilèges (privilege)
--   * les rôles (role)
--   * la matrice rôle <-> privilège (role_privileges)
--   * les comptes (_user) avec de VRAIS hashs BCrypt
--     (Spring Security BCryptPasswordEncoder, format $2a$10$...)
--
-- Le script est IDEMPOTENT : on peut le rejouer sans erreur ni doublon.
--
-- Exécution :
--   psql -U postgres -d db_security -f seed-test-users.sql
--   (le mot de passe de connexion est demandé, ou via PGPASSWORD)
--
-- Correspondance front (src/lib/auth.ts > ROLES) :
--   USER       -> agent       (saisie rapide, mes saisies, réponses officielles)
--   SUPERVISOR -> supervisor  (+ ranking, pipeline, dashboard, qualité données)
--   ADMIN      -> admin       (toutes les routes)
-- ============================================================

BEGIN;

-- ------------------------------------------------------------
-- 1. Privilèges
-- ------------------------------------------------------------
INSERT INTO privilege (name) VALUES
    ('READ_PRIVILEGE'),
    ('WRITE_PRIVILEGE'),
    ('UPDATE_PRIVILEGE'),
    ('DELETE_PRIVILEGE')
ON CONFLICT (name) DO NOTHING;

-- ------------------------------------------------------------
-- 2. Rôles
-- ------------------------------------------------------------
INSERT INTO role (name) VALUES
    ('USER'),
    ('SUPERVISOR'),
    ('ADMIN')
ON CONFLICT (name) DO NOTHING;

-- ------------------------------------------------------------
-- 3. Matrice rôle -> privilèges
-- ------------------------------------------------------------
INSERT INTO role_privileges (role_id, privilege_id)
SELECT r.id, p.id
FROM role r
JOIN privilege p
  ON (r.name = 'USER'       AND p.name IN ('READ_PRIVILEGE', 'WRITE_PRIVILEGE'))
  OR (r.name = 'SUPERVISOR' AND p.name IN ('READ_PRIVILEGE', 'WRITE_PRIVILEGE', 'UPDATE_PRIVILEGE'))
  OR (r.name = 'ADMIN'      AND p.name IN ('READ_PRIVILEGE', 'WRITE_PRIVILEGE', 'UPDATE_PRIVILEGE', 'DELETE_PRIVILEGE'))
ON CONFLICT (role_id, privilege_id) DO NOTHING;

-- ------------------------------------------------------------
-- 4. Comptes de test
--    (_user.id n'a pas de valeur par défaut -> nextval('_user_seq'))
-- ------------------------------------------------------------
INSERT INTO _user (id, firstname, lastname, email, password, role_id)
SELECT nextval('_user_seq'), v.firstname, v.lastname, v.email, v.password, r.id
FROM (VALUES
    ('Amine',   'Khelifi',  'agent@demo.example',        '$2a$10$1UZCmtAJjKDUCFt8W0JRa.35zXIK9z9qSHUckX5g5DPjUlMgb6M7i', 'USER'),
    ('Nabil',   'Hamdi',    'agent2@demo.example',       '$2a$10$1UZCmtAJjKDUCFt8W0JRa.35zXIK9z9qSHUckX5g5DPjUlMgb6M7i', 'USER'),
    ('Yasmine', 'Boudali',  'superviseur@demo.example',  '$2a$10$k8EMt7gbzZox16LPNz3mgeRXn41PG8.lUIZVe6iJzicgDnsyDJHZ2', 'SUPERVISOR'),
    ('Salima',  'Merabet',  'superviseur2@demo.example', '$2a$10$k8EMt7gbzZox16LPNz3mgeRXn41PG8.lUIZVe6iJzicgDnsyDJHZ2', 'SUPERVISOR'),
    ('Karim',   'Meziane',  'admin@demo.example',        '$2a$10$FwgqZLMY7WgUD/ND8E8.n.WHY9w1xMusk.Ch4AeZsy5TbPHYDtz/e', 'ADMIN'),
    ('Rachid',  'Belkacem', 'admin2@demo.example',       '$2a$10$FwgqZLMY7WgUD/ND8E8.n.WHY9w1xMusk.Ch4AeZsy5TbPHYDtz/e', 'ADMIN')
) AS v(firstname, lastname, email, password, role_name)
JOIN role r ON r.name = v.role_name
WHERE NOT EXISTS (SELECT 1 FROM _user u WHERE u.email = v.email);

-- ------------------------------------------------------------
-- 5. Réaligne la séquence (la colonne id n'a pas de default)
-- ------------------------------------------------------------
SELECT setval('_user_seq', GREATEST((SELECT COALESCE(MAX(id), 1) FROM _user), 1));

COMMIT;

-- ------------------------------------------------------------
-- Vérification
-- ------------------------------------------------------------
-- SELECT u.id, u.email, u.firstname, u.lastname, r.name AS role
-- FROM _user u JOIN role r ON r.id = u.role_id
-- ORDER BY u.id;
