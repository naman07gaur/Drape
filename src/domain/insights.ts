/**
 * Wardrobe insights (spec §5 near-term, §8.12). Every figure is calculated from
 * the user's own items, outfits and confirmed wear history; nothing is estimated
 * or benchmarked against other people.
 */
import { addDays } from "./calendar";
import { getColor, OCCASIONS, optionLabel, SLOT_LABELS, type OutfitSlot } from "./taxonomy";

export type InsightItem = {
  id: string;
  name: string;
  slot: OutfitSlot | null;
  colors: string[];
  seasons: string[];
  occasions: string[];
  purchasePrice: number | null;
  currency: string | null;
  createdAt: string;
};

export type InsightInput = {
  items: InsightItem[];
  archivedCount: number;
  outfitCount: number;
  /** Items used in at least one saved outfit. */
  itemsInOutfits: Set<string>;
  wear: Map<string, { count: number; lastWorn: string | null }>;
  wornDays: number;
  commonOccasions: string[];
  today: string;
};

export type Gap = { code: string; title: string; body: string };
export type RankedItem = { id: string; name: string; value: number; detail: string };

export type Insights = {
  /** Below this the page shows guidance instead of charts. */
  enoughData: boolean;
  totals: { active: number; archived: number; outfits: number; wornDays: number };
  bySlot: { slot: OutfitSlot; label: string; count: number }[];
  colors: { id: string; label: string; hex: string; count: number; share: number }[];
  mostWorn: RankedItem[];
  /** Items with wear history whose last wear is older than RESTING_DAYS. */
  resting: (RankedItem & { lastWorn: string })[];
  /** Only meaningful once some wear has been logged. */
  neverWorn: { id: string; name: string }[];
  notInOutfits: { id: string; name: string }[];
  costPerWear: (RankedItem & { currency: string })[];
  untaggedCount: number;
  gaps: Gap[];
};

export const MIN_ITEMS_FOR_INSIGHTS = 5;
export const RESTING_DAYS = 90;

const SLOT_ORDER: OutfitSlot[] = [
  "top",
  "bottom",
  "one_piece",
  "outerwear",
  "footwear",
  "accessory",
];

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      maximumFractionDigits: amount >= 100 ? 0 : 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

const fitsSeason = (i: InsightItem, season: string) =>
  i.seasons.includes(season) || i.seasons.includes("all_season");

function seasonGap(items: InsightItem[], season: "winter" | "summer"): Gap | null {
  const tagged = items.filter((i) => i.seasons.length > 0);
  // Only judge once the user tags seasons; untagged wardrobes get the tagging tip instead.
  if (tagged.length < 3) return null;
  const fit = tagged.filter((i) => fitsSeason(i, season));
  const hasTop = fit.some((i) => i.slot === "top" || i.slot === "one_piece");
  const hasBottom = fit.some((i) => i.slot === "bottom" || i.slot === "one_piece");
  const label = season === "winter" ? "winter" : "summer";
  if (!hasTop || !hasBottom) {
    const missing = [!hasTop && "tops", !hasBottom && "bottoms"].filter(Boolean).join(" or ");
    return {
      code: `season_${season}`,
      title: `Little for ${label}`,
      body: `None of your ${missing} are tagged for ${label} or all seasons.`,
    };
  }
  if (season === "winter" && !tagged.some((i) => i.slot === "outerwear" && fitsSeason(i, "winter")))
    return {
      code: "winter_layer",
      title: "No winter layer",
      body: "You have no jacket, coat or other outerwear tagged for winter or all seasons.",
    };
  return null;
}

function occasionGaps(items: InsightItem[], occasions: string[]): Gap[] {
  const gaps: Gap[] = [];
  for (const occasion of occasions) {
    const fit = items.filter((i) => i.occasions.includes(occasion));
    const onePiece = fit.some((i) => i.slot === "one_piece");
    const missing: string[] = [];
    if (!onePiece && !fit.some((i) => i.slot === "top")) missing.push("a top");
    if (!onePiece && !fit.some((i) => i.slot === "bottom")) missing.push("a bottom");
    if (!fit.some((i) => i.slot === "footwear")) missing.push("shoes");
    if (missing.length) {
      const label = optionLabel(OCCASIONS, occasion) ?? occasion;
      gaps.push({
        code: `occasion_${occasion}`,
        title: `Not quite ready for ${label.toLowerCase()}`,
        body: `You chose ${label.toLowerCase()} as a common occasion, but nothing tagged for it is ${missing
          .join(", ")
          .replace(/, ([^,]*)$/, " or $1")}.`,
      });
    }
  }
  return gaps;
}

