/**
 * Details-page BookingForm island (premium-redesign task 10.3).
 *
 * **Validates: Requirements 19.7, 19.8, 19.10**
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { allowedServiceModes } from "@/lib/booking/validation";
import { BookingForm } from "./booking-form";

const nav = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn(), refresh: vi.fn() }),
}));

const ID = "8b0f7c7e-3c1a-4a0e-9d3b-1f2e3d4c5b6a";

function renderForm(modes = allowedServiceModes({ selfDriveAvailable: true, chauffeurAvailable: true }, true)) {
  return render(
    <BookingForm
      vehicleId={ID}
      vehicleName="Mercedes-Benz S-Class"
      serviceModes={modes}
      enquireHref="/contact?vehicle=s-class"
      availabilityHref="#availability"
    />,
  );
}

const pickup = () => screen.getByLabelText("Pickup date and time");
const ret = () => screen.getByLabelText("Return date and time");
const submit = () => fireEvent.click(screen.getByRole("button", { name: /Book Now/ }));

beforeEach(() => nav.push.mockReset());
afterEach(cleanup);

describe("BookingForm service modes", () => {
  it("offers Self-drive and Chauffeur-driven when vehicle and policy permit self-drive", () => {
    renderForm();
    const group = screen.getByRole("group", { name: "Service" });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Self-drive" })).not.toBeChecked();
    expect(screen.getByRole("radio", { name: "Chauffeur-driven" })).toBeChecked();
    expect(screen.queryByTestId("chauffeur-only-notice")).not.toBeInTheDocument();
  });

  it.each([
    ["the policy disables self-drive", { selfDriveAvailable: true, chauffeurAvailable: true }, false],
    ["the vehicle is not self-drive", { selfDriveAvailable: false, chauffeurAvailable: true }, true],
  ])("offers only Chauffeur-driven and says so when %s", (_label, vehicle, policy) => {
    renderForm(allowedServiceModes(vehicle, policy));
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(screen.getByTestId("booking-service-mode")).toHaveTextContent("Chauffeur-driven");
    expect(screen.getByTestId("chauffeur-only-notice")).toHaveTextContent(
      "This vehicle is chauffeur-driven only",
    );
  });

  it("falls back to Enquire when no mode can be booked online", () => {
    renderForm([]);
    expect(screen.queryByRole("button", { name: /Book Now/ })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Enquire/ })).toHaveAttribute("href", "/contact?vehicle=s-class");
  });
});

describe("BookingForm validation and submit", () => {
  it("labels the date-time inputs and sets their minimum after mount", () => {
    renderForm();
    expect(pickup()).toHaveAttribute("type", "datetime-local");
    expect(pickup().getAttribute("min")).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    expect(ret().getAttribute("min")).toBe(pickup().getAttribute("min"));
  });

  it("shows linked errors and does not navigate when the times are missing", () => {
    renderForm();
    submit();
    expect(nav.push).not.toHaveBeenCalled();
    const error = screen.getByText("Choose a pickup date and time");
    expect(pickup()).toHaveAttribute("aria-invalid", "true");
    expect(pickup().getAttribute("aria-describedby")).toContain(error.id);
    expect(ret().getAttribute("aria-describedby")).toContain(
      screen.getByText("Choose a return date and time").id,
    );
    expect(pickup()).toHaveFocus();
  });

  it("requires the return to be after the pickup", () => {
    renderForm();
    fireEvent.change(pickup(), { target: { value: "2099-01-12T10:00" } });
    fireEvent.change(ret(), { target: { value: "2099-01-10T10:00" } });
    submit();
    expect(nav.push).not.toHaveBeenCalled();
    expect(screen.getByText("Return must be after pickup")).toBeInTheDocument();
    expect(ret()).toHaveFocus();
    // Errors update live once the form has been submitted.
    fireEvent.change(ret(), { target: { value: "2099-01-14T10:00" } });
    expect(screen.queryByText("Return must be after pickup")).not.toBeInTheDocument();
  });

  it("starts the booking flow with the times and chosen mode prefilled", () => {
    renderForm();
    fireEvent.change(pickup(), { target: { value: "2099-01-10T10:00" } });
    fireEvent.change(ret(), { target: { value: "2099-01-12T18:30" } });
    fireEvent.click(screen.getByRole("radio", { name: "Self-drive" }));
    submit();
    expect(nav.push).toHaveBeenCalledWith(
      `/booking/${ID}?pickup=2099-01-10T10%3A00&return=2099-01-12T18%3A30&service=self_drive`,
    );
  });

  it("submits Chauffeur-driven for a chauffeur-only vehicle", () => {
    renderForm(["chauffeur_driven"]);
    fireEvent.change(pickup(), { target: { value: "2099-01-10T10:00" } });
    fireEvent.change(ret(), { target: { value: "2099-01-11T10:00" } });
    submit();
    expect(nav.push).toHaveBeenCalledWith(
      `/booking/${ID}?pickup=2099-01-10T10%3A00&return=2099-01-11T10%3A00&service=chauffeur_driven`,
    );
  });
});
