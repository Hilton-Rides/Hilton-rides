import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  getEffectivePermissions: vi.fn(),
  loadSystemSettings: vi.fn(),
  getUnreadNotificationCount: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("./server", () => ({
  getEffectivePermissions: mocks.getEffectivePermissions,
}));
vi.mock("@/lib/settings/server", () => ({
  loadSystemSettings: mocks.loadSystemSettings,
}));
vi.mock("@/lib/actions/notifications", () => ({
  getUnreadNotificationCount: mocks.getUnreadNotificationCount,
}));

import { getNavbarState } from "./navbar-session";

const USER = {
  id: "u1",
  email: "jane@example.com",
  user_metadata: { full_name: "Jane Doe" },
  // Must never reach the navbar.
  app_metadata: { provider: "email" },
  aud: "authenticated",
};

function clientFor(user: unknown, error: unknown = null) {
  return {
    auth: { getUser: vi.fn().mockResolvedValue({ data: { user }, error }) },
  };
}

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  for (const mock of Object.values(mocks)) mock.mockReset();
  mocks.createClient.mockResolvedValue(clientFor(USER));
  mocks.getEffectivePermissions.mockResolvedValue(new Set());
  mocks.loadSystemSettings.mockResolvedValue({ selfDriveEnabled: true });
  mocks.getUnreadNotificationCount.mockResolvedValue({
    success: true,
    data: { count: 4 },
  });
});

describe("getNavbarState", () => {
  it("returns signed out when there is no user", async () => {
    mocks.createClient.mockResolvedValue(clientFor(null));
    await expect(getNavbarState()).resolves.toEqual({
      session: null,
      isStaff: false,
      unreadCount: 0,
      selfDriveEnabled: true,
    });
    expect(mocks.getUnreadNotificationCount).not.toHaveBeenCalled();
  });

  it("returns signed out when the auth call reports an error", async () => {
    mocks.createClient.mockResolvedValue(
      clientFor(null, { message: "jwt expired" }),
    );
    expect((await getNavbarState()).session).toBeNull();
  });

  it("renders signed out instead of throwing when the client cannot be created", async () => {
    mocks.createClient.mockRejectedValue(new Error("cookies unavailable"));
    await expect(getNavbarState()).resolves.toMatchObject({
      session: null,
      isStaff: false,
      unreadCount: 0,
    });
  });

  it("renders signed out instead of throwing when getUser throws", async () => {
    mocks.createClient.mockResolvedValue({
      auth: { getUser: vi.fn().mockRejectedValue(new Error("network")) },
    });
    await expect(getNavbarState()).resolves.toMatchObject({ session: null });
  });

  it("maps a customer to the minimal session and skips the unread query", async () => {
    const state = await getNavbarState();
    expect(state.session).toEqual({
      id: "u1",
      name: "Jane Doe",
      email: "jane@example.com",
    });
    expect(Object.keys(state.session!).sort()).toEqual(["email", "id", "name"]);
    expect(state.isStaff).toBe(false);
    expect(state.unreadCount).toBe(0);
    expect(mocks.getUnreadNotificationCount).not.toHaveBeenCalled();
  });

  it("marks users with an admin permission as staff and reads their unread count", async () => {
    mocks.getEffectivePermissions.mockResolvedValue(new Set(["vehicles.read"]));
    const state = await getNavbarState();
    expect(state.isStaff).toBe(true);
    expect(state.unreadCount).toBe(4);
    expect(mocks.getEffectivePermissions).toHaveBeenCalledWith(
      "u1",
      expect.anything(),
    );
  });

  it("uses 0 when the unread count fails or throws", async () => {
    mocks.getEffectivePermissions.mockResolvedValue(new Set(["vehicles.read"]));
    mocks.getUnreadNotificationCount.mockResolvedValue({ success: false });
    expect((await getNavbarState()).unreadCount).toBe(0);

    mocks.getUnreadNotificationCount.mockRejectedValue(new Error("db"));
    const state = await getNavbarState();
    expect(state.unreadCount).toBe(0);
    expect(state.isStaff).toBe(true);
  });

  it("stays signed in but not staff when the permission lookup throws", async () => {
    mocks.getEffectivePermissions.mockRejectedValue(new Error("rls"));
    const state = await getNavbarState();
    expect(state.session?.id).toBe("u1");
    expect(state.isStaff).toBe(false);
    expect(mocks.getUnreadNotificationCount).not.toHaveBeenCalled();
  });

  it("reads self_drive_enabled and falls back to true when it cannot", async () => {
    mocks.loadSystemSettings.mockResolvedValue({ selfDriveEnabled: false });
    expect((await getNavbarState()).selfDriveEnabled).toBe(false);

    mocks.loadSystemSettings.mockRejectedValue(new Error("db"));
    expect((await getNavbarState()).selfDriveEnabled).toBe(true);
  });
});
