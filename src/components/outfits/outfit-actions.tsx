"use client";

import { useOptimistic, useTransition } from "react";
import { Heart, Trash2 } from "lucide-react";
import { deleteOutfitAction, toggleOutfitFavoriteAction } from "@/server/actions/outfits";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

export function OutfitFavoriteButton({
  outfitId,
  isFavorite,
}: {
  outfitId: string;
  isFavorite: boolean;
}) {
  const [optimistic, set] = useOptimistic(isFavorite);
  const [pending, start] = useTransition();
  return (
    <Button
      variant="secondary"
      aria-pressed={optimistic}
      disabled={pending}
      onClick={() =>
        start(async () => {
          set(!optimistic);
          await toggleOutfitFavoriteAction(outfitId, !optimistic);
        })
      }
    >
      <Heart aria-hidden className={optimistic ? "fill-accent text-accent h-4 w-4" : "h-4 w-4"} />
      {optimistic ? "Favourite" : "Add to favourites"}
    </Button>
  );
}

export function DeleteOutfitButton({
  outfitId,
  name,
  calendarCount = 0,
}: {
  outfitId: string;
  name: string;
  calendarCount?: number;
}) {
  return (
    <ConfirmDialog
      title="Delete this outfit?"
      confirmLabel="Delete outfit"
      body={
        <p>
          <strong>{name}</strong> will be deleted. The items in it stay in your wardrobe.
          {calendarCount > 0 &&
            ` Its ${calendarCount} calendar ${calendarCount === 1 ? "entry" : "entries"} and wear history will be removed too.`}
        </p>
      }
      onConfirm={() => deleteOutfitAction(outfitId)}
      triggerClassName="text-danger hover:bg-danger-soft"
      triggerLabel={
        <>
          <Trash2 aria-hidden className="h-4 w-4" /> Delete
        </>
      }
    />
  );
}
