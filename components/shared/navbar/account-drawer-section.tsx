"use client";

import Link from "next/link";
import { ShieldCheck, SignOut, UserCircle } from "@phosphor-icons/react";
import { useEffect, useRef } from "react";

import {
  ACCOUNT_LINKS,
  STAFF_LINK,
  formatUnreadCount,
  showUnreadBadge,
  unreadPhrase,
  type NavbarSession,
} from "@/lib/nav/account";
import { cn } from "@/lib/utils";
import { AccountAvatar } from "./account-avatar";
import { useSignOut } from "./use-sign-out";

interface AccountDrawerSectionProps {
  session: NavbarSession;
  isStaff: boolean;
  unreadCount: number;
  /** Closes the drawer (after a link is followed or sign-out completes). */
  onNavigate: () => void;
}

const rowClass =
  "flex min-h-11 w-full items-center gap-3 rounded-xl px-4 text-sm font-medium text-text-primary outline-none transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-ring";

/**
 * Signed-in account section of the Mobile_Menu (Requirement 8.2-8.5): the
 * user, the account links, the staff-only Admin link and Sign out.
 */
export function AccountDrawerSection({
  session,
  isStaff,
  unreadCount,
  onNavigate,
}: AccountDrawerSectionProps) {
  const signOutRef = useRef<HTMLButtonElement>(null);
  const { signOut, pending, error } = useSignOut({ onSignedOut: onNavigate });
  const badge = showUnreadBadge(isStaff, unreadCount);

  // A disabled control drops focus; restore it after a failed sign-out.
  useEffect(() => {
    if (error) signOutRef.current?.focus();
  }, [error]);

  return (
    <section
      aria-label="Account"
      className="rounded-xl border border-border p-2"
    >
      <div className="flex items-center gap-3 px-2 py-2">
        <AccountAvatar name={session.name} email={session.email} size={40} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-text-primary">
            {session.name}
          </p>
          <p className="truncate text-xs text-text-muted">{session.email}</p>
        </div>
      </div>

      <ul className="mt-1 space-y-0.5">
        {ACCOUNT_LINKS.map((link) => (
          <li key={link.id}>
            <Link href={link.href} onClick={onNavigate} className={rowClass}>
              <UserCircle
                size={20}
                weight="duotone"
                aria-hidden="true"
                className="shrink-0 text-accent-gold"
              />
              {link.label}
            </Link>
          </li>
        ))}
        {isStaff && (
          <li>
            <Link
              href={STAFF_LINK.href}
              onClick={onNavigate}
              className={rowClass}
            >
              <ShieldCheck
                size={20}
                weight="duotone"
                aria-hidden="true"
                className="shrink-0 text-accent-gold"
              />
              <span className="flex-1">{STAFF_LINK.label}</span>
              {badge && (
                <>
                  <span
                    data-testid="drawer-account-badge"
                    aria-hidden="true"
                    className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[0.625rem] font-bold leading-none text-destructive-foreground"
                  >
                    {formatUnreadCount(unreadCount)}
                  </span>
                  <span className="sr-only">, {unreadPhrase(unreadCount)}</span>
                </>
              )}
            </Link>
          </li>
        )}
        <li className="border-t border-border pt-0.5">
          <button
            ref={signOutRef}
            type="button"
            onClick={signOut}
            disabled={pending}
            aria-busy={pending}
            className={cn(rowClass, "disabled:cursor-wait disabled:opacity-70")}
          >
            <SignOut
              size={20}
              weight="duotone"
              aria-hidden="true"
              className="shrink-0 text-accent-gold"
            />
            {pending ? "Signing out…" : "Sign out"}
          </button>
        </li>
      </ul>

      {error && (
        <p role="alert" className="px-4 pb-2 pt-2 text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
