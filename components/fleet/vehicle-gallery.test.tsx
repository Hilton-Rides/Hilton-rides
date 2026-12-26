/**
 * Vehicle_Gallery island (premium-redesign task 10.2).
 *
 * **Validates: Requirements 12.5, 12.6, 12.7, 12.8, 12.9, 11.6, 24.3**
 */
import { describe, it, expect, afterEach, beforeAll } from "vitest";
import { render, screen, within, cleanup, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { GallerySetItem } from "@/lib/images/types";
import { VehicleGallery } from "./vehicle-gallery";

const VEHICLE = { brand: "Mercedes-Benz", model: "S-Class", year: 2024 };

const IMAGES: GallerySetItem[] = [
  {
    id: "img-1",
    url: "https://upload.wikimedia.org/a.jpg",
    view: "front_exterior",
    displayOrder: 0,
    isMain: true,
    attribution: {
      author: "Jane Doe",
      licence: "CC BY-SA 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:A.jpg",
    },
  },
  {
    id: "img-2",
    url: "https://upload.wikimedia.org/b.jpg",
    view: "interior_dashboard",
    displayOrder: 1,
    isMain: false,
    attribution: {
      author: "John Roe",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:B.jpg",
    },
  },
  { id: "img-3", url: "https://upload.wikimedia.org/c.jpg", view: "side_profile", displayOrder: 2, isMain: false, attribution: null },
];

// Query by DOM rather than role: while the full-screen viewer is open the page
// behind it is aria-hidden, which role queries skip.
const thumbs = () => [...screen.getByTestId("gallery-thumbnails").querySelectorAll("button")];
const mainImg = () => within(screen.getByTestId("gallery-main")).getByRole("img");
const selectedIndex = () => thumbs().findIndex((b) => b.getAttribute("aria-current") === "true");

// The full-screen viewer is a `next/dynamic` chunk (the gallery's own
// `import("./vehicle-gallery-lightbox")`). Load that module once before the
// tests so the keyboard test waits only on React rendering, not on a cold
// transform of the lightbox library, which is slow under parallel load. The
// dynamic import then resolves from the module cache; the component still
// mounts only after activation (asserted below).
beforeAll(async () => {
  await import("./vehicle-gallery-lightbox");
}, 60_000);

afterEach(cleanup);

describe("VehicleGallery", () => {
  it("renders the main viewer with the first image as priority and one thumbnail per image", () => {
    render(<VehicleGallery vehicle={VEHICLE} images={IMAGES} />);
    expect(mainImg()).toHaveAttribute("alt", "2024 Mercedes-Benz S-Class — front exterior");
    expect(mainImg().getAttribute("loading")).not.toBe("lazy");
    expect(thumbs()).toHaveLength(3);
    expect(thumbs()[1]).toHaveAccessibleName(
      "Show photo 2 of 3: 2024 Mercedes-Benz S-Class — interior dashboard",
    );
    expect(selectedIndex()).toBe(0);
    expect(thumbs().filter((b) => b.hasAttribute("aria-current"))).toHaveLength(1);
  });

  it("shows the activated thumbnail in the main viewer and moves aria-current to it", async () => {
    const user = userEvent.setup();
    render(<VehicleGallery vehicle={VEHICLE} images={IMAGES} />);
    await user.click(thumbs()[2]);
    expect(mainImg()).toHaveAttribute("alt", "2024 Mercedes-Benz S-Class — side profile");
    expect(selectedIndex()).toBe(2);
    expect(thumbs()[0]).not.toHaveAttribute("aria-current");
  });

  it("shows the attribution of the image being viewed with linked licence and source", async () => {
    const user = userEvent.setup();
    render(<VehicleGallery vehicle={VEHICLE} images={IMAGES} />);
    const credit = screen.getByTestId("gallery-attribution");
    expect(credit).toHaveTextContent("Jane Doe");
    expect(within(credit).getByRole("link", { name: "CC BY-SA 4.0" })).toHaveAttribute(
      "href",
      "https://creativecommons.org/licenses/by-sa/4.0/",
    );
    expect(within(credit).getByRole("link", { name: /^Source/ })).toHaveAttribute(
      "href",
      "https://commons.wikimedia.org/wiki/File:A.jpg",
    );

    await user.click(thumbs()[1]);
    expect(screen.getByTestId("gallery-attribution")).toHaveTextContent("John Roe");

    await user.click(thumbs()[2]);
    expect(screen.queryByTestId("gallery-attribution")).not.toBeInTheDocument();
  });

  it("does not mount the full-screen viewer until the main image is activated", () => {
    render(<VehicleGallery vehicle={VEHICLE} images={IMAGES} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("opens the full-screen viewer from the keyboard, navigates with arrows, closes on Escape and returns focus", async () => {
    const user = userEvent.setup();
    render(<VehicleGallery vehicle={VEHICLE} images={IMAGES} />);
    const trigger = screen.getByTestId("gallery-main");
    trigger.focus();
    await user.keyboard("{Enter}");

    const dialog = await screen.findByRole("dialog", { name: "Full-screen photo viewer" });
    expect(dialog).toHaveAttribute("aria-modal", "true");

    fireEvent.keyDown(document.activeElement ?? dialog, { key: "ArrowRight" });
    await waitFor(() => expect(selectedIndex()).toBe(1));

    fireEvent.keyDown(document.activeElement ?? dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(trigger).toHaveFocus();
    expect(mainImg()).toHaveAttribute("alt", "2024 Mercedes-Benz S-Class — interior dashboard");
  });

  it("swaps a failed photo for the brand placeholder inside the same box", () => {
    render(<VehicleGallery vehicle={VEHICLE} images={IMAGES} />);
    fireEvent.error(mainImg());
    expect(mainImg()).toHaveAttribute("data-fallback", "true");
    expect(mainImg()).toHaveAttribute("alt", "2024 Mercedes-Benz S-Class — front exterior");
    expect(mainImg().closest("[class*='aspect-16/10']")).not.toBeNull();
  });

  it("renders the placeholder and no thumbnails or viewer trigger when the gallery is empty", () => {
    render(<VehicleGallery vehicle={VEHICLE} images={[]} />);
    const img = within(screen.getByTestId("detail-gallery")).getByRole("img");
    expect(img).toHaveAttribute("data-fallback", "true");
    expect(img).toHaveAttribute("alt", "2024 Mercedes-Benz S-Class");
    expect(screen.queryByTestId("gallery-thumbnails")).not.toBeInTheDocument();
    expect(screen.queryByTestId("gallery-main")).not.toBeInTheDocument();
  });
});
