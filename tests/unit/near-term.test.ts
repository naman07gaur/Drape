import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  isValidDay,
  monthGrid,
  needsConfirmation,
  parseMonth,
  todayIn,
} from "@/domain/calendar";
import { computeInsights, type InsightItem } from "@/domain/insights";
import { weatherAdvice, isWet, type WeatherSnapshot } from "@/domain/weather";
import { recommendOutfits, type RecoItem } from "@/domain/recommendations/engine";
import { mergeSuggestion, sanitizeItemSuggestion, vetStylistOutfit } from "@/domain/ai";
import { avatarMeasurementsSchema, calendarEntrySchema } from "@/domain/schemas";
import { slotForItem } from "@/domain/taxonomy";

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

// ---------------------------------------------------------------------------
describe("calendar helpers", () => {
  it("validates real days only", () => {
    expect(isValidDay("2026-12-24")).toBe(true);
    expect(isValidDay("2026-02-29")).toBe(false);
    expect(isValidDay("2028-02-29")).toBe(true);
    expect(isValidDay("1999-12-31")).toBe(false);
    expect(isValidDay("2026-1-5")).toBe(false);
  });

  it("builds Monday-first weeks covering the whole month", () => {
    const grid = monthGrid({ year: 2026, month: 12 });
    expect(grid[0]![0]!.day).toBe("2026-11-30"); // 1 Dec 2026 is a Tuesday
    expect(grid.every((w) => w.length === 7)).toBe(true);
    const inMonth = grid.flat().filter((d) => d.inMonth);
    expect(inMonth).toHaveLength(31);
    expect(inMonth[30]!.day).toBe("2026-12-31");
  });

  it("does month and day arithmetic across years", () => {
    expect(addMonths({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(addMonths({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(parseMonth("2026-13", { year: 2026, month: 5 })).toEqual({ year: 2026, month: 5 });
    expect(parseMonth("2027-02", { year: 2026, month: 5 })).toEqual({ year: 2027, month: 2 });
  });

  it("computes today in the user's time zone", () => {
    const instant = new Date("2026-12-24T20:30:00Z");
    expect(todayIn("Asia/Kolkata", instant)).toBe("2026-12-25");
    expect(todayIn("America/Los_Angeles", instant)).toBe("2026-12-24");
    expect(todayIn("Not/AZone", instant)).toBe("2026-12-24");
  });

  it("only asks about past planned days, never marks them worn", () => {
    expect(needsConfirmation({ status: "planned", day: "2026-12-20" }, "2026-12-24")).toBe(true);
    expect(needsConfirmation({ status: "planned", day: "2026-12-24" }, "2026-12-24")).toBe(false);
    expect(needsConfirmation({ status: "worn", day: "2026-12-20" }, "2026-12-24")).toBe(false);
  });

  it("validates calendar entries", () => {
    const ok = calendarEntrySchema.safeParse({
      outfit_id: uuid(1),
      entry_date: "2026-12-24",
      status: "worn",
      occasion: "",
    });
    expect(ok.success && ok.data.occasion).toBe(null);
    expect(
      calendarEntrySchema.safeParse({ outfit_id: "x", entry_date: "2026-12-24" }).success,
    ).toBe(false);
    expect(
      calendarEntrySchema.safeParse({ outfit_id: uuid(1), entry_date: "2026-02-30" }).success,
    ).toBe(false);
  });
});

// ---------------------------------------------------------------------------
describe("insights", () => {
  let n = 0;
  const it_ = (over: Partial<InsightItem> & { slot: InsightItem["slot"] }): InsightItem => {
    n += 1;
    return {
      id: uuid(100 + n),
      name: `Item ${n}`,
      colors: [],
      seasons: [],
      occasions: [],
      purchasePrice: null,
      currency: null,
      createdAt: `2026-01-${String(n).padStart(2, "0")}T00:00:00Z`,
      ...over,
    };
  };
  const base = {
    archivedCount: 0,
    outfitCount: 0,
    itemsInOutfits: new Set<string>(),
    wear: new Map(),
    wornDays: 0,
    commonOccasions: [] as string[],
    today: "2026-12-24",
  };

  it("needs at least five pieces before showing analysis", () => {
    const res = computeInsights({ ...base, items: [it_({ slot: "top" })] });
    expect(res.enoughData).toBe(false);
  });

  it("counts by slot and main colour from real data only", () => {
    const items = [
      it_({ slot: "top", colors: ["navy", "white"] }),
      it_({ slot: "top", colors: ["navy"] }),
      it_({ slot: "bottom", colors: ["black"] }),
      it_({ slot: "footwear" }),
      it_({ slot: "accessory", colors: ["gold"] }),
    ];
    const res = computeInsights({ ...base, items });
    expect(res.enoughData).toBe(true);
    expect(res.bySlot.find((s) => s.slot === "top")!.count).toBe(2);
    expect(res.colors[0]).toMatchObject({ id: "navy", count: 2, share: 0.5 });
    expect(res.mostWorn).toEqual([]);
    expect(res.neverWorn).toEqual([]); // nothing logged yet, so no "never worn" claims
    expect(res.gaps).toEqual([]);
  });

  it("ranks wear, finds resting pieces and computes cost per wear", () => {
    const shirt = it_({ slot: "top", purchasePrice: 3000, currency: "INR" });
    const jeans = it_({ slot: "bottom" });
    const shoes = it_({ slot: "footwear" });
    const unused = it_({ slot: "top" });
    const res = computeInsights({
      ...base,
      items: [shirt, jeans, shoes, unused, it_({ slot: "accessory" })],
      itemsInOutfits: new Set([shirt.id, jeans.id, shoes.id]),
      wear: new Map([
        [shirt.id, { count: 3, lastWorn: "2026-12-20" }],
        [jeans.id, { count: 1, lastWorn: "2026-06-01" }],
      ]),
      wornDays: 3,
    });
    expect(res.mostWorn.map((m) => m.id)).toEqual([shirt.id, jeans.id]);
    expect(res.resting.map((r) => r.id)).toEqual([jeans.id]);
    expect(res.neverWorn.map((r) => r.id)).toContain(unused.id);
    expect(res.notInOutfits.map((r) => r.id)).toContain(unused.id);
    expect(res.costPerWear[0]).toMatchObject({ id: shirt.id, value: 1000, currency: "INR" });
  });

  it("reports core, season and occasion gaps", () => {
    const items = [
      it_({ slot: "top", seasons: ["summer"], occasions: ["work"] }),
      it_({ slot: "top", seasons: ["summer"] }),
      it_({ slot: "bottom", seasons: ["summer"], occasions: ["work"] }),
      it_({ slot: "accessory" }),
      it_({ slot: "accessory" }),
    ];
    const res = computeInsights({ ...base, items, commonOccasions: ["work"] });
    const codes = res.gaps.map((g) => g.code);
    expect(codes).toContain("core"); // no shoes
    expect(codes).toContain("season_winter");
    expect(codes).not.toContain("season_summer");
    expect(codes).toContain("occasion_work"); // has top + bottom for work, but no shoes
  });
});

// ---------------------------------------------------------------------------
const snapshot = (over: Partial<WeatherSnapshot> = {}): WeatherSnapshot => ({
  locationName: "Pune",
  temperatureC: 20,
  feelsLikeC: 20,
  highC: 24,
  lowC: 16,
  precipitationMm: 0,
  precipitationChance: 0,
  weatherCode: 1,
  windKmh: 8,
  observedAtLocal: "2026-12-24T14:00",
  timezone: "Asia/Kolkata",
  fetchedAt: "2026-12-24T08:30:00Z",
  provider: "Test",
  ...over,
});

describe("weather advice", () => {
  it("maps temperature bands to seasons and layering", () => {
    expect(weatherAdvice(snapshot({ feelsLikeC: 3, lowC: 0 }))).toMatchObject({
      seasons: ["winter"],
      needsLayer: true,
    });
    expect(weatherAdvice(snapshot({ feelsLikeC: 30, lowC: 26 }))).toMatchObject({
      seasons: ["summer"],
      needsLayer: false,
    });
    expect(weatherAdvice(snapshot({ feelsLikeC: 18, lowC: 16 })).needsLayer).toBe(false);
  });

  it("respects the user's temperature preference", () => {
    const mild = snapshot({ feelsLikeC: 17, lowC: 17 });
    expect(weatherAdvice(mild, "neutral").needsLayer).toBe(false);
    expect(weatherAdvice(mild, "runs_cold").needsLayer).toBe(true);
  });

  it("detects wet weather and says so", () => {
    expect(isWet(snapshot({ weatherCode: 61 }))).toBe(true);
    expect(isWet(snapshot({ precipitationChance: 70 }))).toBe(true);
    const advice = weatherAdvice(snapshot({ weatherCode: 63 }));
    expect(advice.summary).toBe("20°C and wet in Pune");
    expect(advice.note).toMatch(/umbrella/);
  });

  it("drives layering in the recommender when no season is chosen", () => {
    const mk = (id: number, category: string, sub: string, over: Partial<RecoItem> = {}) => ({
      id: uuid(id),
      name: sub,
      slot: slotForItem(category, sub),
      status: "active" as const,
      colors: ["navy"],
      pattern: null,
      seasons: [],
      occasions: [],
      styleTags: [],
      isFavorite: false,
      ...over,
    });
    const items = [
      mk(1, "tops", "shirt", { colors: ["white"] }),
      mk(2, "bottoms", "jeans", { colors: ["denim"] }),
      mk(3, "footwear", "sneakers", { colors: ["white"] }),
      mk(4, "tops", "coat", { colors: ["grey"], seasons: ["winter"] }),
    ];
    const ctx = { preferredStyles: [], preferredColors: [], feedback: [] };
    const cold = recommendOutfits(
      items,
      { weather: weatherAdvice(snapshot({ temperatureC: 4, feelsLikeC: 2, lowC: 0 })) },
      ctx,
    );
    expect(cold.suggestions[0]!.slots.map((s) => s.slot)).toContain("outerwear");
    expect(cold.suggestions[0]!.reasons.map((r) => r.code)).toContain("outerwear_layer");

    const warm = recommendOutfits(
      items,
      { weather: weatherAdvice(snapshot({ feelsLikeC: 28, lowC: 24 })) },
      ctx,
    );
    expect(warm.suggestions[0]!.slots.map((s) => s.slot)).not.toContain("outerwear");

    // An explicit season wins over the weather.
    const summer = recommendOutfits(
      items,
      { season: "summer", weather: weatherAdvice(snapshot({ feelsLikeC: 2, lowC: 0 })) },
      ctx,
    );
    expect(summer.suggestions[0]!.slots.map((s) => s.slot)).not.toContain("outerwear");
  });
});

// ---------------------------------------------------------------------------
describe("AI output validation", () => {
  it("keeps only taxonomy values from a classification", () => {
    const s = sanitizeItemSuggestion({
      name: "  Navy linen shirt\u0007 ",
      category: "tops",
      subcategory: "jeans", // wrong category: dropped
      colors: ["navy", "chartreuse", "navy", "white", "black", "grey", "red"],
      pattern: "plaid", // not an id: dropped
      seasons: ["summer", "monsoon"],
      occasions: ["work"],
      styleTags: ["minimal", 5],
      confidence: "certain",
    });
    expect(s).toEqual({
      name: "Navy linen shirt",
      category: "tops",
      subcategory: null,
      colors: ["navy", "white", "black", "grey"],
      pattern: null,
      seasons: ["summer"],
      occasions: ["work"],
      styleTags: ["minimal"],
      confidence: "low",
    });
    expect(sanitizeItemSuggestion({ category: "spaceships" }).category).toBe(null);
  });

  it("only fills fields the user left blank", () => {
    const merged = mergeSuggestion(
      { name: "My shirt", category: "", subcategory: null, colors: ["red"], seasons: [] },
      sanitizeItemSuggestion({
        name: "Navy shirt",
        category: "tops",
        subcategory: "shirt",
        colors: ["navy"],
        seasons: ["summer"],
      }),
    );
    expect(merged).toMatchObject({
      name: "My shirt",
      category: "tops",
      subcategory: "shirt",
      colors: ["red"],
      seasons: ["summer"],
    });
  });

  it("accepts only complete stylist outfits made of the user's items", () => {
    const refs = new Map([
      ["i1", { id: uuid(1), slot: "top" as const, status: "active" as const }],
      ["i2", { id: uuid(2), slot: "bottom" as const, status: "active" as const }],
      ["i3", { id: uuid(3), slot: "footwear" as const, status: "active" as const }],
      ["i4", { id: uuid(4), slot: "one_piece" as const, status: "active" as const }],
      ["i5", { id: uuid(5), slot: "top" as const, status: "active" as const }],
    ]);
    const good = vetStylistOutfit(
      { title: "Weekend", itemRefs: ["i1", "i2", "i3", "i99"], explanation: "Easy." },
      refs,
    );
    expect(good?.entries.map((e) => e.wardrobe_item_id).sort()).toEqual([
      uuid(1),
      uuid(2),
      uuid(3),
    ]);
    // Invented-only, incomplete, or doubled-up outfits are rejected.
    expect(vetStylistOutfit({ title: "x", itemRefs: ["i99"], explanation: "" }, refs)).toBe(null);
    expect(vetStylistOutfit({ title: "x", itemRefs: ["i1", "i3"], explanation: "" }, refs)).toBe(
      null,
    );
    expect(
      vetStylistOutfit({ title: "x", itemRefs: ["i1", "i5", "i2"], explanation: "" }, refs),
    ).toBe(null);
    expect(vetStylistOutfit({ title: "x", itemRefs: ["i4", "i2"], explanation: "" }, refs)).toBe(
      null,
    );
    expect(
      vetStylistOutfit({ title: "", itemRefs: ["i4", "i3"], explanation: "" }, refs)?.title,
    ).toBe("Stylist idea");
  });
});

// ---------------------------------------------------------------------------
describe("avatar measurements", () => {
  it("are optional and unit-aware", () => {
    expect(avatarMeasurementsSchema.safeParse({ measurement_unit: "cm" }).success).toBe(true);
    const cm = avatarMeasurementsSchema.safeParse({
      measurement_unit: "cm",
      height: "172.34",
      waist: "",
    });
    expect(cm.success && cm.data).toMatchObject({ height: 172.3, waist: null });
    expect(
      avatarMeasurementsSchema.safeParse({ measurement_unit: "cm", height: "3" }).success,
    ).toBe(false);
    expect(
      avatarMeasurementsSchema.safeParse({ measurement_unit: "in", height: "68" }).success,
    ).toBe(true);
    expect(
      avatarMeasurementsSchema.safeParse({ measurement_unit: "in", height: "172" }).success,
    ).toBe(false);
    expect(avatarMeasurementsSchema.safeParse({ measurement_unit: "mm" }).success).toBe(false);
  });
});
