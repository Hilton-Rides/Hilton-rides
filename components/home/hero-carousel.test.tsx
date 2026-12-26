/**
 * HeroCarousel island (premium-redesign task 8.2).
 *
 * **Validates: Requirements 9.6, 9.7, 9.8, 10.9, 10.10, 11.6**
 */
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { act } from "react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { render, screen, fireEvent, within, cleanup } from "@testing-library/react";
import type { HeroSlide } from "@/lib/fleet/hero";
import {
  BRAND_PLACEHOLDER_SRC,
  HERO_AUTOPLAY_MS,
  HERO_HEIGHT_CLASS,
  HERO_TRANSITION_MS,
  HERO_IMAGE_SIZES,
  HeroCarousel,
  heroImageLoading,
} from "./hero-carousel";

function slide(i: number, overrides: Partial<HeroSlide> = {}): HeroSlide {
  return {
    id: `v${i}`,
    title: `Brand${i} Model${i}`,
    year: 2024,
    categoryLabel: "SUV",
    description: `Description ${i}`,
    specs: [{ key: "passengers", label: "Passengers", value: "5" }],
    priceLabel: "₦100,000",
    isSample: false,
    image: { src: `https://upload.wikimedia.org/wikipedia/commons/${i}.jpg`, alt: `Alt ${i}` },
    detailsHref: `/fleet/model-${i}`,
    primaryCta: { kind: "book", label: "Book Now", href: `/booking/v${i}` },
    ...overrides,
  };
}

const slides = [
  slide(0),
  slide(1),
  slide(2, {
    isSample: true,
    priceLabel: "Rate on request",
    primaryCta: { kind: "enquire", label: "Enquire", href: "/contact?vehicle=model-2" },
  }),
];

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function slideGroups(root: ParentNode) {
  return Array.from(root.querySelectorAll<HTMLElement>('[aria-roledescription="slide"]'));
}

describe("heroImageLoading", () => {
  it("gives slide 0 priority and every other slide lazy loading", () => {
    expect(heroImageLoading(0)).toEqual({ priority: true, fetchPriority: "high" });
    for (const i of [1, 2, 5]) expect(heroImageLoading(i)).toEqual({ loading: "lazy" });
  });
});

describe("HeroCarousel server markup", () => {
  it("renders every slide with slide 0 active and reserved height", () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(<HeroCarousel slides={slides} />);

    const groups = slideGroups(container);
    expect(groups).toHaveLength(3);
    expect(groups.map((g) => g.dataset.active)).toEqual(["true", "false", "false"]);
    expect(groups[0].getAttribute("aria-label")).toBe("Slide 1 of 3");
    expect(groups[0].hasAttribute("aria-hidden")).toBe(false);
    expect(groups[1].getAttribute("aria-hidden")).toBe("true");

    const section = container.querySelector("section")!;
    for (const cls of HERO_HEIGHT_CLASS.split(" ")) expect(section.classList).toContain(cls);
  });

  it("marks the first image high priority and the rest lazy, all with the hero sizes", () => {
    const container = document.createElement("div");
    container.innerHTML = renderToString(<HeroCarousel slides={slides} />);
    const imgs = slideGroups(container).map((g) => g.querySelector("img")!);

    expect(imgs[0].getAttribute("fetchpriority")).toBe("high");
    expect(imgs[0].getAttribute("loading")).not.toBe("lazy");
    expect(imgs.slice(1).map((img) => img.getAttribute("loading"))).toEqual(["lazy", "lazy"]);
    for (const img of imgs) expect(img.getAttribute("sizes")).toBe(HERO_IMAGE_SIZES);
  });

  it("hydrates without a mismatch and keeps slide 0 active", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const container = document.createElement("div");
    container.innerHTML = renderToString(<HeroCarousel slides={slides} />);
    document.body.appendChild(container);

    const onRecoverableError = vi.fn();
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(container, <HeroCarousel slides={slides} />, { onRecoverableError });
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    const hydrationErrors = errors.mock.calls.filter((args) =>
      args.some((a) => /hydrat/i.test(String(a))),
    );
    expect(hydrationErrors).toEqual([]);
    expect(slideGroups(container)[0].dataset.active).toBe("true");

    await act(async () => root?.unmount());
    container.remove();
  });
});

