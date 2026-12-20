-- Lot C — index trigrammes de la recherche paginée (pg_trgm).
--
-- Entretenus pour les prédicats LIKE "%q%" (aiguille déjà minuscule envoyée
-- par les services) des deux moteurs paginés serveur :
--   QuestionServiceImpl.specOf : lower(label), lower(formulation_ar),
--                                lower(formulation_darija)
--   QaServiceImpl.specOf       : lower(ref_question_fr), lower(ref_question_ar)
-- Un index d'expression `gin ((lower(col)) gin_trgm_ops)` sert exactement ce
-- prédicat (mesuré sur 50 000 lignes, psql EXPLAIN ANALYZE) : seq scan
-- 23,4 ms -> Bitmap Index Scan 0,11 ms (~x210).
--
-- Cas `variants` (text[]), un tiers du prédicat Q/R : la comparaison passe
-- par lower(array_to_string(variants, ' ')), or array_to_string est marquée
-- STABLE dans pg_proc et un index n'accepte que des fonctions IMMUTABLE :
-- aucun index possible en l'état, cette branche reste en lecture séquentielle
-- (bitmap OR avec les branches indexées). À réexaminer si le besoin devient
-- mesurable (fonction IMMUTABLE dédiée + plan, ou colonne générée).
--
-- Coordination avec hibernate (ddl-auto: update) : le contexte Flyway démarre
-- AVANT l'EntityManagerFactory. Sur une base préexistante (dev + CI), le
-- baseline est marqué à la version 1 (baseline-on-migrate) et ce ticket
-- s'applique. Sur une base totalement neuve, les tables peuvent être absentes
-- au moment de ce script : les bloques DO protégés rendent chaque index
-- opportuniste (créés si la table existe déjà à ce boot ; hibernate créera
-- les tables ensuite, sans ces index tant qu'un ticket plus tardif — ou un
-- basculement ddl-auto=validate après une passe de recréation — ne les
-- recrée).
CREATE EXTENSION IF NOT EXISTS pg_trgm;

DO $$
BEGIN
    IF to_regclass('public.questions') IS NOT NULL THEN
        CREATE INDEX IF NOT EXISTS idx_questions_label_trgm
            ON questions USING gin ((lower(label)) gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_questions_formulation_ar_trgm
            ON questions USING gin ((lower(formulation_ar)) gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_questions_formulation_darija_trgm
            ON questions USING gin ((lower(formulation_darija)) gin_trgm_ops);
    END IF;
    IF to_regclass('public.qa_pairs') IS NOT NULL THEN
        CREATE INDEX IF NOT EXISTS idx_qa_pairs_ref_question_fr_trgm
            ON qa_pairs USING gin ((lower(ref_question_fr)) gin_trgm_ops);
        CREATE INDEX IF NOT EXISTS idx_qa_pairs_ref_question_ar_trgm
            ON qa_pairs USING gin ((lower(ref_question_ar)) gin_trgm_ops);
    END IF;
END $$;
