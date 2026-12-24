import "server-only";
import { z } from "zod";
import type { UserScope } from "@/server/supabase/types";
import type { OutfitInput } from "@/domain/schemas";
import { OUTFIT_PAGE_SIZE } from "@/domain/schemas";
import {
  SLOT_ORDER,
  defaultOutfitName,
  validateComposition,
  type CompositionEntry,
} from "@/domain/outfits";
import type { OutfitSlot } from "@/domain/taxonomy";
import { getItemsByIds, type WardrobeItem } from "./wardrobe";
import { logError, ServiceError } from "@/server/log";

const isUuid = (v: string) => z.uuid().safeParse(v).success;

export type OutfitPiece = { id: string; slot: OutfitSlot; item: WardrobeItem | null };

export type Outfit = {
  id: string;
  name: string;
  occasion: string | null;
  style: string | null;
  season: string | null;
  notes: string | null;
  isFavorite: boolean;
  source: "manual" | "suggestion";
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
  pieces: OutfitPiece[];
  /** Slots whose wardrobe item was deleted after the outfit was saved. */
  removedCount: number;
};

const OUTFIT_COLUMNS =
  "id, name, occasion, style, season, notes, is_favorite, source, is_demo, created_at, updated_at" as const;

async function hydrate(
  scope: UserScope,
  rows: {
    id: string;
    name: string;
    occasion: string | null;
    style: string | null;
    season: string | null;
    notes: string | null;
    is_favorite: boolean;
    source: string;
    is_demo: boolean;
    created_at: string;
    updated_at: string;
  }[],
  opts?: { includeMain?: boolean },
): Promise<Outfit[]> {
  if (!rows.length) return [];
  const { data: links, error } = await scope.supabase
    .from("outfit_items")
    .select("id, outfit_id, wardrobe_item_id, slot, position")
    .eq("user_id", scope.userId)
    .in(
      "outfit_id",
      rows.map((r) => r.id),
    )
    .order("position");
  if (error) {
    logError("outfits.items", error);
    throw error;
  }
  const items = await getItemsByIds(
    scope,
    links.map((l) => l.wardrobe_item_id).filter((x): x is string => Boolean(x)),
    opts,
  );
  return rows.map((r) => {
    const pieces = links
      .filter((l) => l.outfit_id === r.id)
      .map((l) => ({
        id: l.id,
        slot: l.slot as OutfitSlot,
        item: l.wardrobe_item_id ? (items.get(l.wardrobe_item_id) ?? null) : null,
      }))
      .sort((a, b) => SLOT_ORDER.indexOf(a.slot) - SLOT_ORDER.indexOf(b.slot));
    return {
      id: r.id,
      name: r.name,
      occasion: r.occasion,
      style: r.style,
      season: r.season,
      notes: r.notes,
      isFavorite: r.is_favorite,
      source: r.source === "suggestion" ? "suggestion" : "manual",
      isDemo: r.is_demo,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      pieces,
      removedCount: pieces.filter((p) => !p.item).length,
    };
  });
}

export async function listOutfits(
  scope: UserScope,
  { page = 1, favoritesOnly = false, pageSize = OUTFIT_PAGE_SIZE } = {},
) {
  const from = (page - 1) * pageSize;
  let q = scope.supabase
    .from("outfits")
    .select(OUTFIT_COLUMNS, { count: "exact" })
    .eq("user_id", scope.userId);
  if (favoritesOnly) q = q.eq("is_favorite", true);
  const { data, error, count } = await q
    .order("created_at", { ascending: false })
    .order("id")
    .range(from, from + pageSize - 1);
  if (error) {
    if (error.code === "PGRST103") return { outfits: [], total: count ?? 0, page, pageCount: 0 };
    logError("outfits.list", error);
    throw error;
  }
  const total = count ?? 0;
  return {
    outfits: await hydrate(scope, data),
    total,
    page,
    pageCount: Math.ceil(total / pageSize),
  };
}

export async function getOutfit(scope: UserScope, id: string): Promise<Outfit | null> {
  if (!isUuid(id)) return null;
  const { data, error } = await scope.supabase
    .from("outfits")
    .select(OUTFIT_COLUMNS)
    .eq("id", id)
    .eq("user_id", scope.userId)
    .maybeSingle();
  if (error) {
    logError("outfits.get", error);
    throw error;
  }
  if (!data) return null;
  const [outfit] = await hydrate(scope, [data], { includeMain: true });
  return outfit ?? null;
}

type SaveOptions = {
  outfitId?: string;
  source?: "manual" | "suggestion";
  recommendationKey?: string | null;
};

/**
 * Create or update an outfit. Every referenced item is re-read under the user's
 * session (ownership), validated against the taxonomy slots, and then written
 * atomically by the save_outfit() database function.
 */
