-- Lot E 4.4-4.6 — recherche hybride : pgvector + plein-texte français/arabe.
--
-- Hibernate (ddl-auto: update) crée les colonnes mappées par les entités AVANT
-- que ce script ne s'exécute (Flyway est un SmartInitializingSingleton), mais
-- il ne connaît ni le type `vector` ni les colonnes générées `tsv_*` : c'est
-- donc ce script qui les ajoute. Les gardes `IF NOT EXISTS` rendent la
-- migration rejouable sur une base déjà partiellement migrée (dev + CI).
--
-- `embedding` reste volontairement NON mappé dans JPA : les écritures/lectures
-- passent par du SQL natif (`?::vector`), ce qui évite un type utilisateur
-- Hibernate et garde le domaine indépendant de pgvector.
--
-- Les colonnes générées utilisent `to_tsvector(regconfig, text)`, immutable
-- (vérifié : provolatile = 'i'), condition requise par `GENERATED ... STORED`.

CREATE EXTENSION IF NOT EXISTS vector;

DO $$
BEGIN
    IF to_regclass('public.kb_documents') IS NOT NULL THEN
        ALTER TABLE kb_documents
            ADD COLUMN IF NOT EXISTS ingestion_status varchar(20) NOT NULL DEFAULT 'PENDING',
            ADD COLUMN IF NOT EXISTS approved boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS visibility varchar(20) NOT NULL DEFAULT 'INTERNAL',
            ADD COLUMN IF NOT EXISTS ocr_used boolean NOT NULL DEFAULT false,
            ADD COLUMN IF NOT EXISTS ocr_pages integer NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS chunk_count integer NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS error_message text,
            ADD COLUMN IF NOT EXISTS indexed_at timestamp with time zone;

        -- Le chat ne lit que les documents approuvés et indexés.
        CREATE INDEX IF NOT EXISTS idx_kb_documents_retrieval
            ON kb_documents (approved, status);
    END IF;

    IF to_regclass('public.kb_chunks') IS NOT NULL THEN
        ALTER TABLE kb_chunks
            ADD COLUMN IF NOT EXISTS token_count integer;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'kb_chunks'
              AND column_name = 'embedding'
        ) THEN
            ALTER TABLE kb_chunks ADD COLUMN embedding vector(1024);
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'kb_chunks'
              AND column_name = 'tsv_fr'
        ) THEN
            ALTER TABLE kb_chunks
                ADD COLUMN tsv_fr tsvector
                GENERATED ALWAYS AS (to_tsvector('french', coalesce(content, ''))) STORED;
        END IF;

        IF NOT EXISTS (
            SELECT 1 FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = 'kb_chunks'
              AND column_name = 'tsv_ar'
        ) THEN
            ALTER TABLE kb_chunks
                ADD COLUMN tsv_ar tsvector
                GENERATED ALWAYS AS (to_tsvector('arabic', coalesce(content, ''))) STORED;
        END IF;

        CREATE INDEX IF NOT EXISTS idx_kb_chunks_embedding_hnsw
            ON kb_chunks USING hnsw (embedding vector_cosine_ops)
            WITH (m = 16, ef_construction = 64);

        CREATE INDEX IF NOT EXISTS idx_kb_chunks_tsv_fr
            ON kb_chunks USING gin (tsv_fr);

        CREATE INDEX IF NOT EXISTS idx_kb_chunks_tsv_ar
            ON kb_chunks USING gin (tsv_ar);
    END IF;
END $$;
