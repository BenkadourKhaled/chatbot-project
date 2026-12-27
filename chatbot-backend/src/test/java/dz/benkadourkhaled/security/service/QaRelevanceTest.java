package dz.benkadourkhaled.security.service;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class QaRelevanceTest {

    private final QaRelevance relevance = new QaRelevance(new SearchTextNormalizer());

    @Test
    void matchesParaphraseEvenWithoutSharedTrigrams() {
        QaHit hit = hit("Quel est le délai de traitement de ma facture ?",
                List.of(), 0.31);

        double coverage = relevance.coverage(hit,
                "Quel est le délai de traitement de ma facture mensuelle ?");

        assertEquals(0.75, coverage, 0.001);
        assertTrue(relevance.matches(hit,
                "Quel est le délai de traitement de ma facture mensuelle ?", 0.45, 0.50));
    }

    @Test
    void rejectsUnrelatedQuestionEvenWhenTrigramsAreNonZero() {
        QaHit hit = hit("Quel est le délai de traitement d'une réclamation ?",
                List.of(), 0.264);

        assertFalse(relevance.matches(hit, "Quelle est la recette du couscous ?", 0.45, 0.50));
        assertEquals(0.0, relevance.coverage(hit, "Quelle est la recette du couscous ?"), 0.001);
    }

    @Test
    void matchesArabicQuestionExactly() {
        QaHit hit = hit("كيف أعيد تعيين كلمة المرور المنسية؟", List.of(), 0.0);

        assertEquals(1.0, relevance.coverage(hit,
                "كيف أعيد تعيين كلمة المرور المنسية؟"), 0.001);
    }

    @Test
    void matchesSpellingAndPluralVariants() {
        QaHit hit = hit("Les factures mensuelles sont-elles envoyées par courrier ?", List.of(), 0.0);

        assertTrue(relevance.matches(hit, "facture mensuelle envoyee par courrier", 0.45, 0.50));
    }

    @Test
    void trigramFallbackCoversNearVerbatimQuestion() {
        QaHit hit = hit("Comment renouveler mon abonnement annuel ?", List.of(), 0.70);

        assertTrue(relevance.matches(hit, "Obtenir un duplicata de facture", 0.45, 0.50));
    }

    private static QaHit hit(String question, List<String> variants, double score) {
        return new QaHit(UUID.randomUUID(), question, null, "Réponse officielle.", null,
                null, null, "Catégorie", variants, score);
    }
}
