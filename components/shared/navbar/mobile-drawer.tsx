"use client";

import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import {
  CaretDown,
  EnvelopeSimple,
  Phone,
} from "@phosphor-icons/react";
import {
  AnimatePresence,
  m,
  type Transition,
  type Variants,
} from "motion/react";
import { useId, useMemo, useState, type RefObject } from "react";

import type { NavbarSession } from "@/lib/nav/account";
import {
  isNavItemActive,
  type NavItem,
  type NavMenuItem,
} from "@/lib/nav/config";
import { cn } from "@/lib/utils";
import { ThemeToggle, type ThemeMenuComponent } from "../theme-toggle";
import { ThemeMenu } from "../theme-toggle-menu";
import { AccountArea } from "./account-area";
import { BookNowButton } from "./book-now-button";
import {
  EMAIL_DISPLAY,
  EMAIL_HREF,
  PHONE_DISPLAY,
  PHONE_HREF,
} from "./contact";
import { HamburgerIcon } from "./hamburger";
import { MOBILE_MENU_ID } from "./mobile-menu-id";
import { NAV_ICONS } from "./nav-icons";

export { MOBILE_MENU_ID };

interface MobileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  items: readonly NavItem[];
  pathname: string;
  /** The menu button; focus returns to it when the drawer closes. */
  toggleRef: RefObject<HTMLButtonElement | null>;
  /** Reduced motion: no slide, stagger or height animation. */
  instant: boolean;
  /** Signed-in user, or null when signed out. */
  session?: NavbarSession | null;
  isStaff?: boolean;
  unreadCount?: number;
}

/**
 * Mobile_Menu: a right-hand drawer built on Radix Dialog (focus trap, scroll
 * lock, Escape, `role="dialog"`, `aria-modal`) with motion for the slide-in,
 * the staggered entrance and the expandable Fleet / Services groups.
 */
export function MobileDrawer({
  open,
  onOpenChange,
  items,
  pathname,
  toggleRef,
  instant,
  session = null,
  isStaff = false,
  unreadCount = 0,
}: MobileDrawerProps) {
  const close = () => onOpenChange(false);

  const drawerSpring: Transition = instant
    ? { duration: 0 }
    : { type: "spring", stiffness: 320, damping: 34 };

  const listVariants = useMemo<Variants>(
    () => ({
      hidden: {},
      show: {
        transition: instant
          ? { duration: 0 }
          : { staggerChildren: 0.05, delayChildren: 0.12 },
      },
    }),
    [instant],
  );
  const rowVariants = useMemo<Variants>(
    () => ({
      hidden: { opacity: 0, x: 24 },
      show: {
        opacity: 1,
        x: 0,
        transition: instant
          ? { duration: 0 }
          : { type: "spring", stiffness: 380, damping: 30 },
      },
    }),
    [instant],
  );

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal forceMount>
        <AnimatePresence>
          {open && (
            <Dialog.Overlay key="overlay" asChild forceMount>
              <m.div
                className="fixed inset-0 z-50 bg-surface-inverse/60 backdrop-blur-sm"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: instant ? 0 : 0.2 }}
              />
            </Dialog.Overlay>
          )}
          {open && (
            <Dialog.Content
              key="content"
              asChild
              forceMount
              id={MOBILE_MENU_ID}
              aria-modal="true"
              aria-describedby={undefined}
              onCloseAutoFocus={(event) => {
                event.preventDefault();
                toggleRef.current?.focus();
              }}
            >
              <m.div
                className="fixed inset-y-0 right-0 z-50 flex w-[min(88vw,26rem)] flex-col overflow-hidden border-l border-border bg-surface-raised text-text-primary shadow-2xl outline-none"
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={drawerSpring}
                drag={instant ? false : "x"}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={{ left: 0, right: 0.5 }}
                onDragEnd={(_, info) => {
                  if (info.offset.x > 100 || info.velocity.x > 500) close();
                }}
              >
                <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
                  <Dialog.Title className="font-display text-lg font-bold text-accent-gold">
                    Menu
                  </Dialog.Title>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      aria-label="Close menu"
                      className="inline-flex size-11 min-h-11 min-w-11 items-center justify-center rounded-full text-text-primary outline-none transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <HamburgerIcon open />
                    </button>
                  </Dialog.Close>
                </div>

                <m.nav
                  aria-label="Mobile navigation"
                  className="flex-1 overflow-y-auto overscroll-contain px-4 py-4"
                  variants={listVariants}
                  initial="hidden"
                  animate="show"
                >
                  <ul className="space-y-1">
                    {items.map((item) => (
                      <m.li key={item.id} variants={rowVariants}>
                        {item.type === "link" ? (
                          <DrawerLink
                            href={item.href}
                            label={item.label}
                            active={isNavItemActive(pathname, item)}
                            onNavigate={close}
                          />
                        ) : (
                          <DrawerGroup
                            menu={item}
                            pathname={pathname}
                            active={isNavItemActive(pathname, item)}
                            instant={instant}
                            onNavigate={close}
                          />
                        )}
                      </m.li>
                    ))}
                  </ul>

                  <m.div
                    variants={rowVariants}
                    className="mt-6 space-y-3 border-t border-border pt-6"
                  >
                    <div className="flex items-center justify-between rounded-xl border border-border px-4 py-1">
                      <span className="text-sm font-medium text-text-primary">
                        Theme
                      </span>
                      <ThemeToggle menu={ThemeMenu as ThemeMenuComponent} />
                    </div>
                    <AccountArea
                      variant="mobile"
                      session={session}
                      isStaff={isStaff}
                      unreadCount={unreadCount}
                      onNavigate={close}
                    />
                    <BookNowButton className="flex w-full" onNavigate={close} />
                  </m.div>

                  <m.div
                    variants={rowVariants}
                    className="mt-6 space-y-1 text-sm text-text-muted"
                  >
                    <a
                      href={PHONE_HREF}
                      className="flex min-h-11 items-center gap-3 rounded-lg px-4 outline-none hover:text-accent-gold focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Phone size={18} aria-hidden="true" />
                      {PHONE_DISPLAY}
                    </a>
                    <a
                      href={EMAIL_HREF}
                      className="flex min-h-11 items-center gap-3 rounded-lg px-4 outline-none hover:text-accent-gold focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <EnvelopeSimple size={18} aria-hidden="true" />
                      {EMAIL_DISPLAY}
                    </a>
                  </m.div>
                </m.nav>
              </m.div>
            </Dialog.Content>
          )}
        </AnimatePresence>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function DrawerLink({
  href,
  label,
  active,
  onNavigate,
}: {
  href: string;
  label: string;
  active: boolean;
  onNavigate: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-11 items-center rounded-xl px-4 text-base font-medium outline-none transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-ring",
        active ? "bg-surface-muted text-accent-gold" : "text-text-primary",
      )}
    >
      {label}
    </Link>
  );
}

