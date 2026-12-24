"use client";

import { useEffect } from "react";
import { Button, LinkButton } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Only the opaque digest is logged client-side; details stay on the server.
    if (error.digest) console.warn("DRAPE error reference", error.digest);
  }, [error.digest]);
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <p className="eyebrow mb-3">Something went wrong</p>
      <h1 className="text-display text-3xl">We couldn&apos;t load this page</h1>
      <p className="text-ink-2 mt-3 text-sm">
        Your wardrobe is safe. Try again, or head back home.
        {error.digest && (
          <span className="text-muted mt-2 block text-xs">Reference: {error.digest}</span>
        )}
      </p>
      <div className="mt-6 flex justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <LinkButton href="/app" variant="secondary">
          Go home
        </LinkButton>
      </div>
    </div>
  );
}
