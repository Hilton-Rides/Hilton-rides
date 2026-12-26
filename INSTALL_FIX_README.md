# Fix npm install and build issues

## The Problem

After upgrading packages, `npm install` got stuck or incomplete, causing:
```
'next' is not recognized as an internal or external command
```

## Solution

### Option 1: Run the fix script (Recommended)

```powershell
.\fix-install.ps1
```

This script will:
1. Stop any hanging npm/node processes
2. Clean npm cache
3. Delete node_modules
4. Delete package-lock.json  
5. Run a fresh `npm install --legacy-peer-deps`

### Option 2: Manual steps

If the script doesn't work, follow these steps:

```powershell
# 1. Stop processes
Get-Process | Where-Object { $_.ProcessName -like "*node*" -or $_.ProcessName -like "*npm*" } | Stop-Process -Force

# 2. Clean cache
npm cache clean --force

# 3. Delete node_modules (this takes time)
Remove-Item -Path "node_modules" -Recurse -Force

# 4. Delete lock file
Remove-Item -Path "package-lock.json" -Force

# 5. Fresh install (wait 2-5 minutes)
npm install --legacy-peer-deps
```

### Option 3: Use yarn instead of npm

Yarn is often faster and more reliable:

```powershell
# Install yarn globally if you don't have it
npm install -g yarn

# Install packages
yarn install

# Run build
yarn build
```

## Why --legacy-peer-deps?

Some packages have peer dependency conflicts. The `--legacy-peer-deps` flag tells npm to use the old behavior (npm v4-v6) which is more lenient with peer dependencies.

Specifically, these packages may have conflicts:
- @vitejs/plugin-react newer versions require Babel 8 (beta)
- Some Radix UI components have strict React peer deps
- Supabase packages have specific version requirements

## After Installation

Test the build:

```powershell
npm run build
```

You should see:
```
✓ Compiled successfully
✓ Linting and checking validity of types
✓ Collecting page data
✓ Generating static pages (36/36)
```

## Troubleshooting

### Still getting "next is not recognized"

Check if Next.js is installed:
```powershell
Test-Path "node_modules\next"
```

If FALSE, the install didn't complete. Try again or use yarn.

### npm install hangs forever

1. Press Ctrl+C to cancel
2. Close terminal completely
3. Open new terminal
4. Run the fix script again

### Out of disk space

Check disk space:
```powershell
Get-PSDrive C | Select-Object Used,Free
```

node_modules can be 500MB-1GB. Make sure you have at least 2GB free.

### Permission errors

Run PowerShell as Administrator:
```powershell
Start-Process powershell -Verb runAs
cd C:\Users\User\Documents\hiltonrides
.\fix-install.ps1
```

## Package Versions Upgraded

Safe upgrades (no breaking changes):
- Next.js: 15.1.0 → 15.5.29
- React: 19.0.0 → 19.3.1
- Supabase: 2.99.3 → 2.120.0
- TanStack Query: 5.91.3 → 5.108.7
- Radix UI: All components updated to latest
- And 30+ other packages

**NOT upgraded** (breaking changes):
- Next.js 16 (major rewrite)
- TypeScript 7 (major version)
- ESLint 10 (config changes)
- Vitest 5 (breaking changes)
- Lucide React 1.x (icon name changes)
- react-table 9.x (API changes)

See `UPGRADE_PLAN.md` for details.
