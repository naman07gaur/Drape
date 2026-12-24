import "server-only";
import type { UserScope } from "@/server/supabase/types";
import {
  recommendOutfits,
  type Guidance,
  type Reason,
  type RecoItem,
} from "@/domain/recommendations/engine";
import type { OutfitInput, RecommendationRequest } from "@/domain/schemas";
import { combinationKey } from "@/domain/outfits";
import { slotForItem, type OutfitSlot } from "@/domain/taxonomy";
import { getItemsByIds, listActiveItemsForRecommendation, type WardrobeItem } from "./wardrobe";
import { getPreferences } from "./profile";
import { saveOutfit } from "./outfits";
import { logError, ServiceError } from "@/server/log";
import { getWeatherState, type WeatherState } from "./weather";

export type SuggestionView = {
  key: string;
  score: number;
  explanation: string;
  reasons: Reason[];
  pieces: { slot: OutfitSlot; item: WardrobeItem }[];
};

export type SuggestionsResult = {
  suggestions: SuggestionView[];
  guidance: Guidance[];
  eligibleCount: number;
  /** Present when weather-aware suggestions were requested. */
  weather: WeatherState | null;
};

async function loadFeedback(scope: UserScope) {
  const { data, error } = await scope.supabase
    .from("recommendation_feedback")
    .select("item_ids, action")
    .eq("user_id", scope.userId)
    .order("updated_at", { ascending: false })
    .limit(500);
  if (error) {
    logError("reco.feedback.load", error);
    throw error;
  }
  return data.map((f) => ({
    itemIds: f.item_ids,
    action: f.action as "saved" | "liked" | "disliked" | "dismissed",
  }));
}

/** Rule-based suggestions from the authenticated user's own active items only. */
export async function getSuggestions(
  scope: UserScope,
  request: RecommendationRequest,
  limit?: number,
): Promise<SuggestionsResult> {
  const [rows, prefs, feedback] = await Promise.all([
    listActiveItemsForRecommendation(scope),
    getPreferences(scope),
    loadFeedback(scope),
  ]);
  const items: RecoItem[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    slot: slotForItem(r.category, r.subcategory),
    status: r.status === "archived" ? "archived" : "active",
    colors: r.colors,
    pattern: r.pattern,
    seasons: r.seasons,
    occasions: r.occasions,
    styleTags: r.style_tags,
    isFavorite: r.is_favorite,
  }));
  const { weather: wantsWeather, ...rest } = request;
  const weather = wantsWeather === "1" ? await getWeatherState(scope, prefs) : null;
  const engineRequest = {
    ...rest,
    weather: weather?.status === "ok" ? weather.advice : undefined,
  };
  const result = recommendOutfits(items, engineRequest, {
    preferredStyles: prefs.preferredStyles,
    preferredColors: prefs.preferredColors,
    feedback,
  });
  const suggestions = limit ? result.suggestions.slice(0, limit) : result.suggestions;
  const byId = await getItemsByIds(
    scope,
    suggestions.flatMap((s) => s.slots.map((x) => x.itemId)),
  );
  return {
    guidance: result.guidance,
    eligibleCount: result.eligibleCount,
    weather,
    suggestions: suggestions.map((s) => ({
      key: s.key,
      score: s.score,
      explanation: s.explanation,
      reasons: s.reasons,
      // Defensive: drop anything not resolvable for this user (should never happen).
      pieces: s.slots.flatMap((x) => {
        const item = byId.get(x.itemId);
        return item ? [{ slot: x.slot, item }] : [];
      }),
    })),
  };
}

async function assertOwnsAll(scope: UserScope, itemIds: string[]) {
  const owned = await getItemsByIds(scope, itemIds);
  if (owned.size !== new Set(itemIds).size) {
    throw new ServiceError(
      "validation",
      "That suggestion refers to items that aren't in your wardrobe any more.",
    );
  }
}

/** Idempotent per (user, combination): repeated clicks update the same row. */
export async function recordFeedback(
  scope: UserScope,
  itemIds: string[],
  action: "saved" | "liked" | "disliked" | "dismissed",
) {
  await assertOwnsAll(scope, itemIds);
  const { error } = await scope.supabase.from("recommendation_feedback").upsert(
    {
      user_id: scope.userId,
      recommendation_key: combinationKey(itemIds),
      item_ids: [...new Set(itemIds)].sort(),
      action,
    },
    { onConflict: "user_id,recommendation_key" },
  );
  if (error) {
    logError("reco.feedback.save", error);
    throw error;
  }
}

export async function saveSuggestion(
  scope: UserScope,
  slots: { slot: OutfitSlot; wardrobe_item_id: string }[],
  context: Pick<OutfitInput, "occasion" | "season" | "style">,
): Promise<{ id: string }> {
  const ids = slots.map((s) => s.wardrobe_item_id);
  const outfit = await saveOutfit(
    scope,
    {
      name: null,
      notes: null,
      occasion: context.occasion,
      season: context.season,
      style: context.style,
      items: slots,
    },
    { source: "suggestion", recommendationKey: combinationKey(ids) },
  );
  await recordFeedback(scope, ids, "saved");
  return outfit;
}
