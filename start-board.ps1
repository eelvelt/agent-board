# Starts the agent board and opens it in the browser. Close this window to stop it.
$config = "$PSScriptRoot\config.json"
$port = 4317
if (Test-Path $config) { $port = (Get-Content $config -Raw | ConvertFrom-Json).port }
$url = "http://localhost:$port"
try {
    $null = Invoke-WebRequest "$url/api/projects" -UseBasicParsing -TimeoutSec 2
    Start-Process $url
    Write-Host "The board was already running: $url"
    exit 0
} catch {}
$opener = Start-Job { param($u) Start-Sleep 1; Start-Process $u } -ArgumentList $url
node "$PSScriptRoot\server.mjs"
