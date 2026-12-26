"use client";

import Link from "next/link";
import { ArrowRight } from "@phosphor-icons/react";
import { m } from "motion/react";

import { BOOK_NOW_HREF } from "@/lib/nav/config";
import { cn } from "@/lib/utils";

interface BookNowButtonProps {
  className?: string;
  onNavigate?: () => void;
}

/** Primary call to action (Requirement 5.2). Gold fill with a light sweep. */
export function BookNowButton({ className, onNavigate }: BookNowButtonProps) {
  return (
    <m.div
      className={cn("inline-flex", className)}
      // `whileTap` makes motion add tabIndex=0 to a non-focusable element,
      // which put an unnamed extra tab stop before the link. The link is the
      // only control; keep the animation wrapper out of the tab order.
      tabIndex={-1}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.97 }}
      transition={{ type: "spring", stiffness: 500, damping: 30 }}
    >
      <Link
        href={BOOK_NOW_HREF}
        onClick={onNavigate}
        className="group/book relative inline-flex min-h-11 w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-accent-gold px-5 text-sm font-semibold text-accent-gold-foreground shadow-md outline-none transition-shadow hover:shadow-lg focus-visible:ring-2 focus-visible:ring-accent-blue focus-visible:ring-offset-2 focus-visible:ring-offset-surface"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-accent-gold-foreground/20 opacity-0 transition-all duration-700 ease-out group-hover/book:left-[130%] group-hover/book:opacity-100"
        />
        <span className="relative">Book Now</span>
        <ArrowRight
          size={16}
          weight="bold"
          aria-hidden="true"
          className="relative transition-transform duration-200 group-hover/book:translate-x-0.5"
        />
      </Link>
    </m.div>
  );
}
