param([switch]$NoTunnel)
$ErrorActionPreference = 'Stop'
$server = 'ubuntu@clouddb-b1tu.duckdns.org'
$key = "$HOME\Desktop\cloudb-key.pem"
$dist = Join-Path $PSScriptRoot '..\dist'
$id = [guid]::NewGuid().ToString('N')
$archive = "$env:TEMP\clouddb-$id.tar.gz"
if (!(Test-Path "$dist\index.html")) { throw 'Missing frontend/dist' }
tar.exe -czf $archive -C $dist .
if ($LASTEXITCODE) { throw 'Packaging failed' }
$check = 'set -eu; systemctl is-active clouddb; curl -fsS http://127.0.0.1:8080/actuator/health | grep -q UP; sudo -n true'
ssh.exe -i $key $server $check
if ($LASTEXITCODE) { throw 'SSH, backend health or sudo check failed' }
scp.exe -i $key $archive "${server}:clouddb-$id.tar.gz"
if ($LASTEXITCODE) { throw 'Upload failed' }
$remote = @'
set -eu
if ! command -v nginx >/dev/null; then
  sudo apt-get update
  sudo apt-get install -y nginx
fi
dir=/var/www/clouddb-RELEASE
sudo install -d -m 755 "$dir"
sudo tar -xzf "$HOME/clouddb-RELEASE.tar.gz" --no-same-owner -C "$dir"
sudo find "$dir" -type d -exec chmod 755 {} +
sudo find "$dir" -type f -exec chmod 644 {} +
conf=/etc/nginx/conf.d/clouddb-preview.conf
if sudo test -e "$conf"; then
  sudo grep -qx '# CloudDB preview' "$conf" || exit 1
  sudo cp "$conf" "$conf.RELEASE.bak"
fi
rollback() {
  if sudo test -f "$conf.RELEASE.bak"; then sudo cp "$conf.RELEASE.bak" "$conf"; else sudo rm -f "$conf"; fi
  sudo systemctl reload nginx || true
}
trap rollback ERR
sudo tee "$conf" >/dev/null <<'NGINX'
# CloudDB preview
server {
  listen 127.0.0.1:8181;
  server_name localhost;
  root /var/www/clouddb-RELEASE;
  location / { try_files $uri $uri/ /index.html; }
  location /api/ {
    proxy_set_header Host $http_host;
    proxy_pass http://127.0.0.1:8080;
  }
  location = /actuator/health { proxy_pass http://127.0.0.1:8080; }
}
NGINX
sudo nginx -t
sudo systemctl reload-or-restart nginx
sleep 1
base=http://127.0.0.1:8181
for route in / /login /admin; do curl -fsS "$base$route" | cmp - "$dir/index.html"; done
curl -fsS "$base/actuator/health" | grep -q UP
code=$(curl -sS -o /dev/null -w '%{http_code}' "$base/api/databases")
[[ "$code" == 401 || "$code" == 403 ]]
trap - ERR
echo "PASS: UI, health, protected API ($code)"
for action in register login; do
  status=$(curl -sS -o /dev/null -w '%{http_code}' -H "Origin: $base" -H 'Content-Type: application/json' -d '{}' "$base/api/auth/$action")
  echo "POST $action with empty fields: $status (expected 400)"
  if [[ "$status" != 400 ]]; then exit 1; fi
done
'@
$scriptFile = "$env:TEMP\clouddb-$id.sh"
$body = $remote.Replace('RELEASE',$id).Replace("`r",'') + "`n"
[System.IO.File]::WriteAllText($scriptFile, $body, [System.Text.UTF8Encoding]::new($false))
scp.exe -i $key $scriptFile "${server}:clouddb-$id.sh"
if ($LASTEXITCODE) { throw 'Deployment script upload failed' }
ssh.exe -i $key $server "bash -n clouddb-$id.sh && bash -e clouddb-$id.sh"
if ($LASTEXITCODE) { throw 'Deployment or smoke test failed' }
if ($NoTunnel) { return }
Write-Host 'Open http://127.0.0.1:8181 - keep this terminal open.'
ssh.exe -o ExitOnForwardFailure=yes -i $key -N -L 127.0.0.1:8181:127.0.0.1:8181 $server
