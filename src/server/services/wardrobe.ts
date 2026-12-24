import "server-only";
import { z } from "zod";
import type { UserScope } from "@/server/supabase/types";
import type { Database } from "@/lib/database.types";
import { WARDROBE_PAGE_SIZE, type WardrobeItemInput, type WardrobeQuery } from "@/domain/schemas";
import { categoryFiltersForSlot, slotForItem, type OutfitSlot } from "@/domain/taxonomy";
import { deleteAsset, resolveImageUrls } from "./media";
import { logError, ServiceError } from "@/server/log";

type ItemRow = Database["public"]["Tables"]["wardrobe_items"]["Row"];

export type WardrobeItem = {
  id: string;
  name: string;
  category: string;
  subcategory: string | null;
  slot: OutfitSlot | null;
  colors: string[];
  pattern: string | null;
  material: string | null;
  brand: string | null;
  seasons: string[];
  occasions: string[];
  styleTags: string[];
  purchasePrice: number | null;
  currency: string | null;
  notes: string | null;
  isFavorite: boolean;
  status: "active" | "archived";
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  imageAssetId: string | null;
  image: { url: string | null; thumbUrl: string | null } | null;
};

export const ITEM_COLUMNS =
  "id, user_id, name, category, subcategory, primary_image_asset_id, colors, pattern, material, brand, seasons, occasions, style_tags, purchase_price, currency, notes, is_favorite, status, is_demo, created_at, updated_at" as const;

type SelectedRow = Omit<ItemRow, "search_text">;

const isUuid = (v: string) => z.uuid().safeParse(v).success;

export function toItem(row: SelectedRow, image: WardrobeItem["image"] = null): WardrobeItem {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    subcategory: row.subcategory,
    slot: slotForItem(row.category, row.subcategory),
    colors: row.colors,
    pattern: row.pattern,
    material: row.material,
    brand: row.brand,
    seasons: row.seasons,
    occasions: row.occasions,
    styleTags: row.style_tags,
    purchasePrice: row.purchase_price,
    currency: row.currency,
    notes: row.notes,
    isFavorite: row.is_favorite,
    status: row.status === "archived" ? "archived" : "active",
    isDemo: row.is_demo,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    imageAssetId: row.primary_image_asset_id,
    image,
  };
}

/** Attach signed image URLs to rows (one batched signing call). */
export async function withImages(
  scope: UserScope,
  rows: SelectedRow[],
  opts?: { includeMain?: boolean },
) {
  const urls = await resolveImageUrls(
    scope,
    rows.map((r) => r.primary_image_asset_id),
    opts,
  );
  return rows.map((r) =>
    toItem(r, r.primary_image_asset_id ? (urls.get(r.primary_image_asset_id) ?? null) : null),
  );
}

/** Escape LIKE wildcards so user text is matched literally. */
export function escapeLike(input: string): string {
  return input.replace(/[\\%_]/g, (m) => `\\${m}`);
}

export type WardrobePage = {
  items: WardrobeItem[];
  total: number;
  page: number;
  pageCount: number;
};

export async function listItems(scope: UserScope, query: WardrobeQuery): Promise<WardrobePage> {
  const { supabase, userId } = scope;
  const from = (query.page - 1) * WARDROBE_PAGE_SIZE;
  let q = supabase
    .from("wardrobe_items")
    .select(ITEM_COLUMNS, { count: "exact" })
    .eq("user_id", userId)
    .eq("status", query.status);

  if (query.q) q = q.ilike("search_text", `%${escapeLike(query.q.toLowerCase())}%`);
  if (query.category) q = q.eq("category", query.category);
  if (query.color) q = q.contains("colors", [query.color]);
  if (query.season) {
    q =
      query.season === "all_season"
        ? q.contains("seasons", ["all_season"])
        : q.overlaps("seasons", [query.season, "all_season"]);
  }
  if (query.occasion) q = q.contains("occasions", [query.occasion]);
  if (query.style) q = q.contains("style_tags", [query.style]);
  if (query.favorite) q = q.eq("is_favorite", true);

  if (query.sort === "name") q = q.order("name", { ascending: true }).order("id");
  else if (query.sort === "favorites")
    q = q.order("is_favorite", { ascending: false }).order("created_at", { ascending: false });
  else q = q.order("created_at", { ascending: false }).order("id");

  const { data, error, count } = await q.range(from, from + WARDROBE_PAGE_SIZE - 1);
  if (error) {
    // Out-of-range pages return 416 from PostgREST; treat as empty.
    if (error.code === "PGRST103")
      return { items: [], total: count ?? 0, page: query.page, pageCount: 0 };
    logError("wardrobe.list", error);
    throw error;
  }
  const total = count ?? 0;
  return {
    items: await withImages(scope, data),
    total,
    page: query.page,
    pageCount: Math.ceil(total / WARDROBE_PAGE_SIZE),
  };
}

