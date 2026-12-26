# Opt-in integration smoke test for a dedicated CloudDB demo environment.
# Creates two accounts and one database (two in isolation mode).
# Accounts intentionally remain as test evidence. Does not print passwords or tokens.
param([string]$BaseUrl = 'http://localhost:8080',
      [switch]$RunProvisioning, [string]$PsqlPath, [int]$TunnelPort=5433, [switch]$UseJdbc,
      [switch]$IsolationRace)
$ErrorActionPreference = 'Stop'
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
function Test-TenantConnection($Database, $Username, $Secret, $ExpectedSuccess) {
    if ($UseJdbc) {
        $expected = if ($ExpectedSuccess) {'OK'} elseif ($Database -like 'smoke_*') {'28P01'} else {'42501'}
        $Secret | & java.exe -cp $driver "$PSScriptRoot\TenantCheck.java" $TunnelPort $Database $Username $expected
        if ($LASTEXITCODE -ne 0) {throw "JDBC check failed for $Database"}
        return
    }
    if (-not $PsqlPath) {return}
    $previous=$env:PGPASSWORD
    try {
        $env:PGPASSWORD=$Secret
        $ErrorActionPreference="Continue"
        $null=& $PsqlPath -w -h localhost -p $TunnelPort -U $Username -d $Database -c 'SELECT current_user' 2>&1
        if (($LASTEXITCODE -eq 0) -ne $ExpectedSuccess) {throw "Unexpected PostgreSQL access for $Database"}
        Write-Host "PASS PostgreSQL connection policy for $Database"
    } finally {
        $env:PGPASSWORD=$previous
    }
}
if (-not $RunProvisioning) { throw 'Use -RunProvisioning explicitly on the dedicated demo environment.' }
if ($IsolationRace) {
    $UseJdbc=$true
    Add-Type -AssemblyName System.Net.Http
}
if ($UseJdbc) {
    $driver = Get-ChildItem "$HOME\.m2\repository\org\postgresql\postgresql\*\postgresql-*.jar" |
        Where-Object Name -Match '^postgresql-[0-9.]+\.jar$' | Sort-Object LastWriteTime -Descending |
        Select-Object -First 1 -ExpandProperty FullName
    if (-not $driver) {throw 'PostgreSQL JDBC driver missing'}
    & java.exe -cp $driver "$PSScriptRoot\TenantCheck.java"
    if ($LASTEXITCODE -ne 0) {throw 'JDBC preflight failed'}
}
$suffix=[Guid]::NewGuid().ToString('N').Substring(0,12)
$password=[Guid]::NewGuid().ToString('N')+'!aA9'
$a=@{fullName='CloudDB Smoke A';email="smoke_a_$suffix@example.invalid";password=$password}
$b=@{fullName='CloudDB Smoke B';email="smoke_b_$suffix@example.invalid";password=$password}
$null=Invoke-CloudRequest GET '/actuator/health' $null $null 200
$null=Invoke-CloudRequest GET '/api/databases' $null $null 401
$null=Invoke-CloudRequest POST '/api/auth/register' @{fullName='';email='bad';password='x'} $null 400
$null=Invoke-CloudRequest POST '/api/auth/register' $a $null 201
$null=Invoke-CloudRequest POST '/api/auth/register' $b $null 201
$null=Invoke-CloudRequest POST '/api/auth/register' $a $null 409
$null=Invoke-CloudRequest POST '/api/auth/login' @{email=$a.email;password='wrong-password'} $null 401
$tokenA=(Invoke-CloudRequest POST '/api/auth/login' @{email=$a.email;password=$password} $null 200).accessToken
$tokenB=(Invoke-CloudRequest POST '/api/auth/login' @{email=$b.email;password=$password} $null 200).accessToken
$null=Invoke-CloudRequest GET '/api/me' $null $tokenA 200
$null=Invoke-CloudRequest GET '/api/admin/test' $null $tokenA 403
$null=Invoke-CloudRequest POST '/api/databases' @{databaseName='postgres'} $tokenA 400
if ($IsolationRace) {
    $client=[System.Net.Http.HttpClient]::new()
    $client.Timeout=[TimeSpan]::FromSeconds(90)
    $tokens=@($tokenA,$tokenB)
    $race="race_$suffix"
    $second="other_$suffix"
    Write-Host "Test names: $race $second"
    $cleanupFailed=$false
    try {
        $tasks=foreach ($jwt in $tokens) {
            $msg=[System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::Post,"$BaseUrl/api/databases")
            $msg.Headers.Authorization=[System.Net.Http.Headers.AuthenticationHeaderValue]::new('Bearer',$jwt)
            $msg.Content=[System.Net.Http.StringContent]::new((@{databaseName=$race}|ConvertTo-Json -Compress),[Text.Encoding]::UTF8,'application/json')
            $client.SendAsync($msg)
        }
        [System.Threading.Tasks.Task]::WaitAll([System.Threading.Tasks.Task[]]$tasks)
        $codes=@($tasks | ForEach-Object {[int]$_.Result.StatusCode})
        if (($codes | Sort-Object) -join ',' -ne '201,409') {throw "Race HTTP $codes"}
        Write-Host 'PASS concurrent POST 201 + 409'
        $win=[array]::IndexOf($codes,201)
        $first=$tasks[$win].Result.Content.ReadAsStringAsync().Result | ConvertFrom-Json
        $otherToken=$tokens[1-$win]
        $otherDb=Invoke-CloudRequest POST '/api/databases' @{databaseName=$second} $otherToken 201
        $dbs=@($first,$otherDb)
        foreach ($i in 0,1) {
            $own=$dbs[$i]
            $foreign=$dbs[1-$i]
            if ($own.status -ne 'ACTIVE' -or -not $own.password) {throw 'Missing ACTIVE credentials'}
            Test-TenantConnection $own.databaseName $own.username $own.password $true
            Test-TenantConnection $foreign.databaseName $own.username $own.password $false
        }
    } finally {
        $client.Dispose()
        foreach ($jwt in $tokens) {
            try {
                $rows=Invoke-CloudRequest GET '/api/databases' $null $jwt 200
                foreach ($row in $rows) {
                    if ($row.databaseName -notin @($race,$second)) {continue}
                    if ($row.status -ne 'ACTIVE') {throw "Check ID $($row.id) status $($row.status)"}
                    $null=Invoke-CloudRequest DELETE "/api/databases/$($row.id)" $null $jwt 204
                    $null=Invoke-CloudRequest GET "/api/databases/$($row.id)" $null $jwt 404
                }
            } catch { $cleanupFailed=$true; Write-Warning "Check cleanup for $race and $second" }
        }
    }
    if ($cleanupFailed) {throw 'Cleanup incomplete'}
    Write-Host 'Isolation and race test passed.'
    return
}
$created=$null
try {
    $req=@{databaseName="smoke_$suffix";displayName='CloudDB Smoke'}
    $created=Invoke-CloudRequest POST '/api/databases' $req $tokenA 201
    if ($created.status -ne 'ACTIVE' -or -not $created.password -or -not $created.username) { throw 'Missing active database credentials' }
    $id=$created.id
    Test-TenantConnection $created.databaseName $created.username $created.password $true
    Test-TenantConnection "clouddb_management" $created.username $created.password $false
    Test-TenantConnection "postgres" $created.username $created.password $false
    $detail=Invoke-CloudRequest GET "/api/databases/$id" $null $tokenA 200
    if ($detail.status -ne 'ACTIVE' -or $detail.PSObject.Properties['password']) { throw 'Unexpected detail response' }
    $other=Invoke-CloudRequest GET '/api/databases' $null $tokenB 200
    if (@($other | Where-Object id -eq $id).Count -gt 0) {throw 'Foreign database leaked'}
    $null=Invoke-CloudRequest POST '/api/databases' $req $tokenB 409
    $null=Invoke-CloudRequest GET "/api/databases/$id" $null $tokenB 404
    $null=Invoke-CloudRequest DELETE "/api/databases/$id" $null $tokenB 404
    $null=Invoke-CloudRequest POST "/api/databases/$id/credentials/reset" $null $tokenB 404
    $rotated=Invoke-CloudRequest POST "/api/databases/$id/credentials/reset" $null $tokenA 200
    if (-not $rotated.password -or $rotated.password -eq $created.password) {throw "Password rotation failed"}
    Test-TenantConnection $created.databaseName $created.username $created.password $false
    Test-TenantConnection $created.databaseName $rotated.username $rotated.password $true
} finally {
    if ($created -and $created.id) {
        $null=Invoke-CloudRequest DELETE "/api/databases/$($created.id)" $null $tokenA 204
        $null=Invoke-CloudRequest GET "/api/databases/$($created.id)" $null $tokenA 404
    }
}
Write-Host 'API smoke test passed.'
