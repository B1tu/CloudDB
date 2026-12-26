package com.clouddb.backend.service;

import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.server.ResponseStatusException;
import com.clouddb.backend.dto.RegisterRequest;
import com.clouddb.backend.dto.LoginRequest;
import com.clouddb.backend.entity.User;
import com.clouddb.backend.exception.DuplicateEmailException;
import com.clouddb.backend.exception.InvalidPasswordException;
import com.clouddb.backend.repository.UserRepository;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AuthServiceTest {
    private final UserRepository users = mock(UserRepository.class);
    private final JwtService jwt = mock(JwtService.class);
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder(4);
    private final AuthService service = new AuthService(users, encoder, jwt);

    @Test void registerHashesAndNormalizes() {
        when(users.save(any())).thenAnswer(i -> {
            User user = i.getArgument(0);
            user.setId(1L);
            assertTrue(encoder.matches("password123", user.getPasswordHash()));
            assertNotEquals("password123", user.getPasswordHash());
            return user;
        });
        var result = service.register(new RegisterRequest(" Test ", "NAME@EXAMPLE.COM", "password123"));
        assertEquals("USER", result.role());
        assertEquals("ACTIVE", result.status());
        assertEquals("name@example.com", result.email());
    }

    @Test void duplicateAndOverlongPasswordRejected() {
        when(users.existsByEmail("test@example.com")).thenReturn(true);
        assertThrows(DuplicateEmailException.class, () -> service.register(
                new RegisterRequest("Test", "test@example.com", "password123")));
        assertThrows(InvalidPasswordException.class, () -> service.register(
                new RegisterRequest("Test", "other@example.com", "é".repeat(37))));
        verify(users, never()).save(any());
    }

    @Test void loginChecksPasswordAndStatus() {
        User user = new User();
        user.setId(1L);
        user.setEmail("test@example.com");
        user.setPasswordHash(encoder.encode("password123"));
        when(users.findByEmail("test@example.com")).thenReturn(Optional.of(user));
        when(jwt.generateToken(1L)).thenReturn("signed");
        assertEquals("signed", service.login(new LoginRequest("test@example.com", "password123")).accessToken());
        assertEquals(401, assertThrows(ResponseStatusException.class, () -> service.login(
                new LoginRequest("test@example.com", "wrongpass"))).getStatusCode().value());
        user.setStatus("DISABLED");
        assertEquals(403, assertThrows(ResponseStatusException.class, () -> service.login(
                new LoginRequest("test@example.com", "password123"))).getStatusCode().value());
    }
}
