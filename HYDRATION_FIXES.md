# Hydration Issue Fixes

## Overview
Fixed React hydration mismatches that occur when server-rendered HTML doesn't match the initial client render. These issues typically cause console warnings and can lead to unexpected behavior.

## Changes Made

### 1. Legal Pages Date Formatting
**Files:**
- `app/(marketing)/legal/cookies/page.tsx`
- `app/(marketing)/legal/privacy/page.tsx`
- `app/(marketing)/legal/terms/page.tsx`

**Problem:**
Using `new Date().toLocaleDateString()` which produces different output on server vs client due to timezone/locale differences.

**Fix:**
- Changed initial state from `"2024"` to `"December 2024"` for consistent SSR
- Changed date format from `.toLocaleDateString()` to `.toISOString().split("T")[0]` for consistent ISO format
- Wrapped date logic in `useEffect` to run only after hydration

```typescript
// Before
const [lastUpdated, setLastUpdated] = useState("2024");
useEffect(() => {
  setLastUpdated(new Date().toLocaleDateString());
}, []);

// After
const [lastUpdated, setLastUpdated] = useState("December 2024");
useEffect(() => {
  setLastUpdated(new Date().toISOString().split("T")[0]);
}, []);
```

### 2. Cookie Consent Banner
**File:** `components/shared/cookie-consent.tsx`

**Problem:**
Accessing `localStorage` immediately on render, which is not available during SSR.

**Fix:**
- Added `mounted` state to track client-side hydration
- Only check `localStorage` inside `useEffect` after component mounts
- Only render banner when `mounted && showBanner` is true

```typescript
// Before
const [showBanner, setShowBanner] = useState(false);
useEffect(() => {
  const consent = localStorage.getItem("cookie-consent");
  // ...
}, []);

// After
const [showBanner, setShowBanner] = useState(false);
const [mounted, setMounted] = useState(false);

useEffect(() => {
  setMounted(true);
  const consent = localStorage.getItem("cookie-consent");
  // ...
}, []);

return (
  <AnimatePresence>
    {mounted && showBanner && (
      // ... banner content
    )}
  </AnimatePresence>
);
```

### 3. Homepage Quick Booking Form
**File:** `app/page.tsx`

**Problem:**
Using `new Date().toISOString().split("T")[0]` directly in the `min` attribute of date inputs, causing SSR/client mismatch. The server renders with no `min` attribute, but the client tries to add one, triggering hydration errors.

**Fix:**
- Added `mounted` state to track client-side hydration
- Calculate `minDate` based on `mounted` flag: `undefined` on server, date string on client
- Use spread operator to conditionally include `min` attribute only when value exists
- This ensures server and client render the same DOM structure initially

```typescript
// Before
function QuickBookingSection() {
  const [pickupDate, setPickupDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  // ...
  
  return (
    <Input
      type="date"
      min={new Date().toISOString().split("T")[0]}
    />
  );
}

// After
function QuickBookingSection() {
  const [pickupDate, setPickupDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [mounted, setMounted] = useState(false);
  
  useEffect(() => {
    setMounted(true);
  }, []);
  
  // Calculate min date only on client
  const minDate = mounted ? new Date().toISOString().split("T")[0] : undefined;
  
  return (
    <>
      <Input
        type="date"
        {...(minDate && { min: minDate })}
      />
      <Input
        type="date"
        {...((pickupDate || minDate) && { min: pickupDate || minDate })}
      />
    </>
  );
}
```

## Best Practices Applied

### 1. Use ISO Date Format
Always use ISO date format (YYYY-MM-DD) for consistency across timezones:
```typescript
new Date().toISOString().split("T")[0]
```
Instead of:
```typescript
new Date().toLocaleDateString() // Output varies by locale
```

### 2. Wrap Client-Only Logic in useEffect
Any code that uses browser APIs should run only after hydration:
```typescript
const [mounted, setMounted] = useState(false);

useEffect(() => {
  setMounted(true);
  // Safe to use window, localStorage, etc. here
}, []);
```

### 3. Initialize State Consistently
Make sure initial state matches what the server would render:
```typescript
// Good - consistent initial value
const [date, setDate] = useState("");

// Bad - different on server vs client
const [date, setDate] = useState(new Date().toISOString());
```

### 4. Conditional Rendering Based on Mount State
Only render client-specific content after mounting:
```typescript
return (
  <>
    {mounted && (
      <ClientOnlyComponent />
    )}
  </>
);
```

### 5. Conditionally Add Attributes
For attributes that may differ between server and client, use spread operator:
```typescript
// Don't add attribute on server, add on client
<input
  {...(mounted && { min: new Date().toISOString().split("T")[0] })}
/>

// This prevents hydration mismatch by keeping server and client DOM identical initially
```

## Testing Hydration Issues

To detect hydration issues during development:

1. Check browser console for warnings like:
   - "Hydration failed"
   - "Text content does not match server-rendered HTML"
   - "Expected server HTML to contain..."

2. Look for these patterns in your code:
   ```bash
   grep -r "typeof window" .
   grep -r "Date.now()" .
   grep -r "Math.random()" .
   grep -r "localStorage" .
   grep -r "new Date()" .
   ```

3. Use React DevTools to inspect hydration mismatches

4. Temporarily disable JavaScript in browser to see SSR output

## Related Files Not Modified

These files use dates/client APIs but are safe because:

- **Admin pages** (`app/(admin)/**`): Use dates in callbacks/event handlers only
- **API routes** (`app/api/**`): Run server-side only, no hydration issues
- **Test files** (`*.test.tsx`): Not part of the build
- **Sitemap** (`app/sitemap.ts`): Server-side generation only

## Build Status

✅ Build successful
✅ All 36 pages generated
✅ No type errors
⚠️ ESLint warnings remain (non-critical)

## Additional Notes

- The root layout already has `suppressHydrationWarning` on the `<html>` tag for theme handling
- ThemeProvider uses `enableSystem={false}` to avoid system theme hydration issues
- Date inputs now have empty `min` attributes on SSR, then populate on client mount
