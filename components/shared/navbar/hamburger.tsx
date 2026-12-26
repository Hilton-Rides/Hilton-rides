"use client";

import { m } from "motion/react";

import { cn } from "@/lib/utils";

const LINE = "absolute left-0 block h-0.5 w-6 rounded-full bg-current";

/**
 * Three-line icon that morphs into a close cross. Pure presentation: the
 * surrounding button supplies the accessible name and state.
 */
export function HamburgerIcon({
  open,
  className,
}: {
  open: boolean;
  className?: string;
}) {
  const state = open ? "open" : "closed";
  const spring = { type: "spring", stiffness: 500, damping: 34 } as const;

  return (
    <span
      aria-hidden="true"
      data-state={state}
      className={cn("relative block size-6", className)}
    >
      <m.span
        className={cn(LINE, "top-1/2 -mt-px")}
        initial={false}
        animate={open ? { y: 0, rotate: 45 } : { y: -7, rotate: 0 }}
        transition={spring}
      />
      <m.span
        className={cn(LINE, "top-1/2 -mt-px")}
        initial={false}
        animate={open ? { opacity: 0, scaleX: 0.2 } : { opacity: 1, scaleX: 1 }}
        transition={{ duration: 0.15 }}
      />
      <m.span
        className={cn(LINE, "top-1/2 -mt-px")}
        initial={false}
        animate={open ? { y: 0, rotate: -45 } : { y: 7, rotate: 0 }}
        transition={spring}
      />
    </span>
  );
}
