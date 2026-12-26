"use client";

import Link from "next/link";
import {
  AnimatePresence,
  m,
  type Transition,
  type Variants,
} from "motion/react";
import {
  forwardRef,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEventHandler,
  type PointerEventHandler,
} from "react";

import type { NavMenuItem } from "@/lib/nav/config";
import { NavEntryIcon } from "./nav-entry-icon";

/** Horizontal geometry of the shared panel, in px relative to its wrapper. */
export interface PanelGeometry {
  /** Left edge of the panel. */
  readonly x: number;
  /** Panel width. */
  readonly width: number;
  /** Left offset of the arrow notch inside the panel. */
  readonly notchX: number;
}

/** Menus with many entries use two columns. */
export const TWO_COLUMN_THRESHOLD = 6;

export function panelColumns(entryCount: number): 1 | 2 {
  return entryCount >= TWO_COLUMN_THRESHOLD ? 2 : 1;
}

export function panelWidth(entryCount: number): number {
  return panelColumns(entryCount) === 2 ? 620 : 400;
}

/** `id` of a menu's link list; the trigger points at it with `aria-controls`. */
export function panelContentId(prefix: string, menuId: string): string {
  return `${prefix}-panel-${menuId}`;
}

/**
 * -1 / 1 when switching between menus (content slides toward the new menu),
 * 0 when opening from closed (content only fades and staggers in).
 */
export type PanelDirection = -1 | 0 | 1;

interface DropdownPanelProps {
  menu: NavMenuItem;
  geometry: PanelGeometry;
  direction: PanelDirection;
  /** Reduced motion: skip all panel motion. */
  instant: boolean;
  idPrefix: string;
  onNavigate: () => void;
  onPointerEnter: PointerEventHandler<HTMLDivElement>;
  onKeyDown: KeyboardEventHandler<HTMLDivElement>;
}

/**
 * The single shared dropdown surface. It stays mounted while the pointer
 * moves from one menu trigger to another and glides to the new trigger
 * (`x`, `width` and the content height are measured and animated with
 * springs), so the background morphs instead of closing and reopening.
 *
 * Semantics: a disclosure. Each menu is a labelled list of links, not
 * `role="menu"`.
 */
export const DropdownPanel = forwardRef<HTMLDivElement, DropdownPanelProps>(
  function DropdownPanel(
    {
      menu,
      geometry,
      direction,
      instant,
      idPrefix,
      onNavigate,
      onPointerEnter,
      onKeyDown,
    },
    ref,
  ) {
    const surfaceRef = useRef<HTMLDivElement>(null);
    const [height, setHeight] = useState<number | null>(null);

    // Measure the live (non-exiting) content so the surface can animate its
    // height between menus of different length.
    useEffect(() => {
      const content = surfaceRef.current?.querySelector<HTMLElement>(
        `[data-menu-content="${menu.id}"]`,
      );
      if (!content) return;
      const measure = () => {
        const next = content.offsetHeight;
        if (next > 0) setHeight(next);
      };
      measure();
      if (typeof ResizeObserver === "undefined") return;
      const observer = new ResizeObserver(measure);
      observer.observe(content);
      return () => observer.disconnect();
    }, [menu.id]);

    const spring: Transition = instant
      ? { duration: 0 }
      : { type: "spring", stiffness: 420, damping: 36, mass: 0.7 };

    return (
      <m.div
        ref={ref}
        data-navbar-panel=""
        className="absolute left-0 top-full z-10 pt-3"
        style={{ transformOrigin: `${geometry.notchX + 6}px 0px` }}
        initial={{
          opacity: 0,
          scale: 0.94,
          y: -12,
          filter: "blur(10px)",
          x: geometry.x,
          width: geometry.width,
        }}
        animate={{
          opacity: 1,
          scale: 1,
          y: 0,
          filter: "blur(0px)",
          x: geometry.x,
          width: geometry.width,
        }}
        exit={{
          opacity: 0,
          scale: 0.97,
          y: -8,
          filter: "blur(6px)",
          transition: instant
            ? { duration: 0 }
            : { duration: 0.14, ease: [0.4, 0, 1, 1] },
        }}
        transition={{
          default: spring,
          opacity: { duration: instant ? 0 : 0.16 },
          filter: { duration: instant ? 0 : 0.22 },
        }}
        onPointerEnter={onPointerEnter}
        onKeyDown={onKeyDown}
      >
        <div className="relative">
          {/* Arrow notch: glides with the active trigger. */}
          <m.span
            aria-hidden="true"
            className="absolute -top-1.5 left-0 z-10 block size-3 rotate-45 border-l border-t border-border bg-surface-raised"
            initial={false}
            animate={{ x: geometry.notchX }}
            transition={spring}
          />
          <m.div
            ref={surfaceRef}
            className="relative overflow-hidden rounded-2xl border border-border bg-surface-raised shadow-xl"
            initial={{ height: height ?? "auto" }}
            animate={{ height: height ?? "auto" }}
            transition={spring}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-8 top-0 h-px bg-linear-to-r from-transparent via-accent-gold to-transparent"
            />
            <div className="relative">
              <AnimatePresence mode="popLayout" custom={direction}>
                <PanelContent
                  key={menu.id}
                  menu={menu}
                  direction={direction}
                  instant={instant}
                  idPrefix={idPrefix}
                  onNavigate={onNavigate}
                />
              </AnimatePresence>
            </div>
          </m.div>
        </div>
      </m.div>
    );
  },
);

