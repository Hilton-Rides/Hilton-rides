"use client";

import { useMotionValueEvent, useScroll } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { navbarIsOpaque } from "@/lib/theme/scroll-state";

/** Scroll offset (px) below which the navbar is never hidden. */
const HIDE_AFTER = 120;
/** Downward travel (px) in one direction before the navbar hides. */
const HIDE_TRAVEL = 32;
/** Upward travel (px) in one direction before the navbar reappears. */
const REVEAL_TRAVEL = 16;

interface Options {
  /** True while a dropdown, the drawer or keyboard focus keeps the bar visible. */
  locked: boolean;
  /** True when the user prefers reduced motion; the bar then never slides. */
  reduceMotion: boolean;
}

interface NavbarScroll {
  /** Scroll offset passed the opacity threshold (Requirement 5.4). */
  scrolled: boolean;
  /** The bar should slide out of view. */
  hidden: boolean;
}

/**
 * Scroll-derived navbar state. State is stored as booleans, so React only
 * re-renders when a threshold is crossed, not on every scroll event.
 *
 * Server render and first client render both see `{ scrolled: false,
 * hidden: false }`. The real offset is read in an effect.
 */
export function useNavbarScroll({
  locked,
  reduceMotion,
}: Options): NavbarScroll {
  const { scrollY } = useScroll();
  const [scrolled, setScrolled] = useState(false);
  const [hiddenByScroll, setHiddenByScroll] = useState(false);
  const travel = useRef(0);
  const lastY = useRef(0);

  // Pick up a restored scroll position after hydration.
  useEffect(() => {
    lastY.current = window.scrollY;
    setScrolled(navbarIsOpaque(window.scrollY));
  }, []);

  useMotionValueEvent(scrollY, "change", (latest) => {
    setScrolled(navbarIsOpaque(latest));

    // Track the last offset ourselves: `MotionValue.getPrevious()` is the
    // value of the previous animation frame, which can lag behind events.
    const delta = latest - lastY.current;
    lastY.current = latest;
    if (delta === 0) return;

    // Accumulate travel in the current direction so slow trackpad deltas
    // still count.
    if (Math.sign(delta) !== Math.sign(travel.current)) travel.current = 0;
    travel.current += delta;

    if (latest <= HIDE_AFTER) {
      setHiddenByScroll(false);
    } else if (travel.current > HIDE_TRAVEL) {
      setHiddenByScroll(true);
    } else if (travel.current < -REVEAL_TRAVEL) {
      setHiddenByScroll(false);
    }
  });

  return {
    scrolled,
    hidden: hiddenByScroll && !locked && !reduceMotion,
  };
}
