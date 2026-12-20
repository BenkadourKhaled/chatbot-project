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
        QaHit hit = hit("Au bout de combien de temps mes frais de soins sont-ils remboursés ?",
                List.of(), 0.31);

        double coverage = relevance.coverage(hit,
                "Quel est le délai de remboursement des frais de soins ?");

        assertEquals(0.75, coverage, 0.001);
        assertTrue(relevance.matches(hit,
                "Quel est le délai de remboursement des frais de soins ?", 0.45, 0.50));
    }

    @Test
    void rejectsUnrelatedQuestionEvenWhenTrigramsAreNonZero() {
        QaHit hit = hit("Quelle est la durée du congé de maternité et comment est-il indemnisé ?",
                List.of(), 0.264);

        assertFalse(relevance.matches(hit, "Quelle est la recette du couscous ?", 0.45, 0.50));
        assertEquals(0.0, relevance.coverage(hit, "Quelle est la recette du couscous ?"), 0.001);
    }

    @Test
    void matchesArabicQuestionExactly() {
        QaHit hit = hit("كيف أجدد بطاقة الشفاء المفقودة أو التالفة؟", List.of(), 0.0);

        assertEquals(1.0, relevance.coverage(hit,
                "كيف أجدد بطاقة الشفاء المفقودة أو التالفة؟"), 0.001);
    }

    @Test
    void matchesSpellingAndPluralVariants() {
        QaHit hit = hit("Les analyses médicales sont-elles prises en charge ?", List.of(), 0.0);

        assertTrue(relevance.matches(hit, "analyse medicale prise en charge", 0.45, 0.50));
    }

    @Test
    void trigramFallbackCoversNearVerbatimQuestion() {
        QaHit hit = hit("Comment renouveler ma carte Chifa ?", List.of(), 0.70);

        assertTrue(relevance.matches(hit, "Obtenir un duplicata", 0.45, 0.50));
    }

    private static QaHit hit(String question, List<String> variants, double score) {
        return new QaHit(UUID.randomUUID(), question, null, "Réponse officielle.", null,
                null, null, "Catégorie", variants, score);
    }
}
