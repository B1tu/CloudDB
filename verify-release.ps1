param([ValidatePattern('^cluster-[0-9]{8}T[0-9]{6}Z\.sql\.gz$')][string]$Backup)
$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
function Invoke-CloudGit {
 git @args
 if ($LASTEXITCODE -ne 0) { throw "Git failed: $($args[0])" }
}
if ((Invoke-CloudGit branch --show-current) -ne 'main' -or (Invoke-CloudGit remote get-url origin) -ne 'https://github.com/B1tu/CloudDB.git') { throw 'Check main and origin' }
$server='ubuntu@clouddb-b1tu.duckdns.org'
$key="$HOME\Desktop\cloudb-key.pem"
$name="restore-$([guid]::NewGuid().ToString('N')).sh"
$local=Join-Path $env:TEMP $name
[IO.File]::WriteAllText($local,[IO.File]::ReadAllText("$PSScriptRoot\backend\scripts\restore-check.sh").Replace("`r",""))
scp.exe -i $key $local "${server}:$name"
if ($LASTEXITCODE) { throw 'Upload failed' }
ssh.exe -i $key $server "bash -n $name && sudo -n bash $name $Backup && rm -f $name"
if ($LASTEXITCODE) { throw 'Restore drill failed. Git unchanged.' }
$files=@(
'README.md','verify-release.ps1','backend/docs/OPERATIONS.md',
'backend/scripts/deploy-all.ps1','backend/scripts/duckdns-ec2.sh','backend/scripts/export-ca.ps1',
'backend/scripts/ops-ec2.sh','backend/scripts/remote-db.sh','backend/scripts/restore-check.sh',
'backend/src/main/java/com/clouddb/backend/service/ProvisionService.java',
'backend/src/test/java/com/clouddb/backend/service/ProvisionServiceTest.java',
'frontend/scripts/deploy-ec2.ps1','frontend/scripts/public-ec2.sh',
'frontend/src/components/CredentialsDialog.tsx','frontend/src/pages/databases/DatabaseDetailPage.tsx',
'frontend/src/pages/public/LandingPage.tsx','frontend/src/test/admin.test.tsx')
Invoke-CloudGit fetch origin main
if ((Invoke-CloudGit rev-parse HEAD) -ne (Invoke-CloudGit rev-parse FETCH_HEAD)) { throw 'Local and remote differ. Review before publishing.' }
if (Invoke-CloudGit diff --cached --name-only) { throw 'Staged changes detected. Review first.' }
Invoke-CloudGit add -- @files
Invoke-CloudGit diff --cached --check
Invoke-CloudGit diff --cached --stat
if (!(Invoke-CloudGit diff --cached --name-only)) { Write-Host 'No changes'; return }
Invoke-CloudGit commit -m 'Add tenant TLS access, connection limits, deployment and isolated PostgreSQL restore checks'
Invoke-CloudGit push origin main
$sha=Invoke-CloudGit rev-parse HEAD
if ((Invoke-CloudGit ls-remote origin refs/heads/main) -notlike "$sha*") { throw 'Remote verification failed' }
Write-Host "PASS GitHub main $sha"
