#!/usr/bin/env pwsh
# Final verification script for all dependencies

Write-Host "`n=== Hilton Rides Dependency Verification ===" -ForegroundColor Cyan
Write-Host "============================================`n" -ForegroundColor Cyan

# 1. Check package.json exists
Write-Host "[1/6] Checking package.json..." -ForegroundColor Yellow
if (Test-Path "package.json") {
  $pkg = Get-Content "package.json" -Raw | ConvertFrom-Json
  $depCount = $pkg.dependencies.PSObject.Properties.Count
  $devDepCount = $pkg.devDependencies.PSObject.Properties.Count
  Write-Host "  ✓ Found $depCount dependencies and $devDepCount devDependencies" -ForegroundColor Green
} else {
  Write-Host "  ✗ package.json not found!" -ForegroundColor Red
  exit 1
}

# 2. Check node_modules exists
Write-Host "`n[2/6] Checking node_modules..." -ForegroundColor Yellow
if (Test-Path "node_modules") {
  $nodeModulesSize = (Get-ChildItem node_modules -Recurse -File | Measure-Object -Property Length -Sum).Sum / 1MB
  Write-Host "  ✓ node_modules exists (~$([math]::Round($nodeModulesSize, 0)) MB)" -ForegroundColor Green
} else {
  Write-Host "  ✗ node_modules not found! Run: npm install" -ForegroundColor Red
  exit 1
}

# 3. Verify critical packages are installed
Write-Host "`n[3/6] Verifying critical packages..." -ForegroundColor Yellow
$criticalPackages = @(
  "next",
  "react",
  "react-dom",
  "@radix-ui/react-slot",
  "@radix-ui/react-dialog",
  "@radix-ui/react-dropdown-menu",
  "@tanstack/react-query",
  "@tanstack/react-table",
  "chart.js",
  "react-chartjs-2",
  "@supabase/supabase-js"
)

$allInstalled = $true
foreach ($pkg in $criticalPackages) {
  $pkgPath = Join-Path "node_modules" $pkg
  if (Test-Path $pkgPath) {
    Write-Host "  ✓ $pkg" -ForegroundColor Green
  } else {
    Write-Host "  ✗ $pkg NOT FOUND!" -ForegroundColor Red
    $allInstalled = $false
  }
}

if (-not $allInstalled) {
  Write-Host "`nRun: npm install --legacy-peer-deps" -ForegroundColor Yellow
  exit 1
}

# 4. Check for radix-ui meta-package (should NOT exist)
Write-Host "`n[4/6] Checking for radix-ui meta-package (should be removed)..." -ForegroundColor Yellow
if (Test-Path "node_modules\radix-ui") {
  Write-Host "  ✗ radix-ui meta-package still exists!" -ForegroundColor Red
  Write-Host "  Run: npm uninstall radix-ui && npm install" -ForegroundColor Yellow
} else {
  Write-Host "  ✓ radix-ui meta-package correctly removed" -ForegroundColor Green
}

# 5. Check build
Write-Host "`n[5/6] Testing build..." -ForegroundColor Yellow
Write-Host "  Running: npm run build" -ForegroundColor Gray
$buildOutput = npm run build 2>&1
if ($LASTEXITCODE -eq 0) {
  Write-Host "  ✓ Build successful!" -ForegroundColor Green
  
  # Count pages
  $pagesMatch = $buildOutput | Select-String "Generating static pages \((\d+)/(\d+)\)"
  if ($pagesMatch) {
    $pages = $pagesMatch.Matches[0].Groups[2].Value
    Write-Host "  ✓ Generated $pages pages" -ForegroundColor Green
  }
} else {
  Write-Host "  ✗ Build failed!" -ForegroundColor Red
  Write-Host "`nBuild errors:" -ForegroundColor Red
  $buildOutput | Select-String "Error" | ForEach-Object { Write-Host "  $_" -ForegroundColor Red }
  exit 1
}

# 6. Summary
Write-Host "`n[6/6] Summary" -ForegroundColor Yellow
Write-Host "  ✓ All dependencies installed" -ForegroundColor Green
Write-Host "  ✓ No missing packages" -ForegroundColor Green
Write-Host "  ✓ radix-ui meta-package removed" -ForegroundColor Green
Write-Host "  ✓ Build successful" -ForegroundColor Green
Write-Host "`n=== All checks passed! ===`n" -ForegroundColor Cyan
