import { describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  settingsFromRows,
  toBookingSettings,
  validateSetting,
  validateSettingsUpdate,
} from "./definitions";

describe("system settings definitions", () => {
  it("defaults use the 09:00/18:00 pickup/return times", () => {
    expect(DEFAULT_SETTINGS.defaultPickupTime).toBe("09:00");
    expect(DEFAULT_SETTINGS.defaultReturnTime).toBe("18:00");
  });

  it("rejects out-of-range values with a message stating the range", () => {
    const r = validateSetting("maxRentalDays", 0);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toContain("between 1 and 365");
  });

  it("rejects non-integers, bad times and empty provider lists", () => {
    expect(validateSetting("graceMinutes", 1.5).ok).toBe(false);
    expect(validateSetting("defaultPickupTime", "24:00").ok).toBe(false);
    expect(validateSetting("enabledPaymentProviders", []).ok).toBe(false);
  });

  it("collects per-field errors for an update", () => {
    const r = validateSettingsUpdate({ taxRatePercent: 101, guestCheckoutEnabled: true });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors)).toEqual(["taxRatePercent"]);
  });

  it("maps onto BookingSettings, converting days to hours", () => {
    const s = settingsFromRows([{ key: "max_rental_days", value: 10 }]);
    expect(toBookingSettings(s)).toEqual({
      selfDriveEnabled: true,
      minHourlyHours: 4,
      minLeadTimeMinutes: 120,
      maxRentalHours: 240,
      graceMinutes: 60,
    });
  });

  it("passes the Self_Drive_Policy to the Booking_Engine settings", () => {
    const s = settingsFromRows([{ key: "self_drive_enabled", value: false }]);
    expect(toBookingSettings(s).selfDriveEnabled).toBe(false);
  });

  it("ignores invalid stored rows and falls back to defaults", () => {
    const s = settingsFromRows([{ key: "grace_minutes", value: "bad" }]);
    expect(s.graceMinutes).toBe(DEFAULT_SETTINGS.graceMinutes);
  });
});
