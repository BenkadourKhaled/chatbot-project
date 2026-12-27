package dz.benkadourkhaled.security.service.impl;

import dz.benkadourkhaled.security.config.AiProperties;
import dz.benkadourkhaled.security.payload.request.ChatAskRequest;
import dz.benkadourkhaled.security.payload.response.ChatAnswerResponse;
import dz.benkadourkhaled.security.payload.response.ChatSearchResponse;
import dz.benkadourkhaled.security.payload.response.ChatSourceResponse;
import dz.benkadourkhaled.security.payload.response.OfficialAnswerResponse;
import dz.benkadourkhaled.security.service.ChatService;
import dz.benkadourkhaled.security.service.ChunkHit;
import dz.benkadourkhaled.security.service.LanguageDetector;
import dz.benkadourkhaled.security.service.OllamaClient;
import dz.benkadourkhaled.security.service.QaHit;
import dz.benkadourkhaled.security.service.QaRelevance;
import dz.benkadourkhaled.security.service.RetrievalService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Slf4j
@Service
@RequiredArgsConstructor
public class ChatServiceImpl implements ChatService {

    private static final int QA_POOL = 30;
    private static final int RETRIEVAL_POOL = 20;

    private static final Pattern CITATION = Pattern.compile("\\[(\\d+)]");

    private final RetrievalService retrievalService;
    private final OllamaClient ollamaClient;
    private final AiProperties aiProperties;
    private final LanguageDetector languageDetector;
    private final QaRelevance qaRelevance;

    @Override
    public ChatAnswerResponse ask(ChatAskRequest request, boolean publicOnly) {
        long started = System.nanoTime();
        String question = request.question().strip();
        String lang = languageDetector.resolve(request.lang(), question);
        int topK = request.topK() == null ? 5 : Math.min(Math.max(request.topK(), 1), 10);

        ChatAnswerResponse smallTalk = smallTalkAnswer(question, lang, started);
        if (smallTalk != null) return smallTalk;

        List<QaHit> official = officialHits(question);
        int contextLimit = Math.min(aiProperties.getMaxContextChunks(), Math.max(topK, 3));

        List<ChunkHit> chunks = official.isEmpty()
                ? retrieveChunks(question, publicOnly, contextLimit)
                : List.of();

        List<ChatSourceResponse> sources = new ArrayList<>();
        official.forEach(hit -> sources.add(qaSource(hit, lang)));
        chunks.forEach(hit -> sources.add(pdfSource(hit)));

        String answer;
        String mode;
        if (!official.isEmpty()) {
            answer = composeOfficialAnswer(official.get(0), lang);
            mode = "OFFICIAL_QA";
        } else if (!chunks.isEmpty()) {
            answer = extractiveAnswer(chunks, lang);
            mode = "EXTRACTIVE";
            String llm = tryLlm(question, lang, chunks);
            if (llm != null) {
                answer = llm;
                mode = "LLM";
            }
        } else {
            answer = noAnswer(lang);
            mode = "NO_ANSWER";
        }

        List<String> followUps = followUps(official, lang, question, mode);

        long latencyMs = (System.nanoTime() - started) / 1_000_000;
        return new ChatAnswerResponse(
                answer,
                mode,
                lang,
                sources,
                official.stream().map(ChatServiceImpl::official).toList(),
                followUps,
                disclaimer(lang),
                latencyMs);
    }

    @Override
    public ChatSearchResponse search(String question, String lang, int page, int size, boolean publicOnly) {
        String text = question == null ? "" : question.strip();
        String detected = languageDetector.resolve(lang, text);
        int safePage = Math.max(page, 0);
        int safeSize = Math.min(Math.max(size, 1), 10);
        if (text.isEmpty()) {
            return new ChatSearchResponse(detected, List.of(), 0, safePage, safeSize);
        }

        List<ChatSourceResponse> all = new ArrayList<>();
        officialHits(text).forEach(hit -> all.add(qaSource(hit, detected)));

        long wanted = ((long) safePage + 1) * safeSize + 3;
        int pool = (int) Math.min(50, wanted);
        retrieveChunks(text, publicOnly, pool).forEach(hit -> all.add(pdfSource(hit)));

        int from = Math.min(safePage * safeSize, all.size());
        int to = Math.min(from + safeSize, all.size());
        return new ChatSearchResponse(detected, List.copyOf(all.subList(from, to)), all.size(), safePage, safeSize);
    }

