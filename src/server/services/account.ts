import "server-only";
import type { DbClient, UserScope } from "@/server/supabase/types";
import { WARDROBE_BUCKET } from "./media";
import { logError, ServiceError } from "@/server/log";

/** Everything DRAPE stores about the user, as JSON. Image files are listed by id, not embedded. */
export async function exportUserData({ supabase, userId }: UserScope) {
  const q = <T>(p: PromiseLike<{ data: T | null; error: unknown }>) =>
    Promise.resolve(p).then((r) => {
      if (r.error) throw r.error;
      return r.data;
    });
  const [profile, preferences, items, media, outfits, outfitItems, feedback, calendar, avatar] =
    await Promise.all([
      q(
        supabase
          .from("profiles")
          .select(
            "display_name, country_code, city, onboarding_completed_at, created_at, updated_at",
          )
          .eq("id", userId)
          .maybeSingle(),
      ),
      q(
        supabase
          .from("user_preferences")
          .select(
            "preferred_styles, preferred_colors, common_occasions, temperature_preference, weather_location_name, weather_latitude, weather_longitude, weather_timezone, ai_consent_version, ai_consented_at, updated_at",
          )
          .eq("user_id", userId)
          .maybeSingle(),
      ),
      q(
        supabase
          .from("wardrobe_items")
          .select(
            "id, name, category, subcategory, colors, pattern, material, brand, seasons, occasions, style_tags, purchase_price, currency, notes, is_favorite, status, is_demo, primary_image_asset_id, created_at, updated_at",
          )
          .eq("user_id", userId)
          .order("created_at"),
      ),
      q(
        supabase
          .from("media_assets")
          .select("id, asset_type, mime_type, size_bytes, width, height, created_at")
          .eq("user_id", userId)
          .is("deleted_at", null),
      ),
      q(
        supabase
          .from("outfits")
          .select(
            "id, name, occasion, style, season, notes, is_favorite, status, source, is_demo, created_at, updated_at",
          )
          .eq("user_id", userId)
          .order("created_at"),
      ),
      q(
        supabase
          .from("outfit_items")
          .select("outfit_id, wardrobe_item_id, slot, position")
          .eq("user_id", userId),
      ),
      q(
        supabase
          .from("recommendation_feedback")
          .select("item_ids, action, created_at, updated_at")
          .eq("user_id", userId),
      ),
      q(
        supabase
          .from("outfit_calendar_entries")
          .select("outfit_id, entry_date, status, occasion, notes, is_demo, created_at, updated_at")
          .eq("user_id", userId)
          .order("entry_date"),
      ),
      q(
        supabase
          .from("avatar_profiles")
          .select(
            "consent_version, consented_at, measurement_unit, height, chest, waist, hips, inseam, reference_asset_id, created_at, updated_at",
          )
          .eq("user_id", userId)
          .maybeSingle(),
      ),
    ]);
  return {
    format: "drape-export",
    version: 2,
    exported_at: new Date().toISOString(),
    note: "Photos are not embedded. Download them individually from the app before deleting your account if you want copies.",
    profile,
    preferences,
    wardrobe_items: items,
    media_assets: media,
    outfits: (outfits ?? []).map((o) => ({
      ...o,
      items: (outfitItems ?? [])
        .filter((i) => i.outfit_id === o.id)
        .map((i) => ({ wardrobe_item_id: i.wardrobe_item_id, slot: i.slot, position: i.position })),
    })),
    recommendation_feedback: feedback,
    outfit_calendar: calendar,
    avatar_profile: avatar,
  };
}

async function removeUserFolder(admin: DbClient, userId: string) {
  const bucket = admin.storage.from(WARDROBE_BUCKET);
  for (let round = 0; round < 50; round++) {
    const { data, error } = await bucket.list(userId, { limit: 1000 });
    if (error) throw error;
    if (!data.length) return;
    for (let i = 0; i < data.length; i += 100) {
      const { error: rmError } = await bucket.remove(
        data.slice(i, i + 100).map((o) => `${userId}/${o.name}`),
      );
      if (rmError) throw rmError;
    }
  }
  throw new Error("Too many storage objects to delete in one request");
}

/**
 * Permanently delete the account. Storage is cleared first: if that fails the
 * account is kept so the user can retry (no orphaned private photos). Deleting
 * the auth user cascades to every user-owned row.
 */
export async function deleteAccount(admin: DbClient, userId: string): Promise<void> {
  try {
    await removeUserFolder(admin, userId);
  } catch (error) {
    logError("account.delete.storage", error);
    throw new ServiceError(
      "storage",
      "We couldn't delete your photos just now, so your account was kept. Please try again.",
    );
  }
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) {
    logError("account.delete.user", error);
    throw new ServiceError(
      "storage",
      "Your photos were deleted but we couldn't finish deleting your account. Please try again.",
    );
  }
}
