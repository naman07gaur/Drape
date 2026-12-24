"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { fieldErrors, formDataToObject, preferencesSchema, profileSchema } from "@/domain/schemas";
import { fail, type ActionResult } from "@/lib/result";
import { runAuthed } from "./run";
import { completeOnboarding, updatePreferences, updateProfile } from "@/server/services/profile";

const PREF_ARRAYS = ["preferred_styles", "preferred_colors", "common_occasions"] as const;

export async function saveOnboardingAction(
  _prev: ActionResult<null> | null,
  form: FormData,
): Promise<ActionResult<null>> {
  const raw = formDataToObject(form, PREF_ARRAYS);
  const profile = profileSchema.safeParse(raw);
  const prefs = preferencesSchema.safeParse(raw);
  if (!profile.success || !prefs.success) {
    return fail("validation", "Check the highlighted fields.", {
      ...(profile.success ? {} : fieldErrors(profile.error)),
      ...(prefs.success ? {} : fieldErrors(prefs.error)),
    });
  }
  const result = await runAuthed("onboarding.save", async (auth) => {
    await updateProfile(auth, profile.data);
    await updatePreferences(auth, prefs.data);
    await completeOnboarding(auth);
    return null;
  });
  if (!result.ok) return result;
  redirect("/app/wardrobe?welcome=1");
}

export async function skipOnboardingAction(): Promise<void> {
  const result = await runAuthed("onboarding.skip", completeOnboarding);
  if (!result.ok && result.error.code === "unauthenticated") redirect("/login?reason=session");
  redirect("/app/wardrobe?welcome=1");
}

export async function updateProfileAction(
  _prev: ActionResult<null> | null,
  form: FormData,
): Promise<ActionResult<null>> {
  const parsed = profileSchema.safeParse(formDataToObject(form));
  if (!parsed.success)
    return fail("validation", "Check the highlighted fields.", fieldErrors(parsed.error));
  const result = await runAuthed("profile.update", async (auth) => {
    await updateProfile(auth, parsed.data);
    return null;
  });
  if (result.ok) revalidatePath("/app", "layout");
  return result;
}

export async function updatePreferencesAction(
  _prev: ActionResult<null> | null,
  form: FormData,
): Promise<ActionResult<null>> {
  const parsed = preferencesSchema.safeParse(formDataToObject(form, PREF_ARRAYS));
  if (!parsed.success)
    return fail("validation", "Check the highlighted fields.", fieldErrors(parsed.error));
  const result = await runAuthed("preferences.update", async (auth) => {
    await updatePreferences(auth, parsed.data);
    return null;
  });
  if (result.ok) revalidatePath("/app", "layout");
  return result;
}