    private List<QaHit> officialHits(String question) {
        return rankedOfficial(question, 3);
    }

    private List<QaHit> rankedOfficial(String question, int max) {
        List<ScoredQa> ranked = retrievalService.searchPublishedQa(question, QA_POOL).stream()
                .filter(ChatServiceImpl::hasUsableOfficialAnswer)
                .map(hit -> new ScoredQa(hit, qaRelevance.coverage(hit, question)))
                .filter(scored -> scored.coverage() >= aiProperties.getQaMinCoverage()
                        || scored.hit().score() >= aiProperties.getQaMinScore())
                .sorted((left, right) -> {
                    int byCoverage = Double.compare(right.coverage(), left.coverage());
                    return byCoverage != 0 ? byCoverage : Double.compare(right.hit().score(), left.hit().score());
                })
                .toList();

        Map<String, QaHit> unique = new LinkedHashMap<>();
        for (ScoredQa scored : ranked) {
            QaHit hit = scored.hit();
            unique.putIfAbsent(qaKey(hit), hit);
            if (unique.size() >= max) break;
        }
        return List.copyOf(unique.values());
    }

    private static String qaKey(QaHit hit) {
        String value = hit.refQuestionFr() != null && !hit.refQuestionFr().isBlank()
                ? hit.refQuestionFr()
                : hit.refQuestionAr();
        return value == null ? "" : value.strip().toLowerCase(java.util.Locale.ROOT);
    }

    private record ScoredQa(QaHit hit, double coverage) {
    }

    private List<ChunkHit> retrieveChunks(String question, boolean publicOnly, int limit) {
        List<ChunkHit> fullText = retrievalService.searchChunksFullText(question, RETRIEVAL_POOL, publicOnly)
                .stream()
                .filter(hit -> isRelevantChunk(hit, question, false))
                .toList();

        List<ChunkHit> vector = ollamaClient.embedQuery(question)
                .map(embedding -> retrievalService.searchChunksVector(embedding, RETRIEVAL_POOL, publicOnly))
                .orElse(List.of())
                .stream()
                .filter(hit -> hit.score() >= aiProperties.getVectorMinSimilarity())
                .filter(hit -> isRelevantChunk(hit, question, true))
                .toList();

        List<ChunkHit> fused = fuse(fullText, vector);
        return fused.size() > limit ? fused.subList(0, limit) : fused;
    }

    private boolean isRelevantChunk(ChunkHit hit, String question, boolean semanticArm) {
        if (qaRelevance.coverage(hit.content(), question) >= aiProperties.getChunkMinCoverage()) {
            return true;
        }
        return semanticArm && hit.score() >= aiProperties.getChunkSemanticFallback();
    }

    private static List<ChunkHit> fuse(List<ChunkHit> fullText, List<ChunkHit> vector) {
        Map<UUID, Double> scores = new LinkedHashMap<>();
        Map<UUID, ChunkHit> hits = new HashMap<>();
        addRanks(fullText, scores, hits);
        addRanks(vector, scores, hits);

        return scores.entrySet().stream()
                .sorted(Map.Entry.<UUID, Double>comparingByValue().reversed())
                .map(entry -> {
                    ChunkHit hit = hits.get(entry.getKey());
                    return new ChunkHit(hit.chunkId(), hit.documentId(), hit.fileName(),
                            hit.visibility(), hit.ocr(), hit.page(), hit.chunkIndex(),
                            hit.content(), entry.getValue());
                })
                .toList();
    }

    private static void addRanks(List<ChunkHit> list, Map<UUID, Double> scores, Map<UUID, ChunkHit> hits) {
        int rank = 1;
        for (ChunkHit hit : list) {
            if (hit.chunkId() == null) continue;
            hits.putIfAbsent(hit.chunkId(), hit);
            scores.merge(hit.chunkId(), 1.0 / (60 + rank), Double::sum);
            rank++;
        }
    }

