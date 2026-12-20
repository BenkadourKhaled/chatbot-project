package dz.benkadourkhaled.security.service;

import dz.benkadourkhaled.security.payload.request.AuthenticationRequest;
import dz.benkadourkhaled.security.payload.request.RegisterRequest;
import dz.benkadourkhaled.security.payload.response.AuthenticationResponse;

public interface AuthenticationService {
    AuthenticationResponse register(RegisterRequest request);
    AuthenticationResponse authenticate(AuthenticationRequest request);
}
