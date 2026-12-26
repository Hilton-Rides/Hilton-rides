"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";

import { signOut } from "@/lib/actions/auth";

export const SIGN_OUT_ERROR_MESSAGE =
  "We couldn't sign you out. Please try again.";

interface UseSignOutOptions {
  /** Called after a successful sign-out, before navigating (closes menus). */
  onSignedOut?: () => void;
}

/**
 * Sign-out flow (Requirement 8.5).
 *
 * Calls the existing `signOut()` server action and awaits it. On success it
 * calls `onSignedOut`, then `router.push("/")` followed by `router.refresh()`
 * so the server-rendered navbar re-reads the (now empty) session. On an error
 * result or a thrown error the user stays on the page, the control is
 * re-enabled and `error` holds a message for an inline `role="alert"`.
 *
 * A ref guards against double submission: a second call while the first is in
 * flight is ignored even before React re-renders the disabled state.
 */
export function useSignOut({ onSignedOut }: UseSignOutOptions = {}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const run = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError(null);
    try {
      const result = await signOut();
      if (!result?.success) {
        setError(result?.error || SIGN_OUT_ERROR_MESSAGE);
        return;
      }
      onSignedOut?.();
      router.push("/");
      router.refresh();
    } catch (thrown) {
      console.error("Sign out failed", thrown);
      setError(SIGN_OUT_ERROR_MESSAGE);
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }, [onSignedOut, router]);

  const clearError = useCallback(() => setError(null), []);

  return { signOut: run, pending, error, clearError };
}
