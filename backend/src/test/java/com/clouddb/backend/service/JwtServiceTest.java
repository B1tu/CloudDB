package com.clouddb.backend.service;
import java.util.Base64;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class JwtServiceTest {
    private final String secret = Base64.getEncoder().encodeToString(new byte[32]);
    @Test void tokenRoundTrip() {
        var service = new JwtService(secret, 60000);
        assertEquals(7L, service.getUserIdFromToken(service.generateToken(7L)));
    }
    @Test void invalidTokenRejected() {
        assertThrows(RuntimeException.class, () -> new JwtService(secret, 60000).getUserIdFromToken("invalid"));
    }
    @Test void expiredTokenRejected() {
        var service = new JwtService(secret, -1000);
        assertThrows(RuntimeException.class, () -> service.getUserIdFromToken(service.generateToken(7L)));
    }
}
