package com.clouddb.backend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateDatabaseRequest(

        @NotBlank(message = "Database name is required")
        @Size(
                max = 63,
                message = "Database name must not exceed 63 characters"
        )
        @Pattern(
                regexp = "^[a-z][a-z0-9_]*$",
                message = "Database name must start with a lowercase letter and contain only lowercase letters, numbers, and underscores"
        )
        String databaseName,

        @Size(
                max = 100,
                message = "Display name must not exceed 100 characters"
        )
        String displayName
) {
}