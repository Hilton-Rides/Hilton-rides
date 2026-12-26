#!/usr/bin/env pwsh
# Add dynamic export to all admin pages

$adminPages = Get-ChildItem -Path "app\(admin)\admin" -Filter "page.tsx" -Recurse

foreach ($page in $adminPages) {
  $content = Get-Content $page.FullName -Raw
  
  # Check if it already has the export
  if ($content -notmatch "export const dynamic") {
    Write-Host "Fixing: $($page.Name) in $($page.DirectoryName)" -ForegroundColor Yellow
    
    # Find the position after "use client" and before first import
    if ($content -match '(?s)("use client";)(.*?)(import\s)') {
      $newContent = $content -replace '("use client";)(.*?)(import\s)', "`$1`n`nexport const dynamic = 'force-dynamic';`n`n`$3"
      Set-Content -Path $page.FullName -Value $newContent -NoNewline
      Write-Host "  ✓ Added dynamic export" -ForegroundColor Green
    } else {
      Write-Host "  ✗ Could not find insertion point" -ForegroundColor Red
    }
  } else {
    Write-Host "Skipping: $($page.Name) (already has dynamic export)" -ForegroundColor Green
  }
}

Write-Host "`nDone!" -ForegroundColor Cyan
