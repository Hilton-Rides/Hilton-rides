"use client";

/**
 * FavouriteToggle island (Requirements 18.1, 18.2, 18.3, 18.7).
 *
 * - Signed in: flips the heart at once (`useOptimistic`), calls the
 *   `toggleFavourite` server action and keeps the state the server returns.
 *   On failure the optimistic state ends, the previous state shows again and
 *   an error toast explains what happened.
 * - Signed out (or the session expired): navigates to the sign-in page with
 *   a return path to the current page.
 *
 * The first render depends only on props, so SSR and the first client render
 * match. The current URL is read only inside the click handler.
 */
import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toggleFavourite } from "@/lib/fleet/server/favourites";
import { signInHrefWithReturn } from "@/lib/nav/account";
import { toast } from "@/lib/utils/toast";
import { cn } from "@/lib/utils";

export const FAVOURITE_ERROR_TITLE = "Could not update favourites";

/** Accessible name: says whether activating the button saves or removes the vehicle. */
export function favouriteLabel(vehicleName: string, favourited: boolean): string {
  return favourited
    ? `Remove ${vehicleName} from favourites`
    : `Add ${vehicleName} to favourites`;
}

export interface FavouriteToggleProps {
  vehicleId: string;
  /** "Brand Model", used in the accessible name. */
  vehicleName: string;
  /** Saved state loaded on the server; false for signed-out visitors. */
  initialFavourited: boolean;
  signedIn: boolean;
  className?: string;
}

export function FavouriteToggle({
  vehicleId,
  vehicleName,
  initialFavourited,
  signedIn,
  className,
}: FavouriteToggleProps) {
  const router = useRouter();
  const [favourited, setFavourited] = useState(initialFavourited);
  // Follow a new server value (e.g. after the page re-renders).
  const [serverValue, setServerValue] = useState(initialFavourited);
  if (serverValue !== initialFavourited) {
    setServerValue(initialFavourited);
    setFavourited(initialFavourited);
  }
  const [shown, setShown] = useOptimistic(favourited);
  const [pending, startTransition] = useTransition();

  const goToSignIn = () => {
    const { pathname, search, hash } = window.location;
    router.push(signInHrefWithReturn(`${pathname}${search}${hash}`));
  };

  const onClick = () => {
    if (!signedIn) {
      goToSignIn();
      return;
    }
    if (pending) return;
    const next = !shown;
    startTransition(async () => {
      setShown(next);
      const result = await toggleFavourite(vehicleId);
      if (result.success) {
        startTransition(() => setFavourited(result.favourited));
        return;
      }
      // `favourited` is unchanged, so the previous state shows again (18.7).
      if (result.requiresAuth) {
        goToSignIn();
        return;
      }
      toast.error(FAVOURITE_ERROR_TITLE, result.error);
    });
  };

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={shown}
      aria-label={favouriteLabel(vehicleName, shown)}
      aria-busy={pending || undefined}
      data-testid="favourite-toggle"
      className={cn(
        "inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-border bg-surface-raised text-text-primary shadow-sm transition-colors duration-(--dur-fast) hover:bg-surface-muted focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
    >
      <Heart
        aria-hidden="true"
        className={cn("size-5", shown && "fill-current text-accent-gold")}
      />
    </button>
  );
}
