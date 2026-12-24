import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/server/supabase/server";
import type { DbClient } from "@/server/supabase/types";

export type AuthContext = {
  supabase: DbClient;
  userId: string;
  email: string | null;
};

/**
 * Resolve the verified user for this request, or null.
 * `getUser()` validates the access token with the Auth server; it never trusts
 * a user id supplied by the browser.
 */
export const getAuth = cache(async (): Promise<AuthContext | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return { supabase, userId: data.user.id, email: data.user.email ?? null };
});

/** For pages and layouts: redirect to sign-in when the session is missing or expired. */
export async function requireUser(): Promise<AuthContext> {
  const auth = await getAuth();
  if (!auth) redirect("/login?reason=session");
  return auth;
}
