<#
.SYNOPSIS
    Starts the Brother's Hood frontend locally
.DESCRIPTION
    Loads config from local-config.ps1, creates .env.local, installs deps if needed, runs Vite
#>

Set-Location $PSScriptRoot

# Load environment variables
. .\local-config.ps1

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "  Brother's Hood - Frontend (Local)" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "API URL: $env:VITE_API_URL" -ForegroundColor Gray
Write-Host "Clerk:   $($env:CLERK_PUBLISHABLE_KEY.Substring(0,15))..." -ForegroundColor Gray
Write-Host ""

# Check if frontend directory exists
if (-not (Test-Path "frontend")) {
    Write-Error "Pasta 'frontend' não encontrada. Corre este script na raiz do projeto."
    Read-Host "Premir Enter para sair"
    exit 1
}

Set-Location frontend

# Create .env.local for Vite
$envContent = @"
VITE_CLERK_PUBLISHABLE_KEY=$env:CLERK_PUBLISHABLE_KEY
VITE_API_URL=$env:VITE_API_URL
"@
$envContent | Out-File -Encoding utf8 .env.local
Write-Host "Criado .env.local" -ForegroundColor Green

# Install dependencies if needed
if (-not (Test-Path "node_modules")) {
    Write-Host "A instalar dependências Node (npm install)..." -ForegroundColor Yellow
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Falha a instalar dependências"
        Read-Host "Premir Enter para sair"
        exit 1
    }
}

Write-Host ""
Write-Host "A iniciar frontend (Vite)..." -ForegroundColor Green
Write-Host "Vai abrir em http://localhost:5173 (ou porta indicada)" -ForegroundColor Gray
Write-Host ""
Write-Host "Prima Ctrl+C para parar" -ForegroundColor Gray
Write-Host ""

# Run Vite
npm run dev

# Keep window open on error
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Error "Frontend parou com erro (código $LASTEXITCODE)"
    Read-Host "Premir Enter para sair"
}