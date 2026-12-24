import "server-only";
import { z } from "zod";

/** Server-only secrets. Importing this module from a client component fails the build. */
const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(20),
});

let cached: z.infer<typeof serverSchema> | undefined;

export function getServerEnv() {
  if (cached) return cached;
  const parsed = serverSchema.safeParse({ SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY });
  if (!parsed.success) {
    throw new Error("SUPABASE_SECRET_KEY is not configured. See .env.example.");
  }
  cached = parsed.data;
  return cached;
}
