package dz.benkadourkhaled.security.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class SearchTextNormalizerTest {

    private final SearchTextNormalizer normalizer = new SearchTextNormalizer();

    @Test
    void removesFrenchInterrogativeFrame() {
        assertEquals("délai remboursement",
                normalizer.normalize("Quel est le délai de remboursement ?"));
    }

    @Test
    void keepsMeaningfulTermsAndSplitsApostrophes() {
        assertEquals("horaires ouverture agence",
                normalizer.normalize("Quels sont les horaires d'ouverture de mon agence ?"));
    }

    @Test
    void stripsUnicodeArabicQuestionMark() {
        assertEquals("الوقت يستغرق تعويض مصاريف العلاج",
                normalizer.normalize("كم من الوقت يستغرق تعويض مصاريف العلاج؟"));
    }

    @Test
    void returnsEmptyWhenNothingSearchableRemains() {
        assertEquals("", normalizer.normalize("Bonjour, merci !"));
        assertEquals("", normalizer.normalize("   "));
        assertEquals("", normalizer.normalize(null));
    }
}
