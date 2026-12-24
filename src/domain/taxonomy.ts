/**
 * The single source of truth for DRAPE's wardrobe vocabulary.
 *
 * Categories, subcategories, outfit slots, colours, patterns, seasons, occasions,
 * and styles are defined here and nowhere else. Database columns store the `id`
 * values (lowercase snake_case); labels are for display only. To add or rename
 * an option, edit this file; validation schemas derive from it.
 */

export const OUTFIT_SLOTS = [
  "top",
  "bottom",
  "one_piece",
  "outerwear",
  "footwear",
  "accessory",
] as const;
export type OutfitSlot = (typeof OUTFIT_SLOTS)[number];

export const SLOT_LABELS: Record<OutfitSlot, string> = {
  top: "Top",
  bottom: "Bottom",
  one_piece: "One-piece",
  outerwear: "Outerwear",
  footwear: "Footwear",
  accessory: "Accessory",
};

type SubcategoryDef = {
  readonly id: string;
  readonly label: string;
  /** Overrides the category's default slot (e.g. jackets live in Tops but layer as outerwear). */
  readonly slot?: OutfitSlot;
};

type CategoryDef = {
  readonly id: string;
  readonly label: string;
  readonly defaultSlot: OutfitSlot;
  readonly subcategories: readonly SubcategoryDef[];
};

export const CATEGORIES = [
  {
    id: "tops",
    label: "Tops",
    defaultSlot: "top",
    subcategories: [
      { id: "t_shirt", label: "T-shirt" },
      { id: "shirt", label: "Shirt" },
      { id: "blouse", label: "Blouse" },
      { id: "kurta", label: "Kurta" },
      { id: "sweater", label: "Sweater" },
      { id: "hoodie", label: "Hoodie" },
      { id: "jacket", label: "Jacket", slot: "outerwear" },
      { id: "coat", label: "Coat", slot: "outerwear" },
      { id: "other", label: "Other top" },
    ],
  },
  {
    id: "bottoms",
    label: "Bottoms",
    defaultSlot: "bottom",
    subcategories: [
      { id: "jeans", label: "Jeans" },
      { id: "trousers", label: "Trousers" },
      { id: "chinos", label: "Chinos" },
      { id: "shorts", label: "Shorts" },
      { id: "skirt", label: "Skirt" },
      { id: "other", label: "Other bottom" },
    ],
  },
  {
    id: "one_piece",
    label: "One-piece",
    defaultSlot: "one_piece",
    subcategories: [
      { id: "dress", label: "Dress" },
      { id: "jumpsuit", label: "Jumpsuit" },
      { id: "suit_set", label: "Suit / set" },
      { id: "other", label: "Other one-piece" },
    ],
  },
  {
    id: "footwear",
    label: "Footwear",
    defaultSlot: "footwear",
    subcategories: [
      { id: "sneakers", label: "Sneakers" },
      { id: "formal_shoes", label: "Formal shoes" },
      { id: "boots", label: "Boots" },
      { id: "sandals", label: "Sandals" },
      { id: "heels", label: "Heels" },
      { id: "flats", label: "Flats" },
      { id: "other", label: "Other footwear" },
    ],
  },
  {
    id: "accessories",
    label: "Accessories",
    defaultSlot: "accessory",
    subcategories: [
      { id: "bag", label: "Bag" },
      { id: "belt", label: "Belt" },
      { id: "watch", label: "Watch" },
      { id: "jewellery", label: "Jewellery" },
      { id: "sunglasses", label: "Sunglasses" },
      { id: "hat", label: "Cap / hat" },
      { id: "scarf", label: "Scarf / dupatta" },
      { id: "other", label: "Other accessory" },
    ],
  },
  {
    // Regional and occasion clothing; the list is a starting point and "other"
    // keeps it open-ended rather than forcing garments into a narrow box.
    id: "traditional",
    label: "Traditional & occasion wear",
    defaultSlot: "one_piece",
    subcategories: [
      { id: "saree", label: "Saree" },
      { id: "lehenga", label: "Lehenga" },
      { id: "salwar_suit", label: "Salwar suit" },
      { id: "sherwani", label: "Sherwani" },
      { id: "kimono", label: "Kimono" },
      { id: "hanbok", label: "Hanbok" },
      { id: "kaftan", label: "Kaftan / abaya" },
      { id: "other", label: "Other traditional wear" },
    ],
  },
] as const satisfies readonly CategoryDef[];

