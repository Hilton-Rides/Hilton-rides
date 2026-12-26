/**
 * FavouriteToggle island (premium-redesign task 9.5).
 *
 * The server action and the router are replaced at the module boundary; the
 * toast is the real sonner Toaster used by the app.
 *
 * **Validates: Requirements 18.1, 18.2, 18.3, 18.7**
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
import { Toaster } from "sonner";
import type { ToggleFavouriteResult } from "@/lib/fleet/server/favourites";
import { FAVOURITE_ERROR_TITLE, FavouriteToggle, favouriteLabel } from "./favourite-toggle";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  toggleFavourite: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/lib/fleet/server/favourites", () => ({
  toggleFavourite: mocks.toggleFavourite,
}));

const VEHICLE_ID = "00000000-0000-4000-8000-000000000001";
const NAME = "Lexus LX 600";

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function renderToggle(props: { initialFavourited?: boolean; signedIn?: boolean } = {}) {
  return render(
    <>
      <FavouriteToggle
        vehicleId={VEHICLE_ID}
        vehicleName={NAME}
        initialFavourited={props.initialFavourited ?? false}
        signedIn={props.signedIn ?? true}
      />
      <Toaster />
    </>,
  );
}

const toggle = () => screen.getByTestId("favourite-toggle");

beforeEach(() => {
  mocks.push.mockReset();
  mocks.toggleFavourite.mockReset();
  window.history.replaceState(null, "", "/vehicles?category=suv");
});

afterEach(cleanup);

describe("FavouriteToggle", () => {
  it("names the action and exposes aria-pressed for each state", () => {
    renderToggle({ initialFavourited: false });
    expect(screen.getByRole("button", { name: `Add ${NAME} to favourites` })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    cleanup();

    renderToggle({ initialFavourited: true });
    const saved = screen.getByRole("button", { name: `Remove ${NAME} from favourites` });
    expect(saved).toHaveAttribute("aria-pressed", "true");
    // 44px touch target (size-11).
    expect(saved.className).toContain("size-11");
  });

  it("shows the new state at once and keeps the server's answer", async () => {
    const pending = deferred<ToggleFavouriteResult>();
    mocks.toggleFavourite.mockReturnValue(pending.promise);
    renderToggle({ initialFavourited: false });

    fireEvent.click(toggle());

    expect(mocks.toggleFavourite).toHaveBeenCalledWith(VEHICLE_ID);
    expect(toggle()).toHaveAttribute("aria-pressed", "true");
    expect(toggle()).toHaveAccessibleName(favouriteLabel(NAME, true));

    await act(async () => {
      pending.resolve({ success: true, favourited: true });
    });

    expect(toggle()).toHaveAttribute("aria-pressed", "true");
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("restores the previous state and shows an error toast when the update fails", async () => {
    const pending = deferred<ToggleFavouriteResult>();
    mocks.toggleFavourite.mockReturnValue(pending.promise);
    renderToggle({ initialFavourited: true });

    fireEvent.click(toggle());
    expect(toggle()).toHaveAttribute("aria-pressed", "false");

    await act(async () => {
      pending.resolve({ success: false, error: "Failed to update favourite" });
    });

    expect(toggle()).toHaveAttribute("aria-pressed", "true");
    expect(toggle()).toHaveAccessibleName(favouriteLabel(NAME, true));
    expect(await screen.findByText(FAVOURITE_ERROR_TITLE)).toBeInTheDocument();
    expect(screen.getByText("Failed to update favourite")).toBeInTheDocument();
  });

  it("sends a signed-out visitor to sign-in with a return path to this page", () => {
    renderToggle({ signedIn: false });

    fireEvent.click(toggle());

    expect(mocks.toggleFavourite).not.toHaveBeenCalled();
    expect(mocks.push).toHaveBeenCalledWith(
      `/login?redirectTo=${encodeURIComponent("/vehicles?category=suv")}`,
    );
    expect(toggle()).toHaveAttribute("aria-pressed", "false");
  });

  it("rolls back and redirects to sign-in when the session has expired", async () => {
    mocks.toggleFavourite.mockResolvedValue({
      success: false,
      error: "You must be signed in to save favourites",
      requiresAuth: true,
    });
    renderToggle({ initialFavourited: false });

    await act(async () => {
      fireEvent.click(toggle());
    });

    expect(toggle()).toHaveAttribute("aria-pressed", "false");
    expect(mocks.push).toHaveBeenCalledWith(
      `/login?redirectTo=${encodeURIComponent("/vehicles?category=suv")}`,
    );
  });

  it("hydrates the server markup without a mismatch", async () => {
    const element = (
      <FavouriteToggle
        vehicleId={VEHICLE_ID}
        vehicleName={NAME}
        initialFavourited
        signedIn
      />
    );
    const container = document.createElement("div");
    container.innerHTML = renderToString(element);
    document.body.appendChild(container);
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});

    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(container, element, {
        onRecoverableError: (error) => console.error(error),
      });
    });

    expect(errors).not.toHaveBeenCalled();
    expect(container.querySelector("button")).toHaveAttribute("aria-pressed", "true");
    errors.mockRestore();
    act(() => root?.unmount());
    container.remove();
  });
});