export function computeInsights(input: InsightInput): Insights {
  const { items, wear } = input;
  const bySlotCount = new Map<OutfitSlot, number>();
  for (const i of items) if (i.slot) bySlotCount.set(i.slot, (bySlotCount.get(i.slot) ?? 0) + 1);

  const colorCount = new Map<string, number>();
  for (const i of items) {
    const main = i.colors[0];
    if (main) colorCount.set(main, (colorCount.get(main) ?? 0) + 1);
  }
  const colored = [...colorCount.values()].reduce((a, b) => a + b, 0);
  const colors = [...colorCount.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 8)
    .map(([id, count]) => {
      const def = getColor(id);
      return {
        id,
        label: def?.label ?? id,
        hex: def?.hex ?? "#999999",
        count,
        share: colored ? count / colored : 0,
      };
    });

  const withWear = items
    .map((i) => ({ item: i, wear: wear.get(i.id) }))
    .filter((x): x is { item: InsightItem; wear: { count: number; lastWorn: string | null } } =>
      Boolean(x.wear && x.wear.count > 0),
    );

  const mostWorn = [...withWear]
    .sort((a, b) => b.wear.count - a.wear.count || a.item.name.localeCompare(b.item.name))
    .slice(0, 5)
    .map(({ item, wear: w }) => ({
      id: item.id,
      name: item.name,
      value: w.count,
      detail: `${w.count} ${w.count === 1 ? "wear" : "wears"}`,
    }));

  const restingBefore = addDays(input.today, -RESTING_DAYS);
  const resting = withWear
    .filter((x) => x.wear.lastWorn && x.wear.lastWorn < restingBefore)
    .sort((a, b) => (a.wear.lastWorn ?? "").localeCompare(b.wear.lastWorn ?? ""))
    .slice(0, 6)
    .map(({ item, wear: w }) => ({
      id: item.id,
      name: item.name,
      value: w.count,
      lastWorn: w.lastWorn!,
      detail: `${w.count} ${w.count === 1 ? "wear" : "wears"}`,
    }));

  const anyWear = withWear.length > 0;
  const neverWorn = anyWear
    ? items
        .filter((i) => !wear.get(i.id)?.count)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        .slice(0, 8)
        .map((i) => ({ id: i.id, name: i.name }))
    : [];

  const notInOutfits = items
    .filter((i) => i.slot && !input.itemsInOutfits.has(i.id))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(0, 8)
    .map((i) => ({ id: i.id, name: i.name }));

  const costPerWear = withWear
    .filter((x) => x.item.purchasePrice !== null && x.item.purchasePrice > 0 && x.item.currency)
    .map(({ item, wear: w }) => {
      const value = item.purchasePrice! / w.count;
      return {
        id: item.id,
        name: item.name,
        value,
        currency: item.currency!,
        detail: `${formatMoney(value, item.currency!)} per wear over ${w.count} ${w.count === 1 ? "wear" : "wears"}`,
      };
    })
    .sort((a, b) => a.currency.localeCompare(b.currency) || a.value - b.value)
    .slice(0, 8);

  const untaggedCount = items.filter(
    (i) => i.seasons.length === 0 && i.occasions.length === 0,
  ).length;

  const gaps: Gap[] = [];
  const has = (s: OutfitSlot) => (bySlotCount.get(s) ?? 0) > 0;
  const missingCore = [
    !has("top") && !has("one_piece") && "tops",
    !has("bottom") && !has("one_piece") && "bottoms",
    !has("footwear") && "shoes",
  ].filter((x): x is string => Boolean(x));
  if (missingCore.length)
    gaps.push({
      code: "core",
      title: `Add ${missingCore.join(", ").replace(/, ([^,]*)$/, " and $1")}`,
      body: "Outfits need a top and a bottom (or a one-piece), plus shoes.",
    });
  for (const season of ["winter", "summer"] as const) {
    const g = seasonGap(items, season);
    if (g) gaps.push(g);
  }
  gaps.push(...occasionGaps(items, input.commonOccasions));

  return {
    enoughData: items.length >= MIN_ITEMS_FOR_INSIGHTS,
    totals: {
      active: items.length,
      archived: input.archivedCount,
      outfits: input.outfitCount,
      wornDays: input.wornDays,
    },
    bySlot: SLOT_ORDER.map((slot) => ({
      slot,
      label: SLOT_LABELS[slot],
      count: bySlotCount.get(slot) ?? 0,
    })),
    colors,
    mostWorn,
    resting,
    neverWorn,
    notInOutfits,
    costPerWear,
    untaggedCount,
    gaps,
  };
}
