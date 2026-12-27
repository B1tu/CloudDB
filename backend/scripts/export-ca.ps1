$roots = @(Get-ChildItem Cert:\LocalMachine\Root | Where-Object Subject -Match '^CN=ISRG Root X[12],')
$ErrorActionPreference = 'Stop'
if (!($roots | Where-Object Subject -Match 'CN=ISRG Root X2,')) {
 $pemText=(Invoke-WebRequest -UseBasicParsing -Uri 'https://letsencrypt.org/certs/isrg-root-x2.pem' -TimeoutSec 20).Content
 if ($pemText -is [byte[]]) { $pemText=[Text.Encoding]::ASCII.GetString($pemText) }
 $raw=[Convert]::FromBase64String(($pemText -replace '-----BEGIN CERTIFICATE-----|-----END CERTIFICATE-----',''))
 $hash=[BitConverter]::ToString([Security.Cryptography.SHA256]::Create().ComputeHash($raw)).Replace('-','')
 if ($hash -ne '69729B8E15A86EFC177A57AFB7171DFC64ADD28C2FCA8CF1507E34453CCB1470') { throw 'Unexpected CA fingerprint' }
 $roots += [Security.Cryptography.X509Certificates.X509Certificate2]::new($raw)
}
if ($roots.Count) {
 $pem = foreach ($cert in $roots) {
  '-----BEGIN CERTIFICATE-----'
  [Convert]::ToBase64String($cert.RawData,[Base64FormattingOptions]::InsertLineBreaks)
  '-----END CERTIFICATE-----'
 }
 $pem | Set-Content "$HOME\Desktop\CloudDB-CA.crt" -Encoding ascii
 Write-Host "pgAdmin Root certificate: $HOME\Desktop\CloudDB-CA.crt"
}
