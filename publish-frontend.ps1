# PowerShell build & deployment helper for Frontend (site110764 - perfumexwms.runasp.net)
$ErrorActionPreference = "Stop"

Write-Host ">>> 1. Building Angular Frontend for Production..." -ForegroundColor Cyan
Push-Location "$PSScriptRoot\Frontend"

if (-not (Test-Path "node_modules")) {
    Write-Host "Installing npm dependencies..."
    npm ci
}

Write-Host "Compiling Angular production build..."
npx ng build --configuration production
Pop-Location

$distPath = "$PSScriptRoot\Frontend\dist\perfumex-web\browser"
if (-not (Test-Path $distPath)) {
    if (Test-Path "$PSScriptRoot\Frontend\dist\perfumex-web") {
        $distPath = "$PSScriptRoot\Frontend\dist\perfumex-web"
    } else {
        Write-Error "Build directory not found at $distPath"
        exit 1
    }
}

$zipOutput = "$PSScriptRoot\frontend-dist.zip"
if (Test-Path $zipOutput) { Remove-Item $zipOutput -Force }

Write-Host ">>> 2. Packaging build into ZIP: $zipOutput" -ForegroundColor Cyan
Compress-Archive -Path "$distPath\*" -DestinationPath $zipOutput -Force

Write-Host "==========================================================" -ForegroundColor Green
Write-Host " Frontend build package ready: frontend-dist.zip" -ForegroundColor Green
Write-Host " How to deploy to MonsterASP (site110764):" -ForegroundColor Yellow
Write-Host " 1. Go to MonsterASP Control Panel -> site110764 (perfumexwms.runasp.net)" -ForegroundColor Yellow
Write-Host " 2. Open File Manager -> upload frontend-dist.zip -> click Extract" -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Green
