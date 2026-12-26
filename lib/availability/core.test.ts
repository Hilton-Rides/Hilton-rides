import { describe, it, expect } from "vitest";
import {
  filterAvailable,
  occupiedWindow,
  overlaps,
  toCalendarIntervals,
  type BusyWindow,
} from "./core";

const t = (iso: string) => new Date(iso);
const now = t("2030-01-01T00:00:00Z");

describe("availability core", () => {
  it("extends the rental window by the buffer on both sides", () => {
    const w = occupiedWindow({ pickupAt: t("2030-01-02T10:00:00Z"), returnAt: t("2030-01-02T12:00:00Z") }, 60);
    expect(w.start).toEqual(t("2030-01-02T09:00:00Z"));
    expect(w.end).toEqual(t("2030-01-02T13:00:00Z"));
  });

  it("treats touching intervals as non-overlapping (half-open)", () => {
    const a = { start: t("2030-01-02T09:00:00Z"), end: t("2030-01-02T10:00:00Z") };
    const b = { start: t("2030-01-02T10:00:00Z"), end: t("2030-01-02T11:00:00Z") };
    expect(overlaps(a, b)).toBe(false);
    expect(overlaps(a, { ...b, start: t("2030-01-02T09:59:00Z") })).toBe(true);
  });

  it("filters by status, overlap and expired holds", () => {
    const req = { pickupAt: t("2030-01-02T10:00:00Z"), returnAt: t("2030-01-02T12:00:00Z") };
    const busy = (vehicleId: string, extra: Partial<BusyWindow> = {}): BusyWindow => ({
      vehicleId,
      kind: "booking",
      status: "confirmed",
      start: t("2030-01-02T11:00:00Z"),
      end: t("2030-01-02T14:00:00Z"),
      ...extra,
    });
    const vehicles = [
      { id: "booked", status: "available" as const },
      { id: "expired", status: "available" as const },
      { id: "cancelled", status: "available" as const },
      { id: "maint", status: "maintenance" as const },
      { id: "free", status: "available" as const },
    ];
    const windows = [
      busy("booked"),
      busy("expired", { status: "pending", holdExpiresAt: t("2029-12-31T00:00:00Z") }),
      busy("cancelled", { status: "cancelled" }),
    ];
    expect(filterAvailable(vehicles, windows, req, now).map((v) => v.id)).toEqual([
      "expired",
      "cancelled",
      "free",
    ]);
  });

  it("exposes only start, end and kind in calendar intervals", () => {
    const out = toCalendarIntervals(
      [
        {
          vehicleId: "v",
          kind: "booking",
          status: "confirmed",
          bookingId: "b",
          customerId: "c",
          reference: "HR-1",
          start: t("2030-01-02T09:00:00Z"),
          end: t("2030-01-02T10:00:00Z"),
        },
      ],
      now,
    );
    expect(Object.keys(out[0]).sort()).toEqual(["end", "kind", "start"]);
  });
});
