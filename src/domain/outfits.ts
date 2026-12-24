import { OUTFIT_SLOTS, SLOT_LABELS, type OutfitSlot } from "./taxonomy";

/** How many pieces each slot can hold in one outfit. */
export const SLOT_CAPACITY: Record<OutfitSlot, number> = {
  top: 1,
  bottom: 1,
  one_piece: 1,
  outerwear: 1,
  footwear: 1,
  accessory: 4,
};

/** Order slots are displayed and stored in. */
export const SLOT_ORDER: readonly OutfitSlot[] = [
  "outerwear",
  "top",
  "one_piece",
  "bottom",
  "footwear",
  "accessory",
];

export type CompositionEntry = { slot: OutfitSlot; wardrobe_item_id: string };
export type CompositionItem = {
  id: string;
  slot: OutfitSlot | null;
  status: "active" | "archived";
};

export type CompositionResult =
  { ok: true; entries: CompositionEntry[] } | { ok: false; errors: string[] };

/**
 * Validate an outfit's pieces against the user's own items.
 * `ownedItems` must contain only items already verified to belong to the user;
 * anything missing from it is treated as not owned. `allowArchivedIds` lets an
 * edit keep archived pieces that were already in the outfit.
 */
export function validateComposition(
  entries: CompositionEntry[],
  ownedItems: Map<string, CompositionItem>,
  allowArchivedIds: ReadonlySet<string> = new Set(),
): CompositionResult {
  const errors: string[] = [];
  if (entries.length === 0) errors.push("Add at least one item to the outfit.");

  const seen = new Set<string>();
  const perSlot: Record<OutfitSlot, number> = {
    top: 0,
    bottom: 0,
    one_piece: 0,
    outerwear: 0,
    footwear: 0,
    accessory: 0,
  };

  for (const e of entries) {
    if (seen.has(e.wardrobe_item_id)) {
      errors.push("Each item can only appear once in an outfit.");
      continue;
    }
    seen.add(e.wardrobe_item_id);
    const item = ownedItems.get(e.wardrobe_item_id);
    if (!item) {
      errors.push("One of the selected items isn't in your wardrobe any more.");
      continue;
    }
    if (item.status !== "active" && !allowArchivedIds.has(item.id)) {
      errors.push("Archived items can't be added to outfits. Restore the item first.");
      continue;
    }
    if (item.slot !== e.slot) {
      errors.push(`That item can't be used as ${SLOT_LABELS[e.slot].toLowerCase()}.`);
      continue;
    }
    perSlot[e.slot] += 1;
  }
  for (const slot of OUTFIT_SLOTS) {
    if (perSlot[slot] > SLOT_CAPACITY[slot]) {
      errors.push(
        `An outfit can have at most ${SLOT_CAPACITY[slot]} ${SLOT_LABELS[slot].toLowerCase()} ${SLOT_CAPACITY[slot] === 1 ? "piece" : "pieces"}.`,
      );
    }
  }
  if (errors.length) return { ok: false, errors: [...new Set(errors)] };
  const sorted = [...entries].sort(
    (a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot),
  );
  return { ok: true, entries: sorted };
}

/** Default outfit name from its pieces, e.g. "White shirt & navy chinos". */
export function defaultOutfitName(pieceNames: string[], now = new Date()): string {
  const names = pieceNames.filter(Boolean);
  if (names.length === 0) {
    return `Outfit · ${now.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`;
  }
  const [first, second] = names;
  const label = second ? `${first} & ${second.charAt(0).toLowerCase()}${second.slice(1)}` : first!;
  return label.length > 120 ? `${label.slice(0, 117)}…` : label;
}

/** Stable key for a set of items (order-independent). */
export function combinationKey(itemIds: string[]): string {
  return [...new Set(itemIds)].sort().join("+");
}
