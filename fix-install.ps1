# Fix npm install issue

Write-Host "Stopping any running Node/npm processes..." -ForegroundColor Yellow
Get-Process | Where-Object { $_.ProcessName -like "*node*" -or $_.ProcessName -like "*npm*" } | Stop-Process -Force -ErrorAction SilentlyContinue

Write-Host "`nCleaning npm cache..." -ForegroundColor Yellow
npm cache clean --force

Write-Host "`nRemoving node_modules (this may take a while)..." -ForegroundColor Yellow
if (Test-Path "node_modules") {
    Remove-Item -Path "node_modules" -Recurse -Force -ErrorAction Continue
}

Write-Host "`nRemoving package-lock.json..." -ForegroundColor Yellow
if (Test-Path "package-lock.json") {
    Remove-Item -Path "package-lock.json" -Force
}

Write-Host "`nInstalling packages (this will take 2-5 minutes)..." -ForegroundColor Yellow
Write-Host "Please be patient..." -ForegroundColor Cyan
npm install --legacy-peer-deps

Write-Host "`nDone! Try running 'npm run build' now." -ForegroundColor Green