export async function getItem(scope: UserScope, id: string): Promise<WardrobeItem | null> {
  if (!isUuid(id)) return null;
  const { data, error } = await scope.supabase
    .from("wardrobe_items")
    .select(ITEM_COLUMNS)
    .eq("id", id)
    .eq("user_id", scope.userId)
    .maybeSingle();
  if (error) {
    logError("wardrobe.get", error);
    throw error;
  }
  if (!data) return null;
  const [item] = await withImages(scope, [data], { includeMain: true });
  return item ?? null;
}

function toRow(input: WardrobeItemInput) {
  return {
    name: input.name,
    category: input.category,
    subcategory: input.subcategory,
    colors: input.colors,
    pattern: input.pattern,
    material: input.material,
    brand: input.brand,
    seasons: input.seasons,
    occasions: input.occasions,
    style_tags: input.style_tags,
    purchase_price: input.purchase_price,
    currency: input.purchase_price === null ? null : input.currency,
    notes: input.notes,
  };
}

/**
 * Create an item from an uploaded asset. Idempotent per asset: retrying after a
 * successful save returns the existing item instead of failing or duplicating.
 */
export async function createItem(
  scope: UserScope,
  assetId: string,
  input: WardrobeItemInput,
): Promise<{ id: string }> {
  const { supabase, userId } = scope;
  const { data: asset, error: assetErr } = await supabase
    .from("media_assets")
    .select("id, processing_status, deleted_at, asset_type")
    .eq("id", assetId)
    .eq("user_id", userId)
    .maybeSingle();
  if (assetErr) {
    logError("wardrobe.create.asset", assetErr);
    throw assetErr;
  }
  if (!asset || asset.deleted_at || asset.asset_type !== "wardrobe") {
    throw new ServiceError("validation", "That photo is no longer available. Upload it again.");
  }
  if (asset.processing_status !== "ready") {
    throw new ServiceError("validation", "That photo didn't finish uploading. Upload it again.");
  }

  const { data: existing } = await supabase
    .from("wardrobe_items")
    .select("id")
    .eq("user_id", userId)
    .eq("primary_image_asset_id", assetId)
    .maybeSingle();
  if (existing) return { id: existing.id };

  const { data, error } = await supabase
    .from("wardrobe_items")
    .insert({ ...toRow(input), user_id: userId, primary_image_asset_id: assetId })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") {
      const { data: again } = await supabase
        .from("wardrobe_items")
        .select("id")
        .eq("user_id", userId)
        .eq("primary_image_asset_id", assetId)
        .maybeSingle();
      if (again) return { id: again.id };
    }
    logError("wardrobe.create", error);
    throw error;
  }
  return { id: data.id };
}

async function updateOwned(
  scope: UserScope,
  id: string,
  patch: Database["public"]["Tables"]["wardrobe_items"]["Update"],
) {
  if (!isUuid(id)) throw new ServiceError("not_found", "That item couldn't be found.");
  const { data, error } = await scope.supabase
    .from("wardrobe_items")
    .update(patch)
    .eq("id", id)
    .eq("user_id", scope.userId)
    .select("id");
  if (error) {
    logError("wardrobe.update", error);
    throw error;
  }
  if (!data.length) throw new ServiceError("not_found", "That item couldn't be found.");
}

export const updateItem = (scope: UserScope, id: string, input: WardrobeItemInput) =>
  updateOwned(scope, id, toRow(input));
export const setItemFavorite = (scope: UserScope, id: string, isFavorite: boolean) =>
  updateOwned(scope, id, { is_favorite: isFavorite });
export const setItemStatus = (scope: UserScope, id: string, status: "active" | "archived") =>
  updateOwned(scope, id, { status });

/**
 * Delete an item and its stored image. Outfit slots that used it keep their row
 * with wardrobe_item_id = NULL (shown as "removed"). If image removal fails, the
 * asset stays soft-deleted for cleanupMedia() to retry.
 */
