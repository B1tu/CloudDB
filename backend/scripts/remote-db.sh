#!/bin/bash
set -euo pipefail
umask 077
domain=clouddb-b1tu.duckdns.org
client=$1
private=$2
jar=$3
shift 3
for ip in "$client" "$private" "$@"; do
 python3 -c 'import ipaddress,sys; assert str(ipaddress.IPv4Address(sys.argv[1]))==sys.argv[1]' "$ip"
done
ip -4 -o addr show | grep -F " $private/"
pg(){ runuser -u postgres -- psql -X -v ON_ERROR_STOP=1 -At -p 5432 -d postgres "$@"; }
cfg=/etc/postgresql/16/main
hba=$cfg/pg_hba.conf
conf=$cfg/conf.d/90-clouddb.conf
hook=/etc/letsencrypt/renewal-hooks/deploy/clouddb-pg
app=/opt/clouddb/app.jar
systemctl is-active postgresql@16-main clouddb nginx
curl -fsS http://127.0.0.1:8080/actuator/health | grep UP
data=$(pg -c 'SHOW data_directory')
[[ $(pg -c 'show hba_file') == "$hba" && -d $cfg/conf.d && -s $jar && -s $app ]]
end=$(awk '/^# BEGIN CloudDB remote$/{print NR; exit}' "$hba")
end=${end:-2147483647}
[[ $(pg -c "SELECT count(*) FROM pg_hba_file_rules WHERE error IS NOT NULL OR (line_number < $end AND type <> 'local' AND NOT ((address='127.0.0.1' AND netmask='255.255.255.255') OR (address='::1' AND netmask='ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff')))") == 0 ]] || { echo 'Review existing HBA rules'; exit 1; }
systemctl start clouddb-backup.service
save=$(mktemp -d /root/clouddb-rollback.XXXXXX)
echo "Snapshot: $save"
files=("$hba" "$conf" "$hook" "$cfg/clouddb.key" "$cfg/clouddb.crt" "$app")
restarted=0
for file in "${files[@]}"; do
 if [[ -e $file ]]; then cp -a "$file" "$save/"; fi
done
rollback(){
 trap - ERR
 set +e
 echo "FAILED line $1 (exit $2): $3" >&2
 for file in "${files[@]}"; do
  if [[ -e $save/${file##*/} ]]; then cp -a "$save/${file##*/}" "$file"; else rm -f "$file"; fi
 done
 if (( restarted )); then
  systemctl restart postgresql@16-main
  systemctl restart clouddb
 fi
 systemctl is-active postgresql@16-main clouddb nginx
 curl -fsS --retry 20 --retry-delay 2 --retry-connrefused http://127.0.0.1:8080/actuator/health || echo 'Check API health'
 echo "Deployment failed; check services. Snapshot: $save"
 exit 1
}
trap 'rollback "$LINENO" "$?" "$BASH_COMMAND"' ERR
cat > "$hook" <<'HOOK'
#!/bin/bash
set -eu
domain=clouddb-b1tu.duckdns.org
src=/etc/letsencrypt/live/$domain
dest=/etc/postgresql/16/main
openssl x509 -in "$src/cert.pem" -checkend 3600 -noout
openssl verify -verify_hostname "$domain" -untrusted "$src/chain.pem" "$src/cert.pem"
install -o root -g postgres -m 640 "$src/privkey.pem" "$dest/clouddb.key"
install -o root -g postgres -m 640 "$src/fullchain.pem" "$dest/clouddb.crt"
systemctl reload postgresql@16-main
HOOK
chmod 700 "$hook"
"$hook"
cat > "$conf" <<CONF
listen_addresses = '127.0.0.1,$private'
ssl = on
ssl_min_protocol_version = 'TLSv1.2'
ssl_cert_file = '$cfg/clouddb.crt'
ssl_key_file = '$cfg/clouddb.key'
CONF
chmod 644 "$conf"
sed -i '/^# BEGIN CloudDB remote$/,/^# END CloudDB remote$/d' "$hba"
{
 echo '# BEGIN CloudDB remote'
 echo 'host all all 0.0.0.0/0 reject'
 echo 'host all all ::/0 reject'
 echo '# END CloudDB remote'
} >> "$hba"
for ip in "$client" "$@"; do
 sed -i "/^# BEGIN CloudDB remote$/a hostssl all /^clouddb_tenant_[0-9]+$ $ip/32 scram-sha-256" "$hba"
done
echo 'Checking HBA and startup configuration'
errors=$(pg -c 'SELECT line_number,error FROM pg_hba_file_rules WHERE error IS NOT NULL')
if [[ -n $errors ]]; then echo "$errors"; rollback "$LINENO" 1 pg_hba_file_rules; fi
listen=$(runuser -u postgres -- /usr/lib/postgresql/16/bin/postgres -D "$data" -c "config_file=$cfg/postgresql.conf" -C listen_addresses)
echo "Startup listen_addresses: $listen"
test "$listen" = "127.0.0.1,$private"
restarted=1
systemctl restart postgresql@16-main
errors=$(pg -c 'SELECT sourceline,name,error FROM pg_file_settings WHERE error IS NOT NULL')
if [[ -n $errors ]]; then echo "$errors"; rollback "$LINENO" 1 pg_file_settings; fi
test "$(pg -c 'show listen_addresses')" = "127.0.0.1,$private"
openssl s_client -starttls postgres -connect "$private:5432" -servername "$domain" -verify_hostname "$domain" -verify_return_error </dev/null > "$save/tls.log"
grep 'Verify return code: 0' "$save/tls.log"
install -m 644 "$jar" "$app.new"
mv "$app.new" "$app"
systemctl restart clouddb
for n in {1..45}; do
 if curl -fs http://127.0.0.1:8080/actuator/health | grep -q UP; then break; fi
 sleep 2
done
curl -fsS http://127.0.0.1:8080/actuator/health | grep UP
pg <<'SQL'
BEGIN;
SELECT format('ALTER ROLE %I CONNECTION LIMIT 5',rolname) FROM pg_roles
WHERE rolname ~ '^clouddb_tenant_[0-9]+$' AND (rolconnlimit=-1 OR rolconnlimit>5)
\gexec
COMMIT;
SQL
trap - ERR
echo "PASS local TLS and backend. AWS TCP 5432 source: $client/32"
