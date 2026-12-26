"use client";

import { Monitor, Moon, Sun, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

import { Button } from "@/components/ui/button";
import type { ThemeMenuProps } from "./theme-toggle-menu";

type ThemeChoice = "light" | "dark" | "system";

const OPTIONS: ReadonlyArray<{
  value: ThemeChoice;
  label: string;
  Icon: LucideIcon;
}> = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "system", label: "System", Icon: Monitor },
];

function isThemeChoice(value: string | undefined): value is ThemeChoice {
  return value === "light" || value === "dark" || value === "system";
}

const TRIGGER_CLASS = "w-9 h-9 hover:text-accent-gold transition-colors";

export type ThemeMenuComponent = ComponentType<ThemeMenuProps<ThemeChoice>>;

/** Loads the Radix menu half once; later calls reuse the same request. */
let menuModule: Promise<ThemeMenuComponent> | undefined;
function loadThemeMenu(): Promise<ThemeMenuComponent> {
  menuModule ??= import("./theme-toggle-menu").then(
    (module) => module.ThemeMenu as ThemeMenuComponent,
  );
  return menuModule;
}

/**
 * Light / Dark / System theme control (Requirements 3.2, 3.8, 3.9).
 *
 * Until mounted, the theme is unknown on the server and during the first
 * client render, so the trigger renders a fixed neutral monitor icon with a
 * fixed name. Server and first-client markup are therefore identical. After
 * mount, the icon (sun, moon or monitor) and the accessible name follow the
 * stored choice, not the resolved theme.
 *
 * Bundle size (Requirement 24.6): the Radix DropdownMenu is loaded on the
 * first sign of intent (pointer over, focus, press). Until then a plain
 * button with the same look, name and menu-button attributes stands in for
 * the trigger. A press before the menu has loaded opens it once it arrives,
 * and focus moves to the real trigger if the stand-in had it.
 *
 * `menu` passes the Radix half in directly for callers that are themselves
 * loaded on demand (the Mobile_Menu drawer). There is then no stand-in to
 * swap out: replacing a focused trigger inside the Radix Dialog closed the
 * drawer on the first mouse press.
 */
export function ThemeToggle({ menu }: { menu?: ThemeMenuComponent } = {}) {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [loadedMenu, setMenu] = useState<ThemeMenuComponent | null>(null);
  const Menu = menu ?? loadedMenu;
  const [openOnLoad, setOpenOnLoad] = useState(false);
  const [focusOnLoad, setFocusOnLoad] = useState(false);
  const placeholderRef = useRef<HTMLButtonElement>(null);
  const openRequested = useRef(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const current = mounted && isThemeChoice(theme) ? theme : "system";
  const active = OPTIONS.find((option) => option.value === current)!;
  const TriggerIcon = mounted ? active.Icon : Monitor;
  const label = mounted ? `Theme: ${active.label}. Change theme` : "Theme";

  const load = useCallback(() => {
    void loadThemeMenu().then((component) => {
      setOpenOnLoad(openRequested.current);
      setFocusOnLoad(
        typeof document !== "undefined" && document.activeElement === placeholderRef.current,
      );
      setMenu(() => component);
    });
  }, []);

  const requestOpen = () => {
    openRequested.current = true;
    load();
  };

  if (Menu) {
    return (
      <Menu
        options={OPTIONS}
        current={current}
        label={label}
        TriggerIcon={TriggerIcon}
        triggerClassName={TRIGGER_CLASS}
        onSelect={(value) => {
          if (isThemeChoice(value)) setTheme(value);
        }}
        defaultOpen={openOnLoad}
        focusTrigger={focusOnLoad}
      />
    );
  }

  return (
    <Button
      ref={placeholderRef}
      type="button"
      variant="ghost"
      size="icon"
      className={TRIGGER_CLASS}
      aria-label={label}
      aria-haspopup="menu"
      aria-expanded={false}
      data-state="closed"
      onPointerEnter={load}
      onFocus={load}
      onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
        // Same activation rule as the Radix trigger: primary button, no Ctrl.
        if (event.button === 0 && !event.ctrlKey) requestOpen();
      }}
      onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
        if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown") {
          event.preventDefault();
          requestOpen();
        }
      }}
    >
      <TriggerIcon className="h-4 w-4" aria-hidden="true" />
    </Button>
  );
}
