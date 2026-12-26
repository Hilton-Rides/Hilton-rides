"use client";

import Link from "next/link";
import { CaretDown } from "@phosphor-icons/react";
import {
  AnimatePresence,
  LayoutGroup,
  m,
} from "motion/react";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent as ReactFocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";

import {
  isNavItemActive,
  type NavItem,
  type NavMenuItem,
} from "@/lib/nav/config";
import { cn } from "@/lib/utils";
import {
  DropdownPanel,
  panelContentId,
  panelWidth,
  type PanelDirection,
  type PanelGeometry,
} from "./dropdown-panel";
import { TONES, type NavTone } from "./tone";

/** Hover-intent delays (ms). */
export const OPEN_DELAY_MS = 80;
export const CLOSE_DELAY_MS = 140;

/** Space kept between the panel and the viewport edges (px). */
const VIEWPORT_MARGIN = 16;

interface DesktopMenuProps {
  items: readonly NavItem[];
  pathname: string;
  tone: NavTone;
  /** Reduced motion: dropdowns open and close without animation. */
  instant: boolean;
  /** Reports whether a dropdown is open (keeps the bar visible and opaque). */
  onOpenChange: (open: boolean) => void;
}

const isPointer = (event: ReactPointerEvent) =>
  event.pointerType === "mouse" || event.pointerType === "pen";

/**
 * Desktop navigation: top-level links, menu triggers and one shared
 * dropdown panel.
 *
 * Pattern: disclosure. A trigger is a `button` with `aria-expanded` and
 * `aria-controls`; its panel is a list of links.
 *
 * - Pointer: hover opens after {@link OPEN_DELAY_MS}, leaving closes after
 *   {@link CLOSE_DELAY_MS} so the pointer can cross into the panel. Moving
 *   to another trigger while open switches menus at once and the panel
 *   glides. A click pins the menu open.
 * - Keyboard: Enter, Space and ArrowDown on a trigger open it and focus the
 *   first link. Arrow keys, Home and End move between links. Escape closes
 *   and returns focus to the trigger. Tab out of the menu closes it.
 * - A pointer press outside closes it.
 */
