package com.clouddb.backend.controller;

import java.util.Map;

import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class CurrentUserController {

    @GetMapping("/api/me")
    public Map<String, Long> getCurrentUser(
            Authentication authentication) {

        Long userId = (Long) authentication.getPrincipal();

        return Map.of("userId", userId);
    }
}