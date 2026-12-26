"use client";

import Link from "next/link";
import { CarProfile } from "@phosphor-icons/react";
import { m } from "motion/react";

import { cn } from "@/lib/utils";
import { TONES, type NavTone } from "./tone";

/** Brand logo linking to `/` (Requirement 5.2). */
export function Logo({
  tone,
  onNavigate,
}: {
  tone: NavTone;
  onNavigate?: () => void;
}) {
  const toneClasses = TONES[tone];
  return (
    <Link
      href="/"
      onClick={onNavigate}
      aria-label="Hilton Rides home"
      className={cn(
        "group flex shrink-0 items-center gap-3 rounded-xl max-lg:min-h-11 outline-none focus-visible:ring-2",
        toneClasses.ring,
      )}
    >
      <m.span
        whileHover={{ rotate: 360, scale: 1.08 }}
        transition={{ duration: 0.6, ease: [0.22, 0.61, 0.36, 1] }}
        className="flex size-10 items-center justify-center rounded-full bg-accent-gold text-accent-gold-foreground"
      >
        <CarProfile size={24} weight="fill" aria-hidden="true" />
      </m.span>
      <span className="flex flex-col leading-tight">
        <span
          className={cn(
            "font-display text-xl font-bold tracking-tight transition-colors sm:text-2xl",
            toneClasses.accent,
          )}
        >
          Hilton-Rides
        </span>
        <span
          className={cn(
            "text-[10px] uppercase tracking-[0.2em]",
            toneClasses.muted,
          )}
        >
          Luxury Car Rental
        </span>
      </span>
    </Link>
  );
}
