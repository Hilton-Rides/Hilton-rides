import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { buildEnquiryPrefill } from "@/lib/contact/enquiry";
import { ContactForm } from "./contact-form";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

describe("ContactForm", () => {
  it("prefills the enquiry from the looked-up vehicle", () => {
    const prefill = buildEnquiryPrefill({ brand: "Lexus", model: "LX 600", year: 2024 });
    render(<ContactForm prefill={prefill} />);

    expect(screen.getByLabelText(/subject/i)).toHaveValue("Enquiry: Lexus LX 600 2024");
    expect(screen.getByLabelText(/message/i)).toHaveValue(prefill.message);
  });

  it("starts empty without a vehicle", () => {
    render(<ContactForm prefill={null} />);

    expect(screen.getByLabelText(/subject/i)).toHaveValue("");
    expect(screen.getByLabelText(/message/i)).toHaveValue("");
  });
});
