package com.clouddb.backend.service;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ProvisionServiceTest {
    private final JdbcTemplate jdbc = mock(JdbcTemplate.class);
    private final ProvisionService service = new ProvisionService(jdbc);

    @Test void existingAndMissing() {
        when(jdbc.queryForObject(anyString(), eq(Boolean.class), eq("postgres"))).thenReturn(true);
        when(jdbc.queryForObject(anyString(), eq(Boolean.class), eq("missing_db"))).thenReturn(false);
        assertTrue(service.databaseExists("postgres"));
        assertFalse(service.databaseExists("missing_db"));
    }

    @Test void invalidOrReservedNameNeverExecutesSql() {
        for (String name : new String[] {"", "UPPER", "a-b", "abc;drop", "a".repeat(64), "postgres", "pg_test", "clouddb_test", "template1"}) {
            assertThrows(IllegalArgumentException.class, () -> service.createDatabase(name, 1));
        }
        assertThrows(IllegalArgumentException.class, () -> service.databaseExists(null));
        verifyNoInteractions(jdbc);
    }

    @Test void insecureClusterStopsBeforeDDL() {
        when(jdbc.queryForObject(contains("rolcreaterole"), eq(Boolean.class))).thenReturn(true);
        when(jdbc.queryForObject(contains("aclexplode"), eq(Boolean.class))).thenReturn(true);
        assertThrows(IllegalStateException.class, () -> service.createDatabase("customer", 1));
        verify(jdbc, never()).execute(anyString());
    }

    @Test void creationUsesDisabledConnectionsAndScramPassword() {
        when(jdbc.queryForObject(contains("rolcreaterole"), eq(Boolean.class))).thenReturn(true);
        when(jdbc.queryForObject(contains("aclexplode"), eq(Boolean.class))).thenReturn(false);
        when(jdbc.queryForObject(contains("FROM pg_database WHERE datname"), eq(Boolean.class), eq("customer"))).thenReturn(false, true);
        when(jdbc.queryForObject(contains("has_database_privilege"), eq(Boolean.class), eq("customer"), eq("clouddb_tenant_1"))).thenReturn(false);
        when(jdbc.queryForObject(contains("d.datdba"), eq(Boolean.class), eq("customer"), eq("clouddb_tenant_1"))).thenReturn(true);
        String password = service.createDatabase("customer", 1);
        assertEquals(43, password.length());
        var order = inOrder(jdbc);
        order.verify(jdbc).execute(contains("CONNECTION LIMIT 5"));
        order.verify(jdbc).execute(contains("COMMENT ON ROLE"));
        order.verify(jdbc).execute(contains("WITH INHERIT TRUE"));
        order.verify(jdbc).execute(contains("WITH SET TRUE"));
        order.verify(jdbc).execute(contains("ALLOW_CONNECTIONS false"));
        order.verify(jdbc).execute(contains("FROM PUBLIC"));
        order.verify(jdbc).execute(contains("SCRAM-SHA-256$4096:"));
        order.verify(jdbc).execute(contains("ALLOW_CONNECTIONS true"));
        verify(jdbc, never()).execute(contains(password));
    }

    @Test void wrongOwnerNeverDropsDatabase() {
        when(jdbc.queryForObject(contains("FROM pg_roles WHERE rolname"), eq(Boolean.class), anyString())).thenReturn(true);
        when(jdbc.queryForObject(contains("shobj_description"), eq(String.class), anyString())).thenReturn("CloudDB tenant 1");
        when(jdbc.queryForObject(contains("FROM pg_database WHERE datname"), eq(Boolean.class), eq("customer"))).thenReturn(true);
        when(jdbc.queryForObject(contains("d.datdba"), eq(Boolean.class), eq("customer"), anyString())).thenReturn(false);
        assertThrows(IllegalStateException.class, () -> service.deleteDatabase("customer", 1));
        verify(jdbc, never()).execute(anyString());
    }
}
