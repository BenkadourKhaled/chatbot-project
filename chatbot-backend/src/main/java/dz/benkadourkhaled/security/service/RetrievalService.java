package dz.benkadourkhaled.security.service;

import java.util.List;

public interface RetrievalService {

    List<QaHit> searchPublishedQa(String query, int limit);

    List<ChunkHit> searchChunksFullText(String query, int limit, boolean publicOnly);

    List<ChunkHit> searchChunksVector(float[] embedding, int limit, boolean publicOnly);
}
