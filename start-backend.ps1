<#
.SYNOPSIS
    Starts the Brother's Hood backend locally
.DESCRIPTION
    Loads config from local-config.ps1, installs deps if needed, runs uvicorn on port 8000
#>

Set-Location $PSScriptRoot

# Load environment variables
. .\local-config.ps1

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "  Brother's Hood - Backend (Local)" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "MongoDB: $env:MONGO_URL" -ForegroundColor Gray
Write-Host "DB Name: $env:DB_NAME" -ForegroundColor Gray
Write-Host "Clerk:   $($env:CLERK_PUBLISHABLE_KEY.Substring(0,15))..." -ForegroundColor Gray
Write-Host "CORS:    $env:CORS_ORIGINS" -ForegroundColor Gray
Write-Host ""

# Check if backend directory exists
if (-not (Test-Path "backend")) {
    Write-Error "Pasta 'backend' não encontrada. Corre este script na raiz do projeto."
    Read-Host "Premir Enter para sair"
    exit 1
}

Set-Location backend

# Install dependencies if needed
if (-not (Test-Path ".venv") -and -not (Test-Path "__pycache__")) {
    Write-Host "A instalar dependências Python..." -ForegroundColor Yellow
    pip install -r requirements.txt
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Falha a instalar dependências"
        Read-Host "Premir Enter para sair"
        exit 1
    }
}

Write-Host ""
Write-Host "A iniciar backend em http://localhost:8000" -ForegroundColor Green
Write-Host "Endpoints de teste:" -ForegroundColor Gray
Write-Host "  Health:   http://localhost:8000/api/health" -ForegroundColor Gray
Write-Host "  Clerk:    http://localhost:8000/api/clerk/config" -ForegroundColor Gray
Write-Host "  API Root: http://localhost:8000/api/" -ForegroundColor Gray
Write-Host ""
Write-Host "Prima Ctrl+C para parar" -ForegroundColor Gray
Write-Host ""

# Run uvicorn with reload
uvicorn server:app --reload --port 8000

# Keep window open on error
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Error "Backend parou com erro (código $LASTEXITCODE)"
    Read-Host "Premir Enter para sair"
}