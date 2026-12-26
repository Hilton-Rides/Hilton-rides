/**
 * Details booking form helpers (premium-redesign task 10.3).
 *
 * **Validates: Requirements 19.7, 19.8, 19.10**
 */
import { describe, expect, it } from "vitest";
import {
  bookingHref,
  bookingPrefillHref,
  isChauffeurOnly,
  lagosDateTimeLocal,
  offeredServiceType,
  parseBookingPrefill,
  parseLagosDateTimeLocal,
  serviceTypesForModes,
  validateBookingForm,
} from "./booking-form";

const NOW = new Date("2025-03-15T09:00:00Z"); // 10:00 in Lagos
const BOTH = ["self_drive", "chauffeur_driven"] as const;
const ID = "8b0f7c7e-3c1a-4a0e-9d3b-1f2e3d4c5b6a";

describe("lagosDateTimeLocal", () => {
  it("formats the instant as Lagos wall-clock time, rolling over midnight", () => {
    expect(lagosDateTimeLocal(NOW)).toBe("2025-03-15T10:00");
    expect(lagosDateTimeLocal(new Date("2025-03-15T23:30:00Z"))).toBe("2025-03-16T00:30");
  });
});

describe("parseLagosDateTimeLocal", () => {
  it("reads a Lagos value as an instant", () => {
    expect(parseLagosDateTimeLocal("2025-03-20T10:00")).toEqual({
      ymd: "2025-03-20",
      hm: "10:00",
      iso: "2025-03-20T09:00:00.000Z",
    });
  });

  it("rejects malformed and impossible values", () => {
    expect(parseLagosDateTimeLocal("2025-03-20 10:00")).toBeNull();
    expect(parseLagosDateTimeLocal("2025-02-30T10:00")).toBeNull();
    expect(parseLagosDateTimeLocal("2025-03-20T24:00")).toBeNull();
    expect(parseLagosDateTimeLocal(undefined)).toBeNull();
  });
});

describe("validateBookingForm", () => {
  const ok = { pickup: "2025-03-20T10:00", return: "2025-03-22T10:00", serviceMode: "chauffeur_driven" as const };

  it("accepts a future pickup with a later return and an allowed mode", () => {
    expect(validateBookingForm(ok, BOTH, NOW)).toEqual({});
  });

  it("requires both times", () => {
    expect(validateBookingForm({ ...ok, pickup: "", return: "" }, BOTH, NOW)).toEqual({
      pickup: "Choose a pickup date and time",
      return: "Choose a return date and time",
    });
  });

  it("rejects a pickup in the past and a return not after pickup", () => {
    expect(validateBookingForm({ ...ok, pickup: "2025-03-15T09:59" }, BOTH, NOW).pickup).toBe(
      "Pickup must be in the future",
    );
    expect(validateBookingForm({ ...ok, return: ok.pickup }, BOTH, NOW).return).toBe(
      "Return must be after pickup",
    );
  });

  it("rejects a mode the vehicle or policy does not allow", () => {
    expect(
      validateBookingForm({ ...ok, serviceMode: "self_drive" }, ["chauffeur_driven"], NOW).serviceMode,
    ).toBeDefined();
  });
});

describe("bookingHref / parseBookingPrefill", () => {
  it("round-trips the form values through the booking URL", () => {
    const values = { pickup: "2025-03-20T10:00", return: "2025-03-22T18:30", serviceMode: "self_drive" as const };
    const href = bookingHref("veh-1", values);
    expect(href).toBe("/booking/veh-1?pickup=2025-03-20T10%3A00&return=2025-03-22T18%3A30&service=self_drive");
    const params = Object.fromEntries(new URLSearchParams(href.split("?")[1]));
    expect(parseBookingPrefill(params, BOTH)).toEqual({
      window: { startYmd: "2025-03-20", pickupTime: "10:00", endYmd: "2025-03-22", returnTime: "18:30" },
      serviceType: "self_drive",
    });
  });

  it("drops a mode the vehicle does not allow and an inverted window", () => {
    expect(
      parseBookingPrefill(
        { pickup: "2025-03-22T10:00", return: "2025-03-20T10:00", service: "self_drive" },
        ["chauffeur_driven"],
      ),
    ).toBeNull();
    expect(parseBookingPrefill({ service: "chauffeur_driven" }, ["chauffeur_driven"])).toEqual({
      window: null,
      serviceType: "chauffeur_driven",
    });
  });

  it("returns null without usable params, keeping the flow unchanged", () => {
    expect(parseBookingPrefill({}, BOTH)).toBeNull();
    expect(parseBookingPrefill({ pickup: "soon", service: "airport_pickup" }, BOTH)).toBeNull();
  });
});

