#!/bin/bash
set -euo pipefail
domain=clouddb-b1tu.duckdns.org
conf=/etc/nginx/conf.d/clouddb-public.conf
if grep -q 'zone=cdb_signup:' "$conf" 2>/dev/null; then
  echo "Public config already hardened. Use deploy-ec2.ps1 for frontend updates."; exit 1
fi
if ! getent ahostsv4 "$domain" | awk '{print $1}' | grep -Fx "${1:-100.52.172.7}"; then
  echo "DNS does not match expected IP"; exit 1
fi
curl -fsS http://127.0.0.1:8181/actuator/health | grep UP
for dir in /var/www/clouddb-{64f6cbc40f9b4915888cac029819f193,891c748d56714131bd7d518543f4d99e}; do
  [[ -d "$dir" && ! -L "$dir" ]] || exit 1
  find "$dir" -type d -exec chmod 755 {} +
  find "$dir" -type f -exec chmod 644 {} +
done
if [[ -e "$conf" ]]; then grep -qx '# CloudDB managed' "$conf" || exit 1; cp "$conf" "$conf.$(date +%s).bak"; fi
apt-get update
apt-get install -y certbot
mkdir -p /var/www/clouddb-acme
http_config(){
cat <<'HTTP'
# CloudDB managed
server {
 listen 80;
 server_name clouddb-b1tu.duckdns.org;
 location ^~ /.well-known/acme-challenge/ { root /var/www/clouddb-acme; }
 location / { return 301 https://clouddb-b1tu.duckdns.org$request_uri; }
}
HTTP
}
if [[ ! -f /etc/letsencrypt/live/$domain/fullchain.pem ]]; then
  http_config > "$conf"
  nginx -t && systemctl reload nginx || exit 1
  certbot certonly --webroot -w /var/www/clouddb-acme -d "$domain"
fi
mkdir -p /etc/letsencrypt/renewal-hooks/deploy
hook=/etc/letsencrypt/renewal-hooks/deploy/clouddb-reload
printf '%s\n' '#!/bin/sh' 'nginx -t && systemctl reload nginx' > "$hook"
chmod 755 "$hook"
systemctl enable --now certbot.timer
http_config > "$conf"
cat >> "$conf" <<'HTTPS'
server {
 listen 443 ssl;
 server_name clouddb-b1tu.duckdns.org;
 ssl_certificate /etc/letsencrypt/live/clouddb-b1tu.duckdns.org/fullchain.pem;
 ssl_certificate_key /etc/letsencrypt/live/clouddb-b1tu.duckdns.org/privkey.pem;
 ssl_protocols TLSv1.2 TLSv1.3;
 location / {
   proxy_set_header Host clouddb-b1tu.duckdns.org;
   proxy_set_header X-Forwarded-Proto https;
   proxy_set_header X-Forwarded-For $remote_addr;
   proxy_set_header Forwarded "";
   proxy_set_header X-Forwarded-Host clouddb-b1tu.duckdns.org;
   proxy_set_header X-Forwarded-Port 443;
   proxy_pass http://127.0.0.1:8181;
 }
}
HTTPS
nginx -t
systemctl reload nginx
sleep 1
check(){ curl -sS --resolve "$domain:443:127.0.0.1" "$@"; }
check -f "https://$domain/login" | grep -q 'id="root"' || exit 1
check -f "https://$domain/actuator/health" | grep UP
auth_check(){
  check -o /dev/null -w '%{http_code}' -H "Origin: https://$domain" -H 'Content-Type: application/json' -d '{}' "https://$domain/api/auth/$1"
}
if [[ $(auth_check register) == 403 ]]; then
  mkdir -p /etc/systemd/system/clouddb.service.d
  echo '[Service]' > /etc/systemd/system/clouddb.service.d/https.conf
  echo 'Environment=SERVER_FORWARD_HEADERS_STRATEGY=native' >> /etc/systemd/system/clouddb.service.d/https.conf
  systemctl daemon-reload
  systemctl restart clouddb
  for i in {1..45}; do if curl -fs http://127.0.0.1:8080/actuator/health | grep -q UP; then break; fi; sleep 2; done
fi
for action in register login; do
  status=$(auth_check "$action")
  echo "$action empty form: $status (expected 400)"
  [[ "$status" == 400 ]]
done
echo "PASS local HTTPS: https://$domain/login"
certbot renew --dry-run --cert-name "$domain"
