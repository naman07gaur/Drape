import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";

export type DbClient = SupabaseClient<Database>;

/** Minimal identity + client pair that every service receives. */
export type UserScope = { supabase: DbClient; userId: string };
