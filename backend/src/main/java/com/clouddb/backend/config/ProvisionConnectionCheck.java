package com.clouddb.backend.config;

import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.context.annotation.Profile;

import com.clouddb.backend.service.ProvisionService;

@Component
@Profile("provision-check")
public class ProvisionConnectionCheck implements CommandLineRunner {

    private final ProvisionService provisionService;

    public ProvisionConnectionCheck(
            ProvisionService provisionService) {

        this.provisionService = provisionService;
    }

    @Override
    public void run(String... args) {

        System.out.println("===== DATABASE EXISTS TEST =====");

        boolean existing =
                provisionService.databaseExists("postgres");

        boolean notExisting =
                provisionService.databaseExists("clouddb_test_not_exist_987654");

        System.out.println("Existing database: " + existing);
        System.out.println("Non-existing database: " + notExisting);

        System.out.println("===== END TEST =====");
    }
}