export async function deleteItem(scope: UserScope, id: string): Promise<{ imageRemoved: boolean }> {
  if (!isUuid(id)) throw new ServiceError("not_found", "That item couldn't be found.");
  const { data, error } = await scope.supabase
    .from("wardrobe_items")
    .delete()
    .eq("id", id)
    .eq("user_id", scope.userId)
    .select("id, primary_image_asset_id");
  if (error) {
    logError("wardrobe.delete", error);
    throw error;
  }
  const row = data[0];
  if (!row) throw new ServiceError("not_found", "That item couldn't be found.");
  if (!row.primary_image_asset_id) return { imageRemoved: true };
  const res = await deleteAsset(scope, row.primary_image_asset_id);
  return { imageRemoved: res.removed };
}

/** Active items eligible for a builder slot, paginated, optional name search. */
export async function listItemsForSlot(
  scope: UserScope,
  slot: OutfitSlot,
  { q, page = 1, pageSize = 24 }: { q?: string; page?: number; pageSize?: number } = {},
): Promise<{ items: WardrobeItem[]; hasMore: boolean }> {
  const filters = categoryFiltersForSlot(slot);
  const orParts = filters.map((f) => {
    if (f.subcategories)
      return `and(category.eq.${f.category},subcategory.in.(${f.subcategories.join(",")}))`;
    if (f.excludeSubcategories.length) {
      return `and(category.eq.${f.category},or(subcategory.is.null,subcategory.not.in.(${f.excludeSubcategories.join(",")})))`;
    }
    return `category.eq.${f.category}`;
  });
  const from = (page - 1) * pageSize;
  let query = scope.supabase
    .from("wardrobe_items")
    .select(ITEM_COLUMNS)
    .eq("user_id", scope.userId)
    .eq("status", "active")
    // Taxonomy ids only (no user input) are interpolated into this filter.
    .or(orParts.join(","));
  if (q) query = query.ilike("search_text", `%${escapeLike(q.toLowerCase())}%`);
  const { data, error } = await query
    .order("is_favorite", { ascending: false })
    .order("created_at", { ascending: false })
    .range(from, from + pageSize);
  if (error) {
    logError("wardrobe.listForSlot", error);
    throw error;
  }
  const hasMore = data.length > pageSize;
  return { items: await withImages(scope, data.slice(0, pageSize)), hasMore };
}

/** All active items (bounded) with minimal fields, for the recommender. */
export async function listActiveItemsForRecommendation(
  scope: UserScope,
  max = 500,
): Promise<SelectedRow[]> {
  const { data, error } = await scope.supabase
    .from("wardrobe_items")
    .select(ITEM_COLUMNS)
    .eq("user_id", scope.userId)
    .eq("status", "active")
    .order("created_at", { ascending: false })
    .limit(max);
  if (error) {
    logError("wardrobe.listForReco", error);
    throw error;
  }
  return data;
}

export async function getItemsByIds(
  scope: UserScope,
  ids: string[],
  opts?: { includeMain?: boolean },
) {
  const unique = [...new Set(ids)].filter(isUuid);
  if (!unique.length) return new Map<string, WardrobeItem>();
  const { data, error } = await scope.supabase
    .from("wardrobe_items")
    .select(ITEM_COLUMNS)
    .eq("user_id", scope.userId)
    .in("id", unique);
  if (error) {
    logError("wardrobe.byIds", error);
    throw error;
  }
  const items = await withImages(scope, data, opts);
  return new Map(items.map((i) => [i.id, i]));
}

export type WardrobeStats = {
  total: number;
  favorites: number;
  archived: number;
  bySlot: Record<OutfitSlot, number>;
};

export async function getWardrobeStats(scope: UserScope): Promise<WardrobeStats> {
  const { data, error } = await scope.supabase
    .from("wardrobe_items")
    .select("category, subcategory, is_favorite, status")
    .eq("user_id", scope.userId)
    .limit(5000);
  if (error) {
    logError("wardrobe.stats", error);
    throw error;
  }
  const bySlot: Record<OutfitSlot, number> = {
    top: 0,
    bottom: 0,
    one_piece: 0,
    outerwear: 0,
    footwear: 0,
    accessory: 0,
  };
  let favorites = 0;
  let archived = 0;
  let total = 0;
  for (const r of data) {
    if (r.status === "archived") {
      archived++;
      continue;
    }
    total++;
    if (r.is_favorite) favorites++;
    const slot = slotForItem(r.category, r.subcategory);
    if (slot) bySlot[slot]++;
  }
  return { total, favorites, archived, bySlot };
}
