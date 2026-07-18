param(
    [string]$BaseUrl = 'http://127.0.0.1:8081'
)

$ErrorActionPreference = 'Stop'
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession

$health = Invoke-RestMethod -Uri "$BaseUrl/backend/health.php" -Method Get
if (-not $health.success) { throw 'Health check failed.' }

$specialists = Invoke-RestMethod -Uri "$BaseUrl/backend/get-specialists.php" -Method Get
if (-not $specialists.success -or @($specialists.specialists).Count -lt 3) {
    throw 'Specialists endpoint did not return demo records.'
}

try {
    Invoke-WebRequest -Uri "$BaseUrl/backend/get-notes.php?user_id=1101" -Method Get | Out-Null
    throw 'Private notes endpoint accepted an anonymous request.'
} catch {
    if ($_.Exception.Response.StatusCode.value__ -ne 401) { throw }
}

$loginBody = @{
    email = 'client@luchik.demo'
    password = 'DemoPass123!'
} | ConvertTo-Json

$loginRequest = @{
    Uri = "$BaseUrl/backend/login.php"
    Method = 'Post'
    WebSession = $session
    ContentType = 'application/json'
    Body = $loginBody
}
$login = Invoke-RestMethod @loginRequest

if (-not $login.success -or $login.user.role -ne 'client') {
    throw 'Demo client login failed.'
}

$notesRequest = @{
    Uri = "$BaseUrl/backend/get-notes.php?user_id=1101"
    Method = 'Get'
    WebSession = $session
}
$notes = Invoke-RestMethod @notesRequest

if (-not $notes.success -or @($notes.notes).Count -lt 2) {
    throw 'Authorized notes endpoint did not return demo records.'
}

Write-Output 'API smoke tests passed.'
