import { SLOT_LABELS, type OutfitSlot } from "@/domain/taxonomy";
import { ItemImage } from "@/components/wardrobe/item-image";
import { cn } from "@/lib/cn";

export type CompositionPiece = {
  key: string;
  slot: OutfitSlot;
  name: string | null;
  thumbUrl: string | null;
};

const MAIN: OutfitSlot[] = ["outerwear", "top", "one_piece", "bottom"];

/**
 * Flat-lay composition: garments in the main column, footwear and accessories at
 * the side. `name === null` means the piece was deleted from the wardrobe.
 */
export function OutfitComposition({
  pieces,
  size = "md",
  className,
}: {
  pieces: CompositionPiece[];
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const main = pieces.filter((p) => MAIN.includes(p.slot));
  const side = pieces.filter((p) => !MAIN.includes(p.slot));
  if (pieces.length === 0) {
    return (
      <div
        className={cn(
          "img-frame text-muted flex aspect-[4/5] items-center justify-center rounded-md text-sm",
          className,
        )}
      >
        No pieces
      </div>
    );
  }
  if (size === "lg") {
    const ordered = [...main, ...side];
    return (
      <ul
        className={cn(
          "bg-paper-2 grid grid-cols-2 content-start gap-3 self-start rounded-lg p-3",
          className,
        )}
        aria-label="Pieces in this outfit"
      >
        {ordered.map((p) => (
          <li key={p.key}>
            <ItemImage
              src={p.thumbUrl}
              alt={p.name ?? `${SLOT_LABELS[p.slot]} (removed)`}
              removed={p.name === null}
              fit="contain"
              className="bg-card aspect-[4/5] rounded-md"
            />
            <p className="text-ink-2 mt-1.5 truncate text-xs">
              <span className="text-muted">{SLOT_LABELS[p.slot]} · </span>
              {p.name ?? <span className="text-muted italic">Item removed</span>}
            </p>
          </li>
        ))}
      </ul>
    );
  }
  const tile = (p: CompositionPiece) => (
    <figure key={p.key} className="min-h-0">
      <ItemImage
        src={p.thumbUrl}
        alt={p.name ?? `${SLOT_LABELS[p.slot]} (removed)`}
        removed={p.name === null}
        fit="contain"
        className="h-full w-full rounded-sm"
      />
    </figure>
  );
  return (
    <div
      className={cn(
        "bg-paper-2 grid aspect-[4/5] gap-1.5 rounded-md p-1.5",
        side.length ? "grid-cols-[2fr_1fr]" : "grid-cols-1",
        className,
      )}
    >
      <div
        className="grid min-h-0 gap-1.5"
        style={{ gridTemplateRows: `repeat(${Math.max(main.length, 1)}, minmax(0, 1fr))` }}
      >
        {main.map(tile)}
      </div>
      {side.length > 0 && (
        <div
          className="grid min-h-0 content-start gap-1.5"
          style={{ gridTemplateRows: `repeat(${Math.min(side.length, 5)}, minmax(0, 1fr))` }}
        >
          {side.map(tile)}
        </div>
      )}
    </div>
  );
}
