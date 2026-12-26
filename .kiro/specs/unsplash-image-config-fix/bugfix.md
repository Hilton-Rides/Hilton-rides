# Bugfix Requirements Document

## Introduction

The Next.js application is failing to load images from `images.unsplash.com` with a runtime error indicating that the hostname is not configured in `next.config.ts`. Despite the hostname appearing to be configured in the `remotePatterns` array, Next.js is not recognizing the configuration, causing all Unsplash images (used as fallback images for vehicles) to fail to load. This impacts the user experience across vehicle listings, detail pages, and any component that relies on vehicle image fallbacks.

## Bug Analysis

### Current Behavior (Defect)

1.1 WHEN the application attempts to render a `next/image` component with src from `https://images.unsplash.com/*` THEN the system throws a runtime error "Invalid src prop... Hostname 'images.unsplash.com' is not configured under images in your next.config.js"

1.2 WHEN vehicle fallback images are displayed (e.g., Mercedes-Benz image at `https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=800&h=600&fit=crop`) THEN the system fails to load the image and displays an error instead of the vehicle image

1.3 WHEN the `remotePatterns` configuration includes `hostname: "images.unsplash.com"` with `pathname: "/**"` THEN the system does not recognize this configuration as valid

### Expected Behavior (Correct)

2.1 WHEN the application attempts to render a `next/image` component with src from `https://images.unsplash.com/*` THEN the system SHALL successfully load and display the image without errors

2.2 WHEN vehicle fallback images are displayed from Unsplash URLs THEN the system SHALL render the images correctly with proper optimization and caching

2.3 WHEN the hostname configuration for `images.unsplash.com` is properly set in `next.config.ts` THEN the system SHALL recognize and allow images from this domain

### Unchanged Behavior (Regression Prevention)

3.1 WHEN images are loaded from Supabase storage (`**.supabase.co`) THEN the system SHALL CONTINUE TO load and display these images correctly

3.2 WHEN image optimization settings (formats, deviceSizes, imageSizes, caching) are applied THEN the system SHALL CONTINUE TO apply these settings to all configured remote images

3.3 WHEN security headers and CSP policies are applied to images THEN the system SHALL CONTINUE TO enforce these security measures

3.4 WHEN SVG images are loaded with `dangerouslyAllowSVG` enabled THEN the system SHALL CONTINUE TO allow SVG rendering with proper security policies
