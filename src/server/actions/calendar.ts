"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  calendarEntrySchema,
  calendarEntryUpdateSchema,
  fieldErrors,
  formDataToObject,
} from "@/domain/schemas";
import { fail, type ActionResult } from "@/lib/result";
import { runAuthed } from "./run";
import { createEntry, deleteEntry, setEntryStatus } from "@/server/services/calendar";
import { getUserToday } from "@/server/today";
import { addDays } from "@/domain/calendar";

function revalidateCalendar(outfitId?: string) {
  revalidatePath("/app/calendar");
  revalidatePath("/app");
  revalidatePath("/app/insights");
  if (outfitId && z.uuid().safeParse(outfitId).success) revalidatePath(`/app/outfits/${outfitId}`);
}

export async function addCalendarEntryAction(
  _prev: ActionResult<{ id: string }> | null,
  form: FormData,
): Promise<ActionResult<{ id: string }>> {
  const parsed = calendarEntrySchema.safeParse(formDataToObject(form));
  if (!parsed.success)
    return fail(
      "validation",
      parsed.error.issues[0]?.message ?? "Check the details.",
      fieldErrors(parsed.error),
    );
  // A day can only be logged as worn once it has started (one day of slack for time zones).
  if (parsed.data.status === "worn" && parsed.data.entry_date > addDays(await getUserToday(), 1))
    return fail("validation", "A future day can be planned, but not logged as worn yet.", {
      entry_date: ["Choose today or an earlier day to log it as worn."],
    });
  const result = await runAuthed("calendar.add", (auth) => createEntry(auth, parsed.data));
  if (result.ok) revalidateCalendar(parsed.data.outfit_id);
  return result;
}

export async function setCalendarStatusAction(
  entryId: string,
  status: string,
  outfitId?: string,
): Promise<ActionResult<null>> {
  const parsed = calendarEntryUpdateSchema.safeParse({ status });
  if (!parsed.success || !z.uuid().safeParse(entryId).success)
    return fail("validation", "Invalid request.");
  const result = await runAuthed("calendar.status", async (auth) => {
    await setEntryStatus(auth, entryId, parsed.data.status, addDays(await getUserToday(), 1));
    return null;
  });
  if (result.ok) revalidateCalendar(outfitId);
  return result;
}

export async function deleteCalendarEntryAction(
  entryId: string,
  outfitId?: string,
): Promise<ActionResult<null>> {
  if (!z.uuid().safeParse(entryId).success) return fail("validation", "Invalid request.");
  const result = await runAuthed("calendar.delete", async (auth) => {
    await deleteEntry(auth, entryId);
    return null;
  });
  if (result.ok) revalidateCalendar(outfitId);
  return result;
}