describe("HeroCarousel client behaviour", () => {
  it("renders View Details and Book Now or Enquire links from the slide data", () => {
    const { container } = render(<HeroCarousel slides={slides} />);
    const groups = slideGroups(container);

    const first = within(groups[0]);
    expect(first.getByText("View Details").closest("a")).toHaveAttribute("href", "/fleet/model-0");
    expect(first.getByText("Book Now").closest("a")).toHaveAttribute("href", "/booking/v0");

    const sample = within(groups[2]);
    expect(sample.getByText("Rate on request")).toBeInTheDocument();
    expect(sample.getByText("Enquire").closest("a")).toHaveAttribute(
      "href",
      "/contact?vehicle=model-2",
    );
    expect(sample.queryByText("Book Now")).toBeNull();
  });

  it("swaps a failed image for the Brand_Placeholder without changing its box", () => {
    const { container } = render(<HeroCarousel slides={slides} />);
    const img = slideGroups(container)[0].querySelector("img")!;
    const boxClass = img.className;

    fireEvent.error(img);

    const after = slideGroups(container)[0].querySelector("img")!;
    // next/image re-assigns img.src after mount, so the attribute is absolute.
    expect(new URL(after.getAttribute("src")!, "http://localhost").pathname).toBe(
      BRAND_PLACEHOLDER_SRC,
    );
    expect(after.dataset.fallback).toBe("true");
    expect(after.getAttribute("alt")).toBe("Alt 0");
    expect(after.className).toBe(boxClass);
    expect(after.getAttribute("data-nimg")).toBe("fill");
  });

  it("shows previous/next buttons only when there is more than one slide", () => {
    const { unmount } = render(<HeroCarousel slides={slides} />);
    expect(screen.getByRole("button", { name: "Next vehicle" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Previous vehicle" })).toBeInTheDocument();
    unmount();

    render(<HeroCarousel slides={[slide(0)]} />);
    expect(screen.queryByRole("button", { name: "Next vehicle" })).toBeNull();
  });

  it("renders nothing for an empty slide list", () => {
    const { container } = render(<HeroCarousel slides={[]} />);
    expect(container.innerHTML).toBe("");
  });
});

/**
 * Interaction (premium-redesign task 8.3).
 *
 * **Validates: Requirements 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.8**
 */
describe("HeroCarousel interaction", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const activeIndexOf = (root: ParentNode) =>
    slideGroups(root).findIndex((g) => g.dataset.active === "true");

  const liveRegion = () => screen.getByTestId("hero-live-region");

  const tick = (ms: number) =>
    act(() => {
      vi.advanceTimersByTime(ms);
    });

  function mockReducedMotion(matches: boolean) {
    vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({
          matches: query.includes("prefers-reduced-motion") ? matches : false,
          media: query,
          onchange: null,
          addListener: vi.fn(),
          removeListener: vi.fn(),
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          dispatchEvent: vi.fn(),
        }) as unknown as MediaQueryList,
    );
  }

  it("advances every 6 seconds without announcing autoplay changes", () => {
    const { container } = render(<HeroCarousel slides={slides} />);
    tick(HERO_AUTOPLAY_MS - 1);
    expect(activeIndexOf(container)).toBe(0);
    tick(1);
    expect(activeIndexOf(container)).toBe(1);
    tick(HERO_AUTOPLAY_MS);
    expect(activeIndexOf(container)).toBe(2);
    tick(HERO_AUTOPLAY_MS);
    expect(activeIndexOf(container)).toBe(0);
    expect(liveRegion()).toHaveAttribute("aria-live", "polite");
    expect(liveRegion()).toBeEmptyDOMElement();
  });

  it("pauses while the pointer is over the carousel or focus is inside it", () => {
    const { container } = render(<HeroCarousel slides={slides} />);
    const section = container.querySelector("section")!;

    fireEvent.pointerEnter(section);
    tick(HERO_AUTOPLAY_MS * 3);
    expect(activeIndexOf(container)).toBe(0);
    fireEvent.pointerLeave(section);
    tick(HERO_AUTOPLAY_MS);
    expect(activeIndexOf(container)).toBe(1);

    const link = within(slideGroups(container)[1]).getByText("View Details").closest("a")!;
    act(() => link.focus());
    tick(HERO_AUTOPLAY_MS * 3);
    expect(activeIndexOf(container)).toBe(1);
    act(() => link.blur());
    tick(HERO_AUTOPLAY_MS);
    expect(activeIndexOf(container)).toBe(2);
  });

  it("stops autoplay after a control is used and announces the new slide", () => {
    const { container } = render(<HeroCarousel slides={slides} />);
    fireEvent.click(screen.getByRole("button", { name: "Next vehicle" }));
    expect(activeIndexOf(container)).toBe(1);
    expect(liveRegion()).toHaveTextContent("Slide 2 of 3: Brand1 Model1");

    tick(HERO_AUTOPLAY_MS * 3);
    expect(activeIndexOf(container)).toBe(1);

    fireEvent.click(screen.getByRole("button", { name: "Previous vehicle" }));
    fireEvent.click(screen.getByRole("button", { name: "Previous vehicle" }));
    expect(activeIndexOf(container)).toBe(2);
    expect(liveRegion()).toHaveTextContent("Slide 3 of 3: Brand2 Model2");
  });

  it("renders one named pagination control per slide marking the current one", () => {
    const { container } = render(<HeroCarousel slides={slides} />);
    const dots = within(screen.getByRole("group", { name: "Choose slide" })).getAllByRole("button");
    expect(dots.map((d) => d.getAttribute("aria-label"))).toEqual([
      "Show slide 1 of 3: Brand0 Model0",
      "Show slide 2 of 3: Brand1 Model1",
      "Show slide 3 of 3: Brand2 Model2",
    ]);
    expect(dots.map((d) => d.getAttribute("aria-current"))).toEqual(["true", null, null]);
    for (const control of [...dots, screen.getByRole("button", { name: "Next vehicle" })]) {
      expect(control.className).toMatch(/\bh-11\b/);
      expect(control.className).toMatch(/\bw-11\b/);
    }

    fireEvent.click(dots[2]);
    expect(activeIndexOf(container)).toBe(2);
    expect(dots.map((d) => d.getAttribute("aria-current"))).toEqual([null, null, "true"]);
    tick(HERO_AUTOPLAY_MS * 2);
    expect(activeIndexOf(container)).toBe(2);
  });

  it("moves with Arrow Left/Right while focus is inside", () => {
    const { container } = render(<HeroCarousel slides={slides} />);
    const section = container.querySelector("section")!;
    fireEvent.keyDown(section, { key: "ArrowRight" });
    expect(activeIndexOf(container)).toBe(1);
    fireEvent.keyDown(section, { key: "ArrowLeft" });
    fireEvent.keyDown(section, { key: "ArrowLeft" });
    expect(activeIndexOf(container)).toBe(2);
    expect(liveRegion()).toHaveTextContent("Slide 3 of 3");
  });

  it("disables autoplay and the slide animation under reduced motion", () => {
    mockReducedMotion(true);
    const { container } = render(<HeroCarousel slides={slides} />);
    tick(HERO_AUTOPLAY_MS * 3);
    expect(activeIndexOf(container)).toBe(0);

    const swiperEl = container.querySelector(".swiper") as HTMLElement & {
      swiper: { params: { speed: number } };
    };
    expect(swiperEl.swiper.params.speed).toBe(0);
  });

  it("uses the animated speed when reduced motion is off", () => {
    mockReducedMotion(false);
    const { container } = render(<HeroCarousel slides={slides} />);
    const swiperEl = container.querySelector(".swiper") as HTMLElement & {
      swiper: { params: { speed: number } };
    };
    expect(swiperEl.swiper.params.speed).toBe(HERO_TRANSITION_MS);
  });

  it("does not autoplay or paginate a single slide", () => {
    const { container } = render(<HeroCarousel slides={[slide(0)]} />);
    tick(HERO_AUTOPLAY_MS * 2);
    expect(activeIndexOf(container)).toBe(0);
    expect(screen.queryByRole("group", { name: "Choose slide" })).toBeNull();
  });
});
