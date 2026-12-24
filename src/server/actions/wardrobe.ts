"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fieldErrors, formDataToObject, wardrobeItemFields } from "@/domain/schemas";
import { fail, type ActionResult } from "@/lib/result";
import { runAuthed } from "./run";
import {
  createItem,
  deleteItem,
  setItemFavorite,
  setItemStatus,
  updateItem,
} from "@/server/services/wardrobe";

const ITEM_ARRAYS = ["colors", "seasons", "occasions", "style_tags"] as const;
const idSchema = z.uuid();

function parseItem(form: FormData) {
  return wardrobeItemFields.safeParse(formDataToObject(form, ITEM_ARRAYS));
}

export async function createItemAction(
  _prev: ActionResult<{ id: string }> | null,
  form: FormData,
): Promise<ActionResult<{ id: string }>> {
  const assetId = idSchema.safeParse(form.get("asset_id"));
  if (!assetId.success) return fail("validation", "Upload a photo before saving the item.");
  const parsed = parseItem(form);
  if (!parsed.success)
    return fail("validation", "Check the highlighted fields.", fieldErrors(parsed.error));
  const result = await runAuthed("wardrobe.create", (auth) =>
    createItem(auth, assetId.data, parsed.data),
  );
  if (result.ok) {
    revalidatePath("/app/wardrobe");
    revalidatePath("/app");
  }
  return result;
}

export async function updateItemAction(
  itemId: string,
  _prev: ActionResult<null> | null,
  form: FormData,
): Promise<ActionResult<null>> {
  const parsed = parseItem(form);
  if (!parsed.success)
    return fail("validation", "Check the highlighted fields.", fieldErrors(parsed.error));
  const result = await runAuthed("wardrobe.update", async (auth) => {
    await updateItem(auth, itemId, parsed.data);
    return null;
  });
  if (result.ok) {
    revalidatePath(`/app/wardrobe/${itemId}`);
    revalidatePath("/app/wardrobe");
  }
  return result;
}

export async function toggleFavoriteAction(
  itemId: string,
  isFavorite: boolean,
): Promise<ActionResult<null>> {
  const result = await runAuthed("wardrobe.favorite", async (auth) => {
    await setItemFavorite(auth, itemId, isFavorite);
    return null;
  });
  if (result.ok) {
    revalidatePath("/app/wardrobe");
    revalidatePath(`/app/wardrobe/${itemId}`);
  }
  return result;
}

export async function setItemStatusAction(
  itemId: string,
  status: "active" | "archived",
): Promise<ActionResult<null>> {
  if (status !== "active" && status !== "archived") return fail("validation", "Unknown status.");
  const result = await runAuthed("wardrobe.status", async (auth) => {
    await setItemStatus(auth, itemId, status);
    return null;
  });
  if (result.ok) {
    revalidatePath("/app/wardrobe");
    revalidatePath(`/app/wardrobe/${itemId}`);
    revalidatePath("/app");
  }
  return result;
}

export async function deleteItemAction(itemId: string): Promise<ActionResult<null>> {
  const result = await runAuthed("wardrobe.delete", (auth) => deleteItem(auth, itemId));
  if (!result.ok) return result;
  revalidatePath("/app", "layout");
  redirect("/app/wardrobe?notice=deleted");
}
