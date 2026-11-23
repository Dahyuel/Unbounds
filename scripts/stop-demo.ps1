$ErrorActionPreference = 'Stop'

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$DataDir = Join-Path $RepoRoot '.data'
$PidFile = Join-Path $DataDir 'demo-dev.pid'
$ComposeFile = Join-Path $RepoRoot 'deploy/compose/compose.yaml'
$EnvFile = Join-Path $RepoRoot '.env'

if (Test-Path $PidFile) {
    $savedPid = [int](Get-Content -LiteralPath $PidFile -Raw)
    $savedProcess = Get-CimInstance Win32_Process -Filter "ProcessId = $savedPid" -ErrorAction SilentlyContinue
    if ($savedProcess) {
        if ($savedProcess.CommandLine -notmatch 'pnpm\s+dev') {
            throw "Saved PID $savedPid no longer appears to be this demo's pnpm process. Leaving it untouched; inspect $PidFile before retrying."
        }
        Write-Output "Stopping Unbounds web/API process tree (PID $savedPid)..."
        & taskkill.exe /PID $savedPid /T /F | Out-Null
    }
    Remove-Item -LiteralPath $PidFile -Force
} else {
    Write-Output 'No launcher PID found; leaving unrelated web processes untouched.'
}

if ((Get-Command docker -ErrorAction SilentlyContinue) -and (Test-Path $EnvFile) -and (Test-Path $ComposeFile)) {
    Write-Output 'Stopping this project PostgreSQL and RAG engine containers (database volume is preserved)...'
    docker compose -p unbounds-p1-local --env-file $EnvFile -f $ComposeFile down
    if ($LASTEXITCODE -ne 0) { throw 'Docker Compose could not stop the demo containers.' }
}

Write-Output 'Unbounds demo services are stopped.'
