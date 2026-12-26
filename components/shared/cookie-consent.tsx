/**
 * Cookie Consent Banner
 * Displays cookie consent banner on first visit
 * Requirements: 57.5
 *
 * Rendered in the root layout, so it is part of every page's first load. The
 * slide-in and slide-out use CSS transitions with the motion tokens
 * (--dur-slow, --ease) instead of a JS animation library, which keeps that
 * library out of the shared bundle (Requirement 24.6). Under
 * prefers-reduced-motion the tokens are 0ms (app/globals.css), so the banner
 * appears and disappears without movement.
 */

"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Cookie, X } from "lucide-react";

/** Delay before the banner appears, so it never competes with first paint. */
export const COOKIE_BANNER_DELAY_MS = 1000;

/** Upper bound for the exit transition (--dur-slow is 420ms); unmounts even if transitionend never fires. */
const EXIT_FALLBACK_MS = 500;

/**
 * "closed": not rendered. "entering": rendered off-screen so the transition
 * has a start state. "open": in place. "leaving": sliding out.
 */
type BannerPhase = "closed" | "entering" | "open" | "leaving";

export function CookieConsent() {
  const [phase, setPhase] = useState<BannerPhase>("closed");
  const exitTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    // localStorage is read only after mount, so the server HTML and the first
    // client render agree (nothing is rendered until then).
    if (localStorage.getItem("cookie-consent")) return;
    const timer = window.setTimeout(() => setPhase("entering"), COOKIE_BANNER_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (phase !== "entering") return;
    // Two frames: the off-screen start state must be painted before it moves.
    let second = 0;
    const first = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(() => setPhase("open"));
    });
    return () => {
      window.cancelAnimationFrame(first);
      window.cancelAnimationFrame(second);
    };
  }, [phase]);

  useEffect(() => () => window.clearTimeout(exitTimer.current), []);

  const close = () => {
    setPhase("leaving");
    window.clearTimeout(exitTimer.current);
    exitTimer.current = window.setTimeout(() => setPhase("closed"), EXIT_FALLBACK_MS);
  };

  const handleAccept = () => {
    localStorage.setItem("cookie-consent", "accepted");
    close();
  };

  const handleDecline = () => {
    localStorage.setItem("cookie-consent", "declined");
    close();
  };

  if (phase === "closed") return null;

  const shown = phase === "open";

  return (
    <div
      data-state={phase}
      onTransitionEnd={(event) => {
        if (phase === "leaving" && event.target === event.currentTarget) setPhase("closed");
      }}
      className={`fixed bottom-0 left-0 right-0 z-50 p-4 sm:p-6 transition-[opacity,translate] duration-(--dur-slow) ease-(--ease) ${
        shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0"
      }`}
    >
      <div className="container mx-auto max-w-6xl">
        <div className="relative bg-surface-raised text-text-primary border border-border rounded-lg shadow-2xl p-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            {/* Content */}
            <div className="flex-1">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-text-primary mb-2">
                <Cookie className="h-5 w-5 text-accent-gold" aria-hidden="true" />
                We Value Your Privacy
              </h2>
              <p className="text-sm text-text-muted mb-3">
                We use cookies to enhance your browsing experience, provide
                personalized content, and analyze our traffic. By clicking
                &ldquo;Accept All&rdquo;, you consent to our use of cookies.
              </p>
              <Link
                href="/legal/cookies"
                className="text-sm text-accent-blue underline-offset-4 hover:underline font-medium"
              >
                Learn more about our cookie policy →
              </Link>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3 w-full sm:w-auto">
              <button
                onClick={handleDecline}
                className="min-h-11 px-6 py-2.5 text-sm font-medium text-text-primary bg-surface-muted border border-border rounded-md hover:bg-surface transition-colors"
              >
                Decline
              </button>
              <button
                onClick={handleAccept}
                className="min-h-11 px-6 py-2.5 text-sm font-semibold text-accent-gold-foreground bg-accent-gold rounded-md hover:bg-accent-gold/90 transition-colors"
              >
                Accept All
              </button>
            </div>

            {/* Close Button */}
            <button
              onClick={handleDecline}
              className="absolute top-2 right-2 inline-flex size-11 items-center justify-center rounded-md text-text-muted hover:text-text-primary transition-colors"
              aria-label="Close cookie banner"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
