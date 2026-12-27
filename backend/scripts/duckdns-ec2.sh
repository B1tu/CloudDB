#!/bin/bash
set -euo pipefail
umask 077
install -d -m 700 /etc/clouddb-duckdns
cat >/usr/local/sbin/clouddb-duckdns <<'UPDATE'
#!/bin/bash
set -euo pipefail
meta=http://169.254.169.254/latest
opts=(--noproxy '*' -fsS --max-time 5)
session=$(curl "${opts[@]}" -X PUT -H 'X-aws-ec2-metadata-token-ttl-seconds: 60' "$meta/api/token")
ip=$(curl "${opts[@]}" -H "X-aws-ec2-metadata-token: $session" "$meta/meta-data/public-ipv4")
[[ "$ip" =~ ^[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+$ ]] || exit 1
reply=$(curl -q -fsS --max-time 20 --get --data-urlencode domains=clouddb-b1tu --data-urlencode "token@${1:-/etc/clouddb-duckdns/token}" --data-urlencode "ip=$ip" https://www.duckdns.org/update)
[[ "$reply" == OK ]] || { echo "DuckDNS rejected update"; exit 1; }
echo "DuckDNS OK: clouddb-b1tu.duckdns.org -> $ip"
UPDATE
chmod 700 /usr/local/sbin/clouddb-duckdns
bash -n /usr/local/sbin/clouddb-duckdns
tmp=$(mktemp /etc/clouddb-duckdns/token.XXXXXX)
trap 'rm -f "$tmp"' EXIT
read -rs -p 'DuckDNS token (hidden): ' token
echo
[[ -n "$token" ]] || exit 1
printf %s "$token" > "$tmp"
unset token
/usr/local/sbin/clouddb-duckdns "$tmp"
mv "$tmp" /etc/clouddb-duckdns/token
cat >/etc/systemd/system/clouddb-duckdns.service <<'UNIT'
[Unit]
Description=CloudDB DuckDNS IPv4
Wants=network-online.target
After=network-online.target
[Service]
Type=oneshot
ExecStart=/usr/local/sbin/clouddb-duckdns
NoNewPrivileges=true
ProtectHome=true
ProtectSystem=strict
UNIT
cat >/etc/systemd/system/clouddb-duckdns.timer <<'TIMER'
[Unit]
Description=Refresh CloudDB DNS
[Timer]
OnBootSec=45s
OnUnitActiveSec=5min
AccuracySec=10s
[Install]
WantedBy=timers.target
TIMER
systemctl daemon-reload
systemctl enable --now clouddb-duckdns.timer
systemctl start clouddb-duckdns.service
systemctl list-timers clouddb-duckdns.timer
