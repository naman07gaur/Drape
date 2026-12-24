import {
  COLD_SEASONS,
  getColor,
  optionLabel,
  STYLES,
  OCCASIONS,
  SEASONS,
  type OutfitSlot,
} from "../taxonomy";
import { combinationKey } from "../outfits";
import { RECOMMENDER_CONFIG, type RecommenderConfig } from "./config";
import { colorScore, judgeColors } from "./color-rules";

export type RecoItem = {
  id: string;
  name: string;
  slot: OutfitSlot | null;
  status: "active" | "archived";
  colors: string[];
  pattern: string | null;
  seasons: string[];
  occasions: string[];
  styleTags: string[];
  isFavorite: boolean;
};

/**
 * Current weather, already translated into wardrobe terms (see domain/weather.ts).
 * Used only when the user asks for weather-aware suggestions; an explicit season wins.
 */
export type RecoWeather = {
  /** Season tags that suit the temperature, e.g. ["spring", "autumn"]. */
  seasons: string[];
  needsLayer: boolean;
  /** Short human description, e.g. "11°C in London". */
  summary: string;
};

export type RecoRequest = {
  occasion?: string;
  season?: string;
  style?: string;
  seed?: number;
  weather?: RecoWeather;
};

export type RecoContext = {
  preferredStyles: string[];
  preferredColors: string[];
  /** Past feedback, by the item ids of the suggestion it was given on. */
  feedback: { itemIds: string[]; action: "saved" | "liked" | "disliked" | "dismissed" }[];
};

export type ReasonCode =
  | "occasion_match"
  | "season_match"
  | "weather_match"
  | "style_match"
  | "preferred_style"
  | "preferred_color"
  | "neutral_palette"
  | "single_accent"
  | "tonal"
  | "curated_pair"
  | "favorite"
  | "liked_before"
  | "outerwear_layer";

export type Reason = { code: ReasonCode; text: string };

export type Suggestion = {
  key: string;
  slots: { slot: OutfitSlot; itemId: string }[];
  score: number;
  reasons: Reason[];
  explanation: string;
};

export type GuidanceCode =
  "empty_wardrobe" | "need_core" | "need_bottom" | "need_top" | "add_footwear" | "all_filtered";
export type Guidance = { code: GuidanceCode; message: string; missingSlots: OutfitSlot[] };

export type RecoResult = { suggestions: Suggestion[]; guidance: Guidance[]; eligibleCount: number };

const CORE_SLOTS: ReadonlySet<OutfitSlot> = new Set(["top", "bottom", "one_piece", "footwear"]);

type Scored = { item: RecoItem; score: number; reasons: Reason[] };

const lc = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const label = (opts: Parameters<typeof optionLabel>[0], id: string) =>
  (optionLabel(opts, id) ?? id).toLowerCase();

/** Deterministic PRNG in [0,1) from a string. */
function seeded(str: string): number {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^= h >>> 16) >>> 0) / 4294967296;
}

function scoreItem(
  item: RecoItem,
  req: RecoRequest,
  ctx: RecoContext,
  config: RecommenderConfig,
): Scored | null {
  const w = config.weights;
  let score = 0;
  const reasons: Reason[] = [];

  if (req.occasion) {
    if (item.occasions.includes(req.occasion)) {
      score += w.occasionMatch;
      reasons.push({ code: "occasion_match", text: "" });
    } else if (item.occasions.length > 0) score += w.occasionMismatch;
  }
  if (req.season && req.season !== "all_season") {
    if (item.seasons.includes(req.season) || item.seasons.includes("all_season")) {
      score += w.seasonMatch;
      reasons.push({ code: "season_match", text: "" });
    } else if (item.seasons.length > 0) {
      // Explicitly tagged for other seasons only: never suggest it as a layer, penalise otherwise.
      if (item.slot === "outerwear") return null;
      score += w.seasonMismatch;
    }
  } else if (req.weather && !req.season) {
    const fits = req.weather.seasons;
    if (item.seasons.includes("all_season") || item.seasons.some((s) => fits.includes(s))) {
      score += w.seasonMatch;
      reasons.push({ code: "weather_match", text: "" });
    } else if (item.seasons.length > 0) {
      if (item.slot === "outerwear") return null;
      score += w.seasonMismatch;
    }
  }
  if (req.style && item.styleTags.includes(req.style)) {
    score += w.requestedStyleMatch;
    reasons.push({ code: "style_match", text: "" });
  } else if (ctx.preferredStyles.some((s) => item.styleTags.includes(s))) {
    score += w.preferredStyleMatch;
    reasons.push({ code: "preferred_style", text: "" });
  }
  const main = item.colors[0];
  if (main && ctx.preferredColors.includes(main)) {
    score += w.preferredColor;
    reasons.push({ code: "preferred_color", text: "" });
  }
  if (item.isFavorite) {
    score += w.favorite;
    reasons.push({ code: "favorite", text: "" });
  }
  return { item, score, reasons };
}

