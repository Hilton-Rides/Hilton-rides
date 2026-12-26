"use client"

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { HomeIcon, ArrowLeftIcon } from "lucide-react";
import { useRouter } from "next/navigation";

export default function NotFound() {
  const router = useRouter();

  return (
    <main
      id="main-content"
      className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 text-text-primary"
    >
      <div className="mx-auto max-w-md text-center">
        <div className="mb-8">
          <p
            aria-hidden="true"
            className="mb-4 font-display text-8xl font-bold text-accent-gold"
          >
            404
          </p>
          <h1 className="mb-2 font-display text-3xl font-semibold text-text-primary">
            Page Not Found
          </h1>
          <p className="text-text-muted">
            The page you&apos;re looking for doesn&apos;t exist or has been moved.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Button asChild variant="default" className="min-h-11 px-4">
            <Link href="/">
              <HomeIcon className="mr-2 h-4 w-4" aria-hidden="true" />
              Go Home
            </Link>
          </Button>
          <Button asChild variant="outline" className="min-h-11 px-4">
            <button
              onClick={() => router.back()}
              className="inline-flex items-center justify-center"
            >
              <ArrowLeftIcon className="mr-2 h-4 w-4" aria-hidden="true" />
              Go Back
            </button>
          </Button>
        </div>
      </div>
    </main>
  );
}
