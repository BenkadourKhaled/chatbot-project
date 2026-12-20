-- ============================================================
-- CNAS — Index de performance.
--
-- Les tables creees par Hibernate (ddl-auto: update) n'ont que la cle
-- primaire. Or toutes les listes trient/filtrent sur ces colonnes :
-- sans index, PostgreSQL fait un scan complet de table + un tri a
-- chaque requete. Ce script ajoute les index manquants.
--
-- Effet attendu : suppression des tris et des scans sequentiels sur
-- les endpoints les plus sollicites (/questions, /qa, /reports) et
-- sur la recherche d'utilisateur faite a chaque requete authentifiee.
--
-- Idempotent : CREATE INDEX IF NOT EXISTS -> rejouable sans erreur.
--
-- Execution :
--   psql -U postgres -d db_security -f performance-indexes.sql
-- ============================================================

-- Authentification : findByEmail() est appele a CHAQUE requete.
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_email ON _user (email);

-- Questions (saisie rapide, ranking, dashboard, qualite, mes saisies).
CREATE INDEX IF NOT EXISTS idx_questions_volume ON questions (volume);
CREATE INDEX IF NOT EXISTS idx_questions_created_at ON questions (created_at);
CREATE INDEX IF NOT EXISTS idx_questions_status ON questions (status);

-- Paires Q/R (reponses officielles, ranking).
CREATE INDEX IF NOT EXISTS idx_qa_pairs_status_updated ON qa_pairs (status, updated_at);
CREATE INDEX IF NOT EXISTS idx_qa_pairs_updated_at ON qa_pairs (updated_at);

-- Signalements.
CREATE INDEX IF NOT EXISTS idx_qa_reports_qa_id ON qa_reports (qa_id);
CREATE INDEX IF NOT EXISTS idx_qa_reports_created_at ON qa_reports (created_at);
