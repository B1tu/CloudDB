-- Review as a DBA on the specific CloudDB PostgreSQL 16 cluster.
-- READ-ONLY; no privilege changes.
SELECT current_user;
SELECT rolname, rolcreatedb, rolcreaterole, rolsuper, rolcanlogin
FROM pg_roles
WHERE rolname IN ('clouddb_app', 'clouddb_provisioner');

SELECT d.datname, d.datallowconn,
       EXISTS (
           SELECT 1 FROM aclexplode(coalesce(d.datacl, acldefault('d', d.datdba))) a
           WHERE a.grantee = 0 AND a.privilege_type = 'CONNECT'
       ) AS public_connect
FROM pg_database d ORDER BY d.datname;

SELECT conname, pg_get_constraintdef(oid)
FROM pg_constraint WHERE conrelid = to_regclass('customer_databases');

-- The following is a DBA-reviewed example, intentionally commented.
-- Execute only after granting explicit CONNECT to all existing legitimate clients
-- and reviewing the actual cluster. Run the constraint query connected to the
-- management database. Never grant SUPERUSER to the provisioner.
--
-- ALTER ROLE clouddb_provisioner CREATEDB CREATEROLE NOSUPERUSER;
-- GRANT CONNECT ON DATABASE postgres TO clouddb_provisioner;
-- GRANT CONNECT ON DATABASE clouddb_management TO clouddb_app;
-- REVOKE CONNECT ON DATABASE postgres FROM PUBLIC;
-- REVOKE CONNECT ON DATABASE clouddb_management FROM PUBLIC;
-- REVOKE CONNECT ON DATABASE template1 FROM PUBLIC;
-- Review all additional connectable databases, including existing tenants.
