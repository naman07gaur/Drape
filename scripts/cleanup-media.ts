/**
 * Retry-safe media cleanup across all users: removes soft-deleted assets whose
 * storage delete previously failed, and uploads never attached to an item within 24h.
 * Run on a schedule in production: `npm run cleanup:media`.
 */
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { cleanupMedia } from "@/server/services/media";

config({ path: ".env.local", quiet: true });

async function main() {
  const admin = createClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    {
      auth: { persistSession: false },
    },
  );
  let total = 0;
  for (let i = 0; i < 50; i++) {
    const res = await cleanupMedia(admin, { limit: 200 });
    total += res.purged;
    if (res.failed) {
      console.error(
        `Cleanup: ${res.failed} assets could not be removed; they will be retried next run.`,
      );
      break;
    }
    if (res.purged === 0) break;
  }
  console.log(`Cleanup complete: ${total} orphaned assets removed.`);
}

main().catch((e) => {
  console.error("Cleanup failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});
