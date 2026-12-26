"use client";

/**
 * Navbar (Requirements 5.x, 6.x, 7.x), rebuilt on the `motion` package.
 *
 * Structure (all under `components/shared/navbar/`):
 * - `desktop-menu.tsx`   inline items, hover-intent, one shared morphing
 *                        dropdown surface, disclosure keyboard behaviour
 * - `dropdown-panel.tsx` the shared panel and its staggered link lists
 * - `mobile-drawer.tsx`  Radix Dialog drawer animated with motion
 * - `account-area.tsx`   account entry point: Sign in / Register, the account
 *                        menu (`account-menu.tsx`) and the drawer section
 * - `use-navbar-scroll.ts`, `scroll-progress.tsx`, `hamburger.tsx`, ...
 *
 * Hydration: the first client render equals the server render. Scroll
 * offset, reduced-motion and viewport values are read in effects or behind
 * `useHydrated()`.
 */

import { Phone } from "@phosphor-icons/react";
import { LazyMotion, MotionConfig, m, useReducedMotion } from "motion/react";
import { usePathname } from "next/navigation";
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
} from "react";

import { normalizeUnreadCount, type NavbarSession } from "@/lib/nav/account";
import { getNavItems } from "@/lib/nav/config";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./theme-toggle";
import { AccountArea } from "./navbar/account-area";
import { BookNowButton } from "./navbar/book-now-button";
import { PHONE_DISPLAY, PHONE_HREF } from "./navbar/contact";
import { DesktopMenu } from "./navbar/desktop-menu";
import { HamburgerIcon } from "./navbar/hamburger";
import { Logo } from "./navbar/logo";
import { MOBILE_MENU_ID } from "./navbar/mobile-menu-id";
import { preloadNavIcons } from "./navbar/nav-entry-icon";
import { ScrollProgress } from "./navbar/scroll-progress";
import { TONES, type NavTone } from "./navbar/tone";
import { useHydrated } from "./navbar/use-hydrated";
import { useNavbarScroll } from "./navbar/use-navbar-scroll";

export type { NavbarSession } from "@/lib/nav/account";

/**
 * The mobile drawer (Radix Dialog, its focus trap and scroll lock, and the
 * drawer contents) is loaded the first time it is needed, so it is not part
 * of the first-load JavaScript (Requirement 24.6). Its content is never in
 * the server HTML (a closed Radix Dialog renders nothing), so loading it
 * later changes no markup. Hovering or focusing the menu button starts the
 * download early; webpack reuses the same request when the drawer mounts.
 */
const loadMobileDrawer = () => import("./navbar/mobile-drawer");
const MobileDrawer = lazy(() =>
  loadMobileDrawer().then((module) => ({ default: module.MobileDrawer })),
);
const preloadMobileDrawer = () => {
  void loadMobileDrawer();
};

/**
 * Navbar parts use the lightweight `m` components inside `LazyMotion`; the
 * animation, gesture and layout features (`domMax`, needed for `layoutId`
 * and drag) load in a separate chunk right after hydration instead of with
 * the first-load JavaScript (Requirement 24.6). Until they arrive, `m`
 * elements render their initial styles, as on the server.
 */
const loadMotionFeatures = () =>
  import("./navbar/motion-features").then((module) => module.default);

export interface NavbarProps {
  /**
   * The signed-in user, or null when signed out. Resolved on the server (the
   * layout reads it) so the server and first client render match. Defaults
   * to null.
   */
  session?: NavbarSession | null;
  /** Whether the signed-in user is a Staff_User. Defaults to false. */
  isStaff?: boolean;
  /**
   * Unread admin notification count; shown as a badge on the account
   * trigger for staff only. Defaults to 0.
   */
  unreadCount?: number;
  /**
   * Whether self-drive rentals are enabled (`self_drive_enabled` setting).
   * When false, the Self-Drive Rental entry is removed from the Services
   * menu. Defaults to true.
   */
  selfDriveEnabled?: boolean;
}

/** Pages that start with a full-bleed hero get the transparent bar. */
function pathHasHero(pathname: string): boolean {
  return pathname === "/";
}

/** True when the focused element shows a keyboard focus indicator. */
function isKeyboardFocus(element: Element): boolean {
  try {
    return element.matches(":focus-visible");
  } catch {
    return true;
  }
}

