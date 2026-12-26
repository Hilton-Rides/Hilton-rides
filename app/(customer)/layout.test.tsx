import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  getEffectivePermissions: vi.fn(),
  loadSystemSettings: vi.fn(),
  getUnreadNotificationCount: vi.fn(),
  navbarProps: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/auth/server", () => ({
  getEffectivePermissions: mocks.getEffectivePermissions,
}));
vi.mock("@/lib/settings/server", () => ({
  loadSystemSettings: mocks.loadSystemSettings,
}));
vi.mock("@/lib/actions/notifications", () => ({
  getUnreadNotificationCount: mocks.getUnreadNotificationCount,
}));
vi.mock("@/components/shared/navbar", () => ({
  Navbar: (props: Record<string, unknown>) => {
    mocks.navbarProps(props);
    return <div data-testid="navbar-stub" />;
  },
}));
vi.mock("@/components/shared/whatsapp-button", () => ({
  WhatsAppButton: () => null,
}));

import CustomerLayout from "./layout";

async function renderLayout() {
  render(await CustomerLayout({ children: <p>page body</p> }));
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.getEffectivePermissions.mockResolvedValue(new Set());
  mocks.loadSystemSettings.mockResolvedValue({ selfDriveEnabled: true });
});

describe("CustomerLayout", () => {
  it("passes the server-resolved session, staff status, unread count and self-drive policy to the Navbar", async () => {
    mocks.createClient.mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: {
            user: {
              id: "u1",
              email: "sam@example.com",
              user_metadata: { full_name: "Sam Staff" },
            },
          },
          error: null,
        }),
      },
    });
    mocks.getEffectivePermissions.mockResolvedValue(new Set(["bookings.read"]));
    mocks.getUnreadNotificationCount.mockResolvedValue({
      success: true,
      data: { count: 7 },
    });
    mocks.loadSystemSettings.mockResolvedValue({ selfDriveEnabled: false });

    await renderLayout();

    expect(mocks.navbarProps).toHaveBeenCalledWith({
      session: { id: "u1", name: "Sam Staff", email: "sam@example.com" },
      isStaff: true,
      unreadCount: 7,
      selfDriveEnabled: false,
    });
    expect(screen.getByText("page body")).toBeInTheDocument();
  });

  it("renders signed out instead of crashing when the session lookup throws", async () => {
    mocks.createClient.mockRejectedValue(new Error("cookies unavailable"));

    await renderLayout();

    expect(screen.getByTestId("navbar-stub")).toBeInTheDocument();
    expect(mocks.navbarProps).toHaveBeenCalledWith({
      session: null,
      isStaff: false,
      unreadCount: 0,
      selfDriveEnabled: true,
    });
    expect(screen.getByText("page body")).toBeInTheDocument();
  });

  it("does not add a second top offset (the Navbar renders its own spacer)", async () => {
    mocks.createClient.mockRejectedValue(new Error("x"));
    await renderLayout();

    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("id", "main-content");
    expect(main.className).not.toMatch(/\bpt-/);
  });
});
