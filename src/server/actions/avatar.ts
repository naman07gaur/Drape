"use server";

import { revalidatePath } from "next/cache";
import { avatarMeasurementsSchema, fieldErrors, formDataToObject } from "@/domain/schemas";
import { fail, type ActionResult } from "@/lib/result";
import { runAuthed } from "./run";
import {
  deleteAvatarProfile,
  giveAvatarConsent,
  removeReferencePhoto,
  updateMeasurements,
} from "@/server/services/avatar";

export async function giveAvatarConsentAction(
  _prev: ActionResult<null> | null,
  form: FormData,
): Promise<ActionResult<null>> {
  if (form.get("consent") !== "yes")
    return fail("validation", "Tick the box to confirm you've read the notice.", {
      consent: ["Tick the box to continue."],
    });
  const result = await runAuthed("avatar.consent", async (auth) => {
    await giveAvatarConsent(auth);
    return null;
  });
  if (result.ok) revalidatePath("/app/avatar");
  return result;
}

export async function saveMeasurementsAction(
  _prev: ActionResult<null> | null,
  form: FormData,
): Promise<ActionResult<null>> {
  const parsed = avatarMeasurementsSchema.safeParse(formDataToObject(form));
  if (!parsed.success)
    return fail("validation", "Check the highlighted measurements.", fieldErrors(parsed.error));
  const result = await runAuthed("avatar.measurements", async (auth) => {
    await updateMeasurements(auth, parsed.data);
    return null;
  });
  if (result.ok) revalidatePath("/app/avatar");
  return result;
}

export async function removeReferencePhotoAction(): Promise<ActionResult<{ removed: boolean }>> {
  const result = await runAuthed("avatar.photo.remove", removeReferencePhoto);
  if (result.ok) revalidatePath("/app/avatar");
  return result;
}

export async function deleteAvatarProfileAction(): Promise<
  ActionResult<{ photoRemoved: boolean }>
> {
  const result = await runAuthed("avatar.delete", deleteAvatarProfile);
  if (result.ok) revalidatePath("/app/avatar");
  return result;
}
