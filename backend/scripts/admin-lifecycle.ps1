param([switch]$RunProvisioning)
$ErrorActionPreference='Stop'
if (-not $RunProvisioning) {throw 'Explicit -RunProvisioning required'}
$BaseUrl='http://localhost:8080'
function Invoke-CloudRequest($Method, $Path, $Body, $Token, $Expected) {
    $params = @{ Method=$Method; Uri="$BaseUrl$Path"; UseBasicParsing=$true }
    if ($Token) { $params.Headers=@{Authorization="Bearer $Token"} }
    if ($null -ne $Body) {
        $params.ContentType='application/json'
        $params.Body=($Body | ConvertTo-Json -Compress)
    }
    try {
        $response=Invoke-WebRequest @params
        $status=[int]$response.StatusCode
        $value=if ($response.Content) {$response.Content | ConvertFrom-Json} else {$null}
    } catch {
        if (-not $_.Exception.Response) { throw }
        $status=[int]$_.Exception.Response.StatusCode
        $value=$null
    }
    if ($status -ne $Expected) {throw "$Method $Path expected HTTP $Expected, got $status"}
    Write-Host "PASS $Method $Path -> $status"
    return $value
}

$cred=Get-Credential -Message 'CloudDB ADMIN email and password'
$admin=Invoke-CloudRequest POST /api/auth/login @{email=$cred.UserName;password=$cred.GetNetworkCredential().Password} $null 200
$cred=$null
if ($admin.role -ne 'ADMIN') {throw 'ADMIN required'}
$at=$admin.accessToken
$stats=Invoke-CloudRequest GET /api/admin/statistics $null $at 200
if ($stats.maxDatabasesPerUser -ne 3) {throw 'This test expects a limit of 3'}
$prefix='qa_'+[guid]::NewGuid().ToString('N').Substring(0,12)
$login=@{email="$prefix@example.invalid";password=[guid]::NewGuid().ToString('N')+'!9Aa'}
$account=Invoke-CloudRequest POST /api/auth/register (@{fullName='CloudDB QA'}+$login) $null 201
if (!$account.id -or $account.role -ne 'USER' -or $account.email -ne $login.email) {throw 'Unexpected test account'}
$path="/api/admin/users/$($account.id)/status"
Write-Host "Test USER id=$($account.id), prefix=$prefix"
$token=(Invoke-CloudRequest POST /api/auth/login $login $null 200).accessToken
try {
    $null=Invoke-CloudRequest PATCH $path @{status='DISABLED'} $at 200
    $null=Invoke-CloudRequest GET /api/me $null $token 401
    $null=Invoke-CloudRequest POST /api/auth/login $login $null 403
} finally {
    $null=Invoke-CloudRequest PATCH $path @{status='ACTIVE'} $at 200
}
$token=(Invoke-CloudRequest POST /api/auth/login $login $null 200).accessToken
$null=Invoke-CloudRequest GET /api/me $null $token 200
Write-Host 'PASS lock and unlock'
$names=1..4 | ForEach-Object {"${prefix}_$_"}
try {
    foreach ($name in $names[0..2]) {
        $db=Invoke-CloudRequest POST /api/databases @{databaseName=$name} $token 201
        if ($db.status -ne 'ACTIVE' -or !$db.id) {throw 'Expected ACTIVE'}
        foreach ($jwt in @($token,$at)) {
            $size=Invoke-CloudRequest GET "/api/databases/$($db.id)/size" $null $jwt 200
            if ($size.id -ne $db.id -or $size.sizeBytes -le 0) {throw 'Unexpected size'}
        }
        Write-Host "PASS owner and ADMIN size $($size.sizeBytes) bytes"
    }
    $null=Invoke-CloudRequest POST /api/databases @{databaseName=$names[3]} $token 409
    $rows=Invoke-CloudRequest GET /api/databases $null $token 200
    if (@($rows).Count -ne 3) {throw 'Expected exactly 3 databases'}
    Write-Host 'PASS quota'
} finally {
    $rows=Invoke-CloudRequest GET /api/databases $null $token 200
    $failed=$false
    foreach ($row in $rows) {
        if ($row.databaseName -notin $names) {continue}
        try {
            if ($row.status -ne 'ACTIVE') {throw 'Check metadata'}
            $null=Invoke-CloudRequest DELETE "/api/databases/$($row.id)" $null $token 204
        } catch {Write-Warning "Check database ID $($row.id)"; $failed=$true}
    }
    if ($failed) {throw 'Cleanup incomplete'}
}
Write-Host 'Admin lifecycle test passed.'