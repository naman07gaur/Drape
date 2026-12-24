/**
 * Recommender weights and rules (spec §8.6). These are conservative styling
 * guidelines, not objective truths; tune them here. Documented in docs/recommendations.md.
 */
export const RECOMMENDER_CONFIG = {
  maxResults: 6,
  /** Highest-scoring items per slot considered when building combinations. */
  poolPerSlot: 25,
  /** No single item appears in more than this many suggestions per response. */
  maxItemAppearances: 2,
  /** Max random perturbation applied on "regenerate" (seed > 0). Only reorders near-ties. */
  jitter: 1.25,
  weights: {
    occasionMatch: 3,
    occasionMismatch: -2,
    seasonMatch: 2,
    seasonMismatch: -4,
    requestedStyleMatch: 2.5,
    preferredStyleMatch: 1,
    preferredColor: 0.75,
    favorite: 0.5,
    colorNeutralPalette: 1.5,
    colorSingleAccent: 1.5,
    colorTonal: 1,
    colorCuratedPair: 1,
    colorClash: -2,
    patternClash: -1.5,
    likedBefore: 3,
    outerwearLayer: 1,
  },
  /** Statement-colour pairs commonly worn together. Kept deliberately short. */
  curatedPairs: [
    ["blue", "light_blue"],
    ["burgundy", "pink"],
    ["olive", "mustard"],
    ["olive", "burgundy"],
    ["green", "pink"],
    ["teal", "orange"],
    ["light_blue", "pink"],
    ["blue", "mustard"],
  ] as [string, string][],
} as const;

export type RecommenderConfig = typeof RECOMMENDER_CONFIG;
