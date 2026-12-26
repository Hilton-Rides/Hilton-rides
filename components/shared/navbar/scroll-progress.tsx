"use client";

import { m, useScroll, useSpring } from "motion/react";

import { cn } from "@/lib/utils";

/**
 * Thin page-scroll progress line along the bottom edge of the navbar.
 * Decorative, so hidden from assistive technology. The caller does not render
 * it when reduced motion is requested.
 */
export function ScrollProgress({ visible }: { visible: boolean }) {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 28,
    restDelta: 0.001,
  });

  return (
    <m.div
      aria-hidden="true"
      data-testid="navbar-scroll-progress"
      className={cn(
        "pointer-events-none absolute inset-x-0 bottom-0 h-0.5 origin-left bg-accent-gold",
        "transition-opacity duration-300",
        visible ? "opacity-100" : "opacity-0",
      )}
      style={{ scaleX }}
    />
  );
}
