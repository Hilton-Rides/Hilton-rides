"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CaretDown, ShieldCheck, SignOut, UserCircle } from "@phosphor-icons/react";
import { AnimatePresence, m, type Variants } from "motion/react";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

import {
  ACCOUNT_LINKS,
  STAFF_LINK,
  accountMenuLabel,
  firstName,
  formatUnreadCount,
  showUnreadBadge,
  type NavbarSession,
} from "@/lib/nav/account";
import { cn } from "@/lib/utils";
import { AccountAvatar } from "./account-avatar";
import { TONES, type NavTone } from "./tone";
import { useSignOut } from "./use-sign-out";

interface AccountMenuProps {
  session: NavbarSession;
  isStaff: boolean;
  unreadCount: number;
  tone: NavTone;
  /** Reduced motion: open and close without animation. */
  instant: boolean;
  /** Reports whether the menu is open (keeps the bar visible and opaque). */
  onOpenChange?: (open: boolean) => void;
}

const ITEM_SELECTOR = "a[href], button:not([disabled])";

/**
 * Account_Menu (Requirements 8.2-8.5): trigger with initials avatar, first
 * name and the staff unread badge, and an animated panel with the account
 * links, the staff-only Admin link and Sign out.
 *
 * Pattern: disclosure, matching the nav dropdowns. The trigger is a `button`
 * with `aria-expanded` and `aria-controls`.
 * - Enter, Space and ArrowDown on the trigger open the menu and focus the
 *   first item. A pointer click toggles it.
 * - Arrow Up/Down, Home and End move between items.
 * - Escape closes and returns focus to the trigger. Moving focus outside, a
 *   pointer press outside, or a route change closes it.
 */
