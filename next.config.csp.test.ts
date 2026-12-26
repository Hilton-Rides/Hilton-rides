import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, servesHttpsInProduction } from "./next.config";

describe("servesHttpsInProduction", () => {
  it("is true only for a production build with an https site URL", () => {
    expect(servesHttpsInProduction({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "https://hilton-rides.com" })).toBe(true);
    // `next start` locally runs in production mode against http://localhost.
    expect(servesHttpsInProduction({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "http://localhost:3000" })).toBe(false);
    expect(servesHttpsInProduction({ NODE_ENV: "production" })).toBe(false);
    expect(servesHttpsInProduction({ NODE_ENV: "production", NEXT_PUBLIC_SITE_URL: "not a url" })).toBe(false);
    expect(servesHttpsInProduction({ NODE_ENV: "development", NEXT_PUBLIC_SITE_URL: "https://hilton-rides.com" })).toBe(false);
  });
});

describe("contentSecurityPolicy", () => {
  const directives = (csp: string) => csp.split("; ");

  it("adds upgrade-insecure-requests only when serving HTTPS in production", () => {
    expect(directives(contentSecurityPolicy(true))).toContain("upgrade-insecure-requests");
    expect(directives(contentSecurityPolicy(false))).not.toContain("upgrade-insecure-requests");
  });

  it("keeps every other directive identical in both modes", () => {
    const withUpgrade = directives(contentSecurityPolicy(true)).filter((d) => d !== "upgrade-insecure-requests");
    expect(directives(contentSecurityPolicy(false))).toEqual(withUpgrade);
    expect(withUpgrade).toEqual([
      "default-src 'self'",
      "script-src 'self' 'unsafe-eval' 'unsafe-inline' https://maps.googleapis.com https://www.googletagmanager.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "img-src 'self' data: https: blob:",
      "font-src 'self' data: https://fonts.gstatic.com",
      "connect-src 'self' https://*.supabase.co https://maps.googleapis.com wss://*.supabase.co",
      "frame-src 'self' https://www.google.com https://checkout.paystack.com https://checkout.flutterwave.com",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ]);
  });

  it("allows direct browser loads from upload.wikimedia.org through img-src https:", () => {
    const img = directives(contentSecurityPolicy(true)).find((d) => d.startsWith("img-src"));
    expect(img?.split(" ")).toContain("https:");
  });
});
