package com.clouddb.backend.service;

import java.util.regex.Pattern;
import java.util.Base64;
import java.security.SecureRandom;
import java.security.MessageDigest;
import java.nio.charset.StandardCharsets;
import javax.crypto.Mac;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.PBEKeySpec;
import javax.crypto.spec.SecretKeySpec;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service
public class ProvisionService {
    private static final Pattern NAME = Pattern.compile("^[a-z][a-z0-9_]{0,62}$");
    private static final SecureRandom RANDOM = new SecureRandom();
    private final JdbcTemplate jdbc;

    public ProvisionService(@Qualifier("provisionJdbcTemplate") JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public boolean databaseExists(String name) {
        validateName(name);
        return Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = ?)",
                Boolean.class, name));
    }

    public static void validateCustomerName(String name) {
        validateName(name);
        if (name.equals("postgres") || name.startsWith("pg_")
                || name.startsWith("clouddb_") || name.startsWith("template")) {
            throw new IllegalArgumentException("Reserved database name");
        }
    }

    private static void validateName(String name) {
        if (name == null || !NAME.matcher(name).matches()) {
            throw new IllegalArgumentException("Invalid database name");
        }
    }

    // Check the server before making any catalog changes.
    public void checkReady() {
        boolean permitted = Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT rolcreatedb AND rolcreaterole AND NOT rolsuper
                FROM pg_roles WHERE rolname = current_user
                """, Boolean.class));
        if (!permitted) {
            throw new IllegalStateException("Provisioner privileges not configured");
        }
        boolean publicConnect = Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (
                    SELECT 1 FROM pg_database d
                    CROSS JOIN LATERAL aclexplode(
                        coalesce(d.datacl, acldefault('d', d.datdba))) a
                    WHERE d.datallowconn AND a.grantee = 0
                      AND a.privilege_type = 'CONNECT')
                """, Boolean.class));
        if (publicConnect) {
            throw new IllegalStateException("Database isolation not configured");
        }
    }

    public String roleName(long id) {
        if (id <= 0) throw new IllegalArgumentException("Invalid database ID");
        return "clouddb_tenant_" + id;
    }

    public String createDatabase(String name, long id) {
        validateCustomerName(name);
        checkReady();
        if (databaseExists(name)) throw new IllegalStateException("Database already exists");
        String role = roleName(id);
        String r = quote(role);
        String db = quote(name);

        // No connections are possible until isolation has been verified.
        jdbc.execute("CREATE ROLE " + r + " NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 5");
        jdbc.execute("COMMENT ON ROLE " + r + " IS 'CloudDB tenant " + id + "'");
        jdbc.execute("GRANT " + r + " TO CURRENT_USER WITH INHERIT TRUE");
        jdbc.execute("GRANT " + r + " TO CURRENT_USER WITH SET TRUE");
        jdbc.execute("CREATE DATABASE " + db + " OWNER " + r + " ALLOW_CONNECTIONS false");
        jdbc.execute("REVOKE ALL ON DATABASE " + db + " FROM PUBLIC");

        boolean otherAccess = Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM pg_database
                WHERE datallowconn AND datname <> ?
                  AND has_database_privilege(CAST(? AS name), oid, 'CONNECT'))
                """, Boolean.class, name, role));
        if (otherAccess || !ownedBy(name, role)) {
            throw new IllegalStateException("Tenant isolation verification failed");
        }

        byte[] secret = new byte[32];
        RANDOM.nextBytes(secret);
        String password = Base64.getUrlEncoder().withoutPadding().encodeToString(secret);
        // Only a SCRAM verifier, never the plaintext password, is sent in SQL.
        jdbc.execute("ALTER ROLE " + r + " PASSWORD '" + scramVerifier(password) + "' LOGIN");
        jdbc.execute("ALTER DATABASE " + db + " ALLOW_CONNECTIONS true");
        if (!databaseExists(name)) throw new IllegalStateException("Database verification failed");
        return password;
    }

    public String resetPassword(String name, long id) {
        validateCustomerName(name);
        String role = roleName(id);
        if (!ownedBy(name, role)) throw new IllegalStateException("Unverified database ownership");
        String marker = jdbc.queryForObject("""
                SELECT shobj_description(oid, 'pg_authid')
                FROM pg_roles WHERE rolname = ?
                """, String.class, role);
        if (!("CloudDB tenant " + id).equals(marker)) throw new IllegalStateException("Unverified tenant role");
        byte[] secret = new byte[32];
        RANDOM.nextBytes(secret);
        String password = Base64.getUrlEncoder().withoutPadding().encodeToString(secret);
        jdbc.execute("ALTER ROLE " + quote(role) + " PASSWORD '" + scramVerifier(password) + "'");
        return password;
    }

    public void deleteDatabase(String name, long id) {
        validateCustomerName(name);
        String role = roleName(id);
        boolean roleExists = Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = ?)", Boolean.class, role));
        if (roleExists) {
            String marker = jdbc.queryForObject("""
                    SELECT shobj_description(oid, 'pg_authid')
                    FROM pg_roles WHERE rolname = ?
                    """, String.class, role);
            if (!("CloudDB tenant " + id).equals(marker)) {
                throw new IllegalStateException("Unverified tenant role");
            }
        }
        if (databaseExists(name)) {
            if (!roleExists || !ownedBy(name, role)) {
                throw new IllegalStateException("Unverified database ownership");
            }
            // No FORCE: PostgreSQL refuses deletion while clients are connected.
            jdbc.execute("DROP DATABASE " + quote(name));
        }
        if (roleExists) jdbc.execute("DROP ROLE " + quote(role));
    }

    public Long sizeBytes(String name, long id) {
        validateCustomerName(name);
        return jdbc.queryForObject("""
                SELECT max(pg_database_size(d.oid)) FROM pg_database d
                JOIN pg_roles r ON r.oid = d.datdba
                WHERE d.datname = ? AND r.rolname = ?
                """, Long.class, name, roleName(id));
    }

    private boolean ownedBy(String name, String role) {
        return Boolean.TRUE.equals(jdbc.queryForObject("""
                SELECT EXISTS (SELECT 1 FROM pg_database d JOIN pg_roles r
                ON d.datdba = r.oid WHERE d.datname = ? AND r.rolname = ?)
                """, Boolean.class, name, role));
    }

    private static String quote(String identifier) {
        validateName(identifier);
        return "\"" + identifier + "\"";
    }

    static String scramVerifier(String password) {
        try {
            byte[] salt = new byte[16];
            RANDOM.nextBytes(salt);
            int iterations = 4096;
            PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, iterations, 256);
            byte[] salted = SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256")
                    .generateSecret(spec).getEncoded();
            spec.clearPassword();
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(salted, "HmacSHA256"));
            byte[] client = mac.doFinal("Client Key".getBytes(StandardCharsets.US_ASCII));
            byte[] stored = MessageDigest.getInstance("SHA-256").digest(client);
            byte[] server = mac.doFinal("Server Key".getBytes(StandardCharsets.US_ASCII));
            Base64.Encoder b64 = Base64.getEncoder();
            return "SCRAM-SHA-256$" + iterations + ":" + b64.encodeToString(salt)
                    + "$" + b64.encodeToString(stored) + ":" + b64.encodeToString(server);
        } catch (java.security.GeneralSecurityException ex) {
            throw new IllegalStateException("Password verifier generation failed");
        }
    }
}

