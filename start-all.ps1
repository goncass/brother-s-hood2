<#
.SYNOPSIS
    Starts both backend and frontend in separate PowerShell windows
.DESCRIPTION
    Launches start-backend.ps1 and start-frontend.ps1 in new windows
#>

Set-Location $PSScriptRoot

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "  Brother's Hood - Full Stack Local" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ""

# Check scripts exist
if (-not (Test-Path "start-backend.ps1") -or -not (Test-Path "start-frontend.ps1")) {
    Write-Error "Scripts start-backend.ps1 ou start-frontend.ps1 não encontrados."
    Read-Host "Premir Enter para sair"
    exit 1
}

Write-Host "A abrir Backend em nova janela..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-File", "$PSScriptRoot\start-backend.ps1"

Start-Sleep -Seconds 2

Write-Host "A abrir Frontend em nova janela..." -ForegroundColor Yellow
Start-Process powershell -ArgumentList "-NoExit", "-File", "$PSScriptRoot\start-frontend.ps1"

Write-Host ""
Write-Host "Ambos os servidores estao a iniciar!" -ForegroundColor Green
Write-Host ""
Write-Host "Backend:  http://localhost:8000" -ForegroundColor Cyan
Write-Host "  Health: http://localhost:8000/api/health" -ForegroundColor Gray
Write-Host "  Clerk:  http://localhost:8000/api/clerk/config" -ForegroundColor Gray
Write-Host ""
Write-Host "Frontend: http://localhost:5173" -ForegroundColor Cyan
Write-Host ""
Write-Host "Fecha esta janela quando quiseres parar tudo." -ForegroundColor Gray
Write-Host "As outras janelas fecham-se com Ctrl+C." -ForegroundColor Gray

Read-Host "Premir Enter para fechar esta janela (os servidores continuam a correr nas outras janelas)"