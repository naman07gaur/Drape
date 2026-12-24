import { describe, expect, it } from "vitest";
import { recommendOutfits, type RecoContext, type RecoItem } from "@/domain/recommendations/engine";
import { judgeColors } from "@/domain/recommendations/color-rules";
import { slotForItem } from "@/domain/taxonomy";

let n = 0;
function item(category: string, sub: string | null, over: Partial<RecoItem> = {}): RecoItem {
  n += 1;
  return {
    id: over.id ?? `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    name: over.name ?? `${sub ?? category} ${n}`,
    slot: slotForItem(category, sub),
    status: "active",
    colors: [],
    pattern: null,
    seasons: [],
    occasions: [],
    styleTags: [],
    isFavorite: false,
    ...over,
  };
}

const ctx = (over: Partial<RecoContext> = {}): RecoContext => ({
  preferredStyles: [],
  preferredColors: [],
  feedback: [],
  ...over,
});

describe("recommendOutfits: combination building", () => {
  it("builds top + bottom + footwear combinations", () => {
    const top = item("tops", "shirt", { colors: ["white"] });
    const bottom = item("bottoms", "chinos", { colors: ["navy"] });
    const shoe = item("footwear", "sneakers", { colors: ["white"] });
    const res = recommendOutfits([top, bottom, shoe], {}, ctx());
    expect(res.suggestions).toHaveLength(1);
    expect(res.suggestions[0]!.slots).toEqual(
      expect.arrayContaining([
        { slot: "top", itemId: top.id },
        { slot: "bottom", itemId: bottom.id },
        { slot: "footwear", itemId: shoe.id },
      ]),
    );
  });

  it("builds one-piece + footwear combinations (including traditional wear)", () => {
    const dress = item("one_piece", "dress", { colors: ["burgundy"] });
    const saree = item("traditional", "saree", { colors: ["gold"] });
    const shoe = item("footwear", "heels", { colors: ["black"] });
    const res = recommendOutfits([dress, saree, shoe], {}, ctx());
    const slotSets = res.suggestions.map((s) =>
      s.slots
        .map((x) => x.slot)
        .sort()
        .join(","),
    );
    expect(slotSets).toContain("footwear,one_piece");
    expect(res.suggestions.length).toBe(2);
  });

  it("adds outerwear only for cold-season requests, and an accessory when available", () => {
    const top = item("tops", "sweater", { colors: ["cream"] });
    const bottom = item("bottoms", "jeans", { colors: ["denim"] });
    const shoe = item("footwear", "boots", { colors: ["brown"] });
    const coat = item("tops", "coat", { colors: ["tan"], seasons: ["winter"] });
    const bag = item("accessories", "bag", { colors: ["brown"] });
    const warm = recommendOutfits([top, bottom, shoe, coat, bag], { season: "summer" }, ctx());
    expect(warm.suggestions[0]!.slots.map((s) => s.slot)).not.toContain("outerwear");
    expect(warm.suggestions[0]!.slots.map((s) => s.slot)).toContain("accessory");
    const cold = recommendOutfits([top, bottom, shoe, coat, bag], { season: "winter" }, ctx());
    expect(cold.suggestions[0]!.slots).toContainEqual({ slot: "outerwear", itemId: coat.id });
    expect(cold.suggestions[0]!.reasons.map((r) => r.code)).toContain("outerwear_layer");
  });

  it("still suggests looks without footwear, with guidance to add some", () => {
    const res = recommendOutfits([item("tops", "t_shirt"), item("bottoms", "shorts")], {}, ctx());
    expect(res.suggestions).toHaveLength(1);
    expect(res.guidance.map((g) => g.code)).toContain("add_footwear");
  });
});

describe("recommendOutfits: safety and eligibility", () => {
  it("never returns ids that weren't in the input", () => {
    const items = [
      item("tops", "shirt"),
      item("tops", "t_shirt"),
      item("bottoms", "jeans"),
      item("bottoms", "skirt"),
      item("footwear", "flats"),
      item("one_piece", "jumpsuit"),
      item("accessories", "watch"),
    ];
    const allowed = new Set(items.map((i) => i.id));
    for (const seed of [0, 1, 2, 3]) {
      const res = recommendOutfits(items, { seed }, ctx());
      for (const s of res.suggestions)
        for (const slot of s.slots) expect(allowed.has(slot.itemId)).toBe(true);
    }
  });

  it("excludes archived items and items with unknown categories", () => {
    const archived = item("tops", "shirt", { status: "archived" });
    const unknown = { ...item("tops", "shirt"), slot: null };
    const top = item("tops", "t_shirt");
    const bottom = item("bottoms", "jeans");
    const res = recommendOutfits([archived, unknown, top, bottom], {}, ctx());
    const ids = res.suggestions.flatMap((s) => s.slots.map((x) => x.itemId));
    expect(ids).not.toContain(archived.id);
    expect(ids).not.toContain(unknown.id);
    expect(res.eligibleCount).toBe(2);
  });

  it("explains what is missing when the wardrobe is too small", () => {
    expect(recommendOutfits([], {}, ctx()).guidance[0]!.code).toBe("empty_wardrobe");
    expect(recommendOutfits([item("tops", "shirt")], {}, ctx()).guidance[0]!.code).toBe(
      "need_bottom",
    );
    expect(recommendOutfits([item("bottoms", "jeans")], {}, ctx()).guidance[0]!.code).toBe(
      "need_top",
    );
    const shoesOnly = recommendOutfits([item("footwear", "boots")], {}, ctx());
    expect(shoesOnly.suggestions).toEqual([]);
    expect(shoesOnly.guidance[0]!.code).toBe("need_core");
  });

  it("does not use outerwear tagged only for another season as a layer", () => {
    const summerJacket = item("tops", "jacket", { seasons: ["summer"] });
    const res = recommendOutfits(
      [
        item("tops", "sweater"),
        item("bottoms", "trousers"),
        item("footwear", "boots"),
        summerJacket,
      ],
      { season: "winter" },
      ctx(),
    );
    expect(res.suggestions[0]!.slots.map((s) => s.itemId)).not.toContain(summerJacket.id);
  });
});

describe("recommendOutfits: scoring and preferences", () => {
  it("ranks occasion-tagged pieces first and says so", () => {
    const workShirt = item("tops", "shirt", { occasions: ["work"], colors: ["white"] });
    const partyTop = item("tops", "blouse", { occasions: ["party"], colors: ["red"] });
    const trousers = item("bottoms", "trousers", { occasions: ["work"], colors: ["navy"] });
    const shoes = item("footwear", "formal_shoes", { occasions: ["work"], colors: ["black"] });
    const res = recommendOutfits(
      [partyTop, workShirt, trousers, shoes],
      { occasion: "work" },
      ctx(),
    );
    expect(res.suggestions[0]!.slots).toContainEqual({ slot: "top", itemId: workShirt.id });
    expect(res.suggestions[0]!.reasons[0]).toEqual({
      code: "occasion_match",
      text: "Every piece is tagged for work",
    });
  });

  it("respects season tags: all-season matches, other-season pieces are penalised", () => {
    const linen = item("tops", "shirt", { seasons: ["summer"] });
    const knit = item("tops", "sweater", { seasons: ["winter"] });
    const jeans = item("bottoms", "jeans", { seasons: ["all_season"] });
    const res = recommendOutfits([linen, knit, jeans], { season: "winter" }, ctx());
    expect(res.suggestions[0]!.slots).toContainEqual({ slot: "top", itemId: knit.id });
    expect(res.suggestions[0]!.reasons.map((r) => r.code)).toContain("season_match");
  });

  it("favours the requested style, then preferred styles", () => {
    const street = item("tops", "hoodie", { styleTags: ["streetwear"] });
    const classic = item("tops", "shirt", { styleTags: ["classic"] });
    const bottom = item("bottoms", "jeans");
    const asked = recommendOutfits(
      [street, classic, bottom],
      { style: "classic" },
      ctx({ preferredStyles: ["streetwear"] }),
    );
    expect(asked.suggestions[0]!.slots).toContainEqual({ slot: "top", itemId: classic.id });
    expect(asked.suggestions[0]!.reasons.map((r) => r.code)).toContain("style_match");
    const pref = recommendOutfits(
      [street, classic, bottom],
      {},
      ctx({ preferredStyles: ["streetwear"] }),
    );
    expect(pref.suggestions[0]!.slots).toContainEqual({ slot: "top", itemId: street.id });
    expect(pref.suggestions[0]!.reasons.map((r) => r.code)).toContain("preferred_style");
  });

  it("prefers harmonious colours over clashing statement colours", () => {
    const red = item("tops", "t_shirt", { colors: ["red"] });
    const white = item("tops", "t_shirt", { colors: ["white"] });
    const green = item("bottoms", "trousers", { colors: ["green"] });
    const res = recommendOutfits([red, white, green], {}, ctx());
    expect(res.suggestions[0]!.slots).toContainEqual({ slot: "top", itemId: white.id });
    expect(res.suggestions[0]!.reasons.map((r) => r.code)).toContain("single_accent");
  });

  it("only states reasons that reflect real inputs", () => {
    const res = recommendOutfits(
      [item("tops", "shirt"), item("bottoms", "jeans")],
      { occasion: "work" },
      ctx(),
    );
    expect(res.suggestions[0]!.reasons).toEqual([]);
    expect(res.suggestions[0]!.explanation).toMatch(/Built from compatible pieces/);
  });
});

describe("recommendOutfits: diversity and feedback", () => {
  const tops = [
    item("tops", "shirt", { colors: ["white"] }),
    item("tops", "t_shirt", { colors: ["grey"] }),
    item("tops", "sweater", { colors: ["navy"] }),
  ];
  const bottoms = [
    item("bottoms", "jeans", { colors: ["denim"] }),
    item("bottoms", "chinos", { colors: ["beige"] }),
    item("bottoms", "trousers", { colors: ["black"] }),
  ];
  const shoes = [
    item("footwear", "sneakers", { colors: ["white"] }),
    item("footwear", "boots", { colors: ["brown"] }),
  ];
  const all = [...tops, ...bottoms, ...shoes];

  it("returns no duplicate or near-identical combinations", () => {
    const res = recommendOutfits(all, {}, ctx());
    const keys = res.suggestions.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (let i = 0; i < res.suggestions.length; i++) {
      for (let j = i + 1; j < res.suggestions.length; j++) {
        const a = new Set(
          res.suggestions[i]!.slots.filter((s) => s.slot !== "accessory").map((s) => s.itemId),
        );
        const b = res.suggestions[j]!.slots.filter((s) => s.slot !== "accessory").map(
          (s) => s.itemId,
        );
        const shared = b.filter((x) => a.has(x)).length;
        expect(shared).toBeLessThanOrEqual(1);
      }
    }
    const counts = new Map<string, number>();
    for (const s of res.suggestions)
      for (const x of s.slots) counts.set(x.itemId, (counts.get(x.itemId) ?? 0) + 1);
    expect(Math.max(...counts.values())).toBeLessThanOrEqual(2);
  });

  it("keeps suggesting when a favourite pair of shoes or bag reaches its cap", () => {
    const loafers = item("footwear", "formal_shoes", {
      colors: ["black"],
      occasions: ["work"],
      isFavorite: true,
    });
    const boots = item("footwear", "boots", { colors: ["brown"] });
    const bag = item("accessories", "bag", { colors: ["tan"], occasions: ["work"] });
    const belt = item("accessories", "belt", { colors: ["black"] });
    const res = recommendOutfits(
      [...tops, ...bottoms, loafers, boots, bag, belt],
      { occasion: "work" },
      ctx(),
    );
    expect(res.suggestions.length).toBeGreaterThanOrEqual(3);
    const uses = (id: string) =>
      res.suggestions.filter((s) => s.slots.some((x) => x.itemId === id)).length;
    expect(uses(loafers.id)).toBeLessThanOrEqual(2);
    expect(uses(bag.id)).toBeLessThanOrEqual(2);
    expect(uses(boots.id) + uses(loafers.id)).toBe(res.suggestions.length);
  });

  it("is deterministic for the same seed and varies with a new seed", () => {
    const a = recommendOutfits(all, { seed: 0 }, ctx()).suggestions.map((s) => s.key);
    const b = recommendOutfits(all, { seed: 0 }, ctx()).suggestions.map((s) => s.key);
    expect(a).toEqual(b);
    const variants = new Set(
      [1, 2, 3, 4, 5, 6, 7, 8].map((seed) =>
        recommendOutfits(all, { seed }, ctx())
          .suggestions.map((s) => s.key)
          .join("|"),
      ),
    );
    expect(variants.size).toBeGreaterThan(1);
  });

  it("drops dismissed and disliked combinations and boosts liked ones", () => {
    const first = recommendOutfits(all, {}, ctx()).suggestions[0]!;
    const ids = first.slots.map((s) => s.itemId);
    const dismissed = recommendOutfits(
      all,
      {},
      ctx({ feedback: [{ itemIds: ids, action: "dismissed" }] }),
    );
    expect(dismissed.suggestions.map((s) => s.key)).not.toContain(first.key);
    const disliked = recommendOutfits(
      all,
      {},
      ctx({ feedback: [{ itemIds: ids, action: "disliked" }] }),
    );
    expect(disliked.suggestions.map((s) => s.key)).not.toContain(first.key);

    const last = recommendOutfits(all, {}, ctx()).suggestions.at(-1)!;
    const boosted = recommendOutfits(
      all,
      {},
      ctx({ feedback: [{ itemIds: last.slots.map((s) => s.itemId), action: "liked" }] }),
    );
    expect(boosted.suggestions[0]!.key).toBe(last.key);
    expect(boosted.suggestions[0]!.reasons.map((r) => r.code)).toContain("liked_before");
  });

  it("explains when every combination has been dismissed", () => {
    const t = item("tops", "shirt");
    const b = item("bottoms", "jeans");
    const res = recommendOutfits(
      [t, b],
      {},
      ctx({ feedback: [{ itemIds: [t.id, b.id], action: "dismissed" }] }),
    );
    expect(res.suggestions).toEqual([]);
    expect(res.guidance.map((g) => g.code)).toContain("all_filtered");
  });
});

describe("colour rules", () => {
  it("classifies palettes conservatively", () => {
    expect(judgeColors(["navy", "white"]).kind).toBe("neutral_palette");
    expect(judgeColors(["red", "black", "white"]).kind).toBe("single_accent");
    expect(judgeColors(["blue", "light_blue"]).kind).toBe("tonal");
    expect(judgeColors(["olive", "mustard"]).kind).toBe("curated_pair");
    expect(judgeColors(["red", "green"]).kind).toBe("clash");
    expect(judgeColors(["red"]).kind).toBe("unknown");
    expect(judgeColors([undefined, "made_up"]).kind).toBe("unknown");
  });
});
