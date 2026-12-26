# Read-only checks. Never print JWTs, user data or passwords.
$ErrorActionPreference = 'Stop'
$base = 'http://localhost:8080/api'
$credential = Get-Credential -Message 'CloudDB ADMIN email and password'
try {
    $body = @{email=$credential.UserName;password=$credential.GetNetworkCredential().Password} | ConvertTo-Json
    $login = Invoke-RestMethod -Uri "$base/auth/login" -Method Post -ContentType 'application/json' -Body ([Text.Encoding]::UTF8.GetBytes($body))
    if ($login.role -ne 'ADMIN') { throw 'This account is not ADMIN.' }
    $headers = @{Authorization="Bearer $($login.accessToken)"}
    $stats = Invoke-RestMethod "$base/admin/statistics" -Headers $headers
    $stats | Format-List
    foreach ($type in 'users','databases') {
        $page = Invoke-RestMethod "$base/admin/${type}?size=10" -Headers $headers
        if ($null -eq $page.totalElements) {throw "Invalid $type page"}
        Write-Host "PASS list $type"
        if ($page.items.Count -gt 0) {
            $id = $page.items[0].id
            $detail = Invoke-RestMethod "$base/admin/$type/$id" -Headers $headers
            if ($detail.id -ne $id -or $detail.PSObject.Properties['passwordHash'] -or $detail.PSObject.Properties['password']) {
                throw "Invalid $type detail"
            }
            Write-Host "PASS detail $type"
        }
    }
} finally {
    $body=$null
    $credential=$null
    $login=$null
    $headers=$null
}
