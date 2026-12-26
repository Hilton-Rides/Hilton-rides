"use client";

/**
 * Menu-entry icon for the desktop dropdown panel. The icon set
 * (`nav-icons.tsx`) is a separate chunk so it is not part of the first-load
 * JavaScript (Requirement 24.6). `preloadNavIcons` starts the download on the
 * first sign of intent (pointer over or focus in the desktop menu), so the
 * icons are normally ready before a panel opens. Until they arrive an empty
 * box of the same size holds the layout, so nothing moves when they appear.
 */
import { lazy, Suspense } from "react";
import type { IconWeight } from "@phosphor-icons/react";

import type { NavIconName } from "@/lib/nav/config";

const loadNavIcons = () => import("./nav-icons");

let pending: ReturnType<typeof loadNavIcons> | undefined;

/** Starts loading the icon chunk; later calls reuse the same request. */
export function preloadNavIcons(): void {
  pending ??= loadNavIcons();
}

interface NavEntryIconProps {
  name: NavIconName;
  size: number;
  weight?: IconWeight;
  className?: string;
}

const LazyIcon = lazy(async () => {
  preloadNavIcons();
  const { NAV_ICONS } = await pending!;
  function LoadedNavIcon({ name, ...props }: NavEntryIconProps) {
    const Icon = NAV_ICONS[name];
    return <Icon {...props} aria-hidden="true" />;
  }
  return { default: LoadedNavIcon };
});

export function NavEntryIcon(props: NavEntryIconProps) {
  return (
    <Suspense
      fallback={
        <span
          aria-hidden="true"
          className={props.className}
          style={{ display: "inline-block", width: props.size, height: props.size }}
        />
      }
    >
      <LazyIcon {...props} />
    </Suspense>
  );
}
