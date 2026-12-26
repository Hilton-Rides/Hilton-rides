"use client";

/**
 * Scroll reveal wrapper (Requirements 22.2 to 22.5).
 *
 * The server render and the first client render are a plain `div` with no
 * reveal state, so the content is visible in the initial HTML and without
 * JavaScript (22.5) and hydration matches (23.1). After mount, and only when
 * the Reduced_Motion_Preference is off (22.4), an element that starts below
 * the fold is set to `data-reveal="pending"` (hidden off-screen) and switches
 * to `data-reveal="shown"` the first time it enters the viewport. Elements
 * already on screen at mount are left alone, so nothing visible blinks.
 *
 * The animation itself lives in `app/globals.css`: opacity and transform only
 * (22.3), a translate of `--reveal-distance` (16px, at most 24px per 22.2),
 * `--dur-slow` and `--ease` (22.1). The reduced-motion media rule there also
 * forces any `[data-reveal]` element to its final state.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";

export type RevealState = "idle" | "pending" | "shown";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * Reveal once the element's top edge is 10% of the viewport inside the
 * bottom edge. A margin rather than a ratio threshold, so sections taller
 * than the viewport still reveal.
 */
export const REVEAL_ROOT_MARGIN = "0px 0px -10% 0px";

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(REDUCED_MOTION_QUERY).matches;
}

export interface RevealProps {
  children: ReactNode;
  className?: string;
}

export function Reveal({ children, className }: RevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<RevealState>("idle");

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined" || prefersReducedMotion()) return;
    // Only hide content the visitor cannot see yet.
    if (el.getBoundingClientRect().top < window.innerHeight) return;

    setState("pending");
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setState("shown");
          observer.disconnect();
        }
      },
      { rootMargin: REVEAL_ROOT_MARGIN },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={className} data-reveal={state === "idle" ? undefined : state}>
      {children}
    </div>
  );
}
