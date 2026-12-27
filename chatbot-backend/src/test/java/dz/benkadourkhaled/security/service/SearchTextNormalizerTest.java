package dz.benkadourkhaled.security.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class SearchTextNormalizerTest {

    private final SearchTextNormalizer normalizer = new SearchTextNormalizer();

    @Test
    void removesFrenchInterrogativeFrame() {
        assertEquals("délai paiement",
                normalizer.normalize("Quel est le délai de paiement ?"));
    }

    @Test
    void keepsMeaningfulTermsAndSplitsApostrophes() {
        assertEquals("horaires ouverture agence",
                normalizer.normalize("Quels sont les horaires d'ouverture de mon agence ?"));
    }

    @Test
    void stripsUnicodeArabicQuestionMark() {
        assertEquals("الوقت يستغرق تأكيد الدفع",
                normalizer.normalize("كم من الوقت يستغرق تأكيد الدفع؟"));
    }

    @Test
    void returnsEmptyWhenNothingSearchableRemains() {
        assertEquals("", normalizer.normalize("Bonjour, merci !"));
        assertEquals("", normalizer.normalize("   "));
        assertEquals("", normalizer.normalize(null));
    }
}
