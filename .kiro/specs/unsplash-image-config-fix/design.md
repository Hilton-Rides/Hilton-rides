# Unsplash Image Configuration Fix - Bugfix Design

## Overview

The Next.js application is failing to load images from `images.unsplash.com` despite having a `remotePatterns` configuration entry. The root cause is that the hostname pattern in `next.config.ts` uses a literal string `"images.unsplash.com"` without wildcard support, but Next.js requires exact hostname matching or proper wildcard patterns. The fix involves removing the unnecessary `pathname` field and ensuring the hostname is configured correctly according to Next.js 14+ specifications.

## Glossary

- **Bug_Condition (C)**: The condition that triggers the bug - when Next.js attempts to load images from `images.unsplash.com` through the `next/image` component
- **Property (P)**: The desired behavior when Unsplash images are requested - images should load successfully with proper optimization
- **Preservation**: Existing Supabase image loading, image optimization settings, security headers, and SVG handling that must remain unchanged
- **remotePatterns**: Next.js configuration array that defines allowed external image domains with protocol, hostname, port, and pathname patterns
- **next/image**: Next.js Image component that provides automatic image optimization and requires domain configuration for external images
- **FALLBACK_IMAGES**: Constants in `lib/utils/vehicle-images.ts` that provide Unsplash URLs as fallback images for vehicles without uploaded photos

## Bug Details

### Bug Condition

The bug manifests when the Next.js application attempts to render a `next/image` component with a src URL from `images.unsplash.com`. The `remotePatterns` configuration includes an entry for this hostname, but Next.js is not recognizing it as valid, causing runtime errors.

**Formal Specification:**

```
FUNCTION isBugCondition(input)
  INPUT: input of type ImageRequest
  OUTPUT: boolean

  RETURN input.src.hostname == "images.unsplash.com"
         AND input.component == "next/image"
         AND NOT isHostnameConfigured("images.unsplash.com")
END FUNCTION
```

### Examples

- **Example 1**: Mercedes-Benz fallback image at `https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=800&h=600&fit=crop` fails to load with error "Invalid src prop... Hostname 'images.unsplash.com' is not configured"
- **Example 2**: Luxury vehicle type fallback at `https://images.unsplash.com/photo-1563720360172-67b8f3dce741?w=800&h=600&fit=crop` throws configuration error
- **Example 3**: Default vehicle fallback at `https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=800&h=600&fit=crop` fails to render
- **Edge Case**: Supabase images at `https://*.supabase.co` continue to work correctly (not affected by this bug)

## Expected Behavior

### Preservation Requirements

**Unchanged Behaviors:**

- Supabase storage images (`**.supabase.co`) must continue to load correctly
- Image optimization settings (formats, deviceSizes, imageSizes, minimumCacheTTL) must remain unchanged
- Security headers and CSP policies for images must continue to be enforced
- SVG handling with `dangerouslyAllowSVG` must continue to work with proper security policies
- Compression and caching headers must remain unchanged

**Scope:**
All image loading that does NOT involve `images.unsplash.com` should be completely unaffected by this fix. This includes:

- Supabase storage images
- Local images from the public directory
- SVG images
- Images from any other configured domains

## Hypothesized Root Cause

Based on the bug description and Next.js documentation, the most likely issues are:

1. **Unnecessary pathname Field**: The `pathname: "/**"` field in the remotePatterns configuration may be causing Next.js to apply overly strict matching that fails for Unsplash URLs with query parameters

2. **Configuration Format Issue**: Next.js 14+ may have changed how remotePatterns are validated, and the current configuration format may not match the expected schema

3. **Hostname Pattern Mismatch**: The literal hostname `"images.unsplash.com"` without proper wildcard configuration may not be matching the actual requests

4. **Build vs Runtime Configuration**: The configuration may not be properly loaded at runtime, causing Next.js to reject the hostname even though it appears in the config file

## Correctness Properties

Property 1: Bug Condition - Unsplash Images Load Successfully

_For any_ image request where the src hostname is `images.unsplash.com` and the component is `next/image`, the fixed configuration SHALL allow the image to load successfully with proper optimization, without throwing hostname configuration errors.

**Validates: Requirements 2.1, 2.2, 2.3**

Property 2: Preservation - Non-Unsplash Image Behavior

_For any_ image request where the src hostname is NOT `images.unsplash.com` (including Supabase images, local images, and SVGs), the fixed configuration SHALL produce exactly the same behavior as the original configuration, preserving all existing image loading functionality.

**Validates: Requirements 3.1, 3.2, 3.3, 3.4**

## Fix Implementation

### Changes Required

Assuming our root cause analysis is correct:

**File**: `next.config.ts`

**Section**: `images.remotePatterns` array

**Specific Changes**:

1. **Remove pathname Field**: Remove the `pathname: "/**"` field from the Unsplash remotePatterns entry, as it may be causing overly strict matching that fails with query parameters

