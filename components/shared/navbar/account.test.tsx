import { act } from "react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";

import {
  REGISTER_HREF,
  SIGN_IN_HREF,
  type NavbarSession,
} from "@/lib/nav/account";
import { Navbar, type NavbarProps } from "../navbar";
import { SIGN_OUT_ERROR_MESSAGE } from "./use-sign-out";

const mocks = vi.hoisted(() => ({
  pathname: "/vehicles",
  push: vi.fn(),
  refresh: vi.fn(),
  signOut: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));

vi.mock("@/lib/actions/auth", () => ({
  signOut: mocks.signOut,
}));

const JANE: NavbarSession = {
  id: "user-1",
  name: "Jane Doe",
  email: "jane@example.com",
};

/** Stop jsdom and Next's Link from attempting real navigation on click. */
const preventNavigation = (event: Event) => {
  if ((event.target as Element).closest("a")) event.preventDefault();
};

beforeEach(() => {
  mocks.pathname = "/vehicles";
  mocks.push.mockReset();
  mocks.refresh.mockReset();
  mocks.signOut.mockReset();
  mocks.signOut.mockResolvedValue({ success: true });
  document.addEventListener("click", preventNavigation, true);
});

afterEach(() => {
  document.removeEventListener("click", preventNavigation, true);
});

const renderNavbar = (props: NavbarProps = {}) =>
  render(<Navbar session={JANE} {...props} />);

const accountTrigger = () =>
  screen.getByRole("button", { name: /^Account menu/ });
const queryMenu = () => screen.queryByRole("group", { name: "Account" });

async function openMenu(user: ReturnType<typeof userEvent.setup>) {
  await user.click(accountTrigger());
  return screen.findByRole("group", { name: "Account" });
}

/** A promise the test resolves or rejects on demand. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("signed out", () => {
  it("shows Sign in and Register links and no account menu", () => {
    render(<Navbar />);
    const nav = screen.getByRole("navigation", { name: "Main navigation" });
    expect(within(nav).getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      SIGN_IN_HREF,
    );
    expect(within(nav).getByRole("link", { name: "Register" })).toHaveAttribute(
      "href",
      REGISTER_HREF,
    );
    expect(screen.queryByRole("button", { name: /^Account menu/ })).toBeNull();
  });

  it("ignores staff props without a session", () => {
    render(<Navbar session={null} isStaff unreadCount={4} />);
    expect(screen.queryByTestId("account-badge")).toBeNull();
    expect(screen.getByRole("link", { name: "Sign in" })).toBeInTheDocument();
  });
});

describe("signed in", () => {
  it("shows the account trigger with initials and name instead of Sign in", () => {
    renderNavbar();
    const trigger = accountTrigger();
    expect(trigger).toHaveAccessibleName("Account menu for Jane Doe");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveAttribute("aria-controls");
    expect(within(trigger).getByText("JD")).toBeInTheDocument();
    expect(within(trigger).getByText("Jane")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Register" })).toBeNull();
  });

  it("opens an animated menu with the dashboard link and Sign out", async () => {
    const user = userEvent.setup();
    renderNavbar();
    const menu = await openMenu(user);

    expect(accountTrigger()).toHaveAttribute("aria-expanded", "true");
    expect(
      within(menu).getByRole("link", { name: "My Dashboard" }),
    ).toHaveAttribute("href", "/dashboard");
    expect(
      within(menu).getByRole("button", { name: "Sign out" }),
    ).toBeEnabled();
    expect(within(menu).getByText("jane@example.com")).toBeInTheDocument();
  });

  it("shows the admin link to staff only", async () => {
    const user = userEvent.setup();
    const { unmount } = renderNavbar({ isStaff: true });
    const staffMenu = await openMenu(user);
    expect(
      within(staffMenu).getByRole("link", { name: "Admin Dashboard" }),
    ).toHaveAttribute("href", "/admin");
    unmount();

    renderNavbar({ isStaff: false });
    const customerMenu = await openMenu(user);
    expect(
      within(customerMenu).queryByRole("link", { name: "Admin Dashboard" }),
    ).toBeNull();
  });
});

describe("staff notification badge", () => {
  it("shows the count and includes it in the accessible name", () => {
    renderNavbar({ isStaff: true, unreadCount: 3 });
    expect(screen.getByTestId("account-badge")).toHaveTextContent("3");
    expect(accountTrigger()).toHaveAccessibleName(
      "Account menu for Jane Doe, 3 unread notifications",
    );
  });

  it("uses the singular for one notification", () => {
    renderNavbar({ isStaff: true, unreadCount: 1 });
    expect(accountTrigger()).toHaveAccessibleName(
      "Account menu for Jane Doe, 1 unread notification",
    );
  });

  it("shows 99 as is and caps larger counts at 99+", () => {
    const { unmount } = renderNavbar({ isStaff: true, unreadCount: 99 });
    expect(screen.getByTestId("account-badge")).toHaveTextContent(/^99$/);
    unmount();

    renderNavbar({ isStaff: true, unreadCount: 250 });
    expect(screen.getByTestId("account-badge")).toHaveTextContent("99+");
    expect(accountTrigger()).toHaveAccessibleName(
      "Account menu for Jane Doe, 99+ unread notifications",
    );
  });

  it("shows no badge for staff with no unread notifications", () => {
    renderNavbar({ isStaff: true, unreadCount: 0 });
    expect(screen.queryByTestId("account-badge")).toBeNull();
    expect(accountTrigger()).toHaveAccessibleName("Account menu for Jane Doe");
  });

  it("shows no badge for non-staff even with a count", () => {
    renderNavbar({ isStaff: false, unreadCount: 7 });
    expect(screen.queryByTestId("account-badge")).toBeNull();
    expect(accountTrigger()).toHaveAccessibleName("Account menu for Jane Doe");
  });
});

describe("account menu keyboard and pointer behaviour", () => {
  it("Enter opens it and focuses the first item", async () => {
    const user = userEvent.setup();
    renderNavbar({ isStaff: true });
    accountTrigger().focus();
    await user.keyboard("{Enter}");

    const menu = await screen.findByRole("group", { name: "Account" });
    await waitFor(() =>
      expect(within(menu).getByRole("link", { name: "My Dashboard" })).toHaveFocus(),
    );
  });

  it("Space opens it and focuses the first item", async () => {
    const user = userEvent.setup();
    renderNavbar();
    accountTrigger().focus();
    await user.keyboard(" ");

    const menu = await screen.findByRole("group", { name: "Account" });
    await waitFor(() =>
      expect(within(menu).getByRole("link", { name: "My Dashboard" })).toHaveFocus(),
    );
  });

  it("sits between the theme toggle and Book Now in the tab order", async () => {
    const user = userEvent.setup();
    renderNavbar();
    screen.getByRole("button", { name: /^Theme/ }).focus();

    await user.tab();
    expect(accountTrigger()).toHaveFocus();
    expect(accountTrigger()).toHaveAttribute("aria-expanded", "false");
    await user.tab();
    expect(screen.getByRole("link", { name: "Book Now" })).toHaveFocus();
  });

  it("ArrowDown on the trigger opens it; arrows, Home and End move between items", async () => {
    const user = userEvent.setup();
    renderNavbar({ isStaff: true });
    accountTrigger().focus();
    await user.keyboard("{ArrowDown}");

    const menu = await screen.findByRole("group", { name: "Account" });
    const dashboard = within(menu).getByRole("link", { name: "My Dashboard" });
    const admin = within(menu).getByRole("link", { name: "Admin Dashboard" });
    const signOut = within(menu).getByRole("button", { name: "Sign out" });
    await waitFor(() => expect(dashboard).toHaveFocus());

    for (const name of ["My Bookings", "Favourites", "Profile"]) {
      await user.keyboard("{ArrowDown}");
      expect(within(menu).getByRole("link", { name })).toHaveFocus();
    }
    await user.keyboard("{ArrowDown}");
    expect(admin).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(signOut).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(dashboard).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(signOut).toHaveFocus();
    await user.keyboard("{Home}");
    expect(dashboard).toHaveFocus();
    await user.keyboard("{End}");
    expect(signOut).toHaveFocus();
  });

  it("Escape closes it and returns focus to the trigger", async () => {
    const user = userEvent.setup();
    renderNavbar();
    accountTrigger().focus();
    await user.keyboard("{Enter}");
    const menu = await screen.findByRole("group", { name: "Account" });
    await waitFor(() =>
      expect(within(menu).getByRole("link", { name: "My Dashboard" })).toHaveFocus(),
    );

    await user.keyboard("{Escape}");
    expect(accountTrigger()).toHaveFocus();
    expect(accountTrigger()).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(queryMenu()).toBeNull());
  });

  it("a click outside closes it", async () => {
    const user = userEvent.setup();
    renderNavbar();
    await openMenu(user);

    await user.click(document.body);
    await waitFor(() => expect(queryMenu()).toBeNull());
    expect(accountTrigger()).toHaveAttribute("aria-expanded", "false");
  });

  it("moving focus out of the menu closes it", async () => {
    const user = userEvent.setup();
    renderNavbar();
    await openMenu(user);
    act(() => {
      screen.getByRole("link", { name: "Book Now" }).focus();
    });

    await waitFor(() => expect(queryMenu()).toBeNull());
  });

  it("following a link closes it", async () => {
    const user = userEvent.setup();
    renderNavbar();
    const menu = await openMenu(user);

    await user.click(within(menu).getByRole("link", { name: "My Dashboard" }));
    await waitFor(() => expect(queryMenu()).toBeNull());
  });
});

describe("sign-out flow (desktop menu)", () => {
  const signOutButton = () =>
    within(screen.getByRole("group", { name: "Account" })).getByRole("button", {
      name: /Sign(ing)? out/,
    });

  it("awaits the action, then pushes / and refreshes, and closes the menu", async () => {
    const user = userEvent.setup();
    const action = deferred<{ success: boolean }>();
    mocks.signOut.mockReturnValue(action.promise);
    renderNavbar();
    await openMenu(user);

    await user.click(signOutButton());

    // Pending: busy, disabled, relabelled, and nothing navigated yet.
    await waitFor(() => expect(signOutButton()).toBeDisabled());
    expect(signOutButton()).toHaveAttribute("aria-busy", "true");
    expect(signOutButton()).toHaveTextContent("Signing out");
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();

    await act(async () => {
      action.resolve({ success: true });
    });

    expect(mocks.push).toHaveBeenCalledTimes(1);
    expect(mocks.push).toHaveBeenCalledWith("/");
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(mocks.push.mock.invocationCallOrder[0]).toBeLessThan(
      mocks.refresh.mock.invocationCallOrder[0],
    );
    await waitFor(() => expect(queryMenu()).toBeNull());
  });

  it("does not submit twice while pending", async () => {
    const user = userEvent.setup();
    const action = deferred<{ success: boolean }>();
    mocks.signOut.mockReturnValue(action.promise);
    renderNavbar();
    await openMenu(user);
    const button = signOutButton();

    fireEvent.click(button);
    fireEvent.click(button);
    await user.click(button);

    expect(mocks.signOut).toHaveBeenCalledTimes(1);
    await act(async () => {
      action.resolve({ success: true });
    });
    expect(mocks.push).toHaveBeenCalledTimes(1);
  });

  it("keeps the user on the page, re-enables the control and alerts on an error result", async () => {
    const user = userEvent.setup();
    mocks.signOut.mockResolvedValue({ success: false, error: "Network down" });
    renderNavbar();
    await openMenu(user);

    await user.click(signOutButton());

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Network down");
    expect(signOutButton()).toBeEnabled();
    expect(signOutButton()).toHaveAttribute("aria-busy", "false");
    expect(signOutButton()).toHaveFocus();
    expect(mocks.push).not.toHaveBeenCalled();
    expect(mocks.refresh).not.toHaveBeenCalled();
    expect(queryMenu()).toBeInTheDocument();

    // Not stuck: a retry works and clears the error.
    mocks.signOut.mockResolvedValue({ success: true });
    await user.click(signOutButton());
    expect(mocks.signOut).toHaveBeenCalledTimes(2);
    expect(mocks.push).toHaveBeenCalledWith("/");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("handles a thrown error the same way", async () => {
    const user = userEvent.setup();
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.signOut.mockRejectedValue(new Error("boom"));
    try {
      renderNavbar();
      await openMenu(user);

      await user.click(signOutButton());

      expect(await screen.findByRole("alert")).toHaveTextContent(
        SIGN_OUT_ERROR_MESSAGE,
      );
      expect(signOutButton()).toBeEnabled();
      expect(mocks.push).not.toHaveBeenCalled();
    } finally {
      errors.mockRestore();
    }
  });

  it("uses a default message when the error result has none", async () => {
    const user = userEvent.setup();
    mocks.signOut.mockResolvedValue({ success: false });
    renderNavbar();
    await openMenu(user);

    await user.click(signOutButton());
    expect(await screen.findByRole("alert")).toHaveTextContent(
      SIGN_OUT_ERROR_MESSAGE,
    );
  });
});

describe("drawer account section", () => {
  async function openDrawer(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    return screen.findByRole("dialog");
  }

  it("shows the signed-in user, links and Sign out", async () => {
    const user = userEvent.setup();
    renderNavbar();
    const dialog = await openDrawer(user);
    const section = within(dialog).getByRole("region", { name: "Account" });

    expect(within(section).getByText("Jane Doe")).toBeInTheDocument();
    expect(within(section).getByText("jane@example.com")).toBeInTheDocument();
    expect(
      within(section).getByRole("link", { name: "My Dashboard" }),
    ).toHaveAttribute("href", "/dashboard");
    expect(
      within(section).getByRole("button", { name: "Sign out" }),
    ).toBeEnabled();
    expect(
      within(section).queryByRole("link", { name: /Admin Dashboard/ }),
    ).toBeNull();
    expect(within(dialog).queryByRole("link", { name: "Sign in" })).toBeNull();
  });

  it("shows the admin link and unread count for staff", async () => {
    const user = userEvent.setup();
    renderNavbar({ isStaff: true, unreadCount: 120 });
    const dialog = await openDrawer(user);

    const admin = within(dialog).getByRole("link", {
      name: "Admin Dashboard, 99+ unread notifications",
    });
    expect(admin).toHaveAttribute("href", "/admin");
    expect(within(admin).getByTestId("drawer-account-badge")).toHaveTextContent(
      "99+",
    );
  });

  it("signs out, closes the drawer, then pushes / and refreshes", async () => {
    const user = userEvent.setup();
    renderNavbar();
    const dialog = await openDrawer(user);

    await user.click(within(dialog).getByRole("button", { name: "Sign out" }));

    await waitFor(() => expect(mocks.push).toHaveBeenCalledWith("/"));
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("keeps the drawer open and alerts when sign-out fails", async () => {
    const user = userEvent.setup();
    mocks.signOut.mockResolvedValue({ success: false, error: "Nope" });
    renderNavbar();
    const dialog = await openDrawer(user);

    await user.click(within(dialog).getByRole("button", { name: "Sign out" }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Nope");
    expect(
      within(dialog).getByRole("button", { name: "Sign out" }),
    ).toBeEnabled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(mocks.push).not.toHaveBeenCalled();
  });
});

describe("hydration with a session", () => {
  it("hydrates server markup for a signed-in staff user without console errors", async () => {
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    const element = (
      <Navbar session={JANE} isStaff unreadCount={5} selfDriveEnabled />
    );
    try {
      const html = renderToString(element);
      expect(html).toContain("Account menu for Jane Doe, 5 unread notifications");
      const container = document.createElement("div");
      container.innerHTML = html;
      document.body.appendChild(container);

      let root!: ReturnType<typeof hydrateRoot>;
      await act(async () => {
        root = hydrateRoot(container, element);
      });

      expect(errors).not.toHaveBeenCalled();
      await act(async () => root.unmount());
      container.remove();
    } finally {
      errors.mockRestore();
    }
  });
});