export async function saveOutfit(
  scope: UserScope,
  input: OutfitInput,
  opts: SaveOptions = {},
): Promise<{ id: string }> {
  const entries: CompositionEntry[] = input.items;
  const owned = await getItemsByIds(
    scope,
    entries.map((e) => e.wardrobe_item_id),
  );

  let allowArchived = new Set<string>();
  if (opts.outfitId) {
    const existing = await getOutfit(scope, opts.outfitId);
    if (!existing) throw new ServiceError("not_found", "That outfit couldn't be found.");
    allowArchived = new Set(existing.pieces.flatMap((p) => (p.item ? [p.item.id] : [])));
  }

  const result = validateComposition(entries, owned, allowArchived);
  if (!result.ok)
    throw new ServiceError("validation", result.errors.join(" "), { items: result.errors });

  const name =
    input.name ??
    defaultOutfitName(result.entries.map((e) => owned.get(e.wardrobe_item_id)?.name ?? ""));

  const { data, error } = await scope.supabase.rpc("save_outfit", {
    p_outfit_id: opts.outfitId ?? (null as unknown as string),
    p_name: name,
    p_occasion: input.occasion as string,
    p_style: input.style as string,
    p_season: input.season as string,
    p_notes: input.notes as string,
    p_items: result.entries,
    p_source: opts.source ?? "manual",
    p_recommendation_key: (opts.recommendationKey ?? null) as string,
  });
  if (error) {
    if (error.code === "23505" && opts.recommendationKey) {
      // Same suggestion saved before (e.g. double-click/retry): return it.
      const { data: existing } = await scope.supabase
        .from("outfits")
        .select("id")
        .eq("user_id", scope.userId)
        .eq("recommendation_key", opts.recommendationKey)
        .maybeSingle();
      if (existing) return { id: existing.id };
    }
    if (error.code === "P0002")
      throw new ServiceError("not_found", "That outfit couldn't be found.");
    if (error.code === "23503")
      throw new ServiceError(
        "validation",
        "One of the selected items isn't in your wardrobe any more.",
      );
    logError("outfits.save", error);
    throw error;
  }
  return { id: data };
}

export async function deleteOutfit(scope: UserScope, id: string): Promise<void> {
  if (!isUuid(id)) throw new ServiceError("not_found", "That outfit couldn't be found.");
  const { data, error } = await scope.supabase
    .from("outfits")
    .delete()
    .eq("id", id)
    .eq("user_id", scope.userId)
    .select("id");
  if (error) {
    logError("outfits.delete", error);
    throw error;
  }
  if (!data.length) throw new ServiceError("not_found", "That outfit couldn't be found.");
}

export async function setOutfitFavorite(
  scope: UserScope,
  id: string,
  isFavorite: boolean,
): Promise<void> {
  if (!isUuid(id)) throw new ServiceError("not_found", "That outfit couldn't be found.");
  const { data, error } = await scope.supabase
    .from("outfits")
    .update({ is_favorite: isFavorite })
    .eq("id", id)
    .eq("user_id", scope.userId)
    .select("id");
  if (error) {
    logError("outfits.favorite", error);
    throw error;
  }
  if (!data.length) throw new ServiceError("not_found", "That outfit couldn't be found.");
}

export async function outfitsUsingItem(
  scope: UserScope,
  itemId: string,
): Promise<{ id: string; name: string }[]> {
  if (!isUuid(itemId)) return [];
  const { data, error } = await scope.supabase
    .from("outfit_items")
    .select("outfit_id")
    .eq("user_id", scope.userId)
    .eq("wardrobe_item_id", itemId);
  if (error) {
    logError("outfits.usingItem", error);
    throw error;
  }
  if (!data.length) return [];
  const { data: outfits, error: e2 } = await scope.supabase
    .from("outfits")
    .select("id, name")
    .eq("user_id", scope.userId)
    .in("id", [...new Set(data.map((d) => d.outfit_id))])
    .order("created_at", { ascending: false });
  if (e2) {
    logError("outfits.usingItem.names", e2);
    throw e2;
  }
  return outfits;
}

/** Outfits (with pieces) by id, for the current user only. Unknown ids are skipped. */
export async function getOutfitsByIds(
  scope: UserScope,
  ids: string[],
): Promise<Map<string, Outfit>> {
  const unique = [...new Set(ids)].filter(isUuid);
  if (!unique.length) return new Map();
  const { data, error } = await scope.supabase
    .from("outfits")
    .select(OUTFIT_COLUMNS)
    .eq("user_id", scope.userId)
    .in("id", unique);
  if (error) {
    logError("outfits.byIds", error);
    throw error;
  }
  return new Map((await hydrate(scope, data)).map((o) => [o.id, o]));
}

/** Lightweight list for pickers (e.g. "add an outfit to this day"). */
export async function listOutfitOptions(
  scope: UserScope,
): Promise<{ id: string; name: string; isDemo: boolean }[]> {
  const { data, error } = await scope.supabase
    .from("outfits")
    .select("id, name, is_demo")
    .eq("user_id", scope.userId)
    .order("updated_at", { ascending: false })
    .limit(500);
  if (error) {
    logError("outfits.options", error);
    throw error;
  }
  return data.map((o) => ({ id: o.id, name: o.name, isDemo: o.is_demo }));
}
