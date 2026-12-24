import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { UserScope } from "@/server/supabase/types";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const secret = process.env.SUPABASE_SECRET_KEY!;

export const hasSupabase = Boolean(url && publishable && secret);

export function adminClient() {
  return createClient<Database>(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function anonClient() {
  return createClient<Database>(url, publishable, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type TestUser = UserScope & { email: string; password: string };

/** Create a confirmed user and return a client signed in as them (RLS applies). */
export async function createTestUser(label: string): Promise<TestUser> {
  const email = `test-${label}-${crypto.randomUUID().slice(0, 8)}@drape.test`;
  const password = `pw-${crypto.randomUUID()}`;
  const admin = adminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) throw error ?? new Error("createUser failed");
  const supabase = anonClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { supabase, userId: data.user.id, email, password };
}

export async function deleteTestUser(user: TestUser | undefined) {
  if (!user) return;
  const admin = adminClient();
  const { data } = await admin.storage.from("wardrobe").list(user.userId, { limit: 1000 });
  if (data?.length)
    await admin.storage.from("wardrobe").remove(data.map((o) => `${user.userId}/${o.name}`));
  await admin.auth.admin.deleteUser(user.userId);
}
