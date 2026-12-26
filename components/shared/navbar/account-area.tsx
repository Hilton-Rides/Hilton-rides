"use client";

import Link from "next/link";

import {
  REGISTER_HREF,
  SIGN_IN_HREF,
  type NavbarSession,
} from "@/lib/nav/account";
import { cn } from "@/lib/utils";
import { AccountDrawerSection } from "./account-drawer-section";
import { AccountMenu } from "./account-menu";
import { TONES, type NavTone } from "./tone";

interface AccountAreaProps {
  variant: "desktop" | "mobile";
  /** Signed-in user, or null when signed out. Resolved on the server. */
  session?: NavbarSession | null;
  isStaff?: boolean;
  unreadCount?: number;
  /** Desktop only: colour tone of the bar behind the controls. */
  tone?: NavTone;
  /** Desktop only: reduced motion. */
  instant?: boolean;
  /** Desktop only: reports whether the account menu is open. */
  onOpenChange?: (open: boolean) => void;
  /** Mobile only: called after the user follows a link or signs out. */
  onNavigate?: () => void;
}

/**
 * Account entry point of the navbar (Requirements 8.1-8.5), used in the
 * desktop bar and in the mobile drawer.
 *
 * - signed out: Sign in and Register links
 * - signed in, desktop: the Account_Menu disclosure
 * - signed in, mobile: an account section with links and Sign out
 */
export function AccountArea({
  variant,
  session = null,
  isStaff = false,
  unreadCount = 0,
  tone = "on-surface",
  instant = false,
  onOpenChange,
  onNavigate,
}: AccountAreaProps) {
  if (variant === "mobile") {
    if (session) {
      return (
        <AccountDrawerSection
          session={session}
          isStaff={isStaff}
          unreadCount={unreadCount}
          onNavigate={onNavigate ?? (() => {})}
        />
      );
    }
    return (
      <div className="grid grid-cols-2 gap-3">
        <Link
          href={SIGN_IN_HREF}
          onClick={onNavigate}
          className="flex min-h-11 items-center justify-center rounded-xl border border-border px-4 text-sm font-medium text-text-primary outline-none transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          Sign in
        </Link>
        <Link
          href={REGISTER_HREF}
          onClick={onNavigate}
          className="flex min-h-11 items-center justify-center rounded-xl border border-border px-4 text-sm font-medium text-text-primary outline-none transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          Register
        </Link>
      </div>
    );
  }

  if (session) {
    return (
      <AccountMenu
        session={session}
        isStaff={isStaff}
        unreadCount={unreadCount}
        tone={tone}
        instant={instant}
        onOpenChange={onOpenChange}
      />
    );
  }

  const toneClasses = TONES[tone];
  const linkClass = cn(
    "inline-flex h-10 items-center rounded-full px-4 text-sm font-medium outline-none transition-colors focus-visible:ring-2",
    toneClasses.text,
    toneClasses.hoverFill,
    toneClasses.ring,
  );
  return (
    <div className="flex items-center gap-1">
      <Link href={SIGN_IN_HREF} className={linkClass}>
        Sign in
      </Link>
      <Link
        href={REGISTER_HREF}
        className={cn(linkClass, "border", toneClasses.outline)}
      >
        Register
      </Link>
    </div>
  );
}
