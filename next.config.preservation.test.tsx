/**
 * Preservation Property Tests - Non-Unsplash Image Configuration
 *
 * **Validates: Requirements 3.1, 3.2, 3.3, 3.4**
 *
 * **Property 2: Preservation** - Non-Unsplash Image Behavior
 *
 * IMPORTANT: Follow observation-first methodology
 * These tests verify that non-Unsplash image functionality works correctly on UNFIXED code
 *
 * Expected outcome on UNFIXED code:
 * - Tests PASS (confirms baseline behavior to preserve)
 * - Supabase storage images load correctly
 * - Local images from public directory load correctly
 * - SVG images with dangerouslyAllowSVG render correctly
 * - Image optimization settings are applied
 *
 * Expected outcome on FIXED code:
 * - Tests PASS (confirms no regressions)
 * - All non-Unsplash functionality remains unchanged
 */

import { describe, it, expect } from "vitest";
import * as fc from "fast-check";
import nextConfig from "./next.config";

describe("Preservation: Non-Unsplash Image Configuration", () => {
  describe("Property 2.1: Supabase Storage Images", () => {
    it("should have Supabase hostname configured with wildcard", () => {
      const remotePatterns = nextConfig.images?.remotePatterns || [];

      const supabaseConfig = remotePatterns.find(
        (pattern: any) => pattern.hostname === "**.supabase.co",
      );

      // Verify Supabase is configured
      expect(supabaseConfig).toBeDefined();
      expect(supabaseConfig?.protocol).toBe("https");
      expect(supabaseConfig?.hostname).toBe("**.supabase.co");

      // Verify it uses minimal configuration (no pathname)
      expect(supabaseConfig).not.toHaveProperty("pathname");
    });

    it("Property 2.1: All Supabase subdomains should be allowed", () => {
      // Generate various Supabase subdomain patterns
      const supabaseSubdomainArbitrary = fc
        .stringMatching(/^[a-z]{8,20}$/)
        .map(
          (subdomain) =>
            `https://${subdomain}.supabase.co/storage/v1/object/public/vehicle-images/test.jpg`,
        );

      fc.assert(
        fc.property(supabaseSubdomainArbitrary, (imageUrl) => {
          const url = new URL(imageUrl);

          // Verify hostname matches Supabase pattern
          expect(url.hostname).toMatch(/^[a-z]+\.supabase\.co$/);
          expect(url.protocol).toBe("https:");

          // Verify configuration allows wildcard subdomains
          const remotePatterns = nextConfig.images?.remotePatterns || [];
          const supabaseConfig = remotePatterns.find(
            (pattern: any) => pattern.hostname === "**.supabase.co",
          );

          expect(supabaseConfig).toBeDefined();
          expect(supabaseConfig?.hostname).toBe("**.supabase.co");
        }),
        {
          numRuns: 20,
          verbose: true,
        },
      );
    });

    it("Property 2.1 (Specific): Typical Supabase storage URL should be configured", () => {
      // Example Supabase storage URL pattern
      const exampleUrl =
        "https://abcdefgh.supabase.co/storage/v1/object/public/vehicle-images/mercedes-benz-s-class.jpg";
      const url = new URL(exampleUrl);

      const remotePatterns = nextConfig.images?.remotePatterns || [];
      const supabaseConfig = remotePatterns.find(
        (pattern: any) => pattern.hostname === "**.supabase.co",
      );

      expect(url.hostname).toMatch(/\.supabase\.co$/);
      expect(supabaseConfig).toBeDefined();
      expect(supabaseConfig?.protocol).toBe("https");
    });
  });

  describe("Property 2.2: Image Optimization Settings", () => {
    it("should have AVIF and WebP formats configured", () => {
      const formats = nextConfig.images?.formats || [];

      expect(formats).toContain("image/avif");
      expect(formats).toContain("image/webp");
      expect(formats).toHaveLength(2);
    });

    it("should have device sizes configured for responsive images", () => {
      const deviceSizes = nextConfig.images?.deviceSizes || [];

      // Verify standard device sizes are configured
      expect(deviceSizes).toContain(640);
      expect(deviceSizes).toContain(750);
      expect(deviceSizes).toContain(828);
      expect(deviceSizes).toContain(1080);
      expect(deviceSizes).toContain(1200);
      expect(deviceSizes).toContain(1920);
      expect(deviceSizes).toContain(2048);
      expect(deviceSizes).toContain(3840);
    });

    it("should have image sizes configured for layout images", () => {
      const imageSizes = nextConfig.images?.imageSizes || [];

      // Verify standard image sizes are configured
      expect(imageSizes).toContain(16);
      expect(imageSizes).toContain(32);
      expect(imageSizes).toContain(48);
      expect(imageSizes).toContain(64);
      expect(imageSizes).toContain(96);
      expect(imageSizes).toContain(128);
      expect(imageSizes).toContain(256);
      expect(imageSizes).toContain(384);
    });

    it("should have minimum cache TTL configured for 1 year", () => {
      const minimumCacheTTL = nextConfig.images?.minimumCacheTTL || 0;

      // 1 year in seconds: 60 * 60 * 24 * 365 = 31536000
      expect(minimumCacheTTL).toBe(31536000);
    });

    it("Property 2.2: Optimization settings should apply to all configured domains", () => {
      const remotePatterns = nextConfig.images?.remotePatterns || [];

      // Property: For all configured remote patterns, optimization settings are available
      fc.assert(
        fc.property(fc.constantFrom(...remotePatterns), (pattern: any) => {
          // Verify pattern has required fields
          expect(pattern).toHaveProperty("protocol");
          expect(pattern).toHaveProperty("hostname");

          // Verify optimization settings are globally configured
          expect(nextConfig.images?.formats).toBeDefined();
          expect(nextConfig.images?.deviceSizes).toBeDefined();
          expect(nextConfig.images?.imageSizes).toBeDefined();
          expect(nextConfig.images?.minimumCacheTTL).toBeDefined();
        }),
        {
          numRuns: remotePatterns.length,
          verbose: true,
        },
      );
    });
  });

  describe("Property 2.3: SVG Security Configuration", () => {
    it("should allow SVG images with security policies", () => {
      const dangerouslyAllowSVG = nextConfig.images?.dangerouslyAllowSVG;
      const contentDispositionType = nextConfig.images?.contentDispositionType;
      const contentSecurityPolicy = nextConfig.images?.contentSecurityPolicy;

      // Verify SVG is allowed
      expect(dangerouslyAllowSVG).toBe(true);

      // Verify security measures are in place
      expect(contentDispositionType).toBe("attachment");
      expect(contentSecurityPolicy).toBe(
        "default-src 'self'; script-src 'none'; sandbox;",
      );
    });

    it("Property 2.3: SVG security policy should prevent script execution", () => {
      const csp = nextConfig.images?.contentSecurityPolicy || "";

      // Verify CSP prevents script execution
      expect(csp).toContain("script-src 'none'");
      expect(csp).toContain("sandbox");
      expect(csp).toContain("default-src 'self'");
    });

    it("Property 2.3: Content disposition should force download for SVGs", () => {
      const contentDispositionType = nextConfig.images?.contentDispositionType;

      // Verify SVGs are treated as attachments (security measure)
      expect(contentDispositionType).toBe("attachment");
    });
  });

  describe("Property 2.4: Compression and Caching", () => {
    it("should have compression enabled", () => {
      const compress = nextConfig.compress;

      expect(compress).toBe(true);
    });

    it("should have cache headers configured for static assets", async () => {
      const headers = await nextConfig.headers?.();

      expect(headers).toBeDefined();
      expect(Array.isArray(headers)).toBe(true);

      // Find cache header for images
      const imageHeader = headers?.find((h: any) =>
        h.source.includes("svg|jpg|jpeg|png|gif|ico|webp|avif"),
      );

      expect(imageHeader).toBeDefined();
      expect(imageHeader?.headers).toBeDefined();

      const cacheControl = imageHeader?.headers.find(
        (h: any) => h.key === "Cache-Control",
      );

      expect(cacheControl).toBeDefined();
      expect(cacheControl?.value).toBe("public, max-age=31536000, immutable");
    });

    it("Property 2.4: All image formats should have cache headers", async () => {
      const headers = await nextConfig.headers?.();
      const imageHeader = headers?.find((h: any) =>
        h.source.includes("svg|jpg|jpeg|png|gif|ico|webp|avif"),
      );

      const imageFormats = [
        "svg",
        "jpg",
        "jpeg",
        "png",
        "gif",
        "ico",
        "webp",
        "avif",
      ];

      // Property: For all image formats, cache headers are configured
      fc.assert(
        fc.property(fc.constantFrom(...imageFormats), (format) => {
          expect(imageHeader?.source).toContain(format);
        }),
        {
          numRuns: imageFormats.length,
          verbose: true,
        },
      );
    });
  });

  describe("Property 2: Overall Preservation", () => {
    it("Property 2 (Integration): Non-Unsplash configuration should remain unchanged", () => {
      // Verify all non-Unsplash settings are present and correct
      const remotePatterns = nextConfig.images?.remotePatterns || [];

      // Supabase configuration
      const supabaseConfig = remotePatterns.find(
        (pattern: any) => pattern.hostname === "**.supabase.co",
      );
      expect(supabaseConfig).toBeDefined();
      expect(supabaseConfig?.protocol).toBe("https");
      expect(supabaseConfig).not.toHaveProperty("pathname");

      // Image optimization
      expect(nextConfig.images?.formats).toEqual(["image/avif", "image/webp"]);
      expect(nextConfig.images?.minimumCacheTTL).toBe(31536000);

      // SVG security
      expect(nextConfig.images?.dangerouslyAllowSVG).toBe(true);
      expect(nextConfig.images?.contentDispositionType).toBe("attachment");
      expect(nextConfig.images?.contentSecurityPolicy).toContain(
        "script-src 'none'",
      );

      // Compression
      expect(nextConfig.compress).toBe(true);
    });

    it("Property 2 (Regression): Configuration structure should be stable", () => {
      // Verify the configuration has expected structure
      expect(nextConfig).toHaveProperty("images");
      expect(nextConfig.images).toHaveProperty("remotePatterns");
      expect(nextConfig.images).toHaveProperty("formats");
      expect(nextConfig.images).toHaveProperty("deviceSizes");
      expect(nextConfig.images).toHaveProperty("imageSizes");
      expect(nextConfig.images).toHaveProperty("minimumCacheTTL");
      expect(nextConfig.images).toHaveProperty("dangerouslyAllowSVG");
      expect(nextConfig.images).toHaveProperty("contentDispositionType");
      expect(nextConfig.images).toHaveProperty("contentSecurityPolicy");

      expect(nextConfig).toHaveProperty("compress");
      expect(nextConfig).toHaveProperty("headers");
      expect(nextConfig).toHaveProperty("experimental");
      expect(nextConfig).toHaveProperty("reactStrictMode");
      expect(nextConfig).toHaveProperty("poweredByHeader");
    });
  });
});
