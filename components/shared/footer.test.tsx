/**
 * Footer Component Tests
 * Tests for compact mobile footer implementation
 * Task 8: Create compact mobile footer
 */

import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Footer } from "./footer";

describe("Footer Component", () => {
  describe("Content and Structure", () => {
    it("should render all footer sections", () => {
      render(<Footer />);

      // Check main sections
      expect(screen.getByText("Hilton-Rides")).toBeTruthy();
      expect(screen.getByText("Quick Links")).toBeTruthy();
      expect(screen.getByText("Legal")).toBeTruthy();
      expect(screen.getByText("Contact Us")).toBeTruthy();
    });

    it("should render newsletter subscription form", () => {
      render(<Footer />);

      expect(screen.getByText("Stay Connected")).toBeTruthy();
      expect(screen.getByPlaceholderText("Enter your email")).toBeTruthy();
      expect(
        screen.getByRole("button", { name: /subscribe to newsletter/i }),
      ).toBeTruthy();
    });

    it("should render all quick links", () => {
      render(<Footer />);

      const quickLinks = [
        "Browse Fleet",
        "How It Works",
        "Why Choose Us",
        "My Dashboard",
        "Contact",
        "FAQ",
      ];

      quickLinks.forEach((link) => {
        expect(screen.getByText(link)).toBeTruthy();
      });
    });

    it("should render all legal links", () => {
      render(<Footer />);

      expect(screen.getByText("Terms of Service")).toBeTruthy();
      expect(screen.getByText("Privacy Policy")).toBeTruthy();
      expect(screen.getByText("Cookie Policy")).toBeTruthy();
      expect(screen.getByText("Cancellation Policy")).toBeTruthy();
    });

    it("should render contact information", () => {
      render(<Footer />);

      expect(
        screen.getByText("Transcorp Hilton Hotel, Maitama, Abuja"),
      ).toBeTruthy();
      expect(screen.getByText("+234 801 234 5678")).toBeTruthy();
      expect(screen.getByText("info@hilton-rides.com")).toBeTruthy();
    });

    it("should render social media links", () => {
      render(<Footer />);

      expect(
        screen.getByRole("link", { name: /visit our facebook page/i }),
      ).toBeTruthy();
      expect(
        screen.getByRole("link", { name: /visit our twitter page/i }),
      ).toBeTruthy();
      expect(
        screen.getByRole("link", { name: /visit our instagram page/i }),
      ).toBeTruthy();
      expect(
        screen.getByRole("link", { name: /visit our linkedin page/i }),
      ).toBeTruthy();
    });

    it("should render features bar", () => {
      render(<Footer />);

      expect(screen.getByText("Secure Booking")).toBeTruthy();
      expect(screen.getByText("24/7 Support")).toBeTruthy();
      expect(screen.getByText("Premium Fleet")).toBeTruthy();
      expect(screen.getByText("Easy Payment")).toBeTruthy();
    });

    it("should render copyright information", () => {
      render(<Footer />);

      const currentYear = new Date().getFullYear();
      expect(
        screen.getByText(`© ${currentYear} Hilton-Rides. All rights reserved.`),
      ).toBeTruthy();
      expect(
        screen.getByText("Exclusively for Transcorp Hilton Hotel Abuja guests"),
      ).toBeTruthy();
    });
  });

  describe("Accessibility", () => {
    it("should have proper ARIA labels for navigation sections", () => {
      render(<Footer />);

      expect(
        screen.getByRole("navigation", { name: /quick links/i }),
      ).toBeTruthy();
      expect(
        screen.getByRole("navigation", { name: /legal information/i }),
      ).toBeTruthy();
      expect(
        screen.getByRole("navigation", { name: /social media links/i }),
      ).toBeTruthy();
    });

    it("should have contentinfo role on footer element", () => {
      render(<Footer />);

      const footer = screen.getByRole("contentinfo");
      expect(footer).toBeTruthy();
    });

    it("labels the newsletter email field visibly", () => {
      render(<Footer />);

      expect(screen.getByLabelText("Email address")).toHaveAttribute("type", "email");
    });
  });

  describe("Fixed-dark theming (Req 4.4, 4.5)", () => {
    it("renders on the inverse surface with on-inverse text in both themes", () => {
      render(<Footer />);

      const footer = screen.getByRole("contentinfo");
      expect(footer.className).toContain("bg-surface-inverse");
      expect(footer.className).toContain("text-text-on-inverse");
    });

    it("uses no inverted dark: variants or legacy luxury classes", () => {
      const { container } = render(<Footer />);

      expect(container.innerHTML).not.toMatch(/dark:|luxury-/);
    });

    it("should have proper aria-label for subscribe button", () => {
      render(<Footer />);

      const subscribeButton = screen.getByRole("button", {
        name: /subscribe to newsletter/i,
      });
      expect(subscribeButton).toBeTruthy();
    });
  });

  describe("Links and Navigation", () => {
    it("should have correct href for quick links", () => {
      render(<Footer />);

      const browseFleetLink = screen.getByRole("link", {
        name: "Browse Fleet",
      });
      expect(browseFleetLink.getAttribute("href")).toBe("/vehicles");

      const contactLink = screen.getByRole("link", { name: "Contact" });
      expect(contactLink.getAttribute("href")).toBe("/contact");
    });

    it("should have correct href for legal links", () => {
      render(<Footer />);

      const termsLink = screen.getByRole("link", { name: "Terms of Service" });
      expect(termsLink.getAttribute("href")).toBe("/legal/terms");

      const privacyLink = screen.getByRole("link", {
        name: "Privacy Policy",
      });
      expect(privacyLink.getAttribute("href")).toBe("/legal/privacy");

      // No /legal/cancellation route exists; the policy is a section of the terms.
      const cancellationLink = screen.getByRole("link", {
        name: "Cancellation Policy",
      });
      expect(cancellationLink.getAttribute("href")).toBe(
        "/legal/terms#cancellation",
      );
    });

    it("should have external links with proper attributes", () => {
      render(<Footer />);

      const facebookLink = screen.getByRole("link", {
        name: /visit our facebook page/i,
      });
      expect(facebookLink.getAttribute("target")).toBe("_blank");
      expect(facebookLink.getAttribute("rel")).toBe("noopener noreferrer");
    });

    it("should have clickable contact links", () => {
      render(<Footer />);

      const phoneLink = screen.getByRole("link", { name: "+234 801 234 5678" });
      expect(phoneLink.getAttribute("href")).toBe("tel:+2348012345678");

      const emailLink = screen.getByRole("link", {
        name: "info@hilton-rides.com",
      });
      expect(emailLink.getAttribute("href")).toBe(
        "mailto:info@hilton-rides.com",
      );
    });
  });

  describe("Mobile Optimizations (Task 8)", () => {
    it("should have responsive padding classes for mobile", () => {
      const { container } = render(<Footer />);

      // Check that the main footer content has mobile-optimized padding
      const mainContent = container.querySelector(".py-8");
      expect(mainContent).toBeTruthy();
    });

    it("should have responsive font sizes for mobile", () => {
      render(<Footer />);

      // Verify headings have responsive text sizes (text-sm on mobile, larger on desktop)
      const heading = screen.getByText("Stay Connected");
      expect(heading.className).toContain("text-sm");
      expect(heading.className).toContain("md:text-xl");
    });

    it("should have minimum touch target sizes for mobile links", () => {
      render(<Footer />);

      // Check that links have min-h-[44px] for mobile touch targets
      const browseFleetLink = screen.getByRole("link", {
        name: "Browse Fleet",
      });
      expect(browseFleetLink.className).toContain("min-h-[44px]");
    });

    it("should have minimum touch target sizes for social media icons", () => {
      render(<Footer />);

      const facebookLink = screen.getByRole("link", {
        name: /visit our facebook page/i,
      });
      expect(facebookLink.className).toContain("min-w-[44px]");
      expect(facebookLink.className).toContain("min-h-[44px]");
    });

    it("should have responsive spacing between sections", () => {
      const { container } = render(<Footer />);

      // Check that sections have responsive gap (gap-6 on mobile, gap-8 on desktop)
      const sectionsGrid = container.querySelector(".gap-6");
      expect(sectionsGrid).toBeTruthy();
    });
  });
});
