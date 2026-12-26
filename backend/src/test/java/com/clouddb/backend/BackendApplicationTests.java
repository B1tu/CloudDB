package com.clouddb.backend;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import javax.sql.DataSource;
import com.clouddb.backend.service.ProvisionService;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@EnabledIfEnvironmentVariable(named = "CLOUDDB_LIVE_TESTS", matches = "true")
class BackendApplicationTests {
    @Autowired @Qualifier("managementDataSource") DataSource management;
    @Autowired ProvisionService provision;
    @Autowired com.clouddb.backend.service.AdminService admin;

    @Test void adminReadsManagementData() {
        var stats = admin.statistics();
        assertTrue(stats.maxDatabasesPerUser() > 0);
        var accounts = admin.accounts("", "", "", 0, 10);
        var databases = admin.databases("", "", null, 0, 10);
        if (!accounts.items().isEmpty()) {
            Long id = accounts.items().getFirst().id();
            assertEquals(id, admin.account(id).id());
            assertTrue(admin.databases("", "", id, 0, 10).items().stream()
                    .allMatch(db -> id.equals(db.ownerId())));
        }
        if (!databases.items().isEmpty()) {
            Long id = databases.items().getFirst().id();
            assertEquals(id, admin.database(id).id());
        }
    }

    @Test void contextLoadsAndBothPoolsRead() {
        assertEquals(1, new JdbcTemplate(management).queryForObject("SELECT 1", Integer.class));
        assertTrue(provision.databaseExists("postgres"));
        assertFalse(provision.databaseExists("clouddb_test_missing_" + java.util.UUID.randomUUID().toString().replace("-", "")));
    }

    @Test void provisionerIsReady() {
        provision.checkReady();
    }
}