    private static String extractiveAnswer(List<ChunkHit> chunks, String lang) {
        boolean arabic = "ar".equals(lang);
        StringBuilder answer = new StringBuilder(arabic
                ? "**أهم ما ورد في الوثائق الرسمية المعتمدة:**"
                : "**L'essentiel des documents officiels approuvés :**");
        int count = Math.min(2, chunks.size());
        for (int i = 0; i < count; i++) {
            answer.append("\n\n- ")
                    .append(truncate(cleanExcerpt(chunks.get(i).content()), 650))
                    .append(" [").append(i + 1).append(']');
        }
        return answer.toString();
    }

    private String composeOfficialAnswer(QaHit hit, String lang) {
        String text = officialAnswer(hit, lang);
        if (text == null || text.isBlank()) return text;

        boolean arabic = LanguageDetector.AR.equals(lang);
        StringBuilder answer = new StringBuilder(text);

        if (hasText(hit.legalReference()) && !containsIgnoreCase(text, hit.legalReference())) {
            answer.append("\n\n**")
                    .append(arabic ? "المرجع القانوني :" : "Référence légale :")
                    .append("** ").append(hit.legalReference().strip());
        }
        if (isSafeHttpLink(hit.teleserviceLink()) && !text.contains(hit.teleserviceLink().strip())) {
            answer.append("\n\n**")
                    .append(arabic ? "الخدمة الإلكترونية :" : "Démarche en ligne :")
                    .append("** ").append(hit.teleserviceLink().strip());
        }
        return answer.toString();
    }

    private static boolean hasUsableOfficialAnswer(QaHit hit) {
        return isUsableOfficialAnswer(hit.officialAnswer())
                || isUsableOfficialAnswer(hit.officialAnswerAr());
    }

    private static boolean isUsableOfficialAnswer(String value) {
        if (!hasText(value)) return false;
        String text = value.strip();
        if (text.length() < 15) return false;
        if (text.matches("(?s).*(.)\\1{5,}.*")) return false;

        String lower = text.toLowerCase(Locale.ROOT);
        if (lower.matches("^(rappel|précis|indiqu|mentionn|décriv|expliqu|donn)[a-zéèêëàâîïôöûüç]*\\b.*")) {
            return false;
        }
        long distinctWords = Arrays.stream(lower.split("[^\\p{L}\\p{N}]+"))
                .filter(word -> word.length() > 2)
                .distinct()
                .count();
        return distinctWords >= 3;
    }

    private static boolean containsIgnoreCase(String text, String value) {
        return value != null && !value.isBlank()
                && text.toLowerCase(Locale.ROOT).contains(value.toLowerCase(Locale.ROOT));
    }

    private static boolean isSafeHttpLink(String value) {
        if (!hasText(value)) return false;
        String link = value.strip().toLowerCase(Locale.ROOT);
        return link.startsWith("https://") || link.startsWith("http://");
    }

    private static String cleanExcerpt(String value) {
        if (value == null) return "";
        String text = value.replace("\r\n", "\n").replace('\r', '\n')
                .replaceAll("(?<=\\p{L})-\\s*\\n\\s*(?=\\p{L})", "")
                .replaceAll("(?m)^\\s*(?:page\\s*)?\\d{1,4}\\s*$", " ")
                .replaceAll("[\\t\\x0B\\f]+", " ")
                .replaceAll(" *\\n *", "\n")
                .replaceAll("\\n{3,}", "\n\n")
                .replaceAll("[ ]{2,}", " ")
                .strip();
        return text.replace('\n', ' ').replaceAll(" {2,}", " ").strip();
    }

