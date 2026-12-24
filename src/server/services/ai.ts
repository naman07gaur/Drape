import "server-only";
import type { UserScope } from "@/server/supabase/types";
import {
  AI_CONSENT_VERSION,
  sanitizeItemSuggestion,
  vetStylistOutfit,
  type ItemSuggestion,
  type VettedOutfit,
} from "@/domain/ai";
import { slotForItem } from "@/domain/taxonomy";
import { getClassifier, getStylist } from "@/server/providers";
import { ProviderError } from "@/server/providers/types";
import { rateLimit } from "@/server/rate-limit";
import { WARDROBE_BUCKET, getAssetPaths } from "./media";
import { getItemsByIds, listActiveItemsForRecommendation, type WardrobeItem } from "./wardrobe";
import { getPreferences } from "./profile";
import { getWeatherState } from "./weather";
import { logError, ServiceError } from "@/server/log";

export async function grantAiConsent({ supabase, userId }: UserScope) {
  const { error } = await supabase
    .from("user_preferences")
    .update({ ai_consent_version: AI_CONSENT_VERSION, ai_consented_at: new Date().toISOString() })
    .eq("user_id", userId);
  if (error) {
    logError("ai.consent.grant", error);
    throw error;
  }
}

export async function withdrawAiConsent({ supabase, userId }: UserScope) {
  const { error } = await supabase
    .from("user_preferences")
    .update({ ai_consent_version: null, ai_consented_at: null })
    .eq("user_id", userId);
  if (error) {
    logError("ai.consent.withdraw", error);
    throw error;
  }
}

/** Consent counts only for the current notice version. */
async function assertConsent(scope: UserScope) {
  const prefs = await getPreferences(scope);
  if (prefs.aiConsent?.version !== AI_CONSENT_VERSION)
    throw new ServiceError(
      "validation",
      "Turn on AI assistance first. It needs your permission to send data to the AI provider.",
    );
  return prefs;
}

function providerFailure(error: unknown): never {
  if (error instanceof ProviderError)
    throw new ServiceError(error.code === "busy" ? "rate_limited" : "storage", error.message);
  throw error;
}

/**
 * Suggest item details from one of the user's own uploaded photos. The photo
 * (the 600px thumbnail, metadata already stripped) is sent to the AI provider
 * only after consent. The suggestion is never saved: the user reviews it.
 */
export async function suggestItemDetails(
  scope: UserScope,
  assetId: string,
): Promise<{ suggestion: ItemSuggestion | null; providerName: string }> {
  const classifier = getClassifier();
  if (!classifier) throw new ServiceError("validation", "AI tagging isn't set up on this server.");
  await assertConsent(scope);
  if (!rateLimit(`ai-classify:${scope.userId}`, 30, 10 * 60_000).ok)
    throw new ServiceError(
      "rate_limited",
      "You've asked for a lot of suggestions. Try again in a few minutes.",
    );

  const paths = (await getAssetPaths(scope, [assetId])).get(assetId);
  if (!paths) throw new ServiceError("not_found", "That photo couldn't be found.");
  // Read with the user's own session: storage RLS limits it to their folder.
  const { data: blob, error } = await scope.supabase.storage
    .from(WARDROBE_BUCKET)
    .download(paths.thumb_path ?? paths.storage_path);
  if (error || !blob) {
    logError("ai.classify.download", error ?? new Error("empty"));
    throw new ServiceError("storage", "We couldn't read that photo. Please try again.");
  }
  const base64 = Buffer.from(await blob.arrayBuffer()).toString("base64");

  let raw;
  try {
    raw = await classifier.classifyWardrobeImage(
      { mediaType: "image/webp", base64 },
      AbortSignal.timeout(70_000),
    );
  } catch (e) {
    providerFailure(e);
  }
  return {
    suggestion: raw.isClothing ? sanitizeItemSuggestion(raw) : null,
    providerName: classifier.providerName,
  };
}

export type StylistOutfit = VettedOutfit & { pieces: { slot: string; item: WardrobeItem }[] };

export type StylistAnswer = {
  reply: string;
  outfits: StylistOutfit[];
  /** Outfits the AI proposed that failed validation and were not shown. */
  discarded: number;
  providerName: string;
  usedWeather: string | null;
};

/**
 * Ask the AI stylist. Only a text inventory of the user's active items (names,
 * roles and tags; no photos) and their style preferences are sent. Every outfit
 * returned is checked against the user's real items before it's shown.
 */
export async function askStylist(
  scope: UserScope,
  message: string,
  { useWeather = false }: { useWeather?: boolean } = {},
): Promise<StylistAnswer> {
  const stylist = getStylist();
  if (!stylist) throw new ServiceError("validation", "The AI stylist isn't set up on this server.");
  const prefs = await assertConsent(scope);
  if (!rateLimit(`ai-stylist:${scope.userId}`, 20, 10 * 60_000).ok)
    throw new ServiceError(
      "rate_limited",
      "You've asked the stylist a lot recently. Try again in a few minutes.",
    );

  const rows = (await listActiveItemsForRecommendation(scope, 300)).filter((r) =>
    slotForItem(r.category, r.subcategory),
  );
  if (rows.length === 0)
    throw new ServiceError("validation", "Add a few pieces to your wardrobe first.");

  const refToItem = new Map(
    rows.map((r, i) => [
      `i${i + 1}`,
      { id: r.id, slot: slotForItem(r.category, r.subcategory), status: "active" as const },
    ]),
  );
  const weather = useWeather ? await getWeatherState(scope, prefs) : null;
  const weatherText = weather?.status === "ok" ? weather.advice.summary : undefined;

  let result;
  try {
    result = await stylist.generateStylingSuggestions(
      {
        message,
        items: rows.map((r, i) => ({
          ref: `i${i + 1}`,
          slot: slotForItem(r.category, r.subcategory)!,
          name: r.name,
          colors: r.colors,
          pattern: r.pattern,
          seasons: r.seasons,
          occasions: r.occasions,
          styleTags: r.style_tags,
          isFavorite: r.is_favorite,
        })),
        preferredStyles: prefs.preferredStyles,
        preferredColors: prefs.preferredColors,
        weather: weatherText,
      },
      AbortSignal.timeout(130_000),
    );
  } catch (e) {
    providerFailure(e);
  }

  const vetted = result.outfits
    .slice(0, 5)
    .map((o) => vetStylistOutfit(o, refToItem))
    .filter((o): o is VettedOutfit => o !== null)
    .slice(0, 3);
  const items = await getItemsByIds(
    scope,
    vetted.flatMap((o) => o.entries.map((e) => e.wardrobe_item_id)),
  );
  return {
    reply: result.reply
      .replace(/[\u0000-\u0008\u000b-\u001f]/g, "")
      .trim()
      .slice(0, 1200),
    outfits: vetted.map((o) => ({
      ...o,
      pieces: o.entries.flatMap((e) => {
        const item = items.get(e.wardrobe_item_id);
        return item ? [{ slot: e.slot, item }] : [];
      }),
    })),
    discarded: Math.min(result.outfits.length, 5) - vetted.length,
    providerName: stylist.providerName,
    usedWeather: weatherText ?? null,
  };
}
