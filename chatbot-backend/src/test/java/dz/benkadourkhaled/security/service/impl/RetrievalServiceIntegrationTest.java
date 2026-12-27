package dz.benkadourkhaled.security.service.impl;

import dz.benkadourkhaled.security.service.ChunkHit;
import dz.benkadourkhaled.security.service.QaHit;
import dz.benkadourkhaled.security.service.RetrievalService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest
@Transactional
class RetrievalServiceIntegrationTest {

    @Autowired
    private RetrievalService retrievalService;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Test
    void publishedQaOnlyDraftsAreExcluded() {
        UUID draftId = UUID.randomUUID();
        UUID publishedId = UUID.randomUUID();
        String question = "zztestreclamation Quel est le délai de traitement d'une réclamation ?";

        insertQa(draftId, question, "Brouillon interne.", "draft");
        insertQa(publishedId, question, "Réponse publiée.", "published");

        List<QaHit> hits = retrievalService.searchPublishedQa(question, 20);

        assertTrue(hits.stream().anyMatch(hit -> publishedId.equals(hit.id())),
                "the published Q/R must be retrievable");
        assertFalse(hits.stream().anyMatch(hit -> draftId.equals(hit.id())),
                "a draft Q/R must never be returned");
    }

    @Test
    void unapprovedDocumentsAreExcluded() {
        UUID approvedDoc = insertDocument("approved.pdf", true, "INTERNAL");
        UUID draftDoc = insertDocument("draft.pdf", false, "INTERNAL");
        UUID approvedChunk = insertChunk(approvedDoc, "zztestreclamation délai de traitement");
        UUID draftChunk = insertChunk(draftDoc, "zztestreclamation délai de traitement");

        List<ChunkHit> hits = retrievalService.searchChunksFullText("zztestreclamation", 20, false);

        assertTrue(hits.stream().anyMatch(hit -> approvedChunk.equals(hit.chunkId())));
        assertFalse(hits.stream().anyMatch(hit -> draftChunk.equals(hit.chunkId())));
    }

    @Test
    void publicOnlyExcludesInternalApprovedDocuments() {
        UUID publicDoc = insertDocument("public.pdf", true, "PUBLIC");
        UUID internalDoc = insertDocument("internal.pdf", true, "INTERNAL");
        UUID publicChunk = insertChunk(publicDoc, "zztestvisibilite reclamation");
        UUID internalChunk = insertChunk(internalDoc, "zztestvisibilite reclamation");

        List<ChunkHit> hits = retrievalService.searchChunksFullText("zztestvisibilite", 20, true);

        assertTrue(hits.stream().anyMatch(hit -> publicChunk.equals(hit.chunkId())));
        assertFalse(hits.stream().anyMatch(hit -> internalChunk.equals(hit.chunkId())));
    }

    @Test
    void arabicOfficialAnswerIsMappedFromPublishedQa() {
        UUID id = UUID.randomUUID();
        String question = "zztestكيف أعيد تعيين كلمة المرور المنسية؟";
        String arabicAnswer = "الجواب الرسمي بالعربية.";

        jdbcTemplate.update("""
                insert into qa_pairs
                    (id, ref_question_fr, ref_question_ar, official_answer, official_answer_ar,
                     status, created_at, updated_at)
                values (?, ?, ?, ?, ?, 'published', now(), now())
                """, id, "zztest Comment réinitialiser mon mot de passe ?", question,
                "Réponse française.", arabicAnswer);

        List<QaHit> hits = retrievalService.searchPublishedQa(question, 20);

        assertTrue(hits.stream().anyMatch(hit -> id.equals(hit.id())
                        && arabicAnswer.equals(hit.officialAnswerAr())),
                "the Arabic official answer must be returned by the retrieval mapper");
    }

    private void insertQa(UUID id, String question, String answer, String status) {
        jdbcTemplate.update("""
                insert into qa_pairs
                    (id, ref_question_fr, official_answer, status, created_at, updated_at)
                values (?, ?, ?, ?, now(), now())
                """, id, question, answer, status);
    }

    private UUID insertDocument(String fileName, boolean approved, String visibility) {
        UUID id = UUID.randomUUID();
        jdbcTemplate.update("""
                insert into kb_documents
                    (id, file_name, sha256, mime_type, size_bytes, pages, text_chars,
                     status, ingestion_status, approved, visibility, ocr_used, ocr_pages,
                     chunk_count, created_at)
                values (?, ?, ?, 'application/pdf', 1, 1, 100,
                        'READY', 'DONE', ?, ?, false, 0, 1, now())
                """, id, fileName, hex64(), approved, visibility);
        return id;
    }

    private UUID insertChunk(UUID documentId, String content) {
        UUID id = UUID.randomUUID();
        jdbcTemplate.update("""
                insert into kb_chunks (id, document_id, page, chunk_index, content, token_count, created_at)
                values (?, ?, 1, 0, ?, 10, now())
                """, id, documentId, content);
        return id;
    }

    private static String hex64() {
        return (UUID.randomUUID().toString() + UUID.randomUUID()).replace("-", "");
    }
}
