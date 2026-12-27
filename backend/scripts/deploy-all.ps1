param([string[]]$ExtraIP = @())
$ErrorActionPreference = 'Stop'
$server = 'ubuntu@clouddb-b1tu.duckdns.org'
$key = "$HOME\Desktop\cloudb-key.pem"
$root = Split-Path (Split-Path $PSScriptRoot)
$jar = "$root\backend\target\backend-0.0.1-SNAPSHOT.jar"
foreach ($ip in $ExtraIP) {
 if ($ip -notmatch '^\d{1,3}(\.\d{1,3}){3}$' -or [ipaddress]::Parse($ip).ToString() -ne $ip) { throw "Invalid address" }
}
if (!(Test-Path "$root\frontend\dist\index.html") -or !(Test-Path $jar)) { throw 'Build both projects first' }
$id = [guid]::NewGuid().ToString('N')
$file = "$env:TEMP\remote-$id.sh"
[IO.File]::WriteAllText($file,[IO.File]::ReadAllText("$PSScriptRoot\remote-db.sh").Replace("`r",""))
scp.exe -i $key $file "${server}:remote-$id.sh"
if ($LASTEXITCODE) { throw 'Script upload failed' }
scp.exe -i $key $jar "${server}:remote-$id.jar"
if ($LASTEXITCODE) { throw 'JAR upload failed' }
$cmd = 'set -e; set -- $SSH_CONNECTION; bash -n remote-ID.sh; sudo -n bash remote-ID.sh "$1" "$3" "$HOME/remote-ID.jar" EXTRA; rm -f remote-ID.jar remote-ID.sh'
ssh.exe -i $key $server ($cmd.Replace('ID',$id).Replace('EXTRA',($ExtraIP -join ' ')))
if ($LASTEXITCODE) { throw 'Remote setup failed. Keep AWS port closed.' }
& "$root\frontend\scripts\deploy-ec2.ps1" -NoTunnel
& "$PSScriptRoot\export-ca.ps1"
