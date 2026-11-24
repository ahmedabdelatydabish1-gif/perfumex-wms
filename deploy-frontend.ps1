# PowerShell build & deployment helper for Perfumex WMS on MonsterASP
$ErrorActionPreference = "Stop"

Write-Host ">>> 1. Building Angular Frontend..." -ForegroundColor Cyan
Push-Location "$PSScriptRoot\Frontend"

if (-not (Test-Path "node_modules")) {
    Write-Host "Installing npm dependencies..."
    npm ci
}

Write-Host "Building frontend for production..."
npx ng build --configuration production
Pop-Location

Write-Host ">>> 2. Copying Angular build artifacts to Backend wwwroot..." -ForegroundColor Cyan
$distFolder = "$PSScriptRoot\Frontend\dist\perfumex-web\browser"
$wwwrootFolder = "$PSScriptRoot\Backend\src\PerfumexWms.Api\wwwroot"

if (-not (Test-Path $distFolder)) {
    if (Test-Path "$PSScriptRoot\Frontend\dist\perfumex-web") {
        $distFolder = "$PSScriptRoot\Frontend\dist\perfumex-web"
    } else {
        Write-Error "Build output directory not found at $distFolder"
        exit 1
    }
}

if (-not (Test-Path $wwwrootFolder)) {
    New-Item -ItemType Directory -Path $wwwrootFolder -Force | Out-Null
}

# Copy files while excluding 'uploads' directory to preserve user uploads
robocopy $distFolder $wwwrootFolder /MIR /XD uploads

Write-Host ">>> Frontend deployed to Backend wwwroot successfully!" -ForegroundColor Green
Write-Host "You can now publish PerfumexWms.Api to MonsterASP." -ForegroundColor Green
