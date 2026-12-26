package com.clouddb.backend.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.CacheControl;
import org.springframework.web.bind.annotation.DeleteMapping;
import com.clouddb.backend.dto.ProvisionedDatabaseResponse;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.clouddb.backend.dto.CreateDatabaseRequest;
import com.clouddb.backend.dto.DatabaseResponse;
import com.clouddb.backend.service.DatabaseService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/databases")
public class DatabaseController {

    private final DatabaseService databaseService;

    public DatabaseController(DatabaseService databaseService) {
        this.databaseService = databaseService;
    }

    @PostMapping
    public ResponseEntity<ProvisionedDatabaseResponse> createDatabase(
            @Valid @RequestBody CreateDatabaseRequest request,
            Authentication authentication) {

        Long userId = (Long) authentication.getPrincipal();

        return ResponseEntity.status(HttpStatus.CREATED)
                .cacheControl(CacheControl.noStore())
                .body(databaseService.createDatabase(userId, request));
    }

    @GetMapping
    public List<DatabaseResponse> getDatabases(
            Authentication authentication) {

        Long userId = (Long) authentication.getPrincipal();

        return databaseService.getUserDatabases(userId);
    }

    @PostMapping("/{id}/credentials/reset")
    public ResponseEntity<ProvisionedDatabaseResponse> resetCredentials(
            @PathVariable("id") Long id, Authentication authentication) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(databaseService.resetCredentials((Long) authentication.getPrincipal(), id));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteDatabase(@PathVariable("id") Long id, Authentication authentication) {
        databaseService.deleteDatabase((Long) authentication.getPrincipal(), id);
    }

    @GetMapping("/{id}")
    public DatabaseResponse getDatabase(
            @PathVariable("id") Long id,
            Authentication authentication) {

        Long userId = (Long) authentication.getPrincipal();

        return databaseService.getUserDatabase(userId, id);
    }
}