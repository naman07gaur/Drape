import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getPublicEnv } from "@/lib/env";
import { getServerEnv } from "@/server/env";
import type { Database } from "@/lib/database.types";

/**
 * Privileged client that BYPASSES row-level security.
 * Only for: account deletion, media cleanup, and seeding. Never pass its results
 * to the browser without scoping them to the verified user first.
 */
export function createSupabaseAdminClient() {
  return createClient<Database>(
    getPublicEnv().NEXT_PUBLIC_SUPABASE_URL,
    getServerEnv().SUPABASE_SECRET_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
