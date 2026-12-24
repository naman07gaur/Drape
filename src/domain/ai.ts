/**
 * Validation of AI output before it reaches the user (spec §8.7: "Validate all
 * provider responses against schemas before saving or displaying them").
 * Pure functions, unit-tested; the provider is never trusted.
 */
import { validateComposition, type CompositionEntry, type CompositionItem } from "./outfits";
import {
  CATEGORY_IDS,
  COLORS,
  OCCASIONS,
  PATTERNS,
  SEASONS,
  STYLES,
  isValidSubcategory,
  type OutfitSlot,
} from "./taxonomy";

export const AI_CONSENT_VERSION = "2026-12-v1";

export type ItemSuggestion = {
  name: string | null;
  category: string | null;
  subcategory: string | null;
  colors: string[];
  pattern: string | null;
  seasons: string[];
  occasions: string[];
  styleTags: string[];
  confidence: "high" | "medium" | "low";
};

const set = (opts: readonly { id: string }[]) => new Set(opts.map((o) => o.id));
const COLOR_SET = set(COLORS);
const PATTERN_SET = set(PATTERNS);
const SEASON_SET = set(SEASONS);
const OCCASION_SET = set(OCCASIONS);
const STYLE_SET = set(STYLES);
const CATEGORY_SET = new Set<string>(CATEGORY_IDS);

const pick = (values: unknown, allowed: Set<string>, max: number) =>
  Array.isArray(values)
    ? [
        ...new Set(values.filter((v): v is string => typeof v === "string" && allowed.has(v))),
      ].slice(0, max)
    : [];

/** Keep only values the taxonomy accepts; drop everything else silently. */
export function sanitizeItemSuggestion(raw: {
  name?: unknown;
  category?: unknown;
  subcategory?: unknown;
  colors?: unknown;
  pattern?: unknown;
  seasons?: unknown;
  occasions?: unknown;
  styleTags?: unknown;
  confidence?: unknown;
}): ItemSuggestion {
  const category =
    typeof raw.category === "string" && CATEGORY_SET.has(raw.category) ? raw.category : null;
  const subcategory =
    category && typeof raw.subcategory === "string" && isValidSubcategory(category, raw.subcategory)
      ? raw.subcategory
      : null;
  const name =
    typeof raw.name === "string"
      ? raw.name
          .replace(/[\u0000-\u001f]/g, "")
          .trim()
          .slice(0, 120) || null
      : null;
  return {
    name,
    category,
    subcategory,
    colors: pick(raw.colors, COLOR_SET, 4),
    pattern: typeof raw.pattern === "string" && PATTERN_SET.has(raw.pattern) ? raw.pattern : null,
    seasons: pick(raw.seasons, SEASON_SET, 6),
    occasions: pick(raw.occasions, OCCASION_SET, 12),
    styleTags: pick(raw.styleTags, STYLE_SET, 12),
    confidence:
      raw.confidence === "high" || raw.confidence === "medium" || raw.confidence === "low"
        ? raw.confidence
        : "low",
  };
}

/** Fill only the fields the user left blank (the user confirms by saving). */
export function mergeSuggestion<
  T extends {
    name?: string | null;
    category?: string | null;
    subcategory?: string | null;
    colors?: string[];
    pattern?: string | null;
    seasons?: string[];
    occasions?: string[];
    styleTags?: string[];
  },
>(current: T, s: ItemSuggestion): T {
  const empty = (v: unknown) =>
    v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);
  const categoryChanges = empty(current.category) && s.category;
  return {
    ...current,
    name: empty(current.name) && s.name ? s.name : current.name,
    category: categoryChanges ? s.category : current.category,
    subcategory:
      empty(current.subcategory) &&
      s.subcategory &&
      (categoryChanges || current.category === s.category)
        ? s.subcategory
        : current.subcategory,
    colors: empty(current.colors) ? s.colors : current.colors,
    pattern: empty(current.pattern) && s.pattern ? s.pattern : current.pattern,
    seasons: empty(current.seasons) ? s.seasons : current.seasons,
    occasions: empty(current.occasions) ? s.occasions : current.occasions,
    styleTags: empty(current.styleTags) ? s.styleTags : current.styleTags,
  };
}

export type VettedOutfit = {
  title: string;
  explanation: string;
  entries: CompositionEntry[];
};

/**
 * Turn a stylist outfit into a valid composition of the user's own items, or
 * null. Unknown refs are dropped; the result must be a complete outfit
 * (top + bottom, or a one-piece) that passes the normal outfit rules.
 */
export function vetStylistOutfit(
  raw: { title: string; itemRefs: string[]; explanation: string },
  refToItem: Map<string, CompositionItem & { slot: OutfitSlot | null }>,
): VettedOutfit | null {
  const items = [...new Set(raw.itemRefs)]
    .map((r) => refToItem.get(r))
    .filter((i): i is CompositionItem & { slot: OutfitSlot } => Boolean(i?.slot));
  const entries = items.map((i) => ({ slot: i.slot, wardrobe_item_id: i.id }));
  const count = (s: OutfitSlot) => entries.filter((e) => e.slot === s).length;
  const complete =
    (count("one_piece") === 1 && count("top") === 0 && count("bottom") === 0) ||
    (count("one_piece") === 0 && count("top") === 1 && count("bottom") === 1);
  if (!complete) return null;
  const owned = new Map(items.map((i) => [i.id, i]));
  const result = validateComposition(entries, owned);
  if (!result.ok) return null;
  const clean = (s: string, max: number) =>
    s
      .replace(/[\u0000-\u001f]/g, " ")
      .trim()
      .slice(0, max);
  return {
    title: clean(raw.title, 80) || "Stylist idea",
    explanation: clean(raw.explanation, 400),
    entries: result.entries,
  };
}
