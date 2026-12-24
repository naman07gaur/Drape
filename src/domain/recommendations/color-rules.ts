import { getColor } from "../taxonomy";
import { RECOMMENDER_CONFIG } from "./config";

export type ColorVerdict =
  | { kind: "unknown" }
  | { kind: "neutral_palette"; colors: string[] }
  | { kind: "single_accent"; accent: string }
  | { kind: "tonal"; colors: string[] }
  | { kind: "curated_pair"; colors: [string, string] }
  | { kind: "clash"; colors: string[] };

/**
 * Judge a set of main colours (one per piece). Neutrals pair with anything;
 * one accent is easy; two accents need to share a family or be a curated pair.
 */
export function judgeColors(
  mainColors: (string | undefined)[],
  config = RECOMMENDER_CONFIG,
): ColorVerdict {
  const known = mainColors.filter((c): c is string => Boolean(c && getColor(c)));
  if (known.length < 2) return { kind: "unknown" };
  const statements = [...new Set(known.filter((c) => !getColor(c)!.neutral))];
  if (statements.length === 0) return { kind: "neutral_palette", colors: [...new Set(known)] };
  if (statements.length === 1) return { kind: "single_accent", accent: statements[0]! };
  if (statements.length === 2) {
    const [a, b] = statements as [string, string];
    const fa = getColor(a)!.family;
    if (fa !== "neutral" && fa === getColor(b)!.family) return { kind: "tonal", colors: [a, b] };
    if (config.curatedPairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) {
      return { kind: "curated_pair", colors: [a, b] };
    }
  }
  return { kind: "clash", colors: statements };
}

export function colorScore(verdict: ColorVerdict, config = RECOMMENDER_CONFIG): number {
  const w = config.weights;
  switch (verdict.kind) {
    case "unknown":
      return 0;
    case "neutral_palette":
      return w.colorNeutralPalette;
    case "single_accent":
      return w.colorSingleAccent;
    case "tonal":
      return w.colorTonal;
    case "curated_pair":
      return w.colorCuratedPair;
    case "clash":
      return w.colorClash * (verdict.colors.length - 1);
  }
}
