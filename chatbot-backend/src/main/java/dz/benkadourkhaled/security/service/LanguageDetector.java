package dz.benkadourkhaled.security.service;

import org.springframework.stereotype.Component;

@Component
public class LanguageDetector {

    public static final String FR = "fr";
    public static final String AR = "ar";

    public String detect(String text) {
        if (text == null || text.isBlank()) return FR;
        int arabic = 0;
        int latin = 0;
        for (int i = 0; i < text.length(); ) {
            int cp = text.codePointAt(i);
            if (isArabic(cp)) {
                arabic++;
            } else if (Character.isLetter(cp)) {
                latin++;
            }
            i += Character.charCount(cp);
        }
        return arabic > 0 && arabic >= latin ? AR : FR;
    }

    public String resolve(String requested, String question) {
        if (requested != null) {
            String value = requested.strip().toLowerCase();
            if (AR.equals(value)) return AR;
            if (FR.equals(value)) return FR;
        }
        return detect(question);
    }

    private static boolean isArabic(int cp) {
        return (cp >= 0x0600 && cp <= 0x06FF)   // Arabic
                || (cp >= 0x0750 && cp <= 0x077F) // Arabic Supplement
                || (cp >= 0x08A0 && cp <= 0x08FF) // Arabic Extended-A
                || (cp >= 0xFB50 && cp <= 0xFDFF) // Arabic Presentation Forms-A
                || (cp >= 0xFE70 && cp <= 0xFEFF); // Arabic Presentation Forms-B
    }
}
