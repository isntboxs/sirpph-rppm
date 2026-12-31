# Starts the local SIPENAQI stack used by sipenaqi.my.id.
# shortcut: starts at Windows logon and every 5 minutes, because Docker Desktop needs the user session and this PC did not honor the container restart policy.

$ErrorActionPreference = 'Stop'
$root = 'C:\Project Aul'
$node = 'C:\Program Files\nodejs\node.exe'
$docker = 'C:\Users\User\AppData\Local\Programs\DockerDesktop\resources\bin\docker.exe'
$dockerDesktop = 'C:\Users\User\AppData\Local\Programs\DockerDesktop\Docker Desktop.exe'
$logDir = Join-Path $env:LOCALAPPDATA 'sipenaqi-local'
$logFile = Join-Path $logDir 'start.log'

New-Item -ItemType Directory -Force -Path $logDir | Out-Null

function Write-Log([string]$Message) {
  $line = '{0} {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
  Add-Content -Path $logFile -Value $line
}

function Test-Listen([int]$Port) {
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $client.Connect('127.0.0.1', $Port)
    return $true
  } catch {
    return $false
  } finally {
    $client.Dispose()
  }
}

function Wait-Listen([int]$Port, [int]$Seconds, [string]$Name) {
  $deadline = (Get-Date).AddSeconds($Seconds)
  while ((Get-Date) -lt $deadline) {
    if (Test-Listen $Port) { return }
    Start-Sleep -Seconds 2
  }
  throw "$Name did not listen on port $Port"
}

function Test-DockerReady {
  & $docker info 1>$null 2>$null
  return ($LASTEXITCODE -eq 0)
}

Write-Log 'start'

if (-not (Test-DockerReady)) {
  Write-Log 'starting Docker Desktop'
  Start-Process -FilePath $dockerDesktop | Out-Null
  $deadline = (Get-Date).AddMinutes(3)
  while ((Get-Date) -lt $deadline -and -not (Test-DockerReady)) {
    Start-Sleep -Seconds 3
  }
  if (-not (Test-DockerReady)) { throw 'Docker did not become ready' }
}

& $docker start sipenaqi-js-mysql | Out-Null
Wait-Listen 3307 90 'MySQL'
Start-Sleep -Seconds 5

if (-not (Test-Path (Join-Path $root 'api\dist\server.js'))) {
  Write-Log 'building api'
  & 'C:\Program Files\nodejs\npm.cmd' --prefix (Join-Path $root 'api') run build
  if ($LASTEXITCODE -ne 0) { throw 'API build failed' }
}
if (-not (Test-Path (Join-Path $root 'web\dist\index.html'))) {
  Write-Log 'building web'
  & 'C:\Program Files\nodejs\npm.cmd' --prefix (Join-Path $root 'web') run build
  if ($LASTEXITCODE -ne 0) { throw 'Web build failed' }
}

if (-not (Test-Listen 3001)) {
  Write-Log 'starting api'
  Start-Process -FilePath $node -ArgumentList 'dist\server.js' -WorkingDirectory (Join-Path $root 'api') -WindowStyle Hidden | Out-Null
  try {
    Wait-Listen 3001 20 'API'
  } catch {
    Write-Log 'retrying api'
    Start-Process -FilePath $node -ArgumentList 'dist\server.js' -WorkingDirectory (Join-Path $root 'api') -WindowStyle Hidden | Out-Null
    Wait-Listen 3001 40 'API'
  }
} else {
  Wait-Listen 3001 5 'API'
}

if (-not (Test-Listen 80)) {
  Write-Log 'starting preview'
  Start-Process -FilePath $node -ArgumentList '.\node_modules\vite\bin\vite.js','preview' -WorkingDirectory (Join-Path $root 'web') -WindowStyle Hidden | Out-Null
}
Wait-Listen 80 40 'Preview'

Write-Log 'ready'
Write-Output 'SIPENAQI_LOCAL_READY'
