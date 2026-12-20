-- Lot E 4.7 — réponse officielle arabe dédiée.
--
-- Hibernate (ddl-auto: update) crée la colonne depuis l'entité QaPair AVANT
-- l'exécution de Flyway. Le contrôle information_schema évite le NOTICE
-- PostgreSQL « column already exists » que Flyway journalise en WARN à chaque
-- migration ; ce script reste la source de vérité pour une base migrée sans
-- Hibernate (cible ddl-auto: validate).
--
-- La colonne est nullable : les lignes existantes et le formulaire ADMIN actuel
-- ne portent que le texte français. Le chatbot conserve alors le repli étiqueté
-- « الجواب الرسمي (بالفرنسية): ».

DO $$
BEGIN
    IF to_regclass('public.qa_pairs') IS NOT NULL THEN
        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'qa_pairs'
              AND column_name = 'official_answer_ar'
        ) THEN
            ALTER TABLE public.qa_pairs ADD COLUMN official_answer_ar text;
        END IF;

        EXECUTE 'COMMENT ON COLUMN public.qa_pairs.official_answer_ar IS '
             || quote_literal('Arabic version of the official answer (optional).');
    END IF;
END $$;
