package com.clouddb.backend.dto;

public record RegisterResponse(
        Long id,
        String fullName,
        String email,
        String role,
        String status,
        String message
) {
}