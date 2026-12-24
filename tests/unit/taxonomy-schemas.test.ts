import { describe, expect, it } from "vitest";
import {
  CATEGORIES,
  categoryFiltersForSlot,
  COLORS,
  isValidSubcategory,
  OCCASIONS,
  SEASONS,
  slotForItem,
  STYLES,
} from "@/domain/taxonomy";
import {
  outfitSchema,
  preferencesSchema,
  profileSchema,
  safeNextPath,
  signUpSchema,
  wardrobeItemFields,
  wardrobeQuerySchema,
  formDataToObject,
} from "@/domain/schemas";
import { checkDimensions, precheckFile, sniffImageType } from "@/domain/image-validation";
import {
  combinationKey,
  defaultOutfitName,
  validateComposition,
  type CompositionItem,
} from "@/domain/outfits";

const TAG = /^[a-z][a-z0-9_]{0,39}$/;

describe("taxonomy", () => {
  it("uses unique, database-safe ids everywhere", () => {
    const groups = [
      CATEGORIES.map((c) => c.id),
      COLORS.map((c) => c.id),
      SEASONS.map((s) => s.id),
      OCCASIONS.map((o) => o.id),
      STYLES.map((s) => s.id),
    ];
    for (const ids of groups) {
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(id).toMatch(TAG);
    }
    for (const c of CATEGORIES) {
      const subs = c.subcategories.map((s) => s.id);
      expect(new Set(subs).size).toBe(subs.length);
      expect(subs).toContain("other");
    }
  });

  it("maps categories and subcategories to outfit slots", () => {
    expect(slotForItem("tops", "shirt")).toBe("top");
    expect(slotForItem("tops", "kurta")).toBe("top");
    expect(slotForItem("tops", "coat")).toBe("outerwear");
    expect(slotForItem("tops", "jacket")).toBe("outerwear");
    expect(slotForItem("bottoms", null)).toBe("bottom");
    expect(slotForItem("traditional", "saree")).toBe("one_piece");
    expect(slotForItem("accessories", "watch")).toBe("accessory");
    expect(slotForItem("nonsense", null)).toBeNull();
  });

  it("validates subcategories against their category", () => {
    expect(isValidSubcategory("tops", "hoodie")).toBe(true);
    expect(isValidSubcategory("tops", "jeans")).toBe(false);
  });

  it("derives per-slot category filters, including subcategory overrides", () => {
    expect(categoryFiltersForSlot("outerwear")).toEqual([
      { category: "tops", subcategories: ["jacket", "coat"], excludeSubcategories: [] },
    ]);
    expect(categoryFiltersForSlot("top")).toEqual([
      { category: "tops", subcategories: null, excludeSubcategories: ["jacket", "coat"] },
    ]);
    expect(categoryFiltersForSlot("one_piece").map((f) => f.category)).toEqual([
      "one_piece",
      "traditional",
    ]);
  });
});

describe("schemas", () => {
  it("validates wardrobe items and normalises empty values", () => {
    const parsed = wardrobeItemFields.parse({
      name: "  Linen shirt ",
      category: "tops",
      subcategory: "shirt",
      colors: ["white", "white"],
      pattern: "",
      material: "",
      brand: "",
      purchase_price: "",
      currency: "",
      notes: "",
    });
    expect(parsed).toMatchObject({
      name: "Linen shirt",
      colors: ["white"],
      pattern: null,
      material: null,
      purchase_price: null,
      currency: null,
      notes: null,
      seasons: [],
    });
  });

  it("rejects bad categories, mismatched subcategories, unknown tags and price without currency", () => {
    expect(wardrobeItemFields.safeParse({ name: "x", category: "cars" }).success).toBe(false);
    const sub = wardrobeItemFields.safeParse({ name: "x", category: "tops", subcategory: "jeans" });
    expect(sub.success).toBe(false);
    expect(
      wardrobeItemFields.safeParse({ name: "x", category: "tops", colors: ["chartreuse"] }).success,
    ).toBe(false);
    expect(wardrobeItemFields.safeParse({ name: "", category: "tops" }).success).toBe(false);
    const price = wardrobeItemFields.safeParse({
      name: "x",
      category: "tops",
      purchase_price: "20",
    });
    expect(price.success).toBe(false);
    expect(
      wardrobeItemFields.parse({
        name: "x",
        category: "tops",
        purchase_price: "19.999",
        currency: "INR",
      }).purchase_price,
    ).toBe(20);
    expect(
      wardrobeItemFields.safeParse({
        name: "x",
        category: "tops",
        colors: ["red", "blue", "green", "pink", "white"],
      }).success,
    ).toBe(false);
  });

  it("drops invalid query-string filters instead of failing", () => {
    expect(
      wardrobeQuerySchema.parse({
        category: "nope",
        color: "navy",
        page: "-3",
        sort: "weird",
        status: "deleted",
      }),
    ).toEqual({
      category: undefined,
      color: "navy",
      page: 1,
      sort: "recent",
      status: "active",
      q: undefined,
      season: undefined,
      occasion: undefined,
      style: undefined,
      favorite: undefined,
    });
  });

  it("validates profile and preferences with everything optional", () => {
    expect(profileSchema.parse({ display_name: "", country_code: "", city: "" })).toEqual({
      display_name: null,
      country_code: null,
      city: null,
    });
    expect(profileSchema.safeParse({ country_code: "XX" }).success).toBe(false);
    expect(preferencesSchema.parse({})).toEqual({
      preferred_styles: [],
      preferred_colors: [],
      common_occasions: [],
      temperature_preference: null,
    });
    expect(preferencesSchema.safeParse({ preferred_styles: ["goth"] }).success).toBe(false);
  });

  it("requires valid outfit item ids and at least one item", () => {
    expect(outfitSchema.safeParse({ items: [] }).success).toBe(false);
    expect(
      outfitSchema.safeParse({ items: [{ slot: "top", wardrobe_item_id: "1" }] }).success,
    ).toBe(false);
    expect(
      outfitSchema.safeParse({ items: [{ slot: "hat", wardrobe_item_id: crypto.randomUUID() }] })
        .success,
    ).toBe(false);
    expect(
      outfitSchema.safeParse({ items: [{ slot: "top", wardrobe_item_id: crypto.randomUUID() }] })
        .success,
    ).toBe(true);
  });

  it("enforces password length and same-site redirects", () => {
    expect(signUpSchema.safeParse({ email: "a@b.co", password: "short" }).success).toBe(false);
    expect(safeNextPath("/app/outfits")).toBe("/app/outfits");
    expect(safeNextPath("https://evil.example")).toBe("/app");
    expect(safeNextPath("//evil.example")).toBe("/app");
    expect(safeNextPath("/\\evil")).toBe("/app");
  });

  it("collects repeated form fields as arrays", () => {
    const fd = new FormData();
    fd.append("colors", "navy");
    fd.append("colors", "white");
    fd.append("name", "x");
    fd.append("$ACTION_ID_1", "");
    expect(formDataToObject(fd, ["colors", "seasons"])).toEqual({
      colors: ["navy", "white"],
      seasons: [],
      name: "x",
    });
  });
});

