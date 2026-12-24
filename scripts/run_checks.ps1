# Unified verification runner for ECHOINTEL backend tests, frontend tests, and production build.
$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
Write-Host "[1/3] Running backend Pytest suite..." -ForegroundColor Cyan
Push-Location (Join-Path $repoRoot "backend")
try {
    & .\.venv\Scripts\pytest.exe -v
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
    Pop-Location
}

Write-Host "[2/3] Running frontend Vitest suite..." -ForegroundColor Cyan
Push-Location (Join-Path $repoRoot "frontend")
try {
    npm test
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    Write-Host "[3/3] Running TypeScript check and Vite build..." -ForegroundColor Cyan
    npm run build
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
} finally {
    Pop-Location
}

Write-Host "All ECHOINTEL backend and frontend checks passed cleanly." -ForegroundColor Green
