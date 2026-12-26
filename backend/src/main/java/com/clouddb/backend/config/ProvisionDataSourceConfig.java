
package com.clouddb.backend.config;

import javax.sql.DataSource;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;

@Configuration
public class ProvisionDataSourceConfig {

    @Bean(name = "managementDataSource")
    @Primary
    public DataSource managementDataSource(
            @Value("${spring.datasource.url}") String url,
            @Value("${spring.datasource.username}") String username,
            @Value("${spring.datasource.password}") String password) {

        HikariConfig config = new HikariConfig();

        config.setJdbcUrl(url);
        config.setUsername(username);
        config.setPassword(password);

        config.setMaximumPoolSize(5);
        config.setMinimumIdle(1);
        config.setPoolName("CloudDB-Management-Pool");

        return new HikariDataSource(config);
    }

    @Bean(name = "provisionDataSource")
    public DataSource provisionDataSource(
            @Value("${app.provision.datasource.url}") String url,
            @Value("${app.provision.datasource.username}") String username,
            @Value("${app.provision.datasource.password}") String password) {

        HikariConfig config = new HikariConfig();

        config.setJdbcUrl(url);
        config.setUsername(username);
        config.setPassword(password);

        config.setAutoCommit(true);
        config.setMaximumPoolSize(2);
        config.setMinimumIdle(0);
        config.setPoolName("CloudDB-Provision-Pool");

        return new HikariDataSource(config);
    }

    @Bean(name = "provisionJdbcTemplate")
    public JdbcTemplate provisionJdbcTemplate(
            @Qualifier("provisionDataSource") DataSource dataSource) {

        return new JdbcTemplate(dataSource);
    }
}
