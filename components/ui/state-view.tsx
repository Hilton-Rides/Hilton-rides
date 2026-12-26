/**
 * Shared State_View (Requirements 16.10, 21.5).
 *
 * The one loading, empty and error presentation for pages and components
 * that load data. Server-compatible: no hooks, no browser APIs, design
 * tokens only. Callers pass any action (usually a link) as `action`.
 *
 * - `empty` and `loading` are announced politely (`role="status"`).
 * - `error` is announced immediately (`role="alert"`).
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type StateViewKind = "empty" | "error" | "loading";

export interface StateViewProps {
  kind: StateViewKind;
  title: string;
  description?: string;
  /** Decorative icon; rendered with `aria-hidden`. */
  icon?: ReactNode;
  /** Call to action, e.g. a clear-filters link. */
  action?: ReactNode;
  /**
   * Heading level for the title, to fit the page outline. Use `h1` only when
   * the State_View is the whole page (e.g. the route error boundary).
   */
  headingLevel?: "h1" | "h2" | "h3";
  className?: string;
}

export function StateView({
  kind,
  title,
  description,
  icon,
  action,
  headingLevel = "h2",
  className,
}: StateViewProps) {
  const Heading = headingLevel;
  return (
    <div
      data-testid="state-view"
      data-kind={kind}
      role={kind === "error" ? "alert" : "status"}
      aria-busy={kind === "loading" ? true : undefined}
      className={cn(
        "mx-auto flex max-w-xl flex-col items-center rounded-xl border border-border bg-surface-raised px-6 py-12 text-center text-text-primary",
        className,
      )}
    >
      {icon != null && (
        <span
          aria-hidden="true"
          className={cn(
            "mb-4 inline-flex size-12 items-center justify-center rounded-full border border-border",
            kind === "error" ? "text-destructive" : "text-accent-gold",
          )}
        >
          {icon}
        </span>
      )}
      <Heading className="mb-2 text-2xl text-balance">{title}</Heading>
      {description && <p className="max-w-md text-text-muted">{description}</p>}
      {action != null && <div className="mt-6">{action}</div>}
    </div>
  );
}
