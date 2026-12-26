/**
 * Booking-flow step 1 offers only the Service_Modes the vehicle and the
 * Self_Drive_Policy allow (premium-redesign task 14.6).
 *
 * **Validates: Requirements 19.7, 19.8, 19.11**
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { allowedServiceModes } from "@/lib/booking/validation";
import { useBookingStore } from "@/lib/stores/booking-store";
import { BookingStep1Dates } from "./booking-step-1-dates";

// The calendar loads busy intervals through server actions and realtime
// channels; step 1's service options do not depend on it.
vi.mock("@/components/customer/availability-calendar", () => ({
  AvailabilityCalendar: () => <div data-testid="availability-calendar" />,
}));

const VEHICLE_ID = "8b0f7c7e-3c1a-4a0e-9d3b-1f2e3d4c5b6a";
const BOTH = { selfDriveAvailable: true, chauffeurAvailable: true };

function renderStep(modes: ReturnType<typeof allowedServiceModes>) {
  return render(<BookingStep1Dates vehicleId={VEHICLE_ID} serviceModes={modes} />);
}

const serviceSelect = () => screen.getByLabelText("Service");
const optionValues = () =>
  within(serviceSelect())
    .getAllByRole("option")
    .map((o) => (o as HTMLOptionElement).value);

beforeEach(() => useBookingStore.getState().resetBooking());
afterEach(cleanup);

describe("BookingStep1Dates service options", () => {
  it("offers Self-drive and the chauffeur services when vehicle and policy allow both", () => {
    renderStep(allowedServiceModes(BOTH, true));
    expect(optionValues()).toContain("self_drive");
    expect(optionValues()).toContain("chauffeur_driven");
    expect(screen.queryByTestId("chauffeur-only-notice")).not.toBeInTheDocument();
  });

  it("hides Self-drive and says chauffeur-driven only when the policy is off", () => {
    renderStep(allowedServiceModes(BOTH, false));
    expect(optionValues()).not.toContain("self_drive");
    expect(screen.queryByRole("option", { name: "Self-drive" })).not.toBeInTheDocument();
    expect(optionValues()).toContain("chauffeur_driven");
    const notice = screen.getByTestId("chauffeur-only-notice");
    expect(notice).toHaveTextContent("This vehicle is chauffeur-driven only");
    expect(serviceSelect()).toHaveAttribute("aria-describedby", notice.id);
  });

  it("hides Self-drive when the vehicle does not allow it, even with the policy on", () => {
    renderStep(allowedServiceModes({ selfDriveAvailable: false, chauffeurAvailable: true }, true));
    expect(optionValues()).not.toContain("self_drive");
    expect(screen.getByTestId("chauffeur-only-notice")).toBeInTheDocument();
  });

  it("hides the chauffeur services and the notice when no chauffeur is available", () => {
    renderStep(allowedServiceModes({ selfDriveAvailable: true, chauffeurAvailable: false }, true));
    expect(optionValues()).toContain("self_drive");
    expect(optionValues()).not.toContain("chauffeur_driven");
    expect(optionValues()).not.toContain("airport_pickup");
    expect(screen.queryByTestId("chauffeur-only-notice")).not.toBeInTheDocument();
  });

  it("replaces a stored Self-drive choice once the policy no longer allows it", async () => {
    useBookingStore.getState().setServiceType("self_drive");
    renderStep(allowedServiceModes(BOTH, false));
    await waitFor(() => expect(useBookingStore.getState().serviceType).toBe("daily_rental"));
    expect(serviceSelect()).toHaveValue("daily_rental");
  });

  it("keeps an offered choice unchanged", async () => {
    useBookingStore.getState().setServiceType("self_drive");
    renderStep(allowedServiceModes(BOTH, true));
    expect(serviceSelect()).toHaveValue("self_drive");
    expect(useBookingStore.getState().serviceType).toBe("self_drive");
  });
});
