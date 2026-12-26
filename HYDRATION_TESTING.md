# Hydration Testing Guide

## How to Verify Hydration Fixes

### 1. Run Development Server

```bash
npm run dev
```

### 2. Check Browser Console

Open browser DevTools (F12) and look for these warnings:

❌ **Before fixes:**
```
Warning: A tree hydrated but some attributes of the server rendered HTML didn't match the client properties.
Warning: Prop `min` did not match. Server: "" Client: "2026-12-10"
```

✅ **After fixes:**
No hydration warnings should appear.

### 3. Test Each Fixed Component

#### Legal Pages (Cookies, Privacy, Terms)
1. Navigate to `/legal/cookies`, `/legal/privacy`, `/legal/terms`
2. Check that "Last updated" date displays without console errors
3. Verify date format is ISO (YYYY-MM-DD)
4. Initial load should show "December 2024", then update to current date

#### Cookie Consent Banner
1. Clear cookies/localStorage: `localStorage.clear()` in console
2. Refresh page
3. Banner should appear after 1 second without hydration warnings
4. Clicking "Accept" or "Decline" should work without errors
5. Banner should not reappear after page refresh

#### Homepage Quick Booking Form
1. Navigate to `/` (homepage)
2. Scroll to "Quick Booking" section
3. Check that date inputs load without console errors
4. Pickup date input should have `min` attribute (check in DevTools Elements tab)
5. Return date input's `min` should match pickup date when selected
6. Try selecting dates and submitting form

### 4. Test SSR vs Client Rendering

#### Disable JavaScript
1. Open DevTools → Settings → Debugger → Disable JavaScript
2. Refresh page
3. Date inputs should not have `min` attribute (server-rendered)
4. Legal pages should show "December 2024"
5. Cookie banner should not appear

#### Enable JavaScript
1. Re-enable JavaScript
2. Refresh page
3. After hydration, date inputs should have `min` attribute
4. Legal pages should show current date
5. Cookie banner should appear (if not accepted before)

### 5. Check Network Tab

1. Open DevTools → Network tab
2. Refresh page
3. Check the initial HTML document:
   - Should NOT contain dynamic date values in `min` attributes
   - Should show "December 2024" in legal pages
   - Should NOT render cookie banner in HTML

### 6. React DevTools Profiler

If you have React DevTools installed:

1. Open React DevTools → Profiler
2. Click "Start profiling"
3. Navigate between pages
4. Click "Stop profiling"
5. Look for components that re-render unnecessarily
6. Check "Flamegraph" for hydration issues (spikes during initial load)

### 7. Test Across Browsers

Test in multiple browsers to ensure consistency:

- ✅ Chrome/Edge
- ✅ Firefox
- ✅ Safari
- ✅ Mobile browsers (Chrome/Safari)

### 8. Test with Browser Extensions

Some extensions (ad blockers, dark mode) can interfere with hydration:

1. Test with extensions enabled
2. Test with extensions disabled
3. Compare console output

## Common Hydration Warning Patterns

### Pattern 1: Attribute Mismatch
```
Warning: Prop `min` did not match. Server: "" Client: "2026-12-10"
```
**Solution:** Use conditional attribute spread: `{...(mounted && { min: value })}`

### Pattern 2: Text Content Mismatch
```
Warning: Text content did not match. Server: "2024" Client: "2026-12-10"
```
**Solution:** Use same initial state on server and client, update in useEffect

### Pattern 3: Element Mismatch
```
Warning: Expected server HTML to contain a matching <div>
```
**Solution:** Use conditional rendering: `{mounted && <Component />}`

### Pattern 4: Class Name Mismatch
```
Warning: Prop `className` did not match.
```
**Solution:** Avoid dynamic classes based on client-only state during initial render

## Automated Testing

### Add a Hydration Test

Create `__tests__/hydration.test.tsx`:

```typescript
import { render } from '@testing-library/react';
import HomePage from '@/app/page';

describe('Hydration', () => {
  it('should not have hydration mismatches on homepage', () => {
    const consoleError = jest.spyOn(console, 'error');
    
    render(<HomePage />);
    
    // Check for hydration warnings
    expect(consoleError).not.toHaveBeenCalledWith(
      expect.stringContaining('Hydration')
    );
    
    consoleError.mockRestore();
  });
});
```

### Run Tests

```bash
npm test
```

## Production Testing

### Build and Preview

```bash
npm run build
npm start
```

Then test the production build following the same steps above.

### Check for Warnings in Production

Production builds suppress some warnings, but hydration errors still appear in console.

## Troubleshooting

### If you still see hydration warnings:

1. **Clear browser cache and hard refresh** (Ctrl+Shift+R / Cmd+Shift+R)

2. **Clear Next.js cache:**
   ```bash
   rm -rf .next
   npm run build
   ```

3. **Check for browser extensions:**
   - Try in incognito/private mode
   - Disable extensions one by one

4. **Verify node_modules:**
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   ```

5. **Check environment:**
   - Node.js version: should be v18 or higher
   - Next.js version: 15.5.14 (check package.json)

6. **Look for custom code:**
   - Search for `typeof window` in your code
   - Search for direct `new Date()` in component render
   - Search for `localStorage` access outside useEffect

## Success Criteria

✅ No hydration warnings in browser console
✅ Date inputs work correctly in all browsers
✅ Legal pages display dates without errors
✅ Cookie banner appears/disappears correctly
✅ Build completes successfully
✅ All 36 pages generate without errors
✅ No React errors in production

## Resources

- [React Hydration Docs](https://react.dev/reference/react-dom/client/hydrateRoot)
- [Next.js Hydration Guide](https://nextjs.org/docs/messages/react-hydration-error)
- [Common Hydration Mistakes](https://www.joshwcomeau.com/react/the-perils-of-rehydration/)