function NavbarBar({
  session,
  isStaff,
  unreadCount,
  selfDriveEnabled,
}: Required<NavbarProps>) {
  const pathname = usePathname() ?? "/";
  const items = useMemo(
    () => getNavItems({ selfDriveEnabled }),
    [selfDriveEnabled],
  );

  const hydrated = useHydrated();
  const prefersReducedMotion = useReducedMotion();
  // The preference is only known on the client; gate it so the first client
  // render matches the server render.
  const reduceMotion = hydrated && Boolean(prefersReducedMotion);

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // True once the drawer has been opened; it then stays mounted so the exit
  // animation and focus return work as before.
  const [drawerRequested, setDrawerRequested] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const { scrolled, hidden } = useNavbarScroll({
    locked: dropdownOpen || accountOpen || drawerOpen || focusInside,
    reduceMotion,
  });

  const pageHasHero = pathHasHero(pathname);
  // Opaque from the start without a hero (5.5); otherwise after 24 px (5.4).
  // Also opaque while a dropdown or the drawer is open so text stays legible.
  const opaque =
    !pageHasHero || scrolled || dropdownOpen || accountOpen || drawerOpen;
  const tone: NavTone = opaque ? "on-surface" : "on-dark";
  const toneClasses = TONES[tone];

  const handleDropdownOpenChange = useCallback(
    (open: boolean) => setDropdownOpen(open),
    [],
  );

  // Close the drawer on route change (7.5).
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  // The drawer is for narrow viewports; close it when the inline menu shows.
  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia("(min-width: 1024px)");
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setDrawerOpen(false);
    };
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, []);

  const onFocus = (event: ReactFocusEvent<HTMLElement>) => {
    if (isKeyboardFocus(event.target)) setFocusInside(true);
  };
  const onBlur = (event: ReactFocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setFocusInside(false);
    }
  };

  return (
    <>
      <m.header
        data-testid="navbar"
        data-opaque={opaque}
        data-hidden={hidden}
        className="fixed inset-x-0 top-0 z-50"
        initial={false}
        animate={{ y: hidden ? "-110%" : "0%" }}
        transition={{ type: "spring", stiffness: 300, damping: 36 }}
        onFocus={onFocus}
        onBlur={onBlur}
      >
        {/* Background: transparent over a hero, blurred surface once scrolled. */}
        <m.div
          aria-hidden="true"
          className="absolute inset-0 border-b border-border bg-surface/90 shadow-md backdrop-blur-xl"
          initial={false}
          animate={{ opacity: opaque ? 1 : 0 }}
          transition={{ duration: 0.3, ease: [0.22, 0.61, 0.36, 1] }}
        />

        <nav
          aria-label="Main navigation"
          className="container relative mx-auto flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:h-20 lg:px-8"
        >
          <Logo tone={tone} />

          <div
            className="hidden h-full flex-1 items-center justify-center lg:flex"
            // Fetch the menu-entry icons before a dropdown panel opens.
            onPointerEnter={preloadNavIcons}
            onFocus={preloadNavIcons}
          >
            <DesktopMenu
              items={items}
              pathname={pathname}
              tone={tone}
              instant={reduceMotion}
              onOpenChange={handleDropdownOpenChange}
            />
          </div>

          <div className="hidden items-center gap-3 lg:flex">
            <a
              href={PHONE_HREF}
              aria-label={`Call ${PHONE_DISPLAY}`}
              className={cn(
                "hidden size-10 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 xl:inline-flex",
                toneClasses.text,
                toneClasses.hoverFill,
                toneClasses.ring,
              )}
            >
              <Phone size={20} aria-hidden="true" />
            </a>
            <span className={toneClasses.text}>
              <ThemeToggle />
            </span>
            <AccountArea
              variant="desktop"
              session={session}
              isStaff={isStaff}
              unreadCount={unreadCount}
              tone={tone}
              instant={reduceMotion}
              onOpenChange={setAccountOpen}
            />
            <BookNowButton />
          </div>

          <button
            ref={toggleRef}
            type="button"
            aria-label={drawerOpen ? "Close menu" : "Open menu"}
            aria-expanded={drawerOpen}
            aria-controls={MOBILE_MENU_ID}
            aria-haspopup="dialog"
            onPointerEnter={preloadMobileDrawer}
            onFocus={preloadMobileDrawer}
            onClick={() => {
              setDrawerRequested(true);
              setDrawerOpen((value) => !value);
            }}
            className={cn(
              "inline-flex size-11 min-h-11 min-w-11 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 lg:hidden",
              toneClasses.text,
              toneClasses.hoverFill,
              toneClasses.ring,
            )}
          >
            <HamburgerIcon open={drawerOpen} />
          </button>
        </nav>

        {!reduceMotion && <ScrollProgress visible={opaque} />}
      </m.header>

      {drawerRequested && (
        <Suspense fallback={null}>
          <MobileDrawer
            open={drawerOpen}
            onOpenChange={setDrawerOpen}
            items={items}
            pathname={pathname}
            toggleRef={toggleRef}
            instant={reduceMotion}
            session={session}
            isStaff={isStaff}
            unreadCount={unreadCount}
          />
        </Suspense>
      )}

      {/* In-flow spacer for pages without a hero; hero pages sit under the bar. */}
      {!pageHasHero && <div aria-hidden="true" className="h-16 lg:h-20" />}
    </>
  );
}

export function Navbar({
  session = null,
  isStaff = false,
  unreadCount = 0,
  selfDriveEnabled = true,
}: NavbarProps = {}) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={loadMotionFeatures}>
        <NavbarBar
          session={session}
          // Staff status only matters for a signed-in user.
          isStaff={session ? isStaff : false}
          unreadCount={normalizeUnreadCount(unreadCount)}
          selfDriveEnabled={selfDriveEnabled}
        />
      </LazyMotion>
    </MotionConfig>
  );
}
