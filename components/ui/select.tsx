import * as React from "react";
import { cn } from "@/lib/utils/cn";
import { describedBy, fieldClassName } from "@/components/ui/input";
import { FieldError, fieldErrorId } from "@/components/ui/field-error";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  /** Error message. Rendered below the field and linked with `aria-describedby` (Req 26.6). */
  error?: string;
}

/**
 * Shared native select styled with Design_System tokens. Native so it works
 * with plain form submission and needs no extra dependency.
 */
const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, error, "aria-describedby": ownDescribedBy, ...props }, ref) => {
    const errorId = error && props.id ? fieldErrorId(props.id) : undefined;
    return (
      <>
        <select
          ref={ref}
          className={cn(fieldClassName, "h-11 cursor-pointer", className)}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy(ownDescribedBy, errorId)}
          {...props}
        />
        {error && errorId && <FieldError id={errorId}>{error}</FieldError>}
      </>
    );
  },
);
Select.displayName = "Select";

export { Select };
