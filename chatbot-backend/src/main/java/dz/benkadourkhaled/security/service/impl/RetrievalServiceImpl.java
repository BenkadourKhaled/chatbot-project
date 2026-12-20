package dz.benkadourkhaled.security.service.impl;

import dz.benkadourkhaled.security.service.ChunkHit;
import dz.benkadourkhaled.security.service.QaHit;
import dz.benkadourkhaled.security.service.RetrievalService;
import dz.benkadourkhaled.security.service.SearchTextNormalizer;
import dz.benkadourkhaled.security.service.VectorLiteral;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RetrievalServiceImpl implements RetrievalService {

    private static final int MAX_LIMIT = 50;

    private final JdbcTemplate jdbcTemplate;
    private final SearchTextNormalizer normalizer;

    private static final RowMapper<QaHit> QA_MAPPER = (rs, rowNum) -> new QaHit(
            rs.getObject("id", UUID.class),
            rs.getString("ref_question_fr"),
            rs.getString("ref_question_ar"),
            rs.getString("official_answer"),
            rs.getString("official_answer_ar"),
            rs.getString("legal_reference"),
            rs.getString("teleservice_link"),
            rs.getString("category"),
            readVariants(rs),
            rs.getDouble("score"));

    private static final RowMapper<ChunkHit> CHUNK_MAPPER = (rs, rowNum) -> new ChunkHit(
            rs.getObject("id", UUID.class),
            rs.getObject("document_id", UUID.class),
            rs.getString("file_name"),
            rs.getString("visibility"),
            rs.getBoolean("ocr_used"),
            rs.getInt("page"),
            rs.getInt("chunk_index"),
            rs.getString("content"),
            rs.getDouble("score"));

    @Override
    public List<QaHit> searchPublishedQa(String query, int limit) {
        if (query == null || query.isBlank()) return List.of();
        String raw = query.strip();

        String sql = """
                select qa.id,
                       qa.ref_question_fr,
                       qa.ref_question_ar,
                       qa.official_answer,
                       qa.official_answer_ar,
                       qa.legal_reference,
                       qa.teleservice_link,
                       qa.category,
                       qa.variants,
                       greatest(
                           similarity(lower(qa.ref_question_fr), lower(?)),
                           coalesce(similarity(lower(coalesce(qa.ref_question_ar, '')), lower(?)), 0),
                           coalesce((
                               select max(similarity(lower(v), lower(?)))
                               from unnest(qa.variants) as v
                           ), 0)
                       ) as score
                from qa_pairs qa
                where qa.status = 'published'
                order by score desc
                limit ?
                """;
        return jdbcTemplate.query(sql, QA_MAPPER, raw, raw, raw, clamp(limit));
    }

    @Override
    public List<ChunkHit> searchChunksFullText(String query, int limit, boolean publicOnly) {
        if (query == null || query.isBlank()) return List.of();
        String meaningful = normalizer.normalize(query);
        String raw = query.strip();
        if (meaningful.isBlank() && raw.isBlank()) return List.of();

        String sql = """
                select c.id,
                       c.document_id,
                       d.file_name,
                       d.visibility,
                       d.ocr_used,
                       c.page,
                       c.chunk_index,
                       c.content,
                       ts_rank_cd(c.tsv_fr, plainto_tsquery('french', ?))
                       + ts_rank_cd(c.tsv_ar, plainto_tsquery('arabic', ?)) as score
                from kb_chunks c
                join kb_documents d on d.id = c.document_id
                where d.approved = true
                  and d.status in ('READY', 'PARTIAL')
                  and (? = false or d.visibility = 'PUBLIC')
                  and (c.tsv_fr @@ plainto_tsquery('french', ?)
                       or c.tsv_ar @@ plainto_tsquery('arabic', ?))
                order by score desc
                limit ?
                """;
        return jdbcTemplate.query(sql, CHUNK_MAPPER,
                meaningful, raw, publicOnly, meaningful, raw, clamp(limit));
    }

    @Override
    public List<ChunkHit> searchChunksVector(float[] embedding, int limit, boolean publicOnly) {
        if (embedding == null || embedding.length == 0) return List.of();
        String literal = VectorLiteral.of(embedding);
        String sql = """
                select c.id,
                       c.document_id,
                       d.file_name,
                       d.visibility,
                       d.ocr_used,
                       c.page,
                       c.chunk_index,
                       c.content,
                       1 - (c.embedding <=> ?::vector) as score
                from kb_chunks c
                join kb_documents d on d.id = c.document_id
                where c.embedding is not null
                  and d.approved = true
                  and d.status in ('READY', 'PARTIAL')
                  and (? = false or d.visibility = 'PUBLIC')
                order by c.embedding <=> ?::vector
                limit ?
                """;
        return jdbcTemplate.query(sql, CHUNK_MAPPER, literal, publicOnly, literal, clamp(limit));
    }

    private static List<String> readVariants(ResultSet rs) throws SQLException {
        java.sql.Array array = rs.getArray("variants");
        if (array == null) return List.of();
        Object raw = array.getArray();
        if (!(raw instanceof String[] values)) return List.of();
        return Arrays.stream(values).filter(value -> value != null && !value.isBlank()).toList();
    }

    private static int clamp(int limit) {
        return Math.min(Math.max(limit, 1), MAX_LIMIT);
    }
}
