# Verification Script - Check if Radix UI fix is permanent

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "  RADIX UI FIX VERIFICATION" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

$allGood = $true

# Check 1: radix-ui package should NOT be installed
Write-Host "1. Checking radix-ui meta-package..." -NoNewline
$result = npm list radix-ui 2>&1 | Out-String
if ($result -match "\(empty\)") {
    Write-Host " ✓ PASS" -ForegroundColor Green
    Write-Host "   radix-ui is NOT installed (correct)" -ForegroundColor Gray
} else {
    Write-Host " ✗ FAIL" -ForegroundColor Red
    Write-Host "   radix-ui is installed (should NOT be)" -ForegroundColor Red
    $allGood = $false
}

# Check 2: radix-ui folder should NOT exist
Write-Host "`n2. Checking radix-ui folder..." -NoNewline
if (-not (Test-Path "node_modules\radix-ui")) {
    Write-Host " ✓ PASS" -ForegroundColor Green
    Write-Host "   Folder does not exist (correct)" -ForegroundColor Gray
} else {
    Write-Host " ✗ FAIL" -ForegroundColor Red
    Write-Host "   Folder exists (should NOT exist)" -ForegroundColor Red
    $allGood = $false
}

# Check 3: Individual @radix-ui packages should exist
Write-Host "`n3. Checking individual packages..." -NoNewline
$packages = @(
    "@radix-ui/react-slot",
    "@radix-ui/react-dialog",
    "@radix-ui/react-dropdown-menu"
)
$missingPackages = @()
foreach ($pkg in $packages) {
    if (-not (Test-Path "node_modules\$($pkg.Replace('@radix-ui/', '@radix-ui\'))")) {
        $missingPackages += $pkg
    }
}
if ($missingPackages.Count -eq 0) {
    Write-Host " ✓ PASS" -ForegroundColor Green
    Write-Host "   All individual packages installed" -ForegroundColor Gray
} else {
    Write-Host " ✗ FAIL" -ForegroundColor Red
    Write-Host "   Missing: $($missingPackages -join ', ')" -ForegroundColor Red
    $allGood = $false
}

# Check 4: button.tsx should use correct import
Write-Host "`n4. Checking button.tsx import..." -NoNewline
$buttonContent = Get-Content "components\ui\button.tsx" -Raw
if ($buttonContent -match 'import.*Slot.*from "@radix-ui/react-slot"') {
    Write-Host " ✓ PASS" -ForegroundColor Green
    Write-Host "   Using correct import path" -ForegroundColor Gray
} else {
    Write-Host " ✗ FAIL" -ForegroundColor Red
    Write-Host "   Import path is incorrect" -ForegroundColor Red
    $allGood = $false
}

# Check 5: package.json should NOT have radix-ui
Write-Host "`n5. Checking package.json..." -NoNewline
$packageJson = Get-Content "package.json" -Raw
if ($packageJson -notmatch '"radix-ui"') {
    Write-Host " ✓ PASS" -ForegroundColor Green
    Write-Host "   No radix-ui in dependencies" -ForegroundColor Gray
} else {
    Write-Host " ✗ FAIL" -ForegroundColor Red
    Write-Host "   radix-ui found in package.json (remove it!)" -ForegroundColor Red
    $allGood = $false
}

# Final result
Write-Host "`n========================================" -ForegroundColor Cyan
if ($allGood) {
    Write-Host "  ✓ ALL CHECKS PASSED" -ForegroundColor Green
    Write-Host "  The fix is permanent!" -ForegroundColor Green
} else {
    Write-Host "  ✗ SOME CHECKS FAILED" -ForegroundColor Red
    Write-Host "  Fix may need to be reapplied" -ForegroundColor Red
    Write-Host "`n  Run: npm install" -ForegroundColor Yellow
}
Write-Host "========================================`n" -ForegroundColor Cyan