    private String tryLlm(String question, String lang, List<ChunkHit> chunks) {
        if (!aiProperties.isChatEnabled() || chunks.isEmpty()) return null;

        StringBuilder context = new StringBuilder();
        int count = Math.min(5, chunks.size());
        for (int i = 0; i < count; i++) {
            context.append('[').append(i + 1).append("] ")
                    .append(truncate(chunks.get(i).content(), 800)).append('\n');
        }

        String language = "ar".equals(lang) ? "arabe" : "français";
        String system = "Tu es un assistant officiel de l'entreprise. Réponds uniquement à partir des "
                + "extraits fournis, en " + language + ". Cite chaque affirmation avec [n]. "
                + "Si le contexte ne suffit pas, dis-le explicitement. N'invente aucune information.";
        String user = "Question : " + question + "\n\nExtraits :\n" + context;

        Optional<String> response = ollamaClient.chat(system, user);
        if (response.isEmpty()) return null;
        String text = response.get().strip();
        if (!hasValidCitation(text, count)) {
            log.debug("LLM answer rejected: no valid citation");
            return null;
        }
        return text;
    }

    private static boolean hasValidCitation(String text, int sourceCount) {
        Matcher matcher = CITATION.matcher(text);
        boolean found = false;
        while (matcher.find()) {
            int index = Integer.parseInt(matcher.group(1));
            if (index >= 1 && index <= sourceCount) found = true;
        }
        return found;
    }

    private List<String> followUps(List<QaHit> official, String lang, String question, String mode) {
        List<String> related = official.stream()
                .skip(1)
                .map(hit -> refQuestion(hit, lang))
                .filter(ChatServiceImpl::hasText)
                .distinct()
                .limit(2)
                .toList();
        if (!related.isEmpty()) return related;
        return "NO_ANSWER".equals(mode) ? suggestions(question, lang) : List.of();
    }

    private List<String> suggestions(String question, String lang) {
        return rankedOfficial(question, 3).stream()
                .map(hit -> refQuestion(hit, lang))
                .filter(ChatServiceImpl::hasText)
                .distinct()
                .limit(3)
                .toList();
    }

    private static String refQuestion(QaHit hit, String lang) {
        if (LanguageDetector.AR.equals(lang) && hasText(hit.refQuestionAr())) {
            return hit.refQuestionAr().strip();
        }
        if (hasText(hit.refQuestionFr())) return hit.refQuestionFr().strip();
        return hasText(hit.refQuestionAr()) ? hit.refQuestionAr().strip() : "";
    }

    private static ChatSourceResponse qaSource(QaHit hit, String lang) {
        String title = refQuestion(hit, lang);
        String official;
        if (LanguageDetector.AR.equals(lang) && hasText(hit.officialAnswerAr())) {
            official = hit.officialAnswerAr();
        } else if (hasText(hit.officialAnswer())) {
            official = hit.officialAnswer();
        } else {
            official = hit.officialAnswerAr();
        }
        return new ChatSourceResponse(
                "QA",
                hit.id(),
                title,
                truncate(cleanExcerpt(official), 300),
                null,
                null,
                false,
                hit.score(),
                hit.legalReference(),
                hit.teleserviceLink());
    }

    private static ChatSourceResponse pdfSource(ChunkHit hit) {
        return new ChatSourceResponse(
                "PDF",
                hit.documentId(),
                hit.fileName() + " — p. " + hit.page(),
                truncate(cleanExcerpt(hit.content()), 300),
                hit.page(),
                hit.fileName(),
                hit.ocr(),
                hit.score(),
                null,
                null);
    }

    private static OfficialAnswerResponse official(QaHit hit) {
        return new OfficialAnswerResponse(
                hit.id(),
                hit.refQuestionFr(),
                hit.refQuestionAr(),
                hit.officialAnswer(),
                hit.officialAnswerAr(),
                hit.legalReference(),
                hit.teleserviceLink(),
                hit.category());
    }

    private String officialAnswer(QaHit hit, String lang) {
        String french = hasText(hit.officialAnswer()) ? hit.officialAnswer().strip() : null;
        String arabic = hasText(hit.officialAnswerAr()) ? hit.officialAnswerAr().strip() : null;

        if (LanguageDetector.AR.equals(lang)) {
            String text = arabic != null ? arabic : french;
            if (text == null) return "";
            return LanguageDetector.AR.equals(languageDetector.detect(text))
                    ? text
                    : "الجواب الرسمي (بالفرنسية):\n" + text;
        }

        if (french != null) return french;
        return arabic == null ? "" : "Réponse officielle (en arabe) :\n" + arabic;
    }

