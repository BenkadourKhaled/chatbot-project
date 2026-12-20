package dz.benkadourkhaled.security.handlers;

import dz.benkadourkhaled.security.exception.AdminResourceException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import java.time.Instant;

@RestControllerAdvice
public class AdminApiExceptionHandler {

    @ExceptionHandler(AdminResourceException.class)
    public ResponseEntity<ErrorResponse> handleAdminResourceException(AdminResourceException ex, WebRequest request) {
        ErrorResponse errorResponse = ErrorResponse.builder()
                .timestamp(Instant.now())
                .error(ex.getStatus().getReasonPhrase())
                .status(ex.getStatus().value())
                .message(ex.getMessage())
                .path(request.getDescription(false))
                .build();
        return ResponseEntity.status(ex.getStatus()).body(errorResponse);
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<ErrorResponse> handleMaxUploadSize(MaxUploadSizeExceededException ex, WebRequest request) {
        HttpStatus status = HttpStatus.PAYLOAD_TOO_LARGE;
        ErrorResponse errorResponse = ErrorResponse.builder()
                .timestamp(Instant.now())
                .error(status.getReasonPhrase())
                .status(status.value())
                .message("Fichier trop volumineux (20 Mo maximum).")
                .path(request.getDescription(false))
                .build();
        return ResponseEntity.status(status).body(errorResponse);
    }
}
