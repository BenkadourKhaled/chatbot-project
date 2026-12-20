package dz.benkadourkhaled.security.service;

import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Locale;
import java.util.Set;
import java.util.stream.Collectors;

@Component
public class SearchTextNormalizer {

    private static final Set<String> STOPWORDS = Set.of(
            "quel", "quelle", "quels", "quelles", "que", "qui", "quoi", "comment",
            "combien", "pourquoi", "quand", "ou", "est", "sont", "suis", "es", "etes",
            "etre", "ai", "as", "avons", "avez", "ont", "je", "tu", "il", "elle", "on",
            "nous", "vous", "ils", "elles", "me", "te", "se", "mon", "ma", "mes", "ton",
            "ta", "tes", "son", "sa", "ses", "notre", "nos", "votre", "vos", "leur",
            "leurs", "le", "la", "les", "l", "un", "une", "des", "de", "du", "d", "au",
            "aux", "a", "en", "dans", "pour", "par", "sur", "sous", "avec", "sans", "et",
            "mais", "donc", "or", "ni", "car", "ce", "cet", "cette", "ces", "c", "s",
            "n", "ne", "pas", "plus", "moins", "tres", "tout", "tous", "toute", "toutes",
            "peut", "peux", "pouvoir", "dois", "doit", "devoir", "faut", "faire", "fait",
            "svp", "merci", "bonjour",
            "كم", "من", "في", "على", "إلى", "عن", "ما", "هي", "هو", "هل", "كيف",
            "متى", "أين", "لماذا", "التي", "الذي", "أن", "إن", "لا", "لم", "لن",
            "قد", "كان", "كانت", "يكون", "مع", "هذا", "هذه", "ذلك", "تلك");

    public String normalize(String query) {
        if (query == null || query.isBlank()) return "";
        String cleaned = query.toLowerCase(Locale.ROOT)
                .replaceAll("[\\p{P}\\p{S}]+", " ")
                .replaceAll("\\s+", " ")
                .strip();
        if (cleaned.isEmpty()) return "";
        return Arrays.stream(cleaned.split(" "))
                .map(String::strip)
                .filter(word -> !word.isEmpty() && !STOPWORDS.contains(word))
                .collect(Collectors.joining(" "));
    }
}
