import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  render,
  screen,
  waitFor,
  waitForElementToBeRemoved,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";

import {
  BOOK_NOW_HREF,
  NAV_ITEMS,
  type NavMenuItem,
} from "@/lib/nav/config";
import { Navbar } from "./navbar";
import { REGISTER_HREF, SIGN_IN_HREF } from "@/lib/nav/account";

const nav = vi.hoisted(() => ({ pathname: "/vehicles" }));

vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

// The sign-out server action is exercised in navbar/account.test.tsx.
vi.mock("@/lib/actions/auth", () => ({
  signOut: vi.fn().mockResolvedValue({ success: true }),
}));

function menuConfig(id: string): NavMenuItem {
  const found = NAV_ITEMS.find((item) => item.id === id);
  if (!found || found.type !== "menu") throw new Error(`No menu ${id}`);
  return found;
}

/** Stop jsdom and Next's Link from attempting real navigation on click. */
const preventNavigation = (event: Event) => {
  if ((event.target as Element).closest("a")) event.preventDefault();
};

beforeEach(() => {
  nav.pathname = "/vehicles";
  document.addEventListener("click", preventNavigation, true);
});

afterEach(() => {
  document.removeEventListener("click", preventNavigation, true);
});

const trigger = (name: string) => screen.getByRole("button", { name });
const panel = (name: string) => screen.getByRole("group", { name });
const queryPanel = (name: string) => screen.queryByRole("group", { name });

describe("Navbar structure", () => {
  it("renders the logo, the four items, Book Now and the theme toggle", () => {
    render(<Navbar />);

    expect(
      screen.getByRole("navigation", { name: "Main navigation" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Hilton Rides home" }),
    ).toHaveAttribute("href", "/");
    expect(trigger("Fleet")).toBeInTheDocument();
    expect(trigger("Services")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "About" })).toHaveAttribute(
      "href",
      "/about",
    );
    expect(screen.getByRole("link", { name: "Contact" })).toHaveAttribute(
      "href",
      "/contact",
    );
    expect(screen.getByRole("link", { name: "Book Now" })).toHaveAttribute(
      "href",
      BOOK_NOW_HREF,
    );
    expect(screen.getByRole("button", { name: /^Theme/ })).toBeInTheDocument();
  });

  it("uses disclosure semantics on menu triggers", () => {
    render(<Navbar />);
    const fleet = trigger("Fleet");
    expect(fleet).toHaveAttribute("aria-expanded", "false");
    expect(fleet).toHaveAttribute("aria-controls");
    expect(fleet).not.toHaveAttribute("aria-haspopup");
  });

  it("is transparent at the top of the home page and opaque elsewhere", () => {
    nav.pathname = "/";
    const { unmount } = render(<Navbar />);
    expect(screen.getByTestId("navbar")).toHaveAttribute("data-opaque", "false");
    unmount();

    nav.pathname = "/contact";
    render(<Navbar />);
    expect(screen.getByTestId("navbar")).toHaveAttribute("data-opaque", "true");
  });
});

