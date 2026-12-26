import { describe, expect, it } from "vitest";
import { NAVBAR_OPAQUE_THRESHOLD, navbarIsOpaque } from "./scroll-state";

describe("navbarIsOpaque", () => {
  it("is transparent at the top of the page", () => {
    expect(navbarIsOpaque(0)).toBe(false);
  });

  it("is transparent at exactly 24 px and opaque above it", () => {
    expect(NAVBAR_OPAQUE_THRESHOLD).toBe(24);
    expect(navbarIsOpaque(24)).toBe(false);
    expect(navbarIsOpaque(24.01)).toBe(true);
    expect(navbarIsOpaque(25)).toBe(true);
    expect(navbarIsOpaque(5000)).toBe(true);
  });

  it("honours a custom threshold", () => {
    expect(navbarIsOpaque(50, 100)).toBe(false);
    expect(navbarIsOpaque(101, 100)).toBe(true);
  });

  it("treats negative and non-finite scroll values as 0", () => {
    expect(navbarIsOpaque(-10)).toBe(false);
    expect(navbarIsOpaque(NaN)).toBe(false);
    expect(navbarIsOpaque(Infinity)).toBe(false);
    expect(navbarIsOpaque(-Infinity)).toBe(false);
  });

  it("falls back to the default for an invalid threshold", () => {
    expect(navbarIsOpaque(30, NaN)).toBe(true);
    expect(navbarIsOpaque(20, -5)).toBe(false);
  });
});
