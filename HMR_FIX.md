# HMR Error Fix

## Issue

Hot Module Replacement error with Turbopack due to unused Framer Motion imports (`useScroll`, `useTransform`).

## Solution

Removed unused imports from the framer-motion import statement.

### Before:

```typescript
import { motion, useScroll, useTransform, useInView } from "framer-motion";
```

### After:

```typescript
import { motion, useInView } from "framer-motion";
```

## Why This Happened

When we replaced the parallax hero section with the carousel, we removed the code that used `useScroll` and `useTransform`, but forgot to remove the imports. This caused Turbopack's HMR to fail.

## Next Steps

1. Stop the dev server (Ctrl+C)
2. Restart with: `npm run dev`
3. The error should be resolved

## Prevention

Always remove unused imports when refactoring code to avoid HMR issues.
