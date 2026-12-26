import { describe, expect, it } from "vitest";
import { STATIC_SITEMAP_ROUTES, buildSitemap, type SitemapVehicle } from "./sitemap";

const BASE = "https://hilton-rides.test";

const v = (over: Partial<SitemapVehicle> & { id: string }): SitemapVehicle => ({
  slug: `slug-${over.id}`,
  status: "available",
  updatedAt: "2025-01-10T00:00:00.000Z",
  createdAt: "2024-12-01T00:00:00.000Z",
  ...over,
});

const urls = (entries: ReturnType<typeof buildSitemap>) => entries.map((e) => e.url);

describe("buildSitemap", () => {
  it("includes the homepage, fleet, About, Services and the other public routes", () => {
    const out = urls(buildSitemap([], BASE));
    expect(out).toEqual(expect.arrayContaining([BASE, `${BASE}/vehicles`, `${BASE}/about`, `${BASE}/services`]));
    expect(out).toHaveLength(STATIC_SITEMAP_ROUTES.length);
    expect(new Set(out).size).toBe(out.length);
  });

  it("includes every non-inactive vehicle at /fleet/{slug} and excludes inactive ones", () => {
    const vehicles = [
      v({ id: "1", status: "available" }),
      v({ id: "2", status: "reserved" }),
      v({ id: "3", status: "rented" }),
      v({ id: "4", status: "maintenance" }),
      v({ id: "5", status: "inactive" }),
    ];
    const out = urls(buildSitemap(vehicles, BASE));
    for (const id of ["1", "2", "3", "4"]) expect(out).toContain(`${BASE}/fleet/slug-${id}`);
    expect(out).not.toContain(`${BASE}/fleet/slug-5`);
    expect(out).toHaveLength(STATIC_SITEMAP_ROUTES.length + 4);
  });

  it("uses /vehicles/{id} for a vehicle without a slug", () => {
    const out = urls(buildSitemap([v({ id: "abc", slug: null })], BASE));
    expect(out).toContain(`${BASE}/vehicles/abc`);
  });

  it("takes lastModified from the vehicle data", () => {
    const entries = buildSitemap(
      [
        v({ id: "1", updatedAt: "2025-02-01T00:00:00.000Z" }),
        v({ id: "2", updatedAt: null, createdAt: "2025-03-05T00:00:00.000Z" }),
        v({ id: "3", updatedAt: null, createdAt: null }),
        v({ id: "4", status: "inactive", updatedAt: "2030-01-01T00:00:00.000Z" }),
      ],
      BASE,
    );
    const byUrl = new Map(entries.map((e) => [e.url, e]));
    expect(byUrl.get(`${BASE}/fleet/slug-1`)?.lastModified).toEqual(new Date("2025-02-01T00:00:00.000Z"));
    expect(byUrl.get(`${BASE}/fleet/slug-2`)?.lastModified).toEqual(new Date("2025-03-05T00:00:00.000Z"));
    expect(byUrl.get(`${BASE}/fleet/slug-3`)).not.toHaveProperty("lastModified");
    // Homepage and fleet follow the newest public vehicle change; inactive rows are ignored.
    expect(byUrl.get(BASE)?.lastModified).toEqual(new Date("2025-03-05T00:00:00.000Z"));
    expect(byUrl.get(`${BASE}/vehicles`)?.lastModified).toEqual(new Date("2025-03-05T00:00:00.000Z"));
    expect(byUrl.get(`${BASE}/about`)).not.toHaveProperty("lastModified");
  });

  it("lists a vehicle URL once even if rows repeat", () => {
    const out = urls(buildSitemap([v({ id: "1" }), v({ id: "1" })], BASE));
    expect(out.filter((u) => u === `${BASE}/fleet/slug-1`)).toHaveLength(1);
  });
});
