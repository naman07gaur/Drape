import Link from "next/link";
import { Heart } from "lucide-react";
import type { Outfit } from "@/server/services/outfits";
import { OCCASIONS, optionLabel } from "@/domain/taxonomy";
import { Badge, SampleBadge } from "@/components/ui/feedback";
import { OutfitComposition } from "./outfit-composition";

export function OutfitCard({ outfit }: { outfit: Outfit }) {
  return (
    <li>
      <Link
        href={`/app/outfits/${outfit.id}`}
        className="group block rounded-md focus-visible:outline-offset-4"
      >
        <OutfitComposition
          pieces={outfit.pieces.map((p) => ({
            key: p.id,
            slot: p.slot,
            name: p.item?.name ?? null,
            thumbUrl: p.item?.image?.thumbUrl ?? null,
          }))}
          className="transition-opacity group-hover:opacity-95"
        />
        <div className="mt-2.5 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{outfit.name}</p>
            <p className="text-muted truncate text-xs">
              {[
                optionLabel(OCCASIONS, outfit.occasion),
                `${outfit.pieces.length} ${outfit.pieces.length === 1 ? "piece" : "pieces"}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {outfit.isDemo && <SampleBadge />}
            {outfit.removedCount > 0 && <Badge tone="danger">{outfit.removedCount} removed</Badge>}
            {outfit.isFavorite && (
              <Heart aria-label="Favourite" className="fill-accent text-accent h-3.5 w-3.5" />
            )}
          </div>
        </div>
      </Link>
    </li>
  );
}
