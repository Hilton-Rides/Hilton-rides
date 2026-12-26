import { describe, expect, it } from "vitest";
import {
  SELF_DRIVE_SERVICE_ID,
  SERVICES,
  visibleServices,
} from "./services";

describe("services catalogue", () => {
  it("has unique, lowercase kebab-case ids", () => {
    const ids = SERVICES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  });

  it("links every call to action to an existing route", () => {
    for (const s of SERVICES) expect(["/vehicles", "/contact"]).toContain(s.ctaHref);
  });

  it("shows self-drive when enabled", () => {
    const ids = visibleServices(true).map((s) => s.id);
    expect(ids).toContain(SELF_DRIVE_SERVICE_ID);
    expect(ids).toHaveLength(SERVICES.length);
  });

  it("hides only self-drive when disabled and leaves SERVICES unfiltered", () => {
    const ids = visibleServices(false).map((s) => s.id);
    expect(ids).not.toContain(SELF_DRIVE_SERVICE_ID);
    expect(ids).toHaveLength(SERVICES.length - 1);
    expect(SERVICES.map((s) => s.id)).toContain(SELF_DRIVE_SERVICE_ID);
  });
});

describe("marketing page modules", () => {
  it("default-export a function and a unique title and description", async () => {
    const services = await import("@/app/(customer)/services/page");
    const about = await import("@/app/(customer)/about/page");
    expect(typeof services.default).toBe("function");
    expect(typeof about.default).toBe("function");
    expect(services.metadata.title).toBeTruthy();
    expect(about.metadata.title).toBeTruthy();
    expect(services.metadata.title).not.toEqual(about.metadata.title);
    expect(services.metadata.description).not.toEqual(about.metadata.description);
    // The first import transforms the icon library, which is slow when cold.
  }, 60_000);
});