describe("step 1 service types for the allowed Service_Modes", () => {
  it("offers self_drive only when the mode is allowed", () => {
    expect(serviceTypesForModes(BOTH)).toContain("self_drive");
    expect(serviceTypesForModes(["chauffeur_driven"])).not.toContain("self_drive");
  });
  it("offers the chauffeur service types only when chauffeur-driven is allowed", () => {
    expect(serviceTypesForModes(["chauffeur_driven"])).toEqual(
      expect.arrayContaining(["chauffeur_driven", "airport_pickup", "hourly_chauffeur"]),
    );
    const selfOnly = serviceTypesForModes(["self_drive"]);
    expect(selfOnly).not.toContain("chauffeur_driven");
    expect(selfOnly).not.toContain("airport_pickup");
  });
  it("keeps the rental-duration types for every mode set", () => {
    for (const modes of [BOTH, ["self_drive"], ["chauffeur_driven"], []] as const) {
      expect(serviceTypesForModes(modes)).toEqual(
        expect.arrayContaining(["daily_rental", "weekly_rental", "monthly_rental", "corporate"]),
      );
    }
  });
  it("flags chauffeur-driven as the only mode", () => {
    expect(isChauffeurOnly(["chauffeur_driven"])).toBe(true);
    expect(isChauffeurOnly(BOTH)).toBe(false);
    expect(isChauffeurOnly(["self_drive"])).toBe(false);
    expect(isChauffeurOnly([])).toBe(false);
  });
  it("falls back to an offered type when the current one is not offered", () => {
    const options = serviceTypesForModes(["chauffeur_driven"]);
    expect(offeredServiceType("self_drive", options)).toBe("daily_rental");
    expect(offeredServiceType("airport_pickup", options)).toBe("airport_pickup");
    expect(offeredServiceType("self_drive", ["chauffeur_driven"])).toBe("chauffeur_driven");
  });
});

describe("bookingPrefillHref", () => {
  const query = (href: string) => {
    const url = new URL(href, "http://localhost");
    return { path: url.pathname, params: Object.fromEntries(url.searchParams) };
  };

  it("writes the window as Lagos YYYY-MM-DDTHH:mm values", () => {
    const href = bookingPrefillHref(ID, {
      pickupAt: "2026-01-10T09:00:00.000Z",
      returnAt: "2026-01-12T23:30:00.000Z",
    });
    expect(query(href)).toEqual({
      path: `/booking/${ID}`,
      params: { pickup: "2026-01-10T10:00", return: "2026-01-13T00:30" },
    });
  });

  it("round-trips through the booking-flow prefill parser", () => {
    const href = bookingPrefillHref(
      ID,
      { pickupAt: "2026-01-10T09:00:00.000Z", returnAt: "2026-01-12T17:30:00.000Z" },
      "chauffeur_driven",
    );
    expect(parseBookingPrefill(query(href).params, BOTH)).toEqual({
      window: { startYmd: "2026-01-10", pickupTime: "10:00", endYmd: "2026-01-12", returnTime: "18:30" },
      serviceType: "chauffeur_driven",
    });
  });

  it("truncates seconds and leaves the service out when none is given", () => {
    const href = bookingPrefillHref(ID, {
      pickupAt: "2026-01-10T09:00:59.000Z",
      returnAt: "2026-01-10T11:15:30.000Z",
    });
    const { params } = query(href);
    expect(params).not.toHaveProperty("service");
    expect(parseBookingPrefill(params, BOTH)).toEqual({
      window: { startYmd: "2026-01-10", pickupTime: "10:00", endYmd: "2026-01-10", returnTime: "12:15" },
      serviceType: null,
    });
  });
});
