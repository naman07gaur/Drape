import "server-only";
import { z } from "zod";
import type { UserScope } from "@/server/supabase/types";
import type { CalendarEntryInput } from "@/domain/schemas";
import type { CalendarStatus } from "@/domain/calendar";
import { getOutfitsByIds, type Outfit } from "./outfits";
import { logError, ServiceError } from "@/server/log";

const isUuid = (v: string) => z.uuid().safeParse(v).success;

export type CalendarEntry = {
  id: string;
  day: string;
  status: CalendarStatus;
  occasion: string | null;
  notes: string | null;
  isDemo: boolean;
  outfit: Outfit | null;
};

const ENTRY_COLUMNS = "id, outfit_id, entry_date, status, occasion, notes, is_demo" as const;

type EntryRow = {
  id: string;
  outfit_id: string;
  entry_date: string;
  status: string;
  occasion: string | null;
  notes: string | null;
  is_demo: boolean;
};

async function hydrate(scope: UserScope, rows: EntryRow[]): Promise<CalendarEntry[]> {
  const outfits = await getOutfitsByIds(
    scope,
    rows.map((r) => r.outfit_id),
  );
  return rows.map((r) => ({
    id: r.id,
    day: r.entry_date,
    status: r.status as CalendarStatus,
    occasion: r.occasion,
    notes: r.notes,
    isDemo: r.is_demo,
    outfit: outfits.get(r.outfit_id) ?? null,
  }));
}

/** Entries between two days (inclusive), oldest first. */
export async function listEntries(
  scope: UserScope,
  from: string,
  to: string,
): Promise<CalendarEntry[]> {
  const { data, error } = await scope.supabase
    .from("outfit_calendar_entries")
    .select(ENTRY_COLUMNS)
    .eq("user_id", scope.userId)
    .gte("entry_date", from)
    .lte("entry_date", to)
    .order("entry_date")
    .order("created_at")
    .limit(1000);
  if (error) {
    logError("calendar.list", error);
    throw error;
  }
  return hydrate(scope, data);
}

/** Planned entries in the past the user hasn't confirmed as worn or skipped. */
export async function listUnconfirmed(scope: UserScope, today: string, limit = 5) {
  const { data, error } = await scope.supabase
    .from("outfit_calendar_entries")
    .select(ENTRY_COLUMNS)
    .eq("user_id", scope.userId)
    .eq("status", "planned")
    .lt("entry_date", today)
    .order("entry_date", { ascending: false })
    .limit(limit);
  if (error) {
    logError("calendar.unconfirmed", error);
    throw error;
  }
  return hydrate(scope, data);
}

export async function listUpcoming(scope: UserScope, today: string, limit = 3) {
  const { data, error } = await scope.supabase
    .from("outfit_calendar_entries")
    .select(ENTRY_COLUMNS)
    .eq("user_id", scope.userId)
    .eq("status", "planned")
    .gte("entry_date", today)
    .order("entry_date")
    .limit(limit);
  if (error) {
    logError("calendar.upcoming", error);
    throw error;
  }
  return hydrate(scope, data);
}

export async function createEntry(
  scope: UserScope,
  input: CalendarEntryInput,
): Promise<{ id: string }> {
  // Ownership of the outfit is checked here and again by the composite foreign key.
  const { data: outfit, error: outfitError } = await scope.supabase
    .from("outfits")
    .select("id")
    .eq("id", input.outfit_id)
    .eq("user_id", scope.userId)
    .maybeSingle();
  if (outfitError) {
    logError("calendar.create.outfit", outfitError);
    throw outfitError;
  }
  if (!outfit) throw new ServiceError("not_found", "That outfit couldn't be found.");

  const { data, error } = await scope.supabase
    .from("outfit_calendar_entries")
    .insert({ user_id: scope.userId, ...input })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505")
      throw new ServiceError("conflict", "That outfit is already on the calendar for that day.");
    if (error.code === "23503")
      throw new ServiceError("not_found", "That outfit couldn't be found.");
    logError("calendar.create", error);
    throw error;
  }
  return data;
}