    private static ChatAnswerResponse smallTalkAnswer(String question, String lang, long startedNanos) {
        String q = question == null ? "" : question.trim().toLowerCase(Locale.ROOT);
        String normalized = q
                .replaceAll("[!?.،؛,:;\\s]+", " ")
                .trim();
        if (normalized.isEmpty() || normalized.length() > 80) return null;

        boolean greeting = normalized.matches("(?iu)^(bonjour|bonsoir|salut|hello+|hi+|hey+|coucou|salam|slm|marhba|ahla|السلام عليكم|وعليكم السلام|مرحبا|أهلا|اهلا|سلام|صباح الخير|مساء الخير)(\\s+(tout le monde|à tous|a tous|cv|ca va|ça va))?$")
                || normalized.matches("(?iu)^(merci+|thanks?|thank you|chokran|shokran|شكرا+)(\\s+(beaucoup|bcp))?$")
                || normalized.matches("(?iu)^(ça va|ca va|cv|comment allez vous|comment vas tu|كيف الحال|كيفك|لاباس|لا باس)$");

        if (!greeting) return null;

        String detected = "ar".equals(lang) ? "ar" : "fr";
        String answer;
        if (normalized.matches("(?iu)^(merci+|thanks?|thank you|chokran|shokran|شكرا+)(\\s+(beaucoup|bcp))?$")) {
            answer = "ar".equals(detected)
                    ? "على الرحب والسعة. إذا كان لديك سؤال حول إجراء أو خدمة أو وثيقة، أنا هنا لمساعدتك."
                    : "Avec plaisir. Si vous avez une question sur une démarche, un service ou un document, je suis là pour vous aider.";
        } else {
            answer = "ar".equals(detected)
                    ? "مرحباً! كيف يمكنني مساعدتك اليوم؟ اطرح سؤالك حول خدمة أو إجراء أو وثيقة، وسأجيبك بناءً على المصادر الرسمية المتاحة."
                    : "Bonjour ! Comment puis-je vous aider aujourd’hui ? Posez-moi une question sur un service, une démarche ou un document, et je vous répondrai à partir des sources officielles disponibles.";
        }

        long latencyMs = (System.nanoTime() - startedNanos) / 1_000_000;
        return new ChatAnswerResponse(
                answer,
                "SMALLTALK",
                detected,
                List.of(),
                List.of(),
                List.of(),
                "",
                latencyMs);
    }

    private static String noAnswer(String lang) {
        return "ar".equals(lang)
                ? "لم أجد مصدراً رسمياً يسمح بالإجابة عن هذا السؤال بثقة. حرصاً على الدقة، أفضل عدم تقديم "
                + "معلومات غير مؤكدة. أعد صياغة سؤالك (خدمة، وثيقة أو إجراء) أو اتصل بوكالتكم."
                : "Je n'ai pas trouvé de source officielle permettant de répondre à cette question avec "
                + "certitude. Par souci de fiabilité, je préfère ne rien inventer. Reformulez votre question "
                + "(service, document ou démarche) ou contactez votre agence.";
    }

    private static String disclaimer(String lang) {
        return "ar".equals(lang)
                ? "أُعدّ هذا الجواب حصراً من المصادر الرسمية المبينة أدناه. "
                + "ولا يعوض القرار الفردي: تحقق من حالتكم لدى وكالتكم."
                : "Réponse établie uniquement à partir des sources officielles affichées ci-dessous. "
                + "Elle ne remplace pas une décision individuelle : vérifiez votre situation auprès de votre agence.";
    }

    private static String truncate(String value, int max) {
        if (value == null) return "";
        String clean = value.strip();
        if (clean.length() <= max) return clean;
        int cut = clean.lastIndexOf(' ', max);
        if (cut < max / 2) cut = max;
        return clean.substring(0, cut).strip() + "…";
    }

    private static boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
