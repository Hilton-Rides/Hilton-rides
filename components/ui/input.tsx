import * as React from "react";
import { cn } from "@/lib/utils/cn";
import { FieldError, fieldErrorId } from "@/components/ui/field-error";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  /** Error message. Rendered below the field and linked with `aria-describedby` (Req 26.6). */
  error?: string;
}

/** Shared field surface used by Input, Select and Textarea (Design_System tokens). */
export const fieldClassName =
  "flex w-full rounded-md border border-border bg-surface-raised px-3 py-2 text-base text-text-primary shadow-xs transition-colors duration-(--dur-fast) placeholder:text-text-muted focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive/30";

/** Merges a field's own `aria-describedby` with its error message id. */
export function describedBy(
  own: string | undefined,
  errorId: string | undefined,
): string | undefined {
  const ids = [own, errorId].filter(Boolean).join(" ");
  return ids || undefined;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, error, "aria-describedby": ownDescribedBy, ...props }, ref) => {
    const errorId = error && props.id ? fieldErrorId(props.id) : undefined;

    return (
      <>
        <input
          type={type}
          className={cn(
            fieldClassName,
            "h-11 file:border-0 file:bg-transparent file:text-sm file:font-medium",
            className,
          )}
          ref={ref}
          aria-invalid={error ? "true" : "false"}
          aria-describedby={describedBy(ownDescribedBy, errorId)}
          {...props}
        />
        {error && errorId && <FieldError id={errorId}>{error}</FieldError>}
      </>
    );
  },
);
Input.displayName = "Input";

export { Input };
