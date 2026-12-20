-- Lot D 4.3 — base documentaire (ingestion PDF).
--
-- Décision D1-C de la roadmap : itération 0 SANS pgvector ni embeddings. Ces
-- deux tables portent uniquement le document et ses futurs segments ; les
-- colonnes `tsv`/`embedding` (recherche hybride 4.6) et l'index HNSW seront
-- ajoutés par une migration ultérieure, quand pgvector sera installé et la
-- décision d'hébergement (D1/D6) tranchée.
--
-- Hibernate (ddl-auto: update) crée les tables depuis les entités AVANT que ce
-- ticket ne s'exécute (Flyway est un SmartInitializingSingleton). Les gardes
-- `to_regclass` rendent chaque objet opportuniste — même logique que V2 : sur
-- une base neuve Hibernate a déjà tout créé et le script ne fait rien ; sur une
-- base sans Hibernate (bascule ddl-auto=validate prévue en 4.1) le DDL complet
-- recrée le schéma. Aucun `IF NOT EXISTS` : PostgreSQL émettrait un AVIS
-- « relation existe déjà » que Flyway journalise en WARN à chaque démarrage.
--
-- Fichiers : les PDF ne sont PAS stockés en base (ni bytea ni objet) ; le
-- serveur local les range sous `application.kb.storage-dir` avec leur sha256
-- comme nom. `sha256` est unique : un même fichier importé deux fois donne la
-- même ligne (idempotence).

DO $$
BEGIN
    IF to_regclass('public.kb_documents') IS NULL THEN
        CREATE TABLE kb_documents (
            id uuid PRIMARY KEY,
            file_name text NOT NULL,
            sha256 varchar(64) NOT NULL,
            mime_type varchar(100) NOT NULL,
            size_bytes bigint NOT NULL,
            pages integer NOT NULL,
            text_chars integer NOT NULL,
            status varchar(20) NOT NULL,
            uploaded_by bigint,
            created_at timestamp with time zone NOT NULL DEFAULT now()
        );
    END IF;

    IF to_regclass('public.ux_kb_documents_sha256') IS NULL THEN
        CREATE UNIQUE INDEX ux_kb_documents_sha256 ON kb_documents (sha256);
    END IF;

    IF to_regclass('public.idx_kb_documents_created_at') IS NULL THEN
        CREATE INDEX idx_kb_documents_created_at ON kb_documents (created_at DESC);
    END IF;

    IF to_regclass('public.kb_chunks') IS NULL THEN
        CREATE TABLE kb_chunks (
            id uuid PRIMARY KEY,
            document_id uuid NOT NULL REFERENCES kb_documents (id) ON DELETE CASCADE,
            page integer NOT NULL,
            chunk_index integer NOT NULL,
            content text NOT NULL,
            created_at timestamp with time zone NOT NULL DEFAULT now()
        );
    END IF;

    IF to_regclass('public.idx_kb_chunks_document') IS NULL THEN
        CREATE INDEX idx_kb_chunks_document ON kb_chunks (document_id, page, chunk_index);
    END IF;
END $$;
