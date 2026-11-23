$ErrorActionPreference = 'Stop'

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$DataDir = Join-Path $RepoRoot '.data'
$PidFile = Join-Path $DataDir 'demo-dev.pid'
$StdoutLog = Join-Path $DataDir 'demo-dev.stdout.log'
$StderrLog = Join-Path $DataDir 'demo-dev.stderr.log'
$ComposeFile = Join-Path $RepoRoot 'deploy/compose/compose.yaml'

if (-not (Test-Path (Join-Path $RepoRoot '.env'))) {
    throw "Missing .env in $RepoRoot. The demo needs its local configuration before it can start."
}
if (-not (Get-Command pnpm -ErrorAction SilentlyContinue)) {
    throw 'pnpm is not installed or is not on PATH. Install the project-pinned pnpm version before going offline.'
}
if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw 'Docker is not installed or is not on PATH.'
}
if (-not (Test-Path (Join-Path $RepoRoot 'node_modules'))) {
    throw 'Node dependencies are missing. Run pnpm install while online before the demo.'
}

if (Test-Path $PidFile) {
    $savedPid = [int](Get-Content -LiteralPath $PidFile -Raw)
    $savedProcess = Get-CimInstance Win32_Process -Filter "ProcessId = $savedPid" -ErrorAction SilentlyContinue
    if ($savedProcess -and $savedProcess.CommandLine -match 'pnpm\s+dev') {
        Write-Output "Unbounds dev services are already running (launcher PID $savedPid)."
        Write-Output 'Dashboard: http://localhost:3002/login'
        exit 0
    }
    Remove-Item -LiteralPath $PidFile -Force
}

foreach ($port in @(3001, 3002, 3003)) {
    $listener = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($listener) {
        throw "Port $port is already in use (PID $($listener.OwningProcess)). Close that app before starting this demo."
    }
}

New-Item -ItemType Directory -Path $DataDir -Force | Out-Null
Write-Output 'Starting local PostgreSQL and RAG engine from already-cached Docker images...'
docker compose -p unbounds-p1-local --env-file (Join-Path $RepoRoot '.env') -f $ComposeFile up --pull never --no-build -d --wait
if ($LASTEXITCODE -ne 0) { throw 'Docker services failed to start. Confirm Docker Desktop is running and the images were prepared before going offline.' }

Push-Location $RepoRoot
try {
    Write-Output 'Applying local database migrations...'
    pnpm migrate
    if ($LASTEXITCODE -ne 0) { throw 'Database migration failed. See the error above.' }

    Write-Output 'Starting the landing page, dashboard, and API...'
    $devProcess = Start-Process -FilePath 'cmd.exe' `
        -ArgumentList '/c', 'pnpm dev' `
        -WorkingDirectory $RepoRoot `
        -WindowStyle Hidden `
        -RedirectStandardOutput $StdoutLog `
        -RedirectStandardError $StderrLog `
        -PassThru
    Set-Content -LiteralPath $PidFile -Value $devProcess.Id -NoNewline
} catch {
    docker compose -p unbounds-p1-local --env-file (Join-Path $RepoRoot '.env') -f $ComposeFile down
    throw
} finally {
    Pop-Location
}

Write-Output 'Unbounds is starting locally. Wait a few seconds, then open:'
Write-Output '  Login:   http://localhost:3002/login'
Write-Output '  Landing: http://localhost:3001/'
Write-Output "Logs:    $StdoutLog"
Write-Output 'Stop everything with scripts\stop-demo.ps1'
