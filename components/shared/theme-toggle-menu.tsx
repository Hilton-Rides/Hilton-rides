"use client";

import { useEffect, useRef } from "react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export interface ThemeMenuOption<T extends string> {
  value: T;
  label: string;
  Icon: LucideIcon;
}

export interface ThemeMenuProps<T extends string> {
  options: ReadonlyArray<ThemeMenuOption<T>>;
  current: T;
  label: string;
  TriggerIcon: LucideIcon;
  triggerClassName: string;
  onSelect: (value: string) => void;
  /** Open on mount: the user activated the trigger before this module loaded. */
  defaultOpen: boolean;
  /** Focus the trigger on mount: the placeholder trigger had focus when it was replaced. */
  focusTrigger: boolean;
}

/**
 * The Radix DropdownMenu half of the ThemeToggle. Loaded on first intent
 * (hover, focus, press) so Radix Menu and its positioning engine are not in
 * the first-load JavaScript (Requirement 24.6). The trigger markup matches the
 * placeholder button in `theme-toggle.tsx`.
 */
export function ThemeMenu<T extends string>({
  options,
  current,
  label,
  TriggerIcon,
  triggerClassName,
  onSelect,
  defaultOpen,
  focusTrigger,
}: ThemeMenuProps<T>) {
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (focusTrigger && !defaultOpen) triggerRef.current?.focus();
    // Mount-only: these describe the hand-over from the placeholder.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <DropdownMenu defaultOpen={defaultOpen}>
      <DropdownMenuTrigger asChild>
        <Button
          ref={triggerRef}
          variant="ghost"
          size="icon"
          className={triggerClassName}
          aria-label={label}
        >
          <TriggerIcon className="h-4 w-4" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuRadioGroup value={current} onValueChange={onSelect}>
          {options.map(({ value, label: optionLabel, Icon }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon className="h-4 w-4" aria-hidden="true" />
              {optionLabel}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