export async function setEntryStatus(
  scope: UserScope,
  id: string,
  status: CalendarStatus,
  /** For "worn": the latest day that may be marked worn (future days can't be). */
  latestWornDay?: string,
): Promise<void> {
  if (!isUuid(id)) throw new ServiceError("not_found", "That calendar entry couldn't be found.");
  let q = scope.supabase
    .from("outfit_calendar_entries")
    .update({ status })
    .eq("id", id)
    .eq("user_id", scope.userId);
  if (status === "worn" && latestWornDay) q = q.lte("entry_date", latestWornDay);
  const { data, error } = await q.select("id");
  if (error) {
    logError("calendar.status", error);
    throw error;
  }
  if (!data.length) throw new ServiceError("not_found", "That calendar entry couldn't be found.");
}

export async function deleteEntry(scope: UserScope, id: string): Promise<void> {
  if (!isUuid(id)) throw new ServiceError("not_found", "That calendar entry couldn't be found.");
  const { data, error } = await scope.supabase
    .from("outfit_calendar_entries")
    .delete()
    .eq("id", id)
    .eq("user_id", scope.userId)
    .select("id");
  if (error) {
    logError("calendar.delete", error);
    throw error;
  }
  if (!data.length) throw new ServiceError("not_found", "That calendar entry couldn't be found.");
}

export type OutfitHistory = {
  entries: { id: string; day: string; status: CalendarStatus }[];
  wornCount: number;
  lastWorn: string | null;
};

export async function getOutfitHistory(scope: UserScope, outfitId: string): Promise<OutfitHistory> {
  if (!isUuid(outfitId)) return { entries: [], wornCount: 0, lastWorn: null };
  const { data, error } = await scope.supabase
    .from("outfit_calendar_entries")
    .select("id, entry_date, status")
    .eq("user_id", scope.userId)
    .eq("outfit_id", outfitId)
    .order("entry_date", { ascending: false })
    .limit(200);
  if (error) {
    logError("calendar.outfitHistory", error);
    throw error;
  }
  const worn = data.filter((e) => e.status === "worn");
  return {
    entries: data.map((e) => ({
      id: e.id,
      day: e.entry_date,
      status: e.status as CalendarStatus,
    })),
    wornCount: worn.length,
    lastWorn: worn[0]?.entry_date ?? null,
  };
}

export type ItemWear = { count: number; lastWorn: string | null };

/**
 * Times each wardrobe item was worn, derived from "worn" calendar entries and
 * each outfit's current pieces. Only days the user confirmed count.
 */
export async function getItemWearStats(scope: UserScope): Promise<Map<string, ItemWear>> {
  const { data: entries, error } = await scope.supabase
    .from("outfit_calendar_entries")
    .select("outfit_id, entry_date")
    .eq("user_id", scope.userId)
    .eq("status", "worn")
    .order("entry_date", { ascending: false })
    .limit(5000);
  if (error) {
    logError("calendar.itemWear", error);
    throw error;
  }
  const stats = new Map<string, ItemWear>();
  if (!entries.length) return stats;
  const { data: links, error: linkError } = await scope.supabase
    .from("outfit_items")
    .select("outfit_id, wardrobe_item_id")
    .eq("user_id", scope.userId)
    .in("outfit_id", [...new Set(entries.map((e) => e.outfit_id))]);
  if (linkError) {
    logError("calendar.itemWear.links", linkError);
    throw linkError;
  }
  const itemsByOutfit = new Map<string, string[]>();
  for (const l of links) {
    if (!l.wardrobe_item_id) continue;
    const list = itemsByOutfit.get(l.outfit_id) ?? [];
    list.push(l.wardrobe_item_id);
    itemsByOutfit.set(l.outfit_id, list);
  }
  // Same item worn in two outfits on one day counts once.
  const seen = new Set<string>();
  for (const e of entries) {
    for (const itemId of itemsByOutfit.get(e.outfit_id) ?? []) {
      const dayKey = `${itemId}:${e.entry_date}`;
      if (seen.has(dayKey)) continue;
      seen.add(dayKey);
      const current = stats.get(itemId) ?? { count: 0, lastWorn: null };
      current.count += 1;
      if (!current.lastWorn || e.entry_date > current.lastWorn) current.lastWorn = e.entry_date;
      stats.set(itemId, current);
    }
  }
  return stats;
}