interface PanelContentProps {
  menu: NavMenuItem;
  direction: PanelDirection;
  instant: boolean;
  idPrefix: string;
  onNavigate: () => void;
}

const PanelContent = forwardRef<HTMLDivElement, PanelContentProps>(
  function PanelContent(
    { menu, direction, instant, idPrefix, onNavigate },
    ref,
  ) {
    const headingId = useId();
    const [hoveredId, setHoveredId] = useState<string | null>(null);
    const columns = panelColumns(menu.entries.length);

    const { contentVariants, itemVariants } = useMemo(() => {
      const off = { duration: 0 };
      const contentVariants: Variants = {
        enter: (dir: PanelDirection) => ({
          opacity: 0,
          x: dir * 28,
          filter: "blur(6px)",
        }),
        show: {
          opacity: 1,
          x: 0,
          filter: "blur(0px)",
          transition: instant
            ? off
            : {
                duration: 0.22,
                staggerChildren: 0.035,
                delayChildren: 0.05,
              },
        },
        exit: (dir: PanelDirection) => ({
          opacity: 0,
          x: dir * -28,
          filter: "blur(6px)",
          transition: instant ? off : { duration: 0.12 },
        }),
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
      return { contentVariants, itemVariants };
    }, [instant]);

    return (
      <m.div
        ref={ref}
        data-menu-content={menu.id}
        role="group"
        aria-labelledby={headingId}
        className="relative"
        custom={direction}
        variants={contentVariants}
        initial="enter"
        animate="show"
        exit="exit"
      >
        <p
          id={headingId}
          className="px-5 pb-1 pt-4 text-xs font-semibold uppercase tracking-[0.18em] text-text-muted"
        >
          {menu.label}
        </p>
        <ul
          id={panelContentId(idPrefix, menu.id)}
          className={
            columns === 2
              ? "grid grid-cols-2 gap-1 p-2"
              : "grid grid-cols-1 gap-1 p-2"
          }
          onPointerLeave={() => setHoveredId(null)}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget as Node)) {
              setHoveredId(null);
            }
          }}
        >
          {menu.entries.map((entry) => {
            const descriptionId = `${panelContentId(idPrefix, menu.id)}-${entry.id}-desc`;
            const labelId = `${panelContentId(idPrefix, menu.id)}-${entry.id}-label`;
            return (
              <m.li
                key={entry.id}
                variants={itemVariants}
                className="relative"
              >
                <Link
                  href={entry.href}
                  aria-labelledby={labelId}
                  aria-describedby={descriptionId}
                  onClick={onNavigate}
                  onPointerEnter={() => setHoveredId(entry.id)}
                  onFocus={() => setHoveredId(entry.id)}
                  className="group relative flex min-h-11 items-start gap-3 rounded-xl p-3 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {hoveredId === entry.id && (
                    <m.span
                      layoutId={`navbar-entry-highlight-${menu.id}`}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-xl bg-surface-muted"
                      transition={
                        instant
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 520, damping: 40 }
                      }
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className="relative flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent-gold/10 text-accent-gold transition-transform duration-200 group-hover:scale-105"
                  >
                    <NavEntryIcon name={entry.icon} size={22} weight="duotone" />
                  </span>
                  <span className="relative min-w-0">
                    <span
                      id={labelId}
                      className="block text-sm font-semibold text-text-primary"
                    >
                      {entry.label}
                    </span>
                    <span
                      id={descriptionId}
                      className="mt-0.5 block text-sm leading-snug text-text-muted"
                    >
                      {entry.description}
                    </span>
                  </span>
                </Link>
              </m.li>
            );
          })}
        </ul>
      </m.div>
    );
  },
);
