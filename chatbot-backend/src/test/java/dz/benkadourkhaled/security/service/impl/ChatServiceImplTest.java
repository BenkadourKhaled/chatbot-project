package dz.benkadourkhaled.security.service.impl;

import dz.benkadourkhaled.security.config.AiProperties;
import dz.benkadourkhaled.security.payload.request.ChatAskRequest;
import dz.benkadourkhaled.security.payload.response.ChatAnswerResponse;
import dz.benkadourkhaled.security.service.ChunkHit;
import dz.benkadourkhaled.security.service.LanguageDetector;
import dz.benkadourkhaled.security.service.OllamaClient;
import dz.benkadourkhaled.security.service.QaHit;
import dz.benkadourkhaled.security.service.QaRelevance;
import dz.benkadourkhaled.security.service.RetrievalService;
import dz.benkadourkhaled.security.service.SearchTextNormalizer;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class ChatServiceImplTest {

    private RetrievalService retrieval;
    private OllamaClient ollama;
    private AiProperties properties;
    private ChatServiceImpl service;

    @BeforeEach
    void setUp() {
        retrieval = mock(RetrievalService.class);
        ollama = mock(OllamaClient.class);
        properties = new AiProperties();
        properties.setChatEnabled(false);

        when(retrieval.searchPublishedQa(anyString(), anyInt())).thenReturn(List.of());
        when(retrieval.searchChunksFullText(anyString(), anyInt(), anyBoolean())).thenReturn(List.of());
        when(retrieval.searchChunksVector(any(), anyInt(), anyBoolean())).thenReturn(List.of());
        when(ollama.embedQuery(anyString())).thenReturn(Optional.empty());

        service = new ChatServiceImpl(retrieval, ollama, properties,
                new LanguageDetector(), new QaRelevance(new SearchTextNormalizer()));
    }

    @Test
    void officialAnswerWinsOverPdfExcerpts() {
        QaHit official = new QaHit(UUID.randomUUID(),
                "Quel est le délai de traitement d'une réclamation ?",
                null, "Le délai de traitement dépend de la complétude du dossier.", null,
                "Charte de service — engagement 3", "https://services.example/demande", "Réclamations",
                List.of(), 0.31);
        when(retrieval.searchPublishedQa(anyString(), anyInt())).thenReturn(List.of(official));

        ChatAnswerResponse response = service.ask(new ChatAskRequest(
                "Quel est le délai de traitement d'une réclamation ?", "fr", 5), false);

        assertEquals("OFFICIAL_QA", response.answerMode());
        assertTrue(response.answer().startsWith(official.officialAnswer()));
        assertTrue(response.answer().contains("Référence légale"));
        assertEquals(1, response.officialAnswers().size());
        assertEquals(1, response.sources().size());
        assertEquals("QA", response.sources().get(0).type());
        verify(retrieval, never()).searchChunksFullText(anyString(), anyInt(), anyBoolean());
        verify(ollama, never()).chat(anyString(), anyString());
    }

    @Test
    void composesExtractiveAnswerWithPageCitation() {
        ChunkHit chunk = new ChunkHit(UUID.randomUUID(), UUID.randomUUID(),
                "procedure-reclamation.pdf", "INTERNAL", false, 2, 0,
                "Le délai de traitement d'une réclamation est de quinze jours.", 0.8);
        when(retrieval.searchChunksFullText(anyString(), anyInt(), anyBoolean()))
                .thenReturn(List.of(chunk));

        ChatAnswerResponse response = service.ask(new ChatAskRequest(
                "Quel est le délai de traitement d'une réclamation ?", "fr", 5), false);

        assertEquals("EXTRACTIVE", response.answerMode());
        assertTrue(response.answer().contains("[1]"));
        assertTrue(response.answer().contains("quinze jours"));
        assertEquals(1, response.sources().size());
        assertEquals("PDF", response.sources().get(0).type());
        assertEquals(2, response.sources().get(0).page());
        assertEquals("procedure-reclamation.pdf", response.sources().get(0).fileName());
    }

    @Test
    void refusesToAnswerWithoutAnySource() {
        ChatAnswerResponse response = service.ask(new ChatAskRequest(
                "Quelle est la recette du couscous ?", "fr", 5), false);

        assertEquals("NO_ANSWER", response.answerMode());
        assertTrue(response.sources().isEmpty());
        assertTrue(response.answer().contains("pas trouvé"));
        assertFalse(response.disclaimer().isBlank());
    }

    @Test
    void rejectsLlmAnswerWithoutValidCitation() {
        properties.setChatEnabled(true);
        ChunkHit chunk = new ChunkHit(UUID.randomUUID(), UUID.randomUUID(),
                "note.pdf", "INTERNAL", false, 1, 0,
                "Le délai de traitement d'une réclamation est de quinze jours.", 0.9);
        when(retrieval.searchChunksFullText(anyString(), anyInt(), anyBoolean()))
                .thenReturn(List.of(chunk));
        when(ollama.chat(anyString(), anyString())).thenReturn(Optional.of("Réponse inventée."));

        ChatAnswerResponse fallback = service.ask(new ChatAskRequest(
                "Quel est le délai de traitement d'une réclamation ?", "fr", 5), false);
        assertEquals("EXTRACTIVE", fallback.answerMode());
        assertFalse(fallback.answer().contains("inventée"));

        when(ollama.chat(anyString(), anyString()))
                .thenReturn(Optional.of("Le délai est de quinze jours [1]."));
        ChatAnswerResponse cited = service.ask(new ChatAskRequest(
                "Quel est le délai de traitement d'une réclamation ?", "fr", 5), false);
        assertEquals("LLM", cited.answerMode());
        assertEquals("Le délai est de quinze jours [1].", cited.answer());
    }

    @Test
    void labelsFrenchOfficialAnswerForArabicQuestion() {
        QaHit official = new QaHit(UUID.randomUUID(), "Quel est le délai ?", null,
                "Le délai dépend du dossier.", null, null, null, "Réclamations",
                List.of(), 0.9);
        when(retrieval.searchPublishedQa(anyString(), anyInt())).thenReturn(List.of(official));

        ChatAnswerResponse response = service.ask(new ChatAskRequest(
                "كم من الوقت تستغرق معالجة الشكوى؟", "ar", 5), false);

        assertEquals("ar", response.detectedLang());
        assertEquals("OFFICIAL_QA", response.answerMode());
        assertTrue(response.answer().startsWith("الجواب الرسمي"));
        assertTrue(response.answer().contains("Le délai dépend du dossier."));
    }

    @Test
    void usesDedicatedArabicOfficialAnswerForArabicQuestion() {
        String question = "كم من الوقت تستغرق معالجة الشكوى؟";
        String arabicAnswer = "تتم معالجة الشكوى خلال خمسة عشر يوم عمل بعد استلام الملف.";
        QaHit official = new QaHit(UUID.randomUUID(), "Quel est le délai de traitement d'une réclamation ?",
                question, "Le délai dépend de l'état du dossier.", arabicAnswer,
                null, null, "Réclamations", List.of(), 0.9);
        when(retrieval.searchPublishedQa(anyString(), anyInt())).thenReturn(List.of(official));

        ChatAnswerResponse response = service.ask(new ChatAskRequest(question, "ar", 5), false);

        assertEquals("ar", response.detectedLang());
        assertEquals("OFFICIAL_QA", response.answerMode());
        assertEquals(arabicAnswer, response.answer());
        assertEquals(arabicAnswer, response.officialAnswers().get(0).officialAnswerAr());
        assertEquals(arabicAnswer, response.sources().get(0).snippet());
    }

    @Test
    void labelsArabicOnlyOfficialAnswerForFrenchQuestion() {
        QaHit official = new QaHit(UUID.randomUUID(), "Quel est le délai ?", null,
                null, "الجواب الرسمي بالعربية.", null, null, "Réclamations",
                List.of(), 0.9);
        when(retrieval.searchPublishedQa(anyString(), anyInt())).thenReturn(List.of(official));

        ChatAnswerResponse response = service.ask(new ChatAskRequest(
                "Quel est le délai de traitement d'une réclamation ?", "fr", 5), false);

        assertEquals("OFFICIAL_QA", response.answerMode());
        assertTrue(response.answer().startsWith("Réponse officielle (en arabe)"));
        assertTrue(response.answer().contains("الجواب الرسمي بالعربية."));
    }

    @Test
    void deduplicatesIdenticalPublishedQuestions() {
        QaHit first = new QaHit(UUID.randomUUID(), "Comment suivre l'état de ma commande ?", null,
                "Connectez-vous à votre espace client pour consulter le suivi de votre commande.", null,
                null, null, "Commandes", List.of(), 0.9);
        QaHit duplicate = new QaHit(UUID.randomUUID(), "Comment suivre l'état de ma commande ?", null,
                "Connectez-vous à votre espace client pour consulter le suivi de votre commande.", null,
                null, null, "Commandes", List.of(), 0.8);
        when(retrieval.searchPublishedQa(anyString(), anyInt()))
                .thenReturn(List.of(first, duplicate));

        ChatAnswerResponse response = service.ask(new ChatAskRequest(
                "Comment suivre l'état de ma commande ?", "fr", 5), false);

        assertEquals(1, response.officialAnswers().size());
        assertEquals(1, response.sources().size());
    }

    @Test
    void reciprocalRankFusionPromotesChunksFoundByBothArms() {
        ChunkHit fromBoth = chunk("a.pdf", 0.9);
        ChunkHit ftsOnly = chunk("c.pdf", 0.9);
        ChunkHit vectorOnly = chunk("b.pdf", 0.9);
        when(retrieval.searchChunksFullText(anyString(), anyInt(), anyBoolean()))
                .thenReturn(List.of(fromBoth, ftsOnly));
        when(ollama.embedQuery(anyString())).thenReturn(Optional.of(new float[]{1f}));
        when(retrieval.searchChunksVector(any(), anyInt(), anyBoolean()))
                .thenReturn(List.of(vectorOnly, fromBoth));

        ChatAnswerResponse response = service.ask(new ChatAskRequest(
                "Quel est le délai de traitement d'une réclamation ?", "fr", 5), false);

        assertEquals("EXTRACTIVE", response.answerMode());
        assertEquals(3, response.sources().size());
        assertEquals("a.pdf", response.sources().get(0).fileName());
        assertEquals("b.pdf", response.sources().get(1).fileName());
        assertEquals("c.pdf", response.sources().get(2).fileName());
    }

    @Test
    void ignoresChunksThatOnlyShareOneIncidentalWord() {
        ChunkHit unrelated = new ChunkHit(UUID.randomUUID(), UUID.randomUUID(),
                "plan-personnel.pdf", "INTERNAL", false, 7, 0,
                "Plan de révision personnel avec des listes de commandes et un calendrier.", 0.9);
        when(retrieval.searchChunksFullText(anyString(), anyInt(), anyBoolean()))
                .thenReturn(List.of(unrelated));

        ChatAnswerResponse response = service.ask(new ChatAskRequest(
                "Comment suivre l'état de ma commande ?", "fr", 5), false);

        assertEquals("NO_ANSWER", response.answerMode());
        assertTrue(response.sources().isEmpty());
    }

    @Test
    void ignoresPlaceholderOfficialAnswers() {
        QaHit placeholder = new QaHit(UUID.randomUUID(),
                "Quels sont les horaires d'ouverture de mon agence ?", null,
                "Cette question dépend de l'hhhhhhhhhhhhagence. Lien vers l'annuaire.", null,
                "dhhhhhhhhhhhhhh", null, "infos-generales", List.of(), 0.95);
        when(retrieval.searchPublishedQa(anyString(), anyInt())).thenReturn(List.of(placeholder));

        ChatAnswerResponse response = service.ask(new ChatAskRequest(
                "Quels sont les horaires d'ouverture de mon agence ?", "fr", 5), false);

        assertEquals("NO_ANSWER", response.answerMode());
        assertTrue(response.sources().isEmpty());
        assertFalse(response.answer().contains("hhhh"));
    }

    @Test
    void answersArabicGreetingInArabicSmalltalk() {
        ChatAnswerResponse response = service.ask(new ChatAskRequest("سلام", "ar", 5), false);

        assertEquals("SMALLTALK", response.answerMode());
        assertEquals("ar", response.detectedLang());
        assertTrue(response.answer().contains("مرحباً"));
        assertTrue(response.sources().isEmpty());
        verify(retrieval, never()).searchPublishedQa(anyString(), anyInt());
    }

    private static ChunkHit chunk(String fileName, double score) {
        return new ChunkHit(UUID.randomUUID(), UUID.randomUUID(), fileName, "INTERNAL",
                false, 1, 0,
                "Le délai de traitement d'une réclamation est de quinze jours.", score);
    }
}
