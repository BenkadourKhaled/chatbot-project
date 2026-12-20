package dz.benkadourkhaled.security.payload.request;

public record QuestionQuery(
        String q,
        String status,
        String category,
        String createdFrom,
        String createdTo,
        String issue,
        String sort,
        String dir,
        boolean mine,
        Integer volumeFrom,
        boolean full) {
}