describe("scroll behaviour", () => {
  /** Scroll, then wait one animation frame so motion measures each step. */
  const scrollTo = async (y: number) => {
    // motion reads the scrolling element's scrollTop; the hook's initial
    // sync reads window.scrollY. jsdom has no layout, so define both.
    Object.defineProperty(window, "scrollY", { value: y, configurable: true });
    Object.defineProperty(document.documentElement, "scrollTop", {
      value: y,
      configurable: true,
    });
    act(() => {
      window.dispatchEvent(new Event("scroll"));
    });
    await new Promise((resolve) => setTimeout(resolve, 60));
  };

  // jsdom reports `document.scrollingElement` as null, which makes motion's
  // scroll tracking a no-op. Point it at the root element for these tests.
  beforeEach(() => {
    Object.defineProperty(document, "scrollingElement", {
      value: document.documentElement,
      configurable: true,
    });
  });

  afterEach(async () => {
    await scrollTo(0);
  });

  it("turns opaque past 24px on the home page, hides on scroll down and reveals on scroll up", async () => {
    nav.pathname = "/";
    render(<Navbar />);
    const bar = screen.getByTestId("navbar");
    expect(bar).toHaveAttribute("data-opaque", "false");

    await scrollTo(300);
    await waitFor(() => expect(bar).toHaveAttribute("data-opaque", "true"));

    await scrollTo(500);
    await waitFor(() => expect(bar).toHaveAttribute("data-hidden", "true"));

    await scrollTo(430);
    await waitFor(() => expect(bar).toHaveAttribute("data-hidden", "false"));

    await scrollTo(0);
    await waitFor(() => expect(bar).toHaveAttribute("data-opaque", "false"));
  });

  it("never hides while a dropdown is open", async () => {
    const user = userEvent.setup();
    nav.pathname = "/";
    render(<Navbar />);
    const bar = screen.getByTestId("navbar");

    await user.click(trigger("Fleet"));
    await screen.findByRole("group", { name: "Fleet" });
    await scrollTo(300);
    await scrollTo(600);
    expect(bar).toHaveAttribute("data-hidden", "false");
    expect(bar).toHaveAttribute("data-opaque", "true");
  });
});