describe("image validation", () => {
  it("sniffs real image types from magic bytes", () => {
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
      "image/png",
    );
    expect(sniffImageType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(sniffImageType(new TextEncoder().encode("<svg xmlns="))).toBeNull();
    expect(sniffImageType(new TextEncoder().encode("GIF89a"))).toBeNull();
    expect(sniffImageType(new Uint8Array([0x4d, 0x5a]))).toBeNull();
  });

  it("checks dimensions and client-side declared type/size", () => {
    expect(checkDimensions(100, 400).ok).toBe(false);
    expect(checkDimensions(9000, 400).ok).toBe(false);
    expect(checkDimensions(7000, 7000).ok).toBe(false);
    expect(checkDimensions(1200, 1600).ok).toBe(true);
    expect(precheckFile({ size: 11 * 1024 * 1024, type: "image/jpeg" })).toMatch(/10 MB/);
    expect(precheckFile({ size: 1000, type: "image/heic" })).toMatch(/HEIC/);
    expect(precheckFile({ size: 1000, type: "image/svg+xml" })).toMatch(/Only JPEG/);
    expect(precheckFile({ size: 1000, type: "image/png" })).toBeNull();
  });
});

describe("outfit composition", () => {
  const id = () => crypto.randomUUID();
  const owned = (entries: [string, CompositionItem["slot"], CompositionItem["status"]?][]) =>
    new Map(entries.map(([i, slot, status = "active"]) => [i, { id: i, slot, status }]));

  it("accepts partial outfits and orders slots", () => {
    const [t, s] = [id(), id()];
    const res = validateComposition(
      [
        { slot: "footwear", wardrobe_item_id: s },
        { slot: "top", wardrobe_item_id: t },
      ],
      owned([
        [t, "top"],
        [s, "footwear"],
      ]),
    );
    expect(res).toEqual({
      ok: true,
      entries: [
        { slot: "top", wardrobe_item_id: t },
        { slot: "footwear", wardrobe_item_id: s },
      ],
    });
  });

  it("rejects unowned, archived, duplicate, wrong-slot, and over-capacity pieces", () => {
    const [t, t2, b, x] = [id(), id(), id(), id()];
    const items = owned([
      [t, "top"],
      [t2, "top"],
      [b, "bottom", "archived"],
    ]);
    expect(validateComposition([{ slot: "top", wardrobe_item_id: x }], items).ok).toBe(false);
    expect(validateComposition([{ slot: "bottom", wardrobe_item_id: b }], items).ok).toBe(false);
    expect(
      validateComposition(
        [
          { slot: "top", wardrobe_item_id: t },
          { slot: "top", wardrobe_item_id: t },
        ],
        items,
      ).ok,
    ).toBe(false);
    expect(validateComposition([{ slot: "footwear", wardrobe_item_id: t }], items).ok).toBe(false);
    expect(
      validateComposition(
        [
          { slot: "top", wardrobe_item_id: t },
          { slot: "top", wardrobe_item_id: t2 },
        ],
        items,
      ).ok,
    ).toBe(false);
    expect(validateComposition([], items).ok).toBe(false);
    // Archived pieces already in the outfit may stay when editing.
    expect(
      validateComposition([{ slot: "bottom", wardrobe_item_id: b }], items, new Set([b])).ok,
    ).toBe(true);
  });

  it("names outfits and keys combinations stably", () => {
    expect(defaultOutfitName(["White shirt", "Navy chinos", "Loafers"])).toBe(
      "White shirt & navy chinos",
    );
    expect(defaultOutfitName([], new Date("2026-12-24T10:00:00Z"))).toBe("Outfit · 24 Dec 2026");
    expect(combinationKey(["b", "a", "b"])).toBe("a+b");
  });
});
