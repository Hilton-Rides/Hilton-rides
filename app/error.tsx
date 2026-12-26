"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { StateView } from "@/components/ui/state-view";
import { Button } from "@/components/ui/button";

/**
 * Global route error boundary (Req 21.5): the shared error State_View with a
 * retry action and a link home.
 */
export default function GlobalRouteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main
      id="main-content"
      className="flex min-h-screen items-center justify-center bg-surface px-4"
    >
      <StateView
        kind="error"
        headingLevel="h1"
        title="Something went wrong"
        description="We could not load this page. Please try again."
        icon={<AlertTriangle className="size-6" />}
        className="w-full"
        action={
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Button onClick={reset} className="min-h-11 px-4">
              Try again
            </Button>
            <Button asChild variant="outline" className="min-h-11 px-4">
              <Link href="/">Go Home</Link>
            </Button>
          </div>
        }
      />
    </main>
  );
}
