package dz.benkadourkhaled.security.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Component
@RequiredArgsConstructor
public class QaRelevance {

    private static final int STEM_LENGTH = 6;
    private static final int MIN_STEM_LENGTH = 4;

    private final SearchTextNormalizer normalizer;

    public double coverage(QaHit hit, String question) {
        StringBuilder corpus = new StringBuilder();
        append(corpus, hit.refQuestionFr());
        append(corpus, hit.refQuestionAr());
        if (hit.variants() != null) {
            hit.variants().forEach(variant -> append(corpus, variant));
        }
        return coverage(corpus.toString(), question);
    }

    public double coverage(String text, String question) {
        Set<String> queryTerms = terms(question);
        if (queryTerms.isEmpty()) return 0.0;

        Set<String> candidateTerms = terms(text);
        if (candidateTerms.isEmpty()) return 0.0;

        long matched = queryTerms.stream()
                .filter(term -> candidateTerms.stream().anyMatch(candidate -> sharesStem(term, candidate)))
                .count();
        return (double) matched / queryTerms.size();
    }

    public boolean matches(QaHit hit, String question, double minTrigram, double minCoverage) {
        return coverage(hit, question) >= minCoverage || hit.score() >= minTrigram;
    }

    private Set<String> terms(String text) {
        String normalized = normalizer.normalize(text);
        if (normalized.isBlank()) return Set.of();
        return Arrays.stream(normalized.split("\\s+"))
                .map(QaRelevance::fold)
                .filter(term -> !term.isBlank())
                .collect(Collectors.toSet());
    }

    private static void append(StringBuilder target, String value) {
        if (value == null || value.isBlank()) return;
        if (!target.isEmpty()) target.append(' ');
        target.append(value);
    }

    private static String fold(String value) {
        String decomposed = Normalizer.normalize(value, Normalizer.Form.NFD)
                .replaceAll("\\p{M}+", "");
        return decomposed
                .replace('أ', 'ا')
                .replace('إ', 'ا')
                .replace('آ', 'ا')
                .replace('ة', 'ه')
                .replace('ى', 'ي');
    }

    private static boolean sharesStem(String left, String right) {
        int length = Math.min(STEM_LENGTH, Math.min(left.length(), right.length()));
        if (length < MIN_STEM_LENGTH) return left.equals(right);
        return left.regionMatches(0, right, 0, length);
    }
}
