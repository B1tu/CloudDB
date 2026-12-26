package com.clouddb.backend.dto;

import java.time.LocalDateTime;

public record DatabaseResponse(
        Long id,
        String databaseName,
        String displayName,
        String status,
        LocalDateTime createdAt,
        LocalDateTime updatedAt, String username
) {
}