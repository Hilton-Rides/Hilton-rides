import * as React from "react";
import { cn } from "@/lib/utils";
import { describedBy, fieldClassName } from "@/components/ui/input";
import { FieldError, fieldErrorId } from "@/components/ui/field-error";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Error message. Rendered below the field and linked with `aria-describedby` (Req 26.6). */
  error?: string;
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, error, "aria-describedby": ownDescribedBy, ...props }, ref) => {
    const errorId = error && props.id ? fieldErrorId(props.id) : undefined;
    return (
      <>
        <textarea
          className={cn(fieldClassName, "min-h-[80px]", className)}
          ref={ref}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={describedBy(ownDescribedBy, errorId)}
          {...props}
        />
        {error && errorId && <FieldError id={errorId}>{error}</FieldError>}
      </>
    );
  },
);
Textarea.displayName = "Textarea";

export { Textarea };
