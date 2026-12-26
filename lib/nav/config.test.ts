import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  BOOK_NOW_HREF,
  NAV_ITEMS,
  getNavItems,
  isActivePath,
  isNavItemActive,
  type NavMenuItem,
} from "./config";
import { SELF_DRIVE_SERVICE_ID, SERVICES } from "./services";

const APP_DIR = path.resolve(__dirname, "../../app");

/** URL paths of every `page.tsx` under app/, with route groups removed. */
function collectRoutes(dir: string, segments: string[] = [], out = new Set<string>()) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      const isGroup = /^\(.+\)$/.test(entry.name);
      collectRoutes(
        path.join(dir, entry.name),
        isGroup ? segments : [...segments, entry.name],
        out,
      );
    } else if (entry.name === "page.tsx") {
      out.add("/" + segments.join("/"));
    }
  }
  return out;
}

const ROUTES = collectRoutes(APP_DIR);

function allHrefs(items: typeof NAV_ITEMS): string[] {
  return items.flatMap((item) =>
    item.type === "link"
      ? [item.href]
      : [item.href, ...item.entries.map((e) => e.href)],
  );
}

function menu(items: typeof NAV_ITEMS, id: string): NavMenuItem {
  const found = items.find((i) => i.id === id);
  if (!found || found.type !== "menu") throw new Error(`no menu ${id}`);
  return found;
}

describe("NAV_ITEMS routes", () => {
  it("links the spec's top-level items in order", () => {
    expect(NAV_ITEMS.map((i) => i.label)).toEqual([
      "Fleet",
      "Services",
      "About",
      "Contact",
    ]);
  });

  it("resolves every href path to an existing page under app/", () => {
    const hrefs = [...allHrefs(NAV_ITEMS), BOOK_NOW_HREF];
    const missing = hrefs.filter((href) => {
      const pathPart = href.split(/[?#]/)[0] || "/";
      return !ROUTES.has(pathPart);
    });
    expect(missing).toEqual([]);
  });

  it("uses unique entry ids within each menu", () => {
    for (const item of NAV_ITEMS) {
      if (item.type !== "menu") continue;
      const ids = item.entries.map((e) => e.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe("Services menu", () => {
  it("lists All services first, then exactly the SERVICES ids with matching copy", () => {
    const { entries } = menu(NAV_ITEMS, "services");
    expect(entries[0]).toMatchObject({ label: "All services", href: "/services" });
    const serviceEntries = entries.slice(1);
    expect(serviceEntries.map((e) => e.id)).toEqual(SERVICES.map((s) => s.id));
    serviceEntries.forEach((entry, i) => {
      expect(entry.href).toBe(`/services#${SERVICES[i].id}`);
      expect(entry.label).toBe(SERVICES[i].label);
      expect(entry.description).toBe(SERVICES[i].description);
      expect(entry.icon).toBeTruthy();
    });
  });

  it("targets anchors that the Services page renders from the same catalogue", () => {
    const source = readFileSync(
      path.join(APP_DIR, "(customer)/services/page.tsx"),
      "utf8",
    );
    expect(source).toContain("id={service.id}");
    expect(source).toContain("visibleServices");
  });
});

describe("getNavItems", () => {
  it("keeps self-drive when enabled", () => {
    const ids = menu(getNavItems({ selfDriveEnabled: true }), "services").entries.map(
      (e) => e.id,
    );
    expect(ids).toContain(SELF_DRIVE_SERVICE_ID);
  });

  it("removes only the self-drive entry when disabled, without mutating NAV_ITEMS", () => {
    const items = getNavItems({ selfDriveEnabled: false });
    const entries = menu(items, "services").entries;
    expect(entries.map((e) => e.id)).not.toContain(SELF_DRIVE_SERVICE_ID);
    expect(entries.some((e) => e.href.endsWith(`#${SELF_DRIVE_SERVICE_ID}`))).toBe(false);
    expect(entries).toHaveLength(menu(NAV_ITEMS, "services").entries.length - 1);
    expect(menu(items, "fleet").entries).toEqual(menu(NAV_ITEMS, "fleet").entries);
    expect(menu(NAV_ITEMS, "services").entries.map((e) => e.id)).toContain(
      SELF_DRIVE_SERVICE_ID,
    );
  });
});

describe("isActivePath", () => {
  it("matches '/' only exactly", () => {
    expect(isActivePath("/", "/")).toBe(true);
    expect(isActivePath("/vehicles", "/")).toBe(false);
  });

  it("matches exact and nested paths on segment boundaries", () => {
    expect(isActivePath("/vehicles", "/vehicles")).toBe(true);
    expect(isActivePath("/vehicles/abc", "/vehicles")).toBe(true);
    expect(isActivePath("/vehiclesfoo", "/vehicles")).toBe(false);
    expect(isActivePath("/vehicle", "/vehicles")).toBe(false);
  });

  it("ignores query strings, hashes and trailing slashes", () => {
    expect(isActivePath("/vehicles?category=suvs", "/vehicles")).toBe(true);
    expect(isActivePath("/services", "/services#chauffeur-services")).toBe(true);
    expect(isActivePath("/vehicles/", "/vehicles?type=sedan")).toBe(true);
  });

  it("marks the Fleet menu active on vehicle detail routes", () => {
    const fleet = menu(NAV_ITEMS, "fleet");
    expect(isNavItemActive("/fleet/mercedes-s-class", fleet)).toBe(true);
    expect(isNavItemActive("/vehicles/compare", fleet)).toBe(true);
    expect(isNavItemActive("/about", fleet)).toBe(false);
  });
});
