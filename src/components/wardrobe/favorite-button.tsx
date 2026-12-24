"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { toggleFavoriteAction } from "@/server/actions/wardrobe";
import { cn } from "@/lib/cn";

export function FavoriteButton({
  itemId,
  isFavorite,
  itemName,
  className,
  variant = "overlay",
}: {
  itemId: string;
  isFavorite: boolean;
  itemName: string;
  className?: string;
  variant?: "overlay" | "inline";
}) {
  const [optimistic, setOptimistic] = useOptimistic(isFavorite);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function toggle() {
    const next = !optimistic;
    setError(null);
    startTransition(async () => {
      setOptimistic(next);
      const res = await toggleFavoriteAction(itemId, next);
      if (!res.ok) setError(res.error.message);
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={optimistic}
        aria-label={
          optimistic ? `Remove ${itemName} from favourites` : `Add ${itemName} to favourites`
        }
        disabled={pending}
        className={cn(
          variant === "overlay"
            ? "bg-card/90 hover:bg-card flex h-9 w-9 items-center justify-center rounded-full shadow-sm backdrop-blur"
            : "border-line-strong bg-card hover:border-ink inline-flex h-10 items-center gap-2 rounded-md border px-4 text-sm",
          className,
        )}
      >
        <Heart
          aria-hidden
          className={cn("h-4 w-4", optimistic ? "fill-accent text-accent" : "text-ink-2")}
          strokeWidth={1.8}
        />
        {variant === "inline" && (optimistic ? "Favourite" : "Add to favourites")}
      </button>
      {error && (
        <span role="alert" className="sr-only">
          {error}
        </span>
      )}
    </>
  );
}
