package dz.benkadourkhaled.security.exception;

import org.springframework.http.HttpStatus;

public class AdminResourceException extends RuntimeException {

    private final HttpStatus status;

    private AdminResourceException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public static AdminResourceException notFound(String message) {
        return new AdminResourceException(HttpStatus.NOT_FOUND, message);
    }

    public static AdminResourceException conflict(String message) {
        return new AdminResourceException(HttpStatus.CONFLICT, message);
    }

    public static AdminResourceException badRequest(String message) {
        return new AdminResourceException(HttpStatus.BAD_REQUEST, message);
    }

    public static AdminResourceException payloadTooLarge(String message) {
        return new AdminResourceException(HttpStatus.PAYLOAD_TOO_LARGE, message);
    }

    public static AdminResourceException tooManyRequests(String message) {
        return new AdminResourceException(HttpStatus.TOO_MANY_REQUESTS, message);
    }

    public HttpStatus getStatus() {
        return status;
    }
}
