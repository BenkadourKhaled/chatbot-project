package dz.benkadourkhaled.security.payload.request;

import jakarta.validation.constraints.NotNull;

public record KbApprovalRequest(@NotNull Boolean approved, String visibility) {
}
