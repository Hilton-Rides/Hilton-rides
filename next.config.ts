import type { NextConfig } from "next";

/**
 * Next.js Configuration
 *
 * Requirements: 24.8, 24.10, 26.7
 * - Optimizes fonts using next/font (configured in layout.tsx)
 * - Implements proper cache headers for static assets
 * - Compresses static assets
 * - Adds security headers (CSP, X-Frame-Options, X-Content-Type-Options)
 */

/**
 * True when this build serves the site over HTTPS in production: NODE_ENV is
 * production AND NEXT_PUBLIC_SITE_URL is an https URL. `next start` also runs
 * in production mode, so NODE_ENV alone would send `upgrade-insecure-requests`
 * to http://localhost, and the browser would then follow redirects to
 * https://localhost. Headers are computed when the config loads (build/start).
 */
export function servesHttpsInProduction(
  env: Record<string, string | undefined> = process.env,
): boolean {
  if (env.NODE_ENV !== "production") return false;
  try {
    return new URL(env.NEXT_PUBLIC_SITE_URL ?? "").protocol === "https:";
  } catch {
    return false;
  }
}

/** Content-Security-Policy value; `upgrade-insecure-requests` only for HTTPS production. */
export function contentSecurityPolicy(httpsProduction: boolean = servesHttpsInProduction()): string {
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://maps.googleapis.com https://www.googletagmanager.com",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    // https: covers direct browser loads of Wikimedia thumbnails (upload.wikimedia.org).
    "img-src 'self' data: https: blob:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self' https://*.supabase.co https://maps.googleapis.com wss://*.supabase.co",
    "frame-src 'self' https://www.google.com https://checkout.paystack.com https://checkout.flutterwave.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(httpsProduction ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}

const nextConfig: NextConfig = {
  // Image optimization
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60 * 60 * 24 * 365, // 1 year
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
      },
      {
        protocol: "https",
        hostname: "upload.wikimedia.org",
      },
    ],
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },

  // Compression
  compress: true,

  // Headers for caching and security
  async headers() {
    return [
      {
        source: "/:all*(svg|jpg|jpeg|png|gif|ico|webp|avif)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/_next/static/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/fonts/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        // Security headers for all routes (Requirement: 26.7)
        source: "/:path*",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(self)",
          },
          {
            key: "Content-Security-Policy",
            value: contentSecurityPolicy(),
          },
        ],
      },
    ];
  },

  // Experimental features for better performance
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "@radix-ui/react-dialog",
      "@radix-ui/react-tabs",
      "framer-motion",
    ],
  },

  // Production optimizations
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
