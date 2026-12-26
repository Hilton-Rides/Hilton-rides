"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * `false` on the server and during hydration, `true` afterwards.
 *
 * Browser-only values (for example the reduced-motion preference) must not
 * change the markup of the first client render. Gate them behind this flag so
 * the server render and the first client render stay identical.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
