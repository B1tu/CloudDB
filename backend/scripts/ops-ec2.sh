#!/bin/bash
set -euo pipefail
domain=clouddb-b1tu.duckdns.org
conf=/etc/nginx/conf.d/clouddb-public.conf
grep -qx '# CloudDB managed' "$conf"
nginx -t
systemctl is-active clouddb nginx
ss -ltn | grep -E ':(22|80|443|5432|5433|8080|8181) '
df -h /var
systemctl is-active certbot.timer
runuser -u postgres -- psql -X -p 5432 -d clouddb_management -Atc 'SELECT current_database()'
curl -fsS --resolve "$domain:443:127.0.0.1" "https://$domain/actuator/health"
echo
install -d -m 700 /var/backups/clouddb
cat > /usr/local/sbin/clouddb-backup <<'BACKUP'
#!/bin/bash
set -euo pipefail
umask 077
cd /var/backups/clouddb
exec 9>.lock
flock -n 9
tmp=$(mktemp .cluster.XXXXXX)
trap 'rm -f "$tmp"' EXIT
runuser -u postgres -- pg_dumpall -p 5432 | gzip -1 > "$tmp"
gzip -t "$tmp"
gzip -dc "$tmp" | grep -F 'PostgreSQL database cluster dump complete' >/dev/null
mv "$tmp" "cluster-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
find . -maxdepth 1 -type f -name 'cluster-????????T??????Z.sql.gz' -mtime +6 -delete
BACKUP
chmod 700 /usr/local/sbin/clouddb-backup
cat > /etc/systemd/system/clouddb-backup.service <<'SERVICE'
[Unit]
Description=CloudDB PostgreSQL cluster backup
After=postgresql.service
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/clouddb-backup
Nice=10
SERVICE
cat > /etc/systemd/system/clouddb-backup.timer <<'TIMER'
[Unit]
Description=CloudDB daily backup
[Timer]
OnCalendar=*-*-* 03:00:00 Asia/Ho_Chi_Minh
Persistent=true
[Install]
WantedBy=timers.target
TIMER
systemctl daemon-reload
systemctl start clouddb-backup.service
systemctl enable --now clouddb-backup.timer
systemctl list-timers clouddb-backup.timer
du -sh /var/backups/clouddb
if ! grep -q 'zone=cdb_signup:' "$conf"; then
  grep -q 'listen 443 ssl;' "$conf"
  backup=$(mktemp /etc/nginx/clouddb-before-limits.XXXXXX)
  cp "$conf" "$backup"
  echo "Previous config: $backup"
  trap 'cp "$backup" "$conf"; nginx -t && systemctl reload nginx' ERR
  {
    head -1 "$backup"
    cat <<'LIMITS'
map "$request_method:$uri" $cdb_signup_key {
  default "";
  ~*^POST:/api/auth/register $binary_remote_addr;
}
map "$request_method:$uri" $cdb_login_key {
  default "";
  ~*^POST:/api/auth/login $binary_remote_addr;
}
map "$request_method:$uri" $cdb_create_key {
  default "";
  ~*^POST:/api/databases/?$ $binary_remote_addr;
}
limit_req_zone $cdb_signup_key zone=cdb_signup:1m rate=3r/m;
limit_req_zone $cdb_login_key zone=cdb_login:1m rate=10r/m;
limit_req_zone $cdb_create_key zone=cdb_create:1m rate=6r/m;
LIMITS
    tail -n +2 "$backup" | sed '/listen 443 ssl;/a\
 limit_req_status 429;\
 limit_req zone=cdb_signup burst=2 nodelay;\
 limit_req zone=cdb_login burst=5 nodelay;\
 limit_req zone=cdb_create burst=3 nodelay;'
  } > "$conf"
  nginx -t
  systemctl reload nginx
  sleep 1
  curl -fsS --resolve "$domain:443:127.0.0.1" "https://$domain/actuator/health" | grep UP
  trap - ERR
fi
echo "Backup and Nginx limits installed"
