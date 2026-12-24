"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { outfitSchema } from "@/domain/schemas";
import { combinationKey } from "@/domain/outfits";
import type { ItemSuggestion } from "@/domain/ai";
import { fail, type ActionResult } from "@/lib/result";
import { runAuthed } from "./run";
import {
  askStylist,
  grantAiConsent,
  suggestItemDetails,
  withdrawAiConsent,
  type StylistAnswer,
} from "@/server/services/ai";
import { saveOutfit } from "@/server/services/outfits";

export async function grantAiConsentAction(): Promise<ActionResult<null>> {
  const result = await runAuthed("ai.consent.grant", async (auth) => {
    await grantAiConsent(auth);
    return null;
  });
  if (result.ok) revalidatePath("/app", "layout");
  return result;
}

export async function withdrawAiConsentAction(): Promise<ActionResult<null>> {
  const result = await runAuthed("ai.consent.withdraw", async (auth) => {
    await withdrawAiConsent(auth);
    return null;
  });
  if (result.ok) revalidatePath("/app", "layout");
  return result;
}

export async function suggestItemDetailsAction(
  assetId: string,
): Promise<ActionResult<{ suggestion: ItemSuggestion | null; providerName: string }>> {
  if (!z.uuid().safeParse(assetId).success) return fail("validation", "Upload a photo first.");
  return runAuthed("ai.classify", (auth) => suggestItemDetails(auth, assetId));
}

export type StylistAnswerView = Omit<StylistAnswer, "outfits"> & {
  outfits: {
    title: string;
    explanation: string;
    pieces: { slot: string; id: string; name: string; thumbUrl: string | null; isDemo: boolean }[];
  }[];
};

export async function askStylistAction(
  message: string,
  useWeather: boolean,
): Promise<ActionResult<StylistAnswerView>> {
  const parsed = z
    .string()
    .trim()
    .min(3, "Tell the stylist a little more.")
    .max(500, "Keep your request under 500 characters.")
    .safeParse(message);
  if (!parsed.success)
    return fail("validation", parsed.error.issues[0]?.message ?? "Invalid request.");
  return runAuthed("ai.stylist", async (auth) => {
    const answer = await askStylist(auth, parsed.data, { useWeather: Boolean(useWeather) });
    return {
      ...answer,
      outfits: answer.outfits.map((o) => ({
        title: o.title,
        explanation: o.explanation,
        pieces: o.pieces.map((p) => ({
          slot: p.slot,
          id: p.item.id,
          name: p.item.name,
          thumbUrl: p.item.image?.thumbUrl ?? null,
          isDemo: p.item.isDemo,
        })),
      })),
    };
  });
}

/** Save a stylist idea as an outfit. Items are re-validated by saveOutfit. */
export async function saveStylistOutfitAction(
  title: string,
  explanation: string,
  slots: { slot: string; wardrobe_item_id: string }[],
): Promise<ActionResult<{ id: string }>> {
  const parsed = outfitSchema.safeParse({
    name: title,
    notes: explanation ? `AI stylist: ${explanation}` : null,
    items: slots,
  });
  if (!parsed.success) return fail("validation", "That idea is no longer valid.");
  const result = await runAuthed("ai.stylist.save", (auth) =>
    saveOutfit(auth, parsed.data, {
      source: "suggestion",
      recommendationKey:
        `ai:${combinationKey(parsed.data.items.map((i) => i.wardrobe_item_id))}`.slice(0, 400),
    }),
  );
  if (result.ok) {
    revalidatePath("/app/outfits");
    revalidatePath("/app");
  }
  return result;
}