export function DesktopMenu({
  items,
  pathname,
  tone,
  instant,
  onOpenChange,
}: DesktopMenuProps) {
  const idPrefix = useId();
  const toneClasses = TONES[tone];
  const menus = useMemo(
    () => items.filter((item): item is NavMenuItem => item.type === "menu"),
    [items],
  );

  const wrapperRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRefs = useRef(new Map<string, HTMLButtonElement>());
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openIdRef = useRef<string | null>(null);
  const pinnedRef = useRef(false);

  const [openId, setOpenId] = useState<string | null>(null);
  const [geometry, setGeometry] = useState<PanelGeometry | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [direction, setDirection] = useState<PanelDirection>(0);

  const activeMenu = menus.find((menu) => menu.id === openId) ?? null;

  const clearTimers = useCallback(() => {
    if (openTimer.current) clearTimeout(openTimer.current);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    openTimer.current = null;
    closeTimer.current = null;
  }, []);

  useEffect(() => clearTimers, [clearTimers]);

  const measure = useCallback(
    (id: string): PanelGeometry | null => {
      const trigger = triggerRefs.current.get(id);
      const wrapper = wrapperRef.current;
      const menu = menus.find((m) => m.id === id);
      if (!trigger || !wrapper || !menu) return null;

      const wrapperRect = wrapper.getBoundingClientRect();
      const triggerRect = trigger.getBoundingClientRect();
      const viewportWidth =
        document.documentElement.clientWidth || window.innerWidth;
      const width = Math.min(
        panelWidth(menu.entries.length),
        viewportWidth - VIEWPORT_MARGIN * 2,
      );
      const center = triggerRect.left - wrapperRect.left + triggerRect.width / 2;
      const minX = VIEWPORT_MARGIN - wrapperRect.left;
      const maxX = viewportWidth - VIEWPORT_MARGIN - width - wrapperRect.left;
      const x = Math.min(Math.max(center - width / 2, minX), Math.max(minX, maxX));
      return { x, width, notchX: center - x - 6 };
    },
    [menus],
  );

  const open = useCallback(
    (id: string, options: { focusFirst?: boolean; pin?: boolean } = {}) => {
      clearTimers();
      const next = measure(id);
      if (!next) return;

      const previous = openIdRef.current;
      if (previous === null) {
        setDirection(0);
      } else if (previous !== id) {
        const from = menus.findIndex((m) => m.id === previous);
        const to = menus.findIndex((m) => m.id === id);
        setDirection(to > from ? 1 : -1);
      }
      openIdRef.current = id;
      pinnedRef.current = options.pin ?? false;
      setGeometry(next);
      setOpenId(id);
      if (options.focusFirst) setFocusTick((tick) => tick + 1);
    },
    [clearTimers, measure, menus],
  );

  const close = useCallback(() => {
    clearTimers();
    pinnedRef.current = false;
    openIdRef.current = null;
    setOpenId(null);
  }, [clearTimers]);

  const scheduleClose = useCallback(() => {
    if (pinnedRef.current || openIdRef.current === null) return;
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(close, CLOSE_DELAY_MS);
  }, [close]);

  const cancelClose = useCallback(() => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }, []);

  const cancelOpen = useCallback(() => {
    if (openTimer.current) clearTimeout(openTimer.current);
    openTimer.current = null;
  }, []);

  // Report open state to the navbar.
  useEffect(() => {
    onOpenChange(openId !== null);
  }, [openId, onOpenChange]);

  // Route change closes the panel.
  useEffect(() => {
    close();
  }, [pathname, close]);

  // Click (pointer press) outside closes.
  useEffect(() => {
    if (openId === null) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [openId, close]);

  // Keep the panel aligned with its trigger when the viewport changes.
  useEffect(() => {
    if (openId === null) return;
    const onResize = () => {
      const next = measure(openId);
      if (next) setGeometry(next);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [openId, measure]);

  // Move focus to the first link after a keyboard open.
  useEffect(() => {
    if (focusTick === 0 || openId === null) return;
    const first = panelRef.current?.querySelector<HTMLElement>(
      `[data-menu-content="${openId}"] a[href]`,
    );
    first?.focus();
    // `openId` is read for the query only; the tick is the trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusTick]);

  const focusTrigger = (id: string) => triggerRefs.current.get(id)?.focus();

  const onTriggerClick = (id: string, detail: number) => {
    clearTimers();
    // `detail` is 0 for keyboard and assistive-technology activation.
    if (detail === 0) {
      open(id, { focusFirst: true, pin: true });
      return;
    }
    if (openIdRef.current === id && pinnedRef.current) {
      close();
    } else {
      open(id, { pin: true });
    }
  };

  const onTriggerKeyDown = (
    event: ReactKeyboardEvent<HTMLButtonElement>,
    id: string,
  ) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      open(id, { focusFirst: true, pin: true });
    }
  };

  const onTriggerPointerEnter = (
    event: ReactPointerEvent<HTMLButtonElement>,
    id: string,
  ) => {
    if (!isPointer(event)) return;
    setHoveredId(id);
    cancelClose();
    if (openIdRef.current === id) return;
    cancelOpen();
    if (openIdRef.current !== null) {
      // Switching between menus: glide immediately.
      open(id);
      return;
    }
    openTimer.current = setTimeout(() => open(id), OPEN_DELAY_MS);
  };

  const onWrapperKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" || openIdRef.current === null) return;
    event.preventDefault();
    const id = openIdRef.current;
    close();
    focusTrigger(id);
  };

  const onWrapperBlur = (event: ReactFocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget as Node | null;
    if (!next || openIdRef.current === null) return;
    if (panelRef.current?.contains(next)) return;
    if (next === triggerRefs.current.get(openIdRef.current)) return;
    close();
  };

  const onPanelKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowDown", "ArrowUp", "Home", "End"];
    if (!keys.includes(event.key) || openIdRef.current === null) return;
    const links = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>(
        `[data-menu-content="${openIdRef.current}"] a[href]`,
      ) ?? [],
    );
    if (links.length === 0) return;
    event.preventDefault();
    const current = links.indexOf(document.activeElement as HTMLElement);
    let next = current;
    if (event.key === "ArrowDown") next = (current + 1) % links.length;
    if (event.key === "ArrowUp") {
      next = current <= 0 ? links.length - 1 : current - 1;
    }
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = links.length - 1;
    links[next]?.focus();
  };

  const pillTarget = hoveredId ?? openId;

  return (
    <LayoutGroup id={idPrefix}>
      <div
        ref={wrapperRef}
        className="relative flex h-full items-center"
        onKeyDown={onWrapperKeyDown}
        onBlur={onWrapperBlur}
        onPointerLeave={(event) => {
          if (!isPointer(event)) return;
          setHoveredId(null);
          cancelOpen();
          scheduleClose();
        }}
      >
        <ul className="flex items-center gap-1">
          {items.map((item) => {
            const active = isNavItemActive(pathname, item);
            const isOpen = item.type === "menu" && openId === item.id;
            const itemClass = cn(
              "relative inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-sm font-medium outline-none transition-colors focus-visible:ring-2",
              toneClasses.ring,
              active || isOpen ? toneClasses.accent : toneClasses.text,
            );
            const decoration = (
              <>
                {pillTarget === item.id && (
                  <m.span
                    layoutId="navbar-hover-pill"
                    aria-hidden="true"
                    className={cn(
                      "absolute inset-0 rounded-full",
                      toneClasses.pill,
                    )}
                    transition={
                      instant
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 500, damping: 38 }
                    }
                  />
                )}
                {active && (
                  <m.span
                    layoutId="navbar-active-indicator"
                    aria-hidden="true"
                    data-testid="navbar-active-indicator"
                    className={cn(
                      "absolute inset-x-4 bottom-0.5 h-0.5 rounded-full",
                      toneClasses.indicator,
                    )}
                    transition={
                      instant
                        ? { duration: 0 }
                        : { type: "spring", stiffness: 420, damping: 34 }
                    }
                  />
                )}
              </>
            );

            if (item.type === "link") {
              return (
                <li key={item.id} className="flex h-full items-center">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={itemClass}
                    onPointerEnter={(event) => {
                      if (!isPointer(event)) return;
                      setHoveredId(item.id);
                      cancelOpen();
                      scheduleClose();
                    }}
                    onFocus={() => setHoveredId(item.id)}
                    onBlur={() => setHoveredId(null)}
                  >
                    {decoration}
                    <span className="relative">{item.label}</span>
                  </Link>
                </li>
              );
            }

            return (
              <li key={item.id} className="flex h-full items-center">
                <button
                  ref={(element) => {
                    if (element) triggerRefs.current.set(item.id, element);
                    else triggerRefs.current.delete(item.id);
                  }}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelContentId(idPrefix, item.id)}
                  aria-current={active ? "page" : undefined}
                  className={itemClass}
                  onClick={(event) => onTriggerClick(item.id, event.detail)}
                  onKeyDown={(event) => onTriggerKeyDown(event, item.id)}
                  onPointerEnter={(event) => onTriggerPointerEnter(event, item.id)}
                  onFocus={() => setHoveredId(item.id)}
                  onBlur={() => setHoveredId(null)}
                >
                  {decoration}
                  <span className="relative">{item.label}</span>
                  <m.span
                    aria-hidden="true"
                    className="relative inline-flex"
                    initial={false}
                    animate={{ rotate: isOpen ? 180 : 0 }}
                    transition={{ type: "spring", stiffness: 400, damping: 28 }}
                  >
                    <CaretDown size={14} weight="bold" aria-hidden="true" />
                  </m.span>
                </button>
              </li>
            );
          })}
        </ul>

        <AnimatePresence>
          {activeMenu && geometry && (
            <DropdownPanel
              key="navbar-panel"
              ref={panelRef}
              menu={activeMenu}
              geometry={geometry}
              direction={direction}
              instant={instant}
              idPrefix={idPrefix}
              onNavigate={close}
              onPointerEnter={cancelClose}
              onKeyDown={onPanelKeyDown}
            />
          )}
        </AnimatePresence>
      </div>
    </LayoutGroup>
  );
}
