import "server-only";
import type { UserScope } from "@/server/supabase/types";
import { computeInsights, type Insights } from "@/domain/insights";
import { slotForItem } from "@/domain/taxonomy";
import { listActiveItemsForRecommendation, getWardrobeStats } from "./wardrobe";
import { getItemWearStats } from "./calendar";
import { getPreferences } from "./profile";
import { logError } from "@/server/log";

/** Insights for the signed-in user, calculated on request from their own data. */
export async function getInsights(scope: UserScope, today: string): Promise<Insights> {
  const [rows, stats, wear, prefs, outfitCount, links, wornDays] = await Promise.all([
    listActiveItemsForRecommendation(scope, 2000),
    getWardrobeStats(scope),
    getItemWearStats(scope),
    getPreferences(scope),
    scope.supabase
      .from("outfits")
      .select("id", { count: "exact", head: true })
      .eq("user_id", scope.userId)
      .then(({ count, error }) => {
        if (error) throw error;
        return count ?? 0;
      }),
    scope.supabase
      .from("outfit_items")
      .select("wardrobe_item_id")
      .eq("user_id", scope.userId)
      .not("wardrobe_item_id", "is", null)
      .limit(10000)
      .then(({ data, error }) => {
        if (error) throw error;
        return data;
      }),
    scope.supabase
      .from("outfit_calendar_entries")
      .select("entry_date")
      .eq("user_id", scope.userId)
      .eq("status", "worn")
      .limit(5000)
      .then(({ data, error }) => {
        if (error) throw error;
        return new Set(data.map((d) => d.entry_date)).size;
      }),
  ]).catch((error: unknown) => {
    logError("insights.load", error);
    throw error;
  });

  return computeInsights({
    items: rows.map((r) => ({
      id: r.id,
      name: r.name,
      slot: slotForItem(r.category, r.subcategory),
      colors: r.colors,
      seasons: r.seasons,
      occasions: r.occasions,
      purchasePrice: r.purchase_price,
      currency: r.currency,
      createdAt: r.created_at,
    })),
    archivedCount: stats.archived,
    outfitCount,
    itemsInOutfits: new Set(links.map((l) => l.wardrobe_item_id!)),
    wear,
    wornDays,
    commonOccasions: prefs.commonOccasions,
    today,
  });
}
