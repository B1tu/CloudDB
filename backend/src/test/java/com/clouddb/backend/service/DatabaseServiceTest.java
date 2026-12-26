package com.clouddb.backend.service;

import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.web.server.ResponseStatusException;
import com.clouddb.backend.dto.CreateDatabaseRequest;
import com.clouddb.backend.entity.DatabaseMetadata;
import com.clouddb.backend.entity.User;
import com.clouddb.backend.repository.DatabaseRepository;
import com.clouddb.backend.repository.UserRepository;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class DatabaseServiceTest {
    private final DatabaseRepository repository = mock(DatabaseRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final ProvisionService provision = mock(ProvisionService.class);
    private final PlatformTransactionManager tx = mock(PlatformTransactionManager.class);
    private DatabaseService service;
    private DatabaseMetadata db;

    @BeforeEach void setup() throws Exception {
        when(tx.getTransaction(any())).thenAnswer(i -> new SimpleTransactionStatus());
        service = new DatabaseService(repository, users, provision, tx);
        db = new DatabaseMetadata();
        var id = DatabaseMetadata.class.getDeclaredField("id");
        id.setAccessible(true);
        id.set(db, 7L);
        db.setDatabaseName("customer");
        when(repository.findById(7L)).thenReturn(Optional.of(db));
        when(users.lockAccount(1L)).thenReturn(Optional.of(new User()));
        when(repository.saveAndFlush(any())).thenAnswer(i -> {
            DatabaseMetadata value = i.getArgument(0);
            id.set(value, 7L);
            db = value;
            when(repository.findById(7L)).thenReturn(Optional.of(value));
            return value;
        });
    }

    @Test void successfulCreate() {
        when(provision.createDatabase("customer", 7L)).thenReturn("one-time");
        when(provision.roleName(7L)).thenReturn("clouddb_tenant_7");
        var result = service.createDatabase(1L, new CreateDatabaseRequest("customer", "Customer"));
        assertEquals("ACTIVE", result.status());
        assertEquals("one-time", result.password());
        assertFalse(result.toString().contains("one-time"));
        assertEquals("ACTIVE", db.getStatus());
    }

    @Test void failedProvisionIsPersisted() {
        when(provision.createDatabase("customer", 7L)).thenThrow(new IllegalStateException("secret detail"));
        var ex = assertThrows(ResponseStatusException.class,
                () -> service.createDatabase(1L, new CreateDatabaseRequest("customer", null)));
        assertEquals(503, ex.getStatusCode().value());
        assertEquals("FAILED", db.getStatus());
        assertFalse(ex.getMessage().contains("secret detail"));
    }

    @Test void duplicateNameIsConflict() {
        when(repository.existsByDatabaseName("customer")).thenReturn(true);
        assertEquals(409, assertThrows(ResponseStatusException.class,
                () -> service.createDatabase(1L, new CreateDatabaseRequest("customer", null))).getStatusCode().value());
        verifyNoInteractions(provision);
    }

    @Test void foreignDatabaseCannotBeReadOrDeleted() {
        assertEquals(404, assertThrows(ResponseStatusException.class,
                () -> service.getUserDatabase(2L, 7L)).getStatusCode().value());
        assertEquals(404, assertThrows(ResponseStatusException.class,
                () -> service.deleteDatabase(2L, 7L)).getStatusCode().value());
        verifyNoInteractions(provision);
    }

    @Test void deletionFailureCanBeRetried() {
        db.setStatus("ACTIVE");
        when(repository.lockOwned(7L, 1L)).thenReturn(Optional.of(db));
        doThrow(new IllegalStateException()).doNothing().when(provision).deleteDatabase("customer", 7L);
        assertEquals(409, assertThrows(ResponseStatusException.class,
                () -> service.deleteDatabase(1L, 7L)).getStatusCode().value());
        assertEquals("DELETE_FAILED", db.getStatus());
        service.deleteDatabase(1L, 7L);
        verify(repository).deleteById(7L);
    }
    @Test void ownerCanResetCredentialsAndForeignUserCannot() {
        db.setStatus("ACTIVE");
        when(repository.lockOwned(7L, 1L)).thenReturn(Optional.of(db));
        when(provision.roleName(7L)).thenReturn("clouddb_tenant_7");
        when(provision.resetPassword("customer", 7L)).thenReturn("new-secret");
        assertEquals(404, assertThrows(ResponseStatusException.class,
                () -> service.resetCredentials(2L, 7L)).getStatusCode().value());
        var result = service.resetCredentials(1L, 7L);
        assertEquals("ACTIVE", result.status());
        assertEquals("new-secret", result.password());
        verify(provision).resetPassword("customer", 7L);
    }
}
