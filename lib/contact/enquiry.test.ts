import { describe, expect, it } from "vitest";
import {
  MAX_VEHICLE_PARAM_LENGTH,
  buildEnquiryPrefill,
  enquiryVehicleName,
  parseEnquiryVehicleParam,
} from "./enquiry";

describe("parseEnquiryVehicleParam", () => {
  it("accepts a vehicle slug", () => {
    expect(parseEnquiryVehicleParam("mercedes-benz-s-class")).toEqual({
      kind: "slug",
      value: "mercedes-benz-s-class",
    });
  });

  it("accepts a vehicle id (the card fallback when no slug exists)", () => {
    expect(parseEnquiryVehicleParam("3F2504E0-4F89-11D3-9A0C-0305E82C3301")).toEqual({
      kind: "id",
      value: "3f2504e0-4f89-11d3-9a0c-0305e82c3301",
    });
  });

  it("uses the first value of a repeated param", () => {
    expect(parseEnquiryVehicleParam(["lexus-lx-600", "other"])).toEqual({
      kind: "slug",
      value: "lexus-lx-600",
    });
  });

  it("rejects anything that is not a well-formed slug or id", () => {
    for (const raw of [
      undefined,
      null,
      "",
      "   ",
      "<script>alert(1)</script>",
      "Mercedes S-Class",
      "slug%27--",
      "a".repeat(MAX_VEHICLE_PARAM_LENGTH + 1),
      42,
    ]) {
      expect(parseEnquiryVehicleParam(raw)).toBeNull();
    }
  });
});

describe("enquiry prefill", () => {
  const vehicle = { brand: "Mercedes-Benz", model: "S-Class", year: 2023 };

  it("names the vehicle by brand, model and year", () => {
    expect(enquiryVehicleName(vehicle)).toBe("Mercedes-Benz S-Class 2023");
  });

  it("omits a missing year", () => {
    expect(enquiryVehicleName({ ...vehicle, year: Number.NaN })).toBe("Mercedes-Benz S-Class");
  });

  it("builds a subject and message that meet the form's minimum lengths", () => {
    const prefill = buildEnquiryPrefill(vehicle);
    expect(prefill.subject).toBe("Enquiry: Mercedes-Benz S-Class 2023");
    expect(prefill.message).toContain("Mercedes-Benz S-Class 2023");
    expect(prefill.subject.length).toBeGreaterThanOrEqual(5);
    expect(prefill.message.length).toBeGreaterThanOrEqual(10);
  });
});
