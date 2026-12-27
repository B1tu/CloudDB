#!/bin/bash
set -euo pipefail
cd /
export LC_ALL=C
pg=/usr/lib/postgresql/16/bin
[[ $EUID == 0 && -x $pg/initdb ]]
src(){ runuser -u postgres -- "$pg/psql" -XqAt -v ON_ERROR_STOP=1 -h /var/run/postgresql -p 5432 -d "$1" -c "$2"; }
mgmt="SELECT (SELECT count(*) FROM public.users),count(*),count(*) FILTER (WHERE database_status='ACTIVE') FROM public.customer_databases"
sample="SELECT count(*),md5(string_agg(row_to_json(t)::text,',' ORDER BY id)) FROM public.sinhvien t"
catalog="SELECT datname FROM pg_database WHERE NOT datistemplate ORDER BY datname COLLATE \"C\""
role_sql="SELECT rolcanlogin,rolsuper,rolcreatedb,rolcreaterole,rolreplication,rolbypassrls,rolconnlimit,has_database_privilege(rolname,'demo_1','CONNECT'),has_database_privilege(rolname,'clouddb_management','CONNECT'),has_database_privilege(rolname,'postgres','CONNECT') FROM pg_roles WHERE rolname='clouddb_tenant_16'"
source_role=$(src postgres "$role_sql")
echo 'login|super|createdb|createrole|replication|bypassrls|limit|demo_1|management|postgres'
echo "Source: $source_role"
expected=$(src clouddb_management "$mgmt")
demo=$(src demo_1 "$sample")
dbs=$(src postgres "$catalog" | sha256sum | cut -d' ' -f1)
size=$(src postgres 'SELECT sum(pg_database_size(oid)) FROM pg_database')
free=$(df -B1 --output=avail /var/tmp | tail -1)
(( free > 3*size + 1073741824 )) || { echo 'Not enough free disk'; exit 1; }
if [[ $# == 1 ]]; then
 [[ $1 =~ ^cluster-[0-9]{8}T[0-9]{6}Z\.sql\.gz$ ]]
 backup=/var/backups/clouddb/$1
else
 systemctl start clouddb-backup.service
 backup=$(find /var/backups/clouddb -maxdepth 1 -type f -name 'cluster-*.sql.gz' -printf '%p\n' | sort | tail -1)
fi
[[ -s $backup ]]
echo "Testing: $backup"
gzip -t "$backup"
worker=$(cat <<'WORKER'
set -euo pipefail
export LC_ALL=C.UTF-8
umask 077
export PATH=/usr/lib/postgresql/16/bin:/usr/bin:/bin
work=$(mktemp -d /var/tmp/cdb-drill.XXXXXXXX)
cd "$work"
export PGHOST="$work" PGPORT=55432 PGUSER=postgres PGDATABASE=postgres
initdb -D data -U "$PGUSER" --auth-local=trust --auth-host=reject --encoding=UTF8 --locale=C.UTF-8 >/dev/null
echo "listen_addresses = ''" >> data/postgresql.conf
echo "unix_socket_directories = '$work'" >> data/postgresql.conf
echo "port = 55432" >> data/postgresql.conf
echo "shared_buffers = '32MB'" >> data/postgresql.conf
pg_ctl -D data -l server.log -w start </dev/null
trap 'pg_ctl -D data -m fast -w stop >/dev/null' EXIT
sql(){ psql -XqAt -v ON_ERROR_STOP=1 -d "$1" -c "$2"; }
[[ $(sql postgres 'SHOW data_directory') == "$work/data" ]]
cat > dump.sql
# Keep the source bootstrap role as OID 10. Preserve ALTER ROLE and all grants.
if ! sed -E '1,/^-- Databases/ { /^CREATE ROLE ("postgres"|postgres);$/s/.*/-- postgres already initialized/; }' dump.sql |
 psql -Xq -v VERBOSITY=verbose -v ON_ERROR_STOP=1 -f - >restore.log 2>&1; then
 grep -m1 -Eo 'psql:<stdin>:[0-9]+: (ERROR|FATAL): +[A-Z0-9]{5}' restore.log || true
 line=$(sed -nE 's/^psql:<stdin>:([0-9]+):.*/\1/p' restore.log | tail -1)
 if [[ $line =~ ^[0-9]+$ ]]; then
  sed -n "${line}p" dump.sql | grep -Eo '^(CREATE|ALTER|DROP|REVOKE|GRANT|COPY|SET|COMMENT)( (ROLE|DATABASE|TABLE|SCHEMA|EXTENSION))?\b' || true
 fi
 grep -m1 -Eo 'already exists|does not exist|must have admin option|permission denied|invalid locale|not permitted|cannot be executed|out of memory|no space left on device|grantor must have admin option|would create a loop' restore.log || true
 echo 'FAIL restoring SQL; sensitive details suppressed'
 exit 1
fi
[[ $(sql postgres "$1" | sha256sum | cut -d' ' -f1) == "$2" ]] || { echo 'Database list mismatch'; exit 1; }
counts=$(sql clouddb_management "$3")
echo "Users|databases|active: $counts"
[[ $counts == "$4" ]] || { echo 'Management counts changed'; exit 1; }
[[ $(sql demo_1 "$5") == "$6" ]] || { echo 'demo_1.sinhvien mismatch'; exit 1; }
actual=$(sql postgres "$7")
echo "Raw restore: $actual"
policy='t|f|f|f|f|f|5|t|f|f'
[[ $8 == "$policy" ]] || { echo 'FAIL source role differs from policy'; exit 1; }
if [[ $actual == 't|f|f|f|f|f|5|t|f|t' ]]; then
 echo 'Raw dump lacks postgres CONNECT isolation. Checking PUBLIC grants.'
 [[ $(sql postgres "SELECT EXISTS (SELECT 1 FROM pg_database d CROSS JOIN LATERAL aclexplode(coalesce(d.datacl,acldefault('d',d.datdba))) a WHERE d.datname='postgres' AND a.grantee=0 AND a.privilege_type='CONNECT')") == t ]] || exit 1
 [[ $(sql postgres 'SHOW data_directory') == "$work/data" ]] || exit 1
 sql postgres 'REVOKE CONNECT ON DATABASE postgres FROM PUBLIC'
 actual=$(sql postgres "$7")
 echo "After temporary cluster ACL policy: $actual"
fi
[[ $actual == "$8" && $actual == "$policy" ]] || { echo 'FAIL restored role differs'; exit 1; }
echo 'PASS catalog, counts, demo_1.sinhvien, tenant permissions'
WORKER
)
gzip -dc "$backup" | systemd-run --expand-environment=no --quiet --wait --pipe --collect -p DynamicUser=yes -p PrivateTmp=yes -p PrivateNetwork=yes -p ProtectHome=yes -p ProtectSystem=strict -p InaccessiblePaths=/run/postgresql -p MemoryMax=384M -p RuntimeMaxSec=600 /bin/bash -c "$worker" restore "$catalog" "$dbs" "$mgmt" "$expected" "$sample" "$demo" "$role_sql" "$source_role"
curl -fsS http://127.0.0.1:8080/actuator/health | grep UP
echo 'PASS restore drill'