function patternPenalty(items: RecoItem[], config: RecommenderConfig): number {
  const patterned = items.filter(
    (i) => i.pattern && i.pattern !== "solid" && i.pattern !== "textured",
  ).length;
  return patterned >= 2 ? config.weights.patternClash * (patterned - 1) : 0;
}

type Candidate = {
  /** Core garments + footwear. */
  core: Scored[];
  score: number;
  colorVerdict: ReturnType<typeof judgeColors>;
  layers: Scored[];
  accessories: Scored[];
  /** Final pieces, set when the candidate is selected. */
  pieces: Scored[];
};

function garmentKey(c: Candidate) {
  return combinationKey(c.core.filter((p) => p.item.slot !== "footwear").map((p) => p.item.id));
}

function overlap(a: Set<string>, b: Set<string>) {
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n;
}

/**
 * Build explainable outfit suggestions from the user's own items.
 * Pure and deterministic for a given (items, request, context). Only ids from
 * `items` can appear in the output; archived items and items with no slot are
 * ignored. Callers must pass only the authenticated user's items.
 */
export function recommendOutfits(
  items: RecoItem[],
  req: RecoRequest,
  ctx: RecoContext,
  config: RecommenderConfig = RECOMMENDER_CONFIG,
): RecoResult {
  const eligible = items.filter((i) => i.status === "active" && i.slot !== null);
  const guidance: Guidance[] = [];
  const bySlot = new Map<OutfitSlot, Scored[]>();
  for (const it of eligible) {
    const s = scoreItem(it, req, ctx, config);
    if (!s) continue;
    const list = bySlot.get(it.slot!) ?? [];
    list.push(s);
    bySlot.set(it.slot!, list);
  }
  for (const [slot, list] of bySlot) {
    list.sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id));
    bySlot.set(slot, list.slice(0, config.poolPerSlot));
  }
  const pool = (slot: OutfitSlot) => bySlot.get(slot) ?? [];

  const tops = pool("top");
  const bottoms = pool("bottom");
  const onePieces = pool("one_piece");
  const footwear = pool("footwear");

  if (eligible.length === 0) {
    guidance.push({
      code: "empty_wardrobe",
      message: "Add a few pieces to your wardrobe to get suggestions.",
      missingSlots: ["top", "bottom", "footwear"],
    });
    return { suggestions: [], guidance, eligibleCount: 0 };
  }
  const hasPairs = tops.length > 0 && bottoms.length > 0;
  if (!hasPairs && onePieces.length === 0) {
    if (tops.length && !bottoms.length)
      guidance.push({
        code: "need_bottom",
        message:
          "Add a bottom (trousers, jeans, a skirt…) to pair with your tops, or a one-piece like a dress.",
        missingSlots: ["bottom", "one_piece"],
      });
    else if (bottoms.length && !tops.length)
      guidance.push({
        code: "need_top",
        message: "Add a top to pair with your bottoms, or a one-piece like a dress.",
        missingSlots: ["top", "one_piece"],
      });
    else
      guidance.push({
        code: "need_core",
        message: "Suggestions need a top and a bottom, or a one-piece such as a dress.",
        missingSlots: ["top", "bottom", "one_piece"],
      });
    return { suggestions: [], guidance, eligibleCount: eligible.length };
  }
  if (footwear.length === 0) {
    guidance.push({
      code: "add_footwear",
      message: "Add footwear to complete these looks.",
      missingSlots: ["footwear"],
    });
  }

  const blocked = new Set<string>();
  const liked = new Set<string>();
  const slotOf = new Map(eligible.map((i) => [i.id, i.slot]));
  const coreKeyOf = (ids: string[]) =>
    combinationKey(ids.filter((id) => CORE_SLOTS.has(slotOf.get(id) as OutfitSlot)));
  for (const f of ctx.feedback) {
    const k = coreKeyOf(f.itemIds);
    if (!k) continue;
    if (f.action === "dismissed" || f.action === "disliked") blocked.add(k);
    if (f.action === "liked") liked.add(k);
  }

  const cores: Scored[][] = [];
  for (const t of tops) for (const b of bottoms) cores.push([t, b]);
  for (const o of onePieces) cores.push([o]);

  const colorOf = (s: Scored) => s.item.colors[0];
  const totalScore = (ps: Scored[]) => ps.reduce((acc, p) => acc + p.score, 0);

  // An explicit season decides layering; otherwise the weather does, if requested.
  const coldSeason = req.season
    ? (COLD_SEASONS as readonly string[]).includes(req.season)
    : Boolean(req.weather?.needsLayer);
  const candidates: Candidate[] = [];

  for (const core of cores) {
    // Consider the best few footwear options for this core (own score + colour fit),
    // so a popular pair of shoes hitting its appearance cap doesn't end the list.
    const shoeOptions: (Scored | null)[] = footwear.length
      ? footwear
          .map((shoe) => ({
            shoe,
            v: shoe.score + colorScore(judgeColors([...core, shoe].map(colorOf)), config),
          }))
          .sort((a, b) => b.v - a.v || a.shoe.item.id.localeCompare(b.shoe.item.id))
          .slice(0, 3)
          .map((x) => x.shoe)
      : [null];

    for (const shoe of shoeOptions) {
      const base = shoe ? [...core, shoe] : [...core];
      const coreKey = combinationKey(base.map((p) => p.item.id));
      if (blocked.has(coreKey)) continue;

      const verdict = judgeColors(base.map(colorOf));
      let score =
        totalScore(base) +
        colorScore(verdict, config) +
        patternPenalty(
          base.map((p) => p.item),
          config,
        );
      if (liked.has(coreKey)) score += config.weights.likedBefore;

      // Optional pieces are ranked alternatives; selection takes the first one not over its cap.
      const layers = coldSeason
        ? pool("outerwear").filter((o) => judgeColors([...base, o].map(colorOf)).kind !== "clash")
        : [];
      if (layers.length) score += config.weights.outerwearLayer + layers[0]!.score;
      const baseColor = colorScore(judgeColors(base.map(colorOf)), config);
      const accessories = pool("accessory").filter(
        (a) =>
          a.score >= 0 && colorScore(judgeColors([...base, a].map(colorOf)), config) >= baseColor,
      );

      if (req.seed) score += seeded(`${req.seed}:${coreKey}`) * config.jitter;
      candidates.push({
        core: base,
        score,
        colorVerdict: verdict,
        layers,
        accessories,
        pieces: base,
      });
    }
  }

  candidates.sort(
    (a, b) =>
      b.score - a.score ||
      combinationKey(a.core.map((p) => p.item.id)).localeCompare(
        combinationKey(b.core.map((p) => p.item.id)),
      ),
  );

  // Greedy diverse selection: no near-duplicates, cap repeated items.
  const chosen: Candidate[] = [];
  const appearances = new Map<string, number>();
  const underCap = (s: Scored) => (appearances.get(s.item.id) ?? 0) < config.maxItemAppearances;
  for (const c of candidates) {
    if (chosen.length >= config.maxResults) break;
    const ids = new Set(c.core.map((p) => p.item.id));
    const garments = garmentKey(c);
    // Near-identical: same main garments (only shoes differ), or a 3-piece look
    // that differs from an already-chosen one by a single piece.
    const tooSimilar = chosen.some((x) => {
      if (garmentKey(x) === garments) return true;
      const other = new Set(x.core.map((p) => p.item.id));
      return (
        ids.size >= 3 &&
        other.size >= 3 &&
        overlap(ids, other) >= Math.min(ids.size, other.size) - 1
      );
    });
    if (tooSimilar) continue;
    if (!c.core.every(underCap)) continue;
    const layer = c.layers.find(underCap);
    const accessory = c.accessories.find(underCap);
    const pieces = [...c.core, ...(layer ? [layer] : []), ...(accessory ? [accessory] : [])];
    chosen.push({ ...c, pieces });
    for (const p of pieces) appearances.set(p.item.id, (appearances.get(p.item.id) ?? 0) + 1);
  }

  if (chosen.length === 0 && candidates.length === 0 && blocked.size > 0) {
    guidance.push({
      code: "all_filtered",
      message:
        "You've dismissed every combination we can make right now. Add a few more pieces for fresh ideas.",
      missingSlots: [],
    });
  }

  const suggestions = chosen.map((c) => toSuggestion(c, req, ctx, liked));
  return { suggestions, guidance, eligibleCount: eligible.length };
}

