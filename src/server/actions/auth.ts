"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/server/supabase/server";
import { getPublicEnv } from "@/lib/env";
import {
  emailSchema,
  fieldErrors,
  passwordSchema,
  safeNextPath,
  signInSchema,
  signUpSchema,
} from "@/domain/schemas";
import { fail, ok, type ActionResult } from "@/lib/result";
import { logError } from "@/server/log";

export async function signInAction(
  _prev: ActionResult<null> | null,
  form: FormData,
): Promise<ActionResult<null>> {
  const parsed = signInSchema.safeParse({
    email: form.get("email"),
    password: form.get("password"),
  });
  if (!parsed.success)
    return fail("validation", "Check the highlighted fields.", fieldErrors(parsed.error));

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    // Same message for unknown email and wrong password (no account enumeration).
    return fail("unauthenticated", "That email and password don't match an account.");
  }
  redirect(safeNextPath(form.get("next")));
}

export async function signUpAction(
  _prev: ActionResult<{ needsConfirmation: boolean }> | null,
  form: FormData,
): Promise<ActionResult<{ needsConfirmation: boolean }>> {
  const parsed = signUpSchema.safeParse({
    email: form.get("email"),
    password: form.get("password"),
  });
  if (!parsed.success)
    return fail("validation", "Check the highlighted fields.", fieldErrors(parsed.error));

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: {
      emailRedirectTo: `${getPublicEnv().NEXT_PUBLIC_SITE_URL}/auth/callback?next=/app/welcome`,
    },
  });
  if (error) {
    if (error.code === "weak_password") {
      return fail("validation", "Choose a stronger password.", { password: [error.message] });
    }
    if (error.code === "user_already_exists" || error.code === "email_exists") {
      return fail(
        "conflict",
        "We couldn't create an account with that email. If it's yours, sign in instead.",
      );
    }
    logError("auth.signUp", error);
    return fail("internal", "We couldn't create your account just now. Please try again.");
  }
  if (!data.session) return ok({ needsConfirmation: true });
  redirect("/app/welcome");
}

export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();
  if (error) logError("auth.signOut", error);
  redirect("/login?reason=signed_out");
}

export async function requestPasswordResetAction(
  _prev: ActionResult<null> | null,
  form: FormData,
): Promise<ActionResult<null>> {
  const parsed = z.object({ email: emailSchema }).safeParse({ email: form.get("email") });
  if (!parsed.success)
    return fail("validation", "Enter a valid email address.", fieldErrors(parsed.error));

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${getPublicEnv().NEXT_PUBLIC_SITE_URL}/auth/callback?next=/reset-password`,
  });
  if (error && error.status === 429) {
    return fail("rate_limited", "Too many reset requests. Wait a minute and try again.");
  }
  if (error) logError("auth.resetPassword", error);
  // Always report success so the form can't be used to discover accounts.
  return ok(null);
}

export async function updatePasswordAction(
  _prev: ActionResult<null> | null,
  form: FormData,
): Promise<ActionResult<null>> {
  const parsed = z
    .object({ password: passwordSchema, confirm: z.string() })
    .refine((v) => v.password === v.confirm, {
      path: ["confirm"],
      message: "Passwords don't match.",
    })
    .safeParse({ password: form.get("password"), confirm: form.get("confirm") });
  if (!parsed.success)
    return fail("validation", "Check the highlighted fields.", fieldErrors(parsed.error));

  const supabase = await createSupabaseServerClient();
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    return fail("unauthenticated", "Your reset link has expired. Request a new one.");
  }
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") {
      return fail("validation", "Choose a password you haven't used here before.", {
        password: [error.message],
      });
    }
    logError("auth.updatePassword", error);
    return fail("internal", "We couldn't update your password. Please try again.");
  }
  redirect("/app?notice=password_updated");
}
