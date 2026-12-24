"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  feedbackSchema,
  fieldErrors,
  outfitSchema,
  outfitSlotSchema,
  recommendationRequestSchema,
} from "@/domain/schemas";
import { fail, type ActionResult } from "@/lib/result";
import { runAuthed } from "./run";
import { deleteOutfit, saveOutfit, setOutfitFavorite } from "@/server/services/outfits";
import { recordFeedback, saveSuggestion } from "@/server/services/recommendations";
import { listItemsForSlot } from "@/server/services/wardrobe";

export type PickerItem = {
  id: string;
  name: string;
  thumbUrl: string | null;
  isDemo: boolean;
  isFavorite: boolean;
};

/** Paged, searchable list of the user's active items for one builder slot. */
export async function pickerItemsAction(
  slot: string,
  q: string,
  page: number,
): Promise<ActionResult<{ items: PickerItem[]; hasMore: boolean }>> {
  const parsed = z
    .object({
      slot: outfitSlotSchema,
      q: z.string().trim().max(100),
      page: z.number().int().min(1).max(500),
    })
    .safeParse({ slot, q, page });
  if (!parsed.success) return fail("validation", "Invalid request.");
  return runAuthed("outfits.picker", async (auth) => {
    const res = await listItemsForSlot(auth, parsed.data.slot, {
      q: parsed.data.q || undefined,
      page: parsed.data.page,
    });
    return {
      hasMore: res.hasMore,
      items: res.items.map((i) => ({
        id: i.id,
        name: i.name,
        thumbUrl: i.image?.thumbUrl ?? null,
        isDemo: i.isDemo,
        isFavorite: i.isFavorite,
      })),
    };
  });
}

export async function saveOutfitAction(
  outfitId: string | null,
  payload: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = outfitSchema.safeParse(payload);
  if (!parsed.success)
    return fail(
      "validation",
      parsed.error.issues[0]?.message ?? "Check the outfit details.",
      fieldErrors(parsed.error),
    );
  if (outfitId !== null && !z.uuid().safeParse(outfitId).success)
    return fail("not_found", "That outfit couldn't be found.");
  const result = await runAuthed("outfits.save", (auth) =>
    saveOutfit(auth, parsed.data, { outfitId: outfitId ?? undefined }),
  );
  if (result.ok) {
    revalidatePath("/app/outfits");
    revalidatePath(`/app/outfits/${result.data.id}`);
    revalidatePath("/app");
  }
  return result;
}

export async function deleteOutfitAction(outfitId: string): Promise<ActionResult<null>> {
  const result = await runAuthed("outfits.delete", async (auth) => {
    await deleteOutfit(auth, outfitId);
    return null;
  });
  if (!result.ok) return result;
  revalidatePath("/app", "layout");
  redirect("/app/outfits?notice=deleted");
}

export async function toggleOutfitFavoriteAction(
  outfitId: string,
  isFavorite: boolean,
): Promise<ActionResult<null>> {
  const result = await runAuthed("outfits.favorite", async (auth) => {
    await setOutfitFavorite(auth, outfitId, isFavorite);
    return null;
  });
  if (result.ok) {
    revalidatePath("/app/outfits");
    revalidatePath(`/app/outfits/${outfitId}`);
  }
  return result;
}

export async function suggestionFeedbackAction(
  itemIds: string[],
  action: string,
): Promise<ActionResult<null>> {
  const parsed = feedbackSchema.safeParse({ item_ids: itemIds, action });
  if (!parsed.success) return fail("validation", "Invalid feedback.");
  const result = await runAuthed("reco.feedback", async (auth) => {
    await recordFeedback(auth, parsed.data.item_ids, parsed.data.action);
    return null;
  });
  if (result.ok && (parsed.data.action === "dismissed" || parsed.data.action === "disliked")) {
    revalidatePath("/app/outfits");
    revalidatePath("/app");
  }
  return result;
}

export async function saveSuggestionAction(
  slots: { slot: string; wardrobe_item_id: string }[],
  context: { occasion?: string; season?: string; style?: string },
): Promise<ActionResult<{ id: string }>> {
  const parsedSlots = outfitSchema.shape.items.safeParse(slots);
  const ctx = recommendationRequestSchema.parse(context);
  if (!parsedSlots.success) return fail("validation", "That suggestion is no longer valid.");
  const result = await runAuthed("reco.save", (auth) =>
    saveSuggestion(auth, parsedSlots.data, {
      occasion: ctx.occasion ?? null,
      season: ctx.season ?? null,
      style: ctx.style ?? null,
    }),
  );
  if (result.ok) {
    revalidatePath("/app/outfits");
    revalidatePath("/app");
  }
  return result;
}
