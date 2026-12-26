"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { Toaster } from "sonner";

/**
 * Shared toast host (Req 4.1, 4.2, 21.6). Toast surfaces, text and actions
 * use Design_System tokens so they follow the resolved theme. sonner's own
 * theme (used by `richColors`) is synced only after hydration so the server
 * and first client render match (Req 23.3, 23.4).
 */
export function ToastProvider() {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <Toaster
      position="top-right"
      expand={false}
      richColors
      closeButton
      theme={mounted && resolvedTheme === "dark" ? "dark" : "light"}
      toastOptions={{
        classNames: {
          toast:
            "border border-border bg-surface-raised text-text-primary shadow-lg",
          title: "text-text-primary font-semibold",
          description: "text-text-muted",
          actionButton:
            "bg-accent-gold text-accent-gold-foreground hover:bg-accent-gold/90",
          cancelButton:
            "bg-surface-muted text-text-primary hover:bg-surface-muted/80",
          closeButton:
            "border-border bg-surface-raised text-text-muted hover:text-text-primary",
        },
      }}
    />
  );
}
