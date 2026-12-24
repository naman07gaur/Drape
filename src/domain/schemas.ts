import { z } from "zod";
import {
  CATEGORY_IDS,
  COLORS,
  COUNTRY_CODES,
  CURRENCIES,
  OCCASIONS,
  OUTFIT_SLOTS,
  PATTERNS,
  SEASONS,
  STYLES,
  TEMPERATURE_PREFERENCES,
  ids,
  isValidSubcategory,
} from "./taxonomy";
import { CALENDAR_STATUSES, isValidDay } from "./calendar";

/** Empty strings from forms become null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

const optionalEnum = <T extends [string, ...string[]]>(values: T) =>
  z
    .union([z.enum(values), z.literal("")])
    .nullable()
    .optional()
    .transform((v) => (v ? v : null));

const enumArray = <T extends [string, ...string[]]>(values: T, max: number) =>
  z
    .array(z.enum(values))
    .max(max)
    .default([])
    .transform((v) => [...new Set(v)]);

export const colorIds = COLORS.map((c) => c.id) as unknown as [string, ...string[]];
export const seasonIds = ids(SEASONS);
export const occasionIds = ids(OCCASIONS);
export const styleIds = ids(STYLES);
export const patternIds = ids(PATTERNS);

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------
export const emailSchema = z.email("Enter a valid email address.").trim().toLowerCase().max(254);
export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use 72 characters or fewer.");

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password.").max(72),
});
export const signUpSchema = z.object({ email: emailSchema, password: passwordSchema });

/** Only same-site relative paths are allowed as post-login redirects. */
export function safeNextPath(next: unknown, fallback = "/app"): string {
  if (typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}

// ---------------------------------------------------------------------------
// Profile & preferences
// ---------------------------------------------------------------------------
export const profileSchema = z.object({
  display_name: optionalText(80),
  country_code: optionalEnum(COUNTRY_CODES as unknown as [string, ...string[]]),
  city: optionalText(80),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const preferencesSchema = z.object({
  preferred_styles: enumArray(styleIds, 20),
  preferred_colors: enumArray(colorIds, 30),
  common_occasions: enumArray(occasionIds, 20),
  temperature_preference: optionalEnum(ids(TEMPERATURE_PREFERENCES)),
});
export type PreferencesInput = z.infer<typeof preferencesSchema>;

// ---------------------------------------------------------------------------
// Wardrobe items
// ---------------------------------------------------------------------------
export const wardrobeItemFields = z
  .object({
    name: z.string().trim().min(1, "Give the item a name.").max(120),
    category: z.enum(CATEGORY_IDS, "Choose a category."),
    subcategory: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((v) => (v ? v : null)),
    colors: z
      .array(z.enum(colorIds))
      .max(4, "Choose up to four colours.")
      .default([])
      .transform((v) => [...new Set(v)]),
    pattern: optionalEnum(patternIds),
    material: optionalText(80),
    brand: optionalText(80),
    seasons: enumArray(seasonIds, 6),
    occasions: enumArray(occasionIds, 12),
    style_tags: enumArray(styleIds, 12),
    purchase_price: z
      .union([z.literal(""), z.coerce.number().min(0, "Price can't be negative.").max(1e9)])
      .nullable()
      .optional()
      .transform((v) =>
        v === "" || v === undefined || v === null ? null : Math.round(v * 100) / 100,
      ),
    currency: optionalEnum(CURRENCIES as unknown as [string, ...string[]]),
    notes: optionalText(2000),
  })
  .superRefine((v, ctx) => {
    if (v.subcategory && !isValidSubcategory(v.category, v.subcategory)) {
      ctx.addIssue({
        code: "custom",
        path: ["subcategory"],
        message: "Choose a type that belongs to this category.",
      });
    }
    if (v.purchase_price !== null && !v.currency) {
      ctx.addIssue({
        code: "custom",
        path: ["currency"],
        message: "Choose a currency for the price.",
      });
    }
  });
export type WardrobeItemInput = z.infer<typeof wardrobeItemFields>;

export const createWardrobeItemSchema = z.object({
  asset_id: z.uuid("Upload a photo first."),
  item: wardrobeItemFields,
});

export const WARDROBE_SORTS = ["recent", "name", "favorites"] as const;
export const WARDROBE_PAGE_SIZE = 24;

/** Query-string filters. Invalid values are dropped rather than erroring. */
export const wardrobeQuerySchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  category: z.enum(CATEGORY_IDS).optional().catch(undefined),
  color: z.enum(colorIds).optional().catch(undefined),
  season: z.enum(seasonIds).optional().catch(undefined),
  occasion: z.enum(occasionIds).optional().catch(undefined),
  style: z.enum(styleIds).optional().catch(undefined),
  favorite: z.literal("1").optional().catch(undefined),
  status: z.enum(["active", "archived"]).default("active").catch("active"),
  sort: z.enum(WARDROBE_SORTS).default("recent").catch("recent"),
  page: z.coerce.number().int().min(1).max(10_000).default(1).catch(1),
});
export type WardrobeQuery = z.infer<typeof wardrobeQuerySchema>;

// ---------------------------------------------------------------------------
// Outfits
// ---------------------------------------------------------------------------
export const outfitSlotSchema = z.enum(OUTFIT_SLOTS);

export const outfitSchema = z.object({
  name: optionalText(120),
  occasion: optionalEnum(occasionIds),
  style: optionalEnum(styleIds),
  season: optionalEnum(seasonIds),
  notes: optionalText(2000),
  items: z
    .array(z.object({ slot: outfitSlotSchema, wardrobe_item_id: z.uuid() }))
    .min(1, "Add at least one item to the outfit.")
    .max(10, "An outfit can hold up to 10 items."),
});
export type OutfitInput = z.infer<typeof outfitSchema>;

export const OUTFIT_PAGE_SIZE = 12;

// ---------------------------------------------------------------------------
// Recommendations
// ---------------------------------------------------------------------------
export const recommendationRequestSchema = z.object({
  occasion: z.enum(occasionIds).optional().catch(undefined),
  season: z.enum(seasonIds).optional().catch(undefined),
  style: z.enum(styleIds).optional().catch(undefined),
  seed: z.coerce.number().int().min(0).max(1_000_000).default(0).catch(0),
  /** "1" = use the current weather at the user's chosen location. */
  weather: z.literal("1").optional().catch(undefined),
});
export type RecommendationRequest = z.infer<typeof recommendationRequestSchema>;

// ---------------------------------------------------------------------------
// Calendar / wear history
// ---------------------------------------------------------------------------
export const calendarDaySchema = z
  .string()
  .trim()
  .refine(isValidDay, "Choose a valid date between 2000 and 2100.");

export const calendarEntrySchema = z.object({
  outfit_id: z.uuid("Choose an outfit."),
  entry_date: calendarDaySchema,
  status: z.enum(CALENDAR_STATUSES).default("planned"),
  occasion: optionalEnum(occasionIds),
  notes: optionalText(500),
});
export type CalendarEntryInput = z.infer<typeof calendarEntrySchema>;

export const calendarEntryUpdateSchema = z.object({
  status: z.enum(CALENDAR_STATUSES),
});

// ---------------------------------------------------------------------------
// Weather location (chosen explicitly by the user)
// ---------------------------------------------------------------------------
export const weatherLocationSchema = z.object({
  name: z.string().trim().min(1).max(160),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  timezone: z
    .string()
    .regex(/^[A-Za-z0-9_+\-/]{1,64}$/)
    .nullable()
    .optional()
    .transform((v) => v ?? null),
});
export type WeatherLocationInput = z.infer<typeof weatherLocationSchema>;

// ---------------------------------------------------------------------------
// Avatar profile (optional; measurements are never required)
// ---------------------------------------------------------------------------
export const MEASUREMENT_UNITS = ["cm", "in"] as const;
export const MEASUREMENTS = ["height", "chest", "waist", "hips", "inseam"] as const;
export type Measurement = (typeof MEASUREMENTS)[number];

/** Plausible ranges in centimetres. A sanity check only, not a fit or health judgement. */
export const MEASUREMENT_RANGES_CM: Record<Measurement, [number, number]> = {
  height: [50, 250],
  chest: [50, 200],
  waist: [40, 200],
  hips: [50, 200],
  inseam: [40, 120],
};

const optionalMeasure = z
  .union([z.literal(""), z.coerce.number()])
  .nullable()
  .optional()
  .transform((v) => (v === "" || v === undefined || v === null ? null : Math.round(v * 10) / 10));

export const avatarMeasurementsSchema = z
  .object({
    measurement_unit: z.enum(MEASUREMENT_UNITS).default("cm"),
    height: optionalMeasure,
    chest: optionalMeasure,
    waist: optionalMeasure,
    hips: optionalMeasure,
    inseam: optionalMeasure,
  })
  .superRefine((v, ctx) => {
    const factor = v.measurement_unit === "in" ? 2.54 : 1;
    for (const key of MEASUREMENTS) {
      const value = v[key];
      if (value === null) continue;
      const [min, max] = MEASUREMENT_RANGES_CM[key];
      const lo = Math.ceil(min / factor);
      const hi = Math.floor(max / factor);
      if (!Number.isFinite(value) || value < lo || value > hi) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `Enter a value between ${lo} and ${hi} ${v.measurement_unit}, or leave it blank.`,
        });
      }
    }
  });
export type AvatarMeasurementsInput = z.infer<typeof avatarMeasurementsSchema>;

export const FEEDBACK_ACTIONS = ["liked", "disliked", "dismissed"] as const;
export const feedbackSchema = z.object({
  item_ids: z.array(z.uuid()).min(1).max(8),
  action: z.enum(FEEDBACK_ACTIONS),
});

// ---------------------------------------------------------------------------
// Form helpers
// ---------------------------------------------------------------------------
/** Convert FormData into a plain object; keys listed in `arrays` collect every value. */
export function formDataToObject(form: FormData, arrays: readonly string[] = []) {
  const out: Record<string, unknown> = {};
  for (const key of new Set(form.keys())) {
    if (key.startsWith("$ACTION")) continue;
    const values = form.getAll(key).filter((v): v is string => typeof v === "string");
    out[key] = arrays.includes(key) ? values : (values[0] ?? "");
  }
  for (const key of arrays) if (!(key in out)) out[key] = [];
  return out;
}

export function fieldErrors(error: z.ZodError): Record<string, string[] | undefined> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".") || "_form";
    (out[key] ??= []).push(issue.message);
  }
  return out;
}
