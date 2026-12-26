/**
 * next.config image remote patterns (premium-redesign task 4.4).
 *
 * **Validates: Requirements 11.4**
 *
 * Vehicle images are served only from the project's Supabase Storage host and
 * from Wikimedia Commons. The earlier Unsplash fallback images were removed in
 * the redesign, so `images.unsplash.com` must no longer be an allowed host.
 */

import { describe, it, expect } from "vitest";
import nextConfig from "./next.config";

type RemotePattern = {
  protocol?: string;
  hostname: string;
  port?: string;
  pathname?: string;
};

function remotePatterns(): RemotePattern[] {
  return (nextConfig.images?.remotePatterns ?? []) as RemotePattern[];
}

/**
 * Minimal host matcher using Next.js remotePatterns hostname semantics:
 * `**.` matches any number of leading subdomains, `*.` exactly one.
 */
function hostMatches(pattern: string, host: string): boolean {
  if (pattern.startsWith("**.")) {
    const suffix = pattern.slice(2); // ".supabase.co"
    return host.endsWith(suffix) && host.length > suffix.length;
  }
  if (pattern.startsWith("*.")) {
    const suffix = pattern.slice(1);
    const head = host.slice(0, host.length - suffix.length);
    return host.endsWith(suffix) && head.length > 0 && !head.includes(".");
  }
  return pattern === host;
}

function isAllowed(url: string): boolean {
  const u = new URL(url);
  return remotePatterns().some(
    (p) =>
      (p.protocol === undefined || `${p.protocol}:` === u.protocol) &&
      hostMatches(p.hostname, u.hostname),
  );
}

describe("next.config images.remotePatterns", () => {
  it("allows exactly **.supabase.co and upload.wikimedia.org over https", () => {
    const patterns = remotePatterns();
    expect(patterns.map((p) => p.hostname).sort()).toEqual(
      ["**.supabase.co", "upload.wikimedia.org"].sort(),
    );
    for (const p of patterns) {
      expect(p.protocol).toBe("https");
    }
  });

  it("does not allow images.unsplash.com", () => {
    expect(
      remotePatterns().some((p) => p.hostname.includes("unsplash")),
    ).toBe(false);
    expect(
      isAllowed(
        "https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=800&h=600&fit=crop",
      ),
    ).toBe(false);
  });

  it("allows Supabase Storage and Wikimedia image URLs", () => {
    expect(
      isAllowed(
        "https://abcdefgh.supabase.co/storage/v1/object/public/vehicle-images/a.jpg",
      ),
    ).toBe(true);
    expect(
      isAllowed(
        "https://upload.wikimedia.org/wikipedia/commons/a/ab/Example.jpg",
      ),
    ).toBe(true);
    expect(isAllowed("http://upload.wikimedia.org/x.jpg")).toBe(false);
    expect(isAllowed("https://commons.wikimedia.org/x.jpg")).toBe(false);
  });
});