export type CategoryId = (typeof CATEGORIES)[number]["id"];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];

const categoryById = new Map<string, CategoryDef>(CATEGORIES.map((c) => [c.id, c]));

export function getCategory(id: string): CategoryDef | undefined {
  return categoryById.get(id);
}

export function isValidSubcategory(categoryId: string, subcategoryId: string): boolean {
  return Boolean(getCategory(categoryId)?.subcategories.some((s) => s.id === subcategoryId));
}

/** Which outfit slot an item fills, derived from its category and subcategory. */
export function slotForItem(categoryId: string, subcategoryId?: string | null): OutfitSlot | null {
  const cat = getCategory(categoryId);
  if (!cat) return null;
  const sub = subcategoryId ? cat.subcategories.find((s) => s.id === subcategoryId) : undefined;
  return sub?.slot ?? cat.defaultSlot;
}

/** Every (category, subcategory?) combination that fills the given slot. */
export function categoryFiltersForSlot(
  slot: OutfitSlot,
): { category: string; subcategories: string[] | null; excludeSubcategories: string[] }[] {
  const out: {
    category: string;
    subcategories: string[] | null;
    excludeSubcategories: string[];
  }[] = [];
  for (const cat of CATEGORIES as readonly CategoryDef[]) {
    const overridesIn = cat.subcategories.filter((s) => s.slot === slot).map((s) => s.id);
    const overridesOut = cat.subcategories
      .filter((s) => s.slot && s.slot !== slot)
      .map((s) => s.id);
    if (cat.defaultSlot === slot) {
      out.push({ category: cat.id, subcategories: null, excludeSubcategories: overridesOut });
    } else if (overridesIn.length > 0) {
      out.push({ category: cat.id, subcategories: overridesIn, excludeSubcategories: [] });
    }
  }
  return out;
}

export function categoryLabel(categoryId: string): string {
  return getCategory(categoryId)?.label ?? categoryId;
}

export function subcategoryLabel(categoryId: string, subcategoryId: string | null): string | null {
  if (!subcategoryId) return null;
  return (
    getCategory(categoryId)?.subcategories.find((s) => s.id === subcategoryId)?.label ??
    subcategoryId
  );
}

// ---------------------------------------------------------------------------
// Colours
// ---------------------------------------------------------------------------

export type ColorFamily = "neutral" | "blue" | "red" | "green" | "earth" | "purple" | "yellow";

type ColorDef = {
  readonly id: string;
  readonly label: string;
  readonly hex: string;
  readonly family: ColorFamily;
  /** Neutrals are treated as pairing with anything by the recommender. */
  readonly neutral: boolean;
};

export const COLORS = [
  { id: "black", label: "Black", hex: "#1c1b1a", family: "neutral", neutral: true },
  { id: "white", label: "White", hex: "#f7f5f0", family: "neutral", neutral: true },
  { id: "cream", label: "Cream", hex: "#ece3cf", family: "neutral", neutral: true },
  { id: "beige", label: "Beige", hex: "#d6c4a5", family: "earth", neutral: true },
  { id: "grey", label: "Grey", hex: "#8f8c87", family: "neutral", neutral: true },
  { id: "navy", label: "Navy", hex: "#1f2a44", family: "blue", neutral: true },
  { id: "brown", label: "Brown", hex: "#6b4a33", family: "earth", neutral: true },
  { id: "tan", label: "Tan", hex: "#b48a5f", family: "earth", neutral: true },
  { id: "denim", label: "Denim blue", hex: "#4a6385", family: "blue", neutral: true },
  { id: "blue", label: "Blue", hex: "#2f5fa8", family: "blue", neutral: false },
  { id: "light_blue", label: "Light blue", hex: "#a8c3e0", family: "blue", neutral: false },
  { id: "teal", label: "Teal", hex: "#2c7a78", family: "green", neutral: false },
  { id: "green", label: "Green", hex: "#3f7a4a", family: "green", neutral: false },
  { id: "olive", label: "Olive", hex: "#6b6b3a", family: "green", neutral: false },
  { id: "red", label: "Red", hex: "#b23a32", family: "red", neutral: false },
  { id: "burgundy", label: "Burgundy", hex: "#6d2433", family: "red", neutral: false },
  { id: "pink", label: "Pink", hex: "#e3a5b4", family: "red", neutral: false },
  { id: "purple", label: "Purple", hex: "#6a4c8c", family: "purple", neutral: false },
  { id: "yellow", label: "Yellow", hex: "#e2c044", family: "yellow", neutral: false },
  { id: "mustard", label: "Mustard", hex: "#c09a2e", family: "yellow", neutral: false },
  { id: "orange", label: "Orange", hex: "#d4733a", family: "earth", neutral: false },
  { id: "gold", label: "Gold", hex: "#c7a54e", family: "yellow", neutral: true },
  { id: "silver", label: "Silver", hex: "#c4c6c8", family: "neutral", neutral: true },
  { id: "multicolour", label: "Multicolour", hex: "#a08c7a", family: "neutral", neutral: false },
] as const satisfies readonly ColorDef[];

