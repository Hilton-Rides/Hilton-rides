import * as React from "react";
import { cn } from "@/lib/utils/cn";

/** The id a field's error message uses, so fields can reference it with `aria-describedby`. */
export function fieldErrorId(fieldId: string): string {
  return `${fieldId}-error`;
}

export interface FieldErrorProps extends React.HTMLAttributes<HTMLParagraphElement> {
  id: string;
}

/**
 * Shared form-field error message (Req 26.6). Give the field
 * `aria-describedby={id}` (Input, Select and Textarea do this for you
 * through their `error` prop).
 */
export function FieldError({ id, className, children, ...props }: FieldErrorProps) {
  if (!children) return null;
  return (
    <p
      id={id}
      role="alert"
      className={cn("mt-1 text-sm text-destructive", className)}
      {...props}
    >
      {children}
    </p>
  );
}
