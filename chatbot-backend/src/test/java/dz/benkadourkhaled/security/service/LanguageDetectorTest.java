package dz.benkadourkhaled.security.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class LanguageDetectorTest {

    private final LanguageDetector detector = new LanguageDetector();

    @Test
    void detectsFrenchQuestion() {
        assertEquals(LanguageDetector.FR,
                detector.detect("Quel est le délai de remboursement des frais de soins ?"));
    }

    @Test
    void detectsArabicQuestion() {
        assertEquals(LanguageDetector.AR,
                detector.detect("كم من الوقت يستغرق تعويض مصاريف العلاج؟"));
    }

    @Test
    void explicitLanguageWinsOverDetection() {
        assertEquals(LanguageDetector.AR, detector.resolve("ar", "Quel est le délai ?"));
        assertEquals(LanguageDetector.FR, detector.resolve("fr", "كم من الوقت ؟"));
    }

    @Test
    void autoAndMissingLanguageFallBackToDetection() {
        assertEquals(LanguageDetector.AR, detector.resolve("auto", "كيف أجدد بطاقة الشفاء ؟"));
        assertEquals(LanguageDetector.FR, detector.resolve(null, "Comment renouveler ma carte Chifa ?"));
    }

    @Test
    void blankTextDefaultsToFrench() {
        assertEquals(LanguageDetector.FR, detector.detect("   "));
        assertEquals(LanguageDetector.FR, detector.detect(null));
    }
}
