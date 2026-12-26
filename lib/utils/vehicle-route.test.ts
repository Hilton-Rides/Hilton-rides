import { describe, it, expect } from "vitest";
import {
  decideSlugRoute,
  extractFleetSlug,
  goneHtml,
  isUuid,
} from "./vehicle-route";

describe("decideSlugRoute", () => {
  it("renders an active vehicle at its current slug", () => {
    expect(
      decideSlugRoute({ currentMatch: { status: "available" }, historical: null }),
    ).toEqual({ status: "found" });
  });

  it("returns 410 for an inactive vehicle at its current slug", () => {
    expect(
      decideSlugRoute({ currentMatch: { status: "inactive" }, historical: null }),
    ).toEqual({ status: "gone" });
  });

  it("redirects a historical slug to the current slug (308)", () => {
    expect(
      decideSlugRoute({
        currentMatch: null,
        historical: { status: "available", currentSlug: "new-slug", slugIsCurrent: false },
      }),
    ).toEqual({ status: "redirect", redirectSlug: "new-slug" });
  });

  it("returns 410 for a historical slug of an inactive vehicle", () => {
    expect(
      decideSlugRoute({
        currentMatch: null,
        historical: { status: "inactive", currentSlug: "new-slug", slugIsCurrent: false },
      }),
    ).toEqual({ status: "gone" });
  });

  it("returns 404 for a slug that never existed", () => {
    expect(decideSlugRoute({ currentMatch: null, historical: null })).toEqual({
      status: "notFound",
    });
  });

  it("returns 404 for a stale slug row with no current slug to redirect to", () => {
    expect(
      decideSlugRoute({
        currentMatch: null,
        historical: { status: "available", currentSlug: null, slugIsCurrent: false },
      }),
    ).toEqual({ status: "notFound" });
  });

  it("treats maintenance and rented vehicles as publicly viewable", () => {
    for (const status of ["maintenance", "rented", "reserved"] as const) {
      expect(
        decideSlugRoute({ currentMatch: { status }, historical: null }).status,
      ).toBe("found");
    }
  });
});

describe("extractFleetSlug", () => {
  it("extracts a single-segment slug", () => {
    expect(extractFleetSlug("/fleet/mercedes-benz-s-class")).toBe("mercedes-benz-s-class");
    expect(extractFleetSlug("/fleet/mercedes-benz-s-class/")).toBe("mercedes-benz-s-class");
  });

  it("ignores other paths", () => {
    expect(extractFleetSlug("/fleet")).toBeNull();
    expect(extractFleetSlug("/fleet/a/b")).toBeNull();
    expect(extractFleetSlug("/vehicles/abc")).toBeNull();
  });
});

describe("isUuid", () => {
  it("accepts UUIDs and rejects other strings", () => {
    expect(isUuid("123e4567-e89b-12d3-a456-426614174000")).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
  });
});

describe("410 response body", () => {
  it("is a friendly noindex page linking back to the fleet", async () => {
    const { NextResponse } = await import("next/server");
    const res = new NextResponse(goneHtml(), { status: 410 });
    expect(res.status).toBe(410);
    const body = await res.text();
    expect(body).toContain("no longer available");
    expect(body).toContain('href="/vehicles"');
    expect(body).toContain("noindex");
  });
});
