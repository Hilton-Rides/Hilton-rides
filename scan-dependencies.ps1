#!/usr/bin/env pwsh
# Scan all TypeScript files for package imports and check if they're installed

Write-Host "Scanning for package dependencies..." -ForegroundColor Cyan

# Read package.json
$packageJson = Get-Content "package.json" -Raw | ConvertFrom-Json
$installedDeps = @{}
$packageJson.dependencies.PSObject.Properties | ForEach-Object { $installedDeps[$_.Name] = $true }
$packageJson.devDependencies.PSObject.Properties | ForEach-Object { $installedDeps[$_.Name] = $true }

Write-Host "Installed packages: $($installedDeps.Count)" -ForegroundColor Green

# Scan for imports
$imports = @{}
$files = Get-ChildItem -Recurse -Include *.tsx,*.ts | 
  Where-Object { $_.FullName -notmatch 'node_modules|\.next|out|build' }

Write-Host "Scanning $($files.Count) files..." -ForegroundColor Yellow

foreach ($file in $files) {
  try {
    $content = Get-Content $file.FullName -Raw -ErrorAction SilentlyContinue
    
    # Match: from "package" or from '@scope/package'
    $matches = [regex]::Matches($content, 'from\s+[`"''](@[^/]+/[^/`"'']+|(?![@\./])[a-z][^/`"'']*)[`"'']')
    
    foreach ($match in $matches) {
      $pkg = $match.Groups[1].Value
      # Skip built-in modules
      if ($pkg -notmatch '^(react|react-dom|next)$') {
        $imports[$pkg] = $true
      }
    }
  } catch {
    # Skip files that can't be read
  }
}

Write-Host "`nFound $($imports.Count) unique package imports" -ForegroundColor Green

# Check for missing packages
$missing = @()
$imports.Keys | Sort-Object | ForEach-Object {
  if (-not $installedDeps.ContainsKey($_)) {
    $missing += $_
    Write-Host "MISSING: $_" -ForegroundColor Red
  }
}

if ($missing.Count -eq 0) {
  Write-Host "`n✓ All imported packages are installed!" -ForegroundColor Green
} else {
  Write-Host "`n✗ Found $($missing.Count) missing packages:" -ForegroundColor Red
  $missing | ForEach-Object { Write-Host "  - $_" }
  
  Write-Host "`nTo install missing packages, run:" -ForegroundColor Yellow
  Write-Host "npm install --legacy-peer-deps $($missing -join ' ')" -ForegroundColor Cyan
}

# Also check for Radix UI packages that might be needed
Write-Host "`n--- Radix UI Packages ---" -ForegroundColor Magenta
$radixImports = $imports.Keys | Where-Object { $_ -like '@radix-ui/*' } | Sort-Object
Write-Host "Imported: $($radixImports.Count)" -ForegroundColor Green
$radixImports | ForEach-Object { Write-Host "  $_" }

Write-Host "`nInstalled:" -ForegroundColor Green
$installedDeps.Keys | Where-Object { $_ -like '@radix-ui/*' } | Sort-Object | ForEach-Object { Write-Host "  $_" }