describe("active route", () => {
  it("marks a link item with aria-current=page", () => {
    nav.pathname = "/about";
    render(<Navbar />);
    expect(screen.getByRole("link", { name: "About" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Contact" })).not.toHaveAttribute(
      "aria-current",
    );
    expect(trigger("Fleet")).not.toHaveAttribute("aria-current");
  });

  it.each(["/vehicles", "/vehicles/compare", "/fleet/mercedes-s-class"])(
    "marks the Fleet trigger as current on %s",
    (pathname) => {
      nav.pathname = pathname;
      render(<Navbar />);
      expect(trigger("Fleet")).toHaveAttribute("aria-current", "page");
      expect(trigger("Services")).not.toHaveAttribute("aria-current");
    },
  );

  it("marks nothing as current on the home page", () => {
    nav.pathname = "/";
    render(<Navbar />);
    expect(document.querySelector("[aria-current]")).toBeNull();
  });
});

describe("dropdown panels", () => {
  it.each(["fleet", "services"])(
    "%s panel lists exactly the config entries with label and description",
    async (id) => {
      const user = userEvent.setup();
      render(<Navbar />);
      const config = menuConfig(id);

      await user.click(trigger(config.label));
      const group = await screen.findByRole("group", { name: config.label });
      const links = within(group).getAllByRole("link");

      expect(links.map((link) => link.getAttribute("href"))).toEqual(
        config.entries.map((entry) => entry.href),
      );
      config.entries.forEach((entry, index) => {
        expect(links[index]).toHaveAccessibleName(entry.label);
        expect(links[index]).toHaveAccessibleDescription(entry.description);
      });
      expect(trigger(config.label)).toHaveAttribute("aria-expanded", "true");
    },
  );

  it("omits Self-Drive Rental when selfDriveEnabled is false", async () => {
    const user = userEvent.setup();
    render(<Navbar selfDriveEnabled={false} />);

    await user.click(trigger("Services"));
    const group = await screen.findByRole("group", { name: "Services" });
    expect(within(group).queryByRole("link", { name: "Self-Drive Rental" })).toBeNull();
    expect(within(group).getByRole("link", { name: "Airport Transfers" })).toBeInTheDocument();
  });

  it("includes Self-Drive Rental by default", async () => {
    const user = userEvent.setup();
    render(<Navbar />);

    await user.click(trigger("Services"));
    const group = await screen.findByRole("group", { name: "Services" });
    expect(within(group).getByRole("link", { name: "Self-Drive Rental" })).toBeInTheDocument();
  });

  it("opens on hover after a short intent delay and closes after a grace period", async () => {
    const user = userEvent.setup();
    render(<Navbar />);

    const startedAt = performance.now();
    await user.hover(trigger("Fleet"));
    await screen.findByRole("group", { name: "Fleet" });
    expect(performance.now() - startedAt).toBeGreaterThanOrEqual(60);

    // Moving into the panel keeps it open.
    await user.hover(within(panel("Fleet")).getAllByRole("link")[0]);
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(queryPanel("Fleet")).toBeInTheDocument();

    await user.unhover(within(panel("Fleet")).getAllByRole("link")[0]);
    await waitFor(() => expect(queryPanel("Fleet")).toBeNull(), {
      timeout: 2000,
    });
  });

  it("switches between menus with one shared panel surface", async () => {
    const user = userEvent.setup();
    render(<Navbar />);

    await user.click(trigger("Fleet"));
    await screen.findByRole("group", { name: "Fleet" });
    await user.hover(trigger("Services"));

    await screen.findByRole("group", { name: "Services" });
    await waitFor(() => expect(queryPanel("Fleet")).toBeNull());
    expect(document.querySelectorAll("[data-navbar-panel]")).toHaveLength(1);
    expect(trigger("Services")).toHaveAttribute("aria-expanded", "true");
    expect(trigger("Fleet")).toHaveAttribute("aria-expanded", "false");
  });

  it("closes on a pointer press outside", async () => {
    const user = userEvent.setup();
    render(<Navbar />);

    await user.click(trigger("Fleet"));
    await screen.findByRole("group", { name: "Fleet" });

    await user.click(document.body);
    await waitFor(() => expect(queryPanel("Fleet")).toBeNull());
    expect(trigger("Fleet")).toHaveAttribute("aria-expanded", "false");
  });

  it("stays open after a click on the trigger that opened it by hover, and closes on the next click", async () => {
    const user = userEvent.setup();
    render(<Navbar />);

    await user.hover(trigger("Fleet"));
    await screen.findByRole("group", { name: "Fleet" });
    await user.click(trigger("Fleet"));
    await user.unhover(trigger("Fleet"));
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(queryPanel("Fleet")).toBeInTheDocument();

    await user.click(trigger("Fleet"));
    await waitFor(() => expect(queryPanel("Fleet")).toBeNull());
  });
});

describe("keyboard tab order", () => {
  // jsdom applies no CSS, so the responsive `hidden`/`lg:flex` wrappers do not
  // remove anything from the tab sequence here. The order below is the DOM
  // order a keyboard user meets on a wide viewport, followed by the mobile
  // menu button (hidden at lg and above in a real browser).
  const EXPECTED_ORDER: Array<string | RegExp> = [
    "Hilton Rides home",
    "Fleet",
    "Services",
    "About",
    "Contact",
    /^Call /,
    /^Theme/,
    "Sign in",
    "Register",
    "Book Now",
    "Open menu",
  ];

  it("tabs through the bar in visual order and Shift+Tab reverses it", async () => {
    const user = userEvent.setup();
    render(<Navbar />);

    const visited: HTMLElement[] = [];
    for (const name of EXPECTED_ORDER) {
      await user.tab();
      const focused = document.activeElement as HTMLElement;
      expect(focused).toHaveAccessibleName(name);
      visited.push(focused);
    }

    for (let i = visited.length - 2; i >= 0; i -= 1) {
      await user.tab({ shift: true });
      // Focusing the Theme_Toggle swaps its placeholder for the lazily loaded
      // Radix trigger in the same place; a replaced element is checked by name.
      if (visited[i].isConnected) expect(visited[i]).toHaveFocus();
      expect(document.activeElement).toHaveAccessibleName(EXPECTED_ORDER[i]);
    }
  });

  it("does not open a dropdown just because its trigger receives focus", async () => {
    const user = userEvent.setup();
    render(<Navbar />);

    await user.tab(); // logo
    await user.tab(); // Fleet
    expect(trigger("Fleet")).toHaveFocus();
    expect(trigger("Fleet")).toHaveAttribute("aria-expanded", "false");
    expect(queryPanel("Fleet")).toBeNull();
  });
});

describe("dropdown keyboard behaviour", () => {
  it.each([["{Enter}"], [" "], ["{ArrowDown}"]])(
    "%j on the trigger opens the panel and focuses the first item",
    async (key) => {
      const user = userEvent.setup();
      render(<Navbar />);

      trigger("Fleet").focus();
      await user.keyboard(key);

      const group = await screen.findByRole("group", { name: "Fleet" });
      const links = within(group).getAllByRole("link");
      await waitFor(() => expect(links[0]).toHaveFocus());
    },
  );

  it("moves focus with ArrowDown, ArrowUp, Home and End", async () => {
    const user = userEvent.setup();
    render(<Navbar />);

    trigger("Fleet").focus();
    await user.keyboard("{Enter}");
    const links = within(await screen.findByRole("group", { name: "Fleet" })).getAllByRole("link");
    await waitFor(() => expect(links[0]).toHaveFocus());

    await user.keyboard("{ArrowDown}");
    expect(links[1]).toHaveFocus();
    await user.keyboard("{End}");
    expect(links[links.length - 1]).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(links[0]).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(links[links.length - 1]).toHaveFocus();
    await user.keyboard("{Home}");
    expect(links[0]).toHaveFocus();
  });

  it("Escape closes the panel and returns focus to the trigger", async () => {
    const user = userEvent.setup();
    render(<Navbar />);

    trigger("Services").focus();
    await user.keyboard("{Enter}");
    const links = within(await screen.findByRole("group", { name: "Services" })).getAllByRole("link");
    await waitFor(() => expect(links[0]).toHaveFocus());

    await user.keyboard("{Escape}");
    await waitFor(() => expect(queryPanel("Services")).toBeNull());
    expect(trigger("Services")).toHaveFocus();
    expect(trigger("Services")).toHaveAttribute("aria-expanded", "false");
  });

  it("Tab out of the panel closes it", async () => {
    const user = userEvent.setup();
    render(<Navbar />);

    trigger("Services").focus();
    await user.keyboard("{Enter}");
    const links = within(await screen.findByRole("group", { name: "Services" })).getAllByRole("link");
    await waitFor(() => expect(links[0]).toHaveFocus());

    await user.keyboard("{End}");
    await user.tab();
    await waitFor(() => expect(queryPanel("Services")).toBeNull());
    expect(links[links.length - 1]).not.toHaveFocus();
  });
});

describe("mobile drawer", () => {
  const openDrawer = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    return screen.findByRole("dialog");
  };

  it("has a 44px menu button with state attributes", () => {
    render(<Navbar />);
    const toggle = screen.getByRole("button", { name: "Open menu" });
    expect(toggle).toHaveClass("min-h-11", "min-w-11");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", "mobile-menu");
  });

  it("opens a labelled modal dialog with every item, theme toggle, Sign in / Register and Book Now", async () => {
    const user = userEvent.setup();
    render(<Navbar />);
    const dialog = await openDrawer(user);

    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("id", "mobile-menu");
    expect(dialog).toHaveAccessibleName("Menu");
    expect(within(dialog).getByRole("link", { name: "About" })).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "Contact" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Fleet" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Services" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: /^Theme/ })).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "Sign in" })).toHaveAttribute("href", SIGN_IN_HREF);
    expect(within(dialog).getByRole("link", { name: "Register" })).toHaveAttribute("href", REGISTER_HREF);
    expect(within(dialog).getByRole("link", { name: "Book Now" })).toHaveAttribute("href", BOOK_NOW_HREF);
    expect(within(dialog).getByRole("button", { name: "Close menu" })).toHaveClass("min-h-11");
  });

  it("expands the Fleet and Services groups", async () => {
    const user = userEvent.setup();
    nav.pathname = "/contact";
    render(<Navbar />);
    const dialog = await openDrawer(user);

    const fleet = within(dialog).getByRole("button", { name: "Fleet" });
    expect(fleet).toHaveAttribute("aria-expanded", "false");
    expect(within(dialog).queryByRole("link", { name: "Luxury SUVs" })).toBeNull();

    await user.click(fleet);
    expect(fleet).toHaveAttribute("aria-expanded", "true");
    const entryLinks = await within(dialog).findAllByRole("link", { name: /Luxury SUVs|Electric Vehicles/ });
    expect(entryLinks).toHaveLength(2);

    await user.click(fleet);
    await waitFor(() =>
      expect(within(dialog).queryByRole("link", { name: "Luxury SUVs" })).toBeNull(),
    );
  });

  it("locks body scroll and keeps focus inside the drawer", async () => {
    const user = userEvent.setup();
    render(<Navbar />);
    const dialog = await openDrawer(user);

    expect(document.body).toHaveAttribute("data-scroll-locked");
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));
    for (let i = 0; i < 25; i += 1) {
      await user.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }
  });

  it("Escape closes it, unlocks scroll and returns focus to the menu button", async () => {
    const user = userEvent.setup();
    render(<Navbar />);
    const dialog = await openDrawer(user);

    await user.keyboard("{Escape}");
    await waitForElementToBeRemoved(dialog);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Open menu" })).toHaveFocus(),
    );
    expect(document.body).not.toHaveAttribute("data-scroll-locked");
  });

  it("the close button closes it and returns focus to the menu button", async () => {
    const user = userEvent.setup();
    render(<Navbar />);
    const dialog = await openDrawer(user);

    await user.click(within(dialog).getByRole("button", { name: "Close menu" }));
    await waitForElementToBeRemoved(dialog);
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Open menu" })).toHaveFocus(),
    );
  });

  it("activating a link closes it", async () => {
    const user = userEvent.setup();
    render(<Navbar />);
    const dialog = await openDrawer(user);

    await user.click(within(dialog).getByRole("link", { name: "Contact" }));
    await waitForElementToBeRemoved(dialog);
  });

  it("closes on route change", async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Navbar />);
    const dialog = await openDrawer(user);

    nav.pathname = "/about";
    rerender(<Navbar />);
    await waitForElementToBeRemoved(dialog);
  });
});

