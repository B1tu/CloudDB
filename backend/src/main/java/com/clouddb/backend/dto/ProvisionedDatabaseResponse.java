package com.clouddb.backend.dto;

import java.time.LocalDateTime;

// Returned only once on successful creation. Never logged or persisted.
public record ProvisionedDatabaseResponse(
        Long id, String databaseName, String displayName, String status,
        LocalDateTime createdAt, LocalDateTime updatedAt,
        String username, String password) {
    @Override
    public String toString() {
        return "ProvisionedDatabaseResponse[id=" + id + ", status=" + status + "]";
    }
}