2. **Simplify Configuration**: Use the minimal required fields (protocol and hostname) for the Unsplash entry to match the working Supabase pattern

3. **Verify Hostname Format**: Ensure the hostname is exactly `"images.unsplash.com"` without wildcards (wildcards are only needed for subdomains like `**.supabase.co`)

4. **Maintain Existing Patterns**: Keep all other remotePatterns entries unchanged, especially the Supabase configuration

**Before:**

```typescript
remotePatterns: [
  {
    protocol: "https",
    hostname: "**.supabase.co",
  },
  {
    protocol: "https",
    hostname: "images.unsplash.com",
    pathname: "/**",
  },
],
```

**After:**

```typescript
remotePatterns: [
  {
    protocol: "https",
    hostname: "**.supabase.co",
  },
  {
    protocol: "https",
    hostname: "images.unsplash.com",
  },
],
```

## Testing Strategy

### Validation Approach

The testing strategy follows a two-phase approach: first, surface counterexamples that demonstrate the bug on unfixed code, then verify the fix works correctly and preserves existing behavior.

### Exploratory Bug Condition Checking

**Goal**: Surface counterexamples that demonstrate the bug BEFORE implementing the fix. Confirm or refute the root cause analysis. If we refute, we will need to re-hypothesize.

**Test Plan**: Create test pages or components that attempt to render `next/image` components with Unsplash URLs. Run the application with the UNFIXED configuration to observe the exact error messages and failure patterns.

**Test Cases**:

1. **Mercedes-Benz Fallback Test**: Render a vehicle card with no uploaded image, forcing the Mercedes-Benz Unsplash fallback (will fail on unfixed code with hostname error)
2. **Multiple Fallback Types Test**: Render vehicles of different types (luxury, sedan, SUV) to test multiple Unsplash URLs (will fail on unfixed code)
3. **Query Parameter Test**: Verify that Unsplash URLs with query parameters (`?w=800&h=600&fit=crop`) fail on unfixed code
4. **Direct Image Component Test**: Create a simple test page with `<Image src="https://images.unsplash.com/..." />` to isolate the configuration issue

**Expected Counterexamples**:

- Runtime error: "Invalid src prop... Hostname 'images.unsplash.com' is not configured under images in your next.config.js"
- Possible causes: pathname field causing strict matching failure, configuration format mismatch, hostname pattern issue

### Fix Checking

**Goal**: Verify that for all inputs where the bug condition holds, the fixed function produces the expected behavior.

**Pseudocode:**

```
FOR ALL imageRequest WHERE isBugCondition(imageRequest) DO
  result := renderImage_fixed(imageRequest)
  ASSERT imageLoadsSuccessfully(result)
  ASSERT noHostnameError(result)
END FOR
```

**Test Plan**: After applying the fix, render the same test cases and verify that:

- Images load without errors
- Next.js optimization is applied (AVIF/WebP formats)
- Images are cached correctly
- No console errors appear

### Preservation Checking

**Goal**: Verify that for all inputs where the bug condition does NOT hold, the fixed function produces the same result as the original function.

**Pseudocode:**

```
FOR ALL imageRequest WHERE NOT isBugCondition(imageRequest) DO
  ASSERT renderImage_original(imageRequest) = renderImage_fixed(imageRequest)
END FOR
```

**Testing Approach**: Property-based testing is recommended for preservation checking because:

- It generates many test cases automatically across the input domain
- It catches edge cases that manual unit tests might miss
- It provides strong guarantees that behavior is unchanged for all non-buggy inputs

**Test Plan**: Observe behavior on UNFIXED code first for Supabase images and other image types, then write property-based tests capturing that behavior.

**Test Cases**:

1. **Supabase Image Preservation**: Verify that vehicle images uploaded to Supabase storage continue to load correctly after the fix
2. **Local Image Preservation**: Verify that images from the public directory continue to work
3. **SVG Preservation**: Verify that SVG images with `dangerouslyAllowSVG` continue to render with proper security policies
4. **Optimization Preservation**: Verify that image formats (AVIF, WebP), device sizes, and caching behavior remain unchanged

### Unit Tests

- Test that Unsplash images render without errors in vehicle cards
- Test that fallback image selection logic in `getVehicleImageUrl` works correctly
- Test that images with query parameters load successfully
- Test edge cases: missing images, invalid URLs, network errors

### Property-Based Tests

- Generate random vehicle objects and verify that fallback images load correctly
- Generate random image URLs from different domains and verify correct loading behavior
- Test that optimization settings are applied consistently across all image sources
- Verify that security headers are enforced for all image types

### Integration Tests

- Test full vehicle listing page with multiple vehicles using Unsplash fallbacks
- Test vehicle detail page with gallery using Unsplash images
- Test switching between vehicles with different image sources (Supabase vs Unsplash)
- Test that image loading performance meets requirements (lazy loading, optimization)
