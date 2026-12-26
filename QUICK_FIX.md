# QUICK FIX - Build Not Working

## Immediate Solution

Your `npm install` is hanging. Here's the fastest fix:

### Step 1: Close ALL terminals and VS Code

```
Ctrl+Shift+Esc → End all node.exe and npm.exe processes
```

### Step 2: Open NEW PowerShell terminal

```powershell
cd C:\Users\User\Documents\hiltonrides
```

### Step 3: Try this one command

```powershell
npm install --legacy-peer-deps --no-audit --no-fund
```

**Wait 3-5 minutes**. If it hangs after 5 minutes, press Ctrl+C and continue to Step 4.

### Step 4: If npm still hangs, use yarn

```powershell
# Install yarn
npm install -g yarn

# Then use yarn instead
yarn install
```

Yarn is usually faster and doesn't hang like npm.

### Step 5: Test the build

```powershell
npm run build
# or if using yarn:
yarn build
```

## Alternative: Revert package.json

If nothing works, restore the original working package.json:

```powershell
git checkout HEAD -- package.json package-lock.json
npm install
npm run build
```

This will undo the upgrades but get you working again.

## VS Code Better Todo Tree Fix

Add to `.vscode/settings.json`:

```json
{
  "better-todo-tree.ripgrep.ripgrep": "C:\\Users\\User\\AppData\\Local\\Microsoft\\WinGet\\Links\\rg.exe"
}
```

Already done for you in this project!

## Why is npm hanging?

Common causes:
1. **Network issues** - npm registry is slow/blocked
2. **Antivirus** - scanning node_modules during install
3. **Low disk space** - node_modules needs 500MB-1GB
4. **Corrupted cache** - npm cache has bad data
5. **Multiple processes** - Another npm is running

## Check Network

```powershell
npm config get registry
# Should be: https://registry.npmjs.org/

# Test connection
npm ping
```

## Check Disk Space

```powershell
Get-PSDrive C | Format-Table Name,@{n='Free(GB)';e={[math]::Round($_.Free/1GB,2)}}
```

Need at least 2GB free.

## Nuclear Option: Delete Everything and Start Fresh

```powershell
# Stop everything
Get-Process *node*,*npm* | Stop-Process -Force

# Delete (takes 2-3 minutes)
Remove-Item node_modules -Recurse -Force
Remove-Item package-lock.json -Force

# Clean
npm cache clean --force

# Fresh install
npm install --legacy-peer-deps
```

## Success Indicators

You'll know it worked when you see:

```
added 1247 packages, and audited 1248 packages in 2m
```

Then:

```powershell
npm run build
# Should see: ✓ Compiled successfully
```

## Still Stuck?

The original package.json (before upgrades) is in your git history. To restore:

```powershell
git diff HEAD package.json
# Shows what changed

git checkout HEAD -- package.json
# Restores original

npm install
# Back to working state
```
