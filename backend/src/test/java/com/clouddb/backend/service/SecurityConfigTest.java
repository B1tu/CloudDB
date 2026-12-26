package com.clouddb.backend.service;

import java.util.Optional;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.security.core.context.SecurityContextHolder;
import com.clouddb.backend.config.JwtAuthenticationFilter;
import com.clouddb.backend.config.SecurityConfig;
import com.clouddb.backend.entity.User;
import com.clouddb.backend.repository.UserRepository;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class SecurityConfigTest {
    @AfterEach void clear() { SecurityContextHolder.clearContext(); }

    @Test void allowedAndDeniedCorsOrigins() {
        var source = new SecurityConfig().corsConfigurationSource("http://localhost:5173");
        var req = new MockHttpServletRequest("OPTIONS", "/api/databases");
        var config = source.getCorsConfiguration(req);
        assertNotNull(config);
        assertEquals("http://localhost:5173", config.checkOrigin("http://localhost:5173"));
        assertNull(config.checkOrigin("https://other.example"));
        assertTrue(config.getAllowedMethods().contains("DELETE"));
    }

    @Test void validJwtLoadsCurrentRoleAndRejectsDisabledUser() throws Exception {
        var jwt = mock(JwtService.class);
        var users = mock(UserRepository.class);
        var filter = new JwtAuthenticationFilter(jwt, users);
        when(jwt.getUserIdFromToken("token")).thenReturn(7L);
        var user = new User();
        user.setId(7L);
        user.setRole("USER");
        when(users.findById(7L)).thenReturn(Optional.of(user));
        var req = new MockHttpServletRequest();
        req.addHeader("Authorization", "Bearer token");
        filter.doFilter(req, new MockHttpServletResponse(), new MockFilterChain());
        var auth = SecurityContextHolder.getContext().getAuthentication();
        assertEquals(7L, auth.getPrincipal());
        assertEquals("ROLE_USER", auth.getAuthorities().iterator().next().getAuthority());
        SecurityContextHolder.clearContext();
        user.setStatus("DISABLED");
        req = new MockHttpServletRequest();
        req.addHeader("Authorization", "Bearer token");
        filter.doFilter(req, new MockHttpServletResponse(), new MockFilterChain());
        assertNull(SecurityContextHolder.getContext().getAuthentication());
    }
}
