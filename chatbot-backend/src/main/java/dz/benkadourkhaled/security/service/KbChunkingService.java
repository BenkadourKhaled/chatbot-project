package dz.benkadourkhaled.security.service;

import dz.benkadourkhaled.security.entities.KbChunk;
import dz.benkadourkhaled.security.entities.KbDocument;

import java.util.List;

public interface KbChunkingService {

    List<KbChunk> chunk(KbDocument document, List<PageText> pages);
}