export type ColorId = (typeof COLORS)[number]["id"];
const colorById = new Map<string, ColorDef>(COLORS.map((c) => [c.id, c]));
export function getColor(id: string): ColorDef | undefined {
  return colorById.get(id);
}

// ---------------------------------------------------------------------------
// Other tag vocabularies
// ---------------------------------------------------------------------------

type Option = { readonly id: string; readonly label: string };

export const PATTERNS = [
  { id: "solid", label: "Solid" },
  { id: "striped", label: "Striped" },
  { id: "checked", label: "Checked / plaid" },
  { id: "floral", label: "Floral" },
  { id: "printed", label: "Printed" },
  { id: "graphic", label: "Graphic" },
  { id: "embroidered", label: "Embroidered" },
  { id: "textured", label: "Textured / knit" },
  { id: "other", label: "Other" },
] as const satisfies readonly Option[];

export const SEASONS = [
  { id: "all_season", label: "All seasons" },
  { id: "spring", label: "Spring" },
  { id: "summer", label: "Summer" },
  { id: "autumn", label: "Autumn" },
  { id: "winter", label: "Winter" },
] as const satisfies readonly Option[];
export type SeasonId = (typeof SEASONS)[number]["id"];
/** Seasons where the recommender suggests adding an outerwear layer. */
export const COLD_SEASONS: readonly SeasonId[] = ["autumn", "winter"];

export const OCCASIONS = [
  { id: "everyday", label: "Everyday" },
  { id: "work", label: "Work" },
  { id: "formal", label: "Formal" },
  { id: "party", label: "Party / night out" },
  { id: "date", label: "Date" },
  { id: "festive", label: "Wedding / festive" },
  { id: "travel", label: "Travel" },
  { id: "sport", label: "Sport / active" },
  { id: "lounge", label: "Lounge / home" },
] as const satisfies readonly Option[];

export const STYLES = [
  { id: "minimal", label: "Minimal" },
  { id: "casual", label: "Casual" },
  { id: "smart_casual", label: "Smart casual" },
  { id: "formal", label: "Formal" },
  { id: "streetwear", label: "Streetwear" },
  { id: "classic", label: "Classic" },
  { id: "traditional", label: "Ethnic / traditional" },
  { id: "sporty", label: "Sporty" },
] as const satisfies readonly Option[];

export const TEMPERATURE_PREFERENCES = [
  { id: "runs_cold", label: "I usually feel cold" },
  { id: "neutral", label: "Somewhere in between" },
  { id: "runs_warm", label: "I usually feel warm" },
] as const satisfies readonly Option[];

export const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD", "AUD", "CAD", "JPY"] as const;

/** ISO 3166-1 alpha-2 codes offered in onboarding; labels come from Intl.DisplayNames. */
export const COUNTRY_CODES = [
  "IN",
  "US",
  "GB",
  "CA",
  "AU",
  "NZ",
  "IE",
  "AE",
  "SA",
  "QA",
  "SG",
  "MY",
  "ID",
  "PH",
  "TH",
  "JP",
  "KR",
  "CN",
  "HK",
  "DE",
  "FR",
  "ES",
  "IT",
  "NL",
  "SE",
  "NO",
  "DK",
  "CH",
  "BR",
  "MX",
  "ZA",
  "NG",
  "KE",
  "PK",
  "BD",
  "LK",
  "NP",
] as const;

export function optionLabel(options: readonly Option[], id: string | null | undefined) {
  if (!id) return null;
  return options.find((o) => o.id === id)?.label ?? id;
}

export const ids = <T extends readonly Option[]>(options: T) =>
  options.map((o) => o.id) as unknown as [T[number]["id"], ...T[number]["id"][]];