export function AccountMenu({
  session,
  isStaff,
  unreadCount,
  tone,
  instant,
  onOpenChange,
}: AccountMenuProps) {
  const pathname = usePathname();
  const panelId = useId();
  const toneClasses = TONES[tone];

  const wrapperRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const signOutRef = useRef<HTMLButtonElement>(null);

  const [open, setOpen] = useState(false);
  const [focusTick, setFocusTick] = useState(0);

  const handleSignedOut = useCallback(() => setOpen(false), []);
  const { signOut, pending, error } = useSignOut({
    onSignedOut: handleSignedOut,
  });

  const badge = showUnreadBadge(isStaff, unreadCount);
  const label = accountMenuLabel(session.name, isStaff, unreadCount);

  useEffect(() => {
    onOpenChange?.(open);
  }, [open, onOpenChange]);

  // Route change closes the menu.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // A pointer press outside closes it.
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  // Focus the first item after a keyboard open.
  useEffect(() => {
    if (focusTick === 0 || !open) return;
    panelRef.current?.querySelector<HTMLElement>(ITEM_SELECTOR)?.focus();
    // `open` is read for the guard only; the tick is the trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTick]);

  // After a failed sign-out the control is re-enabled; put focus back on it
  // (a disabled control drops focus).
  useEffect(() => {
    if (error) signOutRef.current?.focus();
  }, [error]);

  const openWithFocus = () => {
    setOpen(true);
    setFocusTick((tick) => tick + 1);
  };

  const onTriggerClick = (detail: number) => {
    // `detail` is 0 for keyboard and assistive-technology activation.
    if (detail === 0) {
      openWithFocus();
      return;
    }
    setOpen((value) => !value);
  };

  const onTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      openWithFocus();
    }
  };

  const onWrapperKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" || !open) return;
    event.preventDefault();
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onWrapperBlur = (event: ReactFocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    // `null` means focus left the document or the focused control was
    // disabled (sign-out in progress); keep the menu as it is.
    if (!next || !open) return;
    if (!wrapperRef.current?.contains(next)) setOpen(false);
  };

  const onPanelKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowDown", "ArrowUp", "Home", "End"];
    if (!keys.includes(event.key)) return;
    const items = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>(ITEM_SELECTOR) ?? [],
    );
    if (items.length === 0) return;
    event.preventDefault();
    const current = items.indexOf(document.activeElement as HTMLElement);
    let next = current;
    if (event.key === "ArrowDown") next = (current + 1) % items.length;
    if (event.key === "ArrowUp") {
      next = current <= 0 ? items.length - 1 : current - 1;
    }
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = items.length - 1;
    items[next]?.focus();
  };

  const { panelVariants, listVariants, itemVariants } = useMemo(() => {
    const off = { duration: 0 };
    const panelVariants: Variants = {
      enter: { opacity: 0, scale: 0.94, y: -12, filter: "blur(10px)" },
      show: {
        opacity: 1,
        scale: 1,
        y: 0,
        filter: "blur(0px)",
        transition: instant
          ? off
          : {
              default: { type: "spring", stiffness: 420, damping: 36, mass: 0.7 },
              opacity: { duration: 0.16 },
              filter: { duration: 0.22 },
            },
      },
      exit: {
        opacity: 0,
        scale: 0.97,
        y: -8,
        filter: "blur(6px)",
        transition: instant ? off : { duration: 0.14, ease: [0.4, 0, 1, 1] },
      },
    };
    const listVariants: Variants = {
      enter: {},
      show: {
        transition: instant
          ? off
          : { staggerChildren: 0.035, delayChildren: 0.05 },
      },
      exit: {},
    };
    const itemVariants: Variants = {
      enter: { opacity: 0, y: 10 },
      show: {
        opacity: 1,
        y: 0,
        transition: instant
          ? off
          : { type: "spring", stiffness: 460, damping: 30 },
      },
      exit: { opacity: 0, transition: off },
    };
    return { panelVariants, listVariants, itemVariants };
  }, [instant]);

  const itemClass =
    "group relative flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-text-primary outline-none transition-colors hover:bg-surface-muted focus-visible:bg-surface-muted focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div
      ref={wrapperRef}
      className="relative flex items-center"
      onKeyDown={onWrapperKeyDown}
      onBlur={onWrapperBlur}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={(event) => onTriggerClick(event.detail)}
        onKeyDown={onTriggerKeyDown}
        className={cn(
          "inline-flex h-10 items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm font-medium outline-none transition-colors focus-visible:ring-2",
          toneClasses.text,
          toneClasses.hoverFill,
          toneClasses.outline,
          toneClasses.ring,
        )}
      >
        <span className="relative inline-flex">
          <AccountAvatar name={session.name} email={session.email} size={32} />
          {badge && (
            <span
              data-testid="account-badge"
              aria-hidden="true"
              className="absolute -right-2 -top-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-surface bg-destructive px-1 text-[0.625rem] font-bold leading-none text-destructive-foreground"
            >
              {formatUnreadCount(unreadCount)}
            </span>
          )}
        </span>
        <span aria-hidden="true" className="max-w-28 truncate">
          {firstName(session.name)}
        </span>
        <m.span
          aria-hidden="true"
          className="inline-flex"
          initial={false}
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ type: "spring", stiffness: 400, damping: 28 }}
        >
          <CaretDown size={14} weight="bold" aria-hidden="true" />
        </m.span>
      </button>

      <AnimatePresence>
        {open && (
          <m.div
            key="account-panel"
            ref={panelRef}
            id={panelId}
            role="group"
            aria-label="Account"
            data-account-panel=""
            className="absolute right-0 top-full z-10 w-72 origin-top-right pt-3"
            variants={panelVariants}
            initial="enter"
            animate="show"
            exit="exit"
            onKeyDown={onPanelKeyDown}
          >
            <div className="relative overflow-hidden rounded-2xl border border-border bg-surface-raised text-text-primary shadow-xl">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-8 top-0 h-px bg-linear-to-r from-transparent via-accent-gold to-transparent"
              />
              <div className="flex items-center gap-3 border-b border-border px-4 py-4">
                <AccountAvatar
                  name={session.name}
                  email={session.email}
                  size={40}
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-text-primary">
                    {session.name}
                  </p>
                  <p className="truncate text-xs text-text-muted">
                    {session.email}
                  </p>
                </div>
              </div>

              <m.ul variants={listVariants} className="space-y-0.5 p-2">
                {ACCOUNT_LINKS.map((link) => (
                  <m.li key={link.id} variants={itemVariants}>
                    <Link
                      href={link.href}
                      aria-current={pathname === link.href ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={itemClass}
                    >
                      <UserCircle
                        size={20}
                        weight="duotone"
                        aria-hidden="true"
                        className="shrink-0 text-accent-gold"
                      />
                      {link.label}
                    </Link>
                  </m.li>
                ))}
                {isStaff && (
                  <m.li variants={itemVariants}>
                    <Link
                      href={STAFF_LINK.href}
                      aria-current={
                        pathname === STAFF_LINK.href ? "page" : undefined
                      }
                      onClick={() => setOpen(false)}
                      className={itemClass}
                    >
                      <ShieldCheck
                        size={20}
                        weight="duotone"
                        aria-hidden="true"
                        className="shrink-0 text-accent-gold"
                      />
                      {STAFF_LINK.label}
                    </Link>
                  </m.li>
                )}
                <m.li
                  variants={itemVariants}
                  className="mt-1 border-t border-border pt-1"
                >
                  <button
                    ref={signOutRef}
                    type="button"
                    onClick={signOut}
                    disabled={pending}
                    aria-busy={pending}
                    className={cn(itemClass, "disabled:cursor-wait disabled:opacity-70")}
                  >
                    <SignOut
                      size={20}
                      weight="duotone"
                      aria-hidden="true"
                      className="shrink-0 text-accent-gold"
                    />
                    {pending ? "Signing out…" : "Sign out"}
                  </button>
                </m.li>
              </m.ul>

              {error && (
                <p
                  role="alert"
                  className="border-t border-border px-4 py-3 text-sm text-destructive"
                >
                  {error}
                </p>
              )}
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