describe("links", () => {
  it("renders no href outside the nav config, Book Now, the logo, the sign-in/register links and contact links", async () => {
    const user = userEvent.setup();
    render(<Navbar />);

    const allowed = new Set<string>([
      "/",
      BOOK_NOW_HREF,
      SIGN_IN_HREF,
      REGISTER_HREF,
    ]);
    for (const item of NAV_ITEMS) {
      allowed.add(item.href);
      if (item.type === "menu") item.entries.forEach((e) => allowed.add(e.href));
    }
    const isAllowed = (href: string) =>
      allowed.has(href) || href.startsWith("tel:") || href.startsWith("mailto:");

    const seen = new Set<string>();
    const collect = () =>
      document.querySelectorAll("a[href]").forEach((a) => seen.add(a.getAttribute("href")!));

    collect();
    for (const name of ["Fleet", "Services"]) {
      await user.click(trigger(name));
      await screen.findByRole("group", { name });
      collect();
    }
    await user.click(document.body);
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const dialog = await screen.findByRole("dialog");
    for (const name of ["Fleet", "Services"]) {
      await user.click(within(dialog).getByRole("button", { name }));
    }
    collect();

    const outside = [...seen].filter((href) => !isAllowed(href));
    expect(outside).toEqual([]);
    expect(seen.size).toBeGreaterThan(15);
  });
});

describe("hydration", () => {
  it("hydrates server markup without console errors", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      const html = renderToString(<Navbar />);
      const container = document.createElement("div");
      container.innerHTML = html;
      document.body.appendChild(container);

      let root!: ReturnType<typeof hydrateRoot>;
      await act(async () => {
        root = hydrateRoot(container, <Navbar />);
      });

      expect(errors).not.toHaveBeenCalled();
      expect(container.querySelector("nav")).not.toBeNull();
      await act(async () => root.unmount());
      container.remove();
    } finally {
      errors.mockRestore();
    }
  });
});