function toSuggestion(
  c: Candidate,
  req: RecoRequest,
  ctx: RecoContext,
  liked: Set<string>,
): Suggestion {
  const reasons: Reason[] = [];
  const all = c.pieces;
  const count = (code: ReasonCode) => all.filter((p) => p.reasons.some((r) => r.code === code));

  if (req.occasion) {
    const m = count("occasion_match");
    if (m.length >= Math.ceil(c.core.length / 2)) {
      reasons.push({
        code: "occasion_match",
        text: `${m.length === all.length ? "Every piece is" : `${m.length} of ${all.length} pieces are`} tagged for ${label(OCCASIONS, req.occasion)}`,
      });
    }
  }
  if (req.season && req.season !== "all_season") {
    const m = count("season_match");
    if (m.length >= Math.ceil(c.core.length / 2))
      reasons.push({
        code: "season_match",
        text: `Your season tags fit ${label(SEASONS, req.season)}`,
      });
  }
  if (req.weather && !req.season) {
    const m = count("weather_match");
    if (m.length >= Math.ceil(c.core.length / 2))
      reasons.push({
        code: "weather_match",
        text: `Suits today's weather (${req.weather.summary})`,
      });
  }
  if (req.style && count("style_match").length) {
    reasons.push({
      code: "style_match",
      text: `Matches the ${label(STYLES, req.style)} style you asked for`,
    });
  } else {
    const styles = [
      ...new Set(
        all.flatMap((p) => p.item.styleTags.filter((s) => ctx.preferredStyles.includes(s))),
      ),
    ];
    if (styles.length)
      reasons.push({
        code: "preferred_style",
        text: `Fits your preferred ${styles.map((s) => label(STYLES, s)).join(" and ")} style`,
      });
  }

  const name = (id: string) => (getColor(id)?.label ?? id).toLowerCase();
  const v = c.colorVerdict;
  if (v.kind === "neutral_palette")
    reasons.push({
      code: "neutral_palette",
      text: `A neutral palette (${v.colors.slice(0, 3).map(name).join(", ")}) that's easy to wear`,
    });
  if (v.kind === "single_accent")
    reasons.push({
      code: "single_accent",
      text: `One accent colour, ${name(v.accent)}, set against neutrals`,
    });
  if (v.kind === "tonal")
    reasons.push({
      code: "tonal",
      text: `Tonal ${v.colors.map(name).join(" and ")}, from the same colour family`,
    });
  if (v.kind === "curated_pair")
    reasons.push({
      code: "curated_pair",
      text: `${name(v.colors[0]).replace(/^./, (x) => x.toUpperCase())} and ${name(v.colors[1])}, a commonly worn pairing`,
    });

  const prefColors = [
    ...new Set(
      all
        .map((p) => p.item.colors[0])
        .filter((x): x is string => Boolean(x && ctx.preferredColors.includes(x))),
    ),
  ];
  if (prefColors.length)
    reasons.push({
      code: "preferred_color",
      text: `Includes colours you like (${prefColors.map(name).join(", ")})`,
    });

  const layer = c.pieces.find((p) => p.item.slot === "outerwear");
  if (layer && req.season)
    reasons.push({
      code: "outerwear_layer",
      text: `Adds your ${lc(layer.item.name)} as a layer for ${label(SEASONS, req.season)}`,
    });
  else if (layer && req.weather)
    reasons.push({
      code: "outerwear_layer",
      text: `Adds your ${lc(layer.item.name)} as a layer: it's ${req.weather.summary}`,
    });

  const fav = all.find((p) => p.item.isFavorite);
  if (fav) reasons.push({ code: "favorite", text: `Includes a favourite: ${lc(fav.item.name)}` });
  if (liked.has(combinationKey(c.core.map((p) => p.item.id))))
    reasons.push({ code: "liked_before", text: "You liked this combination before" });

  const explanation = reasons.length
    ? `${reasons
        .slice(0, 3)
        .map((r) => r.text)
        .join(". ")}.`
    : "Built from compatible pieces in your wardrobe. Tag colours, seasons and occasions for more tailored reasons.";
  return {
    key: combinationKey(c.pieces.map((p) => p.item.id)),
    slots: c.pieces.map((p) => ({ slot: p.item.slot!, itemId: p.item.id })),
    score: Math.round(c.score * 100) / 100,
    reasons,
    explanation,
  };
}