function DrawerGroup({
  menu,
  pathname,
  active,
  instant,
  onNavigate,
}: {
  menu: NavMenuItem;
  pathname: string;
  active: boolean;
  instant: boolean;
  onNavigate: () => void;
}) {
  // The group of the current section starts expanded.
  const [expanded, setExpanded] = useState(active);
  const regionId = useId();
  const transition: Transition = instant
    ? { duration: 0 }
    : { type: "spring", stiffness: 380, damping: 38 };

  return (
    <div>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={regionId}
        aria-current={active ? "page" : undefined}
        onClick={() => setExpanded((value) => !value)}
        className={cn(
          "flex min-h-11 w-full items-center justify-between rounded-xl px-4 text-base font-medium outline-none transition-colors hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-ring",
          active ? "text-accent-gold" : "text-text-primary",
        )}
      >
        {menu.label}
        <m.span
          aria-hidden="true"
          initial={false}
          animate={{ rotate: expanded ? 180 : 0 }}
          transition={transition}
          className="inline-flex"
        >
          <CaretDown size={18} weight="bold" aria-hidden="true" />
        </m.span>
      </button>
      <AnimatePresence initial={false}>
        {expanded && (
          <m.div
            id={regionId}
            key="region"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={transition}
            className="overflow-hidden"
          >
            <ul className="space-y-0.5 py-1 pl-2">
              {menu.entries.map((entry) => {
                const Icon = NAV_ICONS[entry.icon];
                const current = !/[?#]/.test(entry.href) && pathname === entry.href;
                return (
                  <li key={entry.id}>
                    <Link
                      href={entry.href}
                      onClick={onNavigate}
                      aria-current={current ? "page" : undefined}
                      className="flex min-h-11 items-center gap-3 rounded-xl px-4 py-2 text-sm text-text-muted outline-none transition-colors hover:bg-surface-muted hover:text-text-primary focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Icon
                        size={20}
                        weight="duotone"
                        aria-hidden="true"
                        className="shrink-0 text-accent-gold"
                      />
                      {entry.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
