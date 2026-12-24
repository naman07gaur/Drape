import { afterAll, beforeAll, describe, expect, it } from "vitest";
import sharp from "sharp";
import {
  anonClient,
  createTestUser,
  deleteTestUser,
  hasSupabase,
  type TestUser,
} from "../support/supabase";
import { jpegWithExif, png } from "../support/images";
import {
  processUpload,
  storeWardrobeImage,
  WARDROBE_BUCKET,
  cleanupMedia,
} from "@/server/services/media";
import {
  createItem,
  deleteItem,
  getItem,
  listItems,
  setItemFavorite,
  updateItem,
} from "@/server/services/wardrobe";
import { deleteOutfit, getOutfit, saveOutfit } from "@/server/services/outfits";
import { wardrobeItemFields, wardrobeQuerySchema } from "@/domain/schemas";
import { ServiceError } from "@/server/log";

const item = (over: Record<string, unknown> = {}) =>
  wardrobeItemFields.parse({
    name: "Navy oxford shirt",
    category: "tops",
    subcategory: "shirt",
    colors: ["navy"],
    ...over,
  });

async function addItem(user: TestUser, over: Record<string, unknown> = {}) {
  const assetId = await storeWardrobeImage(user, await processUpload(await png()));
  const { id } = await createItem(user, assetId, item(over));
  return { id, assetId };
}

describe.skipIf(!hasSupabase)("data isolation between users", () => {
  let a: TestUser;
  let b: TestUser;
  let aItem: { id: string; assetId: string };
  let aBottom: { id: string; assetId: string };
  let aOutfitId: string;
  let aPath: string;

  beforeAll(async () => {
    [a, b] = await Promise.all([createTestUser("a"), createTestUser("b")]);
    aItem = await addItem(a);
    aBottom = await addItem(a, {
      name: "Stone chinos",
      category: "bottoms",
      subcategory: "chinos",
      colors: ["beige"],
    });
    aOutfitId = (
      await saveOutfit(a, {
        name: null,
        occasion: "work",
        style: null,
        season: null,
        notes: null,
        items: [
          { slot: "top", wardrobe_item_id: aItem.id },
          { slot: "bottom", wardrobe_item_id: aBottom.id },
        ],
      })
    ).id;
    const { data } = await a.supabase
      .from("media_assets")
      .select("storage_path")
      .eq("id", aItem.assetId)
      .single();
    aPath = data!.storage_path;
  });

  afterAll(async () => {
    await Promise.all([deleteTestUser(a), deleteTestUser(b)]);
  });

  it("owner can read their item and outfit", async () => {
    const got = await getItem(a, aItem.id);
    expect(got?.name).toBe("Navy oxford shirt");
    expect(got?.image?.thumbUrl).toMatch(/^http/);
    const outfit = await getOutfit(a, aOutfitId);
    expect(outfit?.pieces.map((p) => p.item?.id).sort()).toEqual([aItem.id, aBottom.id].sort());
    expect(outfit?.name).toBe("Navy oxford shirt & stone chinos");
  });

  it("User B cannot read User A's items through the service or directly", async () => {
    expect(await getItem(b, aItem.id)).toBeNull();
    const list = await listItems(b, wardrobeQuerySchema.parse({}));
    expect(list.items.map((i) => i.id)).not.toContain(aItem.id);
    const { data } = await b.supabase.from("wardrobe_items").select("id").eq("id", aItem.id);
    expect(data).toEqual([]);
    const { data: assets } = await b.supabase
      .from("media_assets")
      .select("id")
      .eq("id", aItem.assetId);
    expect(assets).toEqual([]);
  });

  it("User B cannot modify or delete User A's items", async () => {
    await expect(updateItem(b, aItem.id, item({ name: "Hijacked" }))).rejects.toBeInstanceOf(
      ServiceError,
    );
    await expect(setItemFavorite(b, aItem.id, true)).rejects.toBeInstanceOf(ServiceError);
    await expect(deleteItem(b, aItem.id)).rejects.toBeInstanceOf(ServiceError);
    // Even a direct query (bypassing the service filter) is blocked by RLS.
    const { data } = await b.supabase
      .from("wardrobe_items")
      .update({ name: "Hijacked" })
      .eq("id", aItem.id)
      .select("id");
    expect(data).toEqual([]);
    const { data: del } = await b.supabase
      .from("wardrobe_items")
      .delete()
      .eq("id", aItem.id)
      .select("id");
    expect(del).toEqual([]);
    expect((await getItem(a, aItem.id))?.name).toBe("Navy oxford shirt");
  });

  it("User B cannot download or sign User A's image files", async () => {
    const dl = await b.supabase.storage.from(WARDROBE_BUCKET).download(aPath);
    expect(dl.data).toBeNull();
    const signed = await b.supabase.storage.from(WARDROBE_BUCKET).createSignedUrl(aPath, 60);
    expect(signed.data).toBeNull();
    const { data: listing } = await b.supabase.storage.from(WARDROBE_BUCKET).list(a.userId);
    expect(listing ?? []).toEqual([]);
    // Nor overwrite or upload into A's folder.
    const up = await b.supabase.storage
      .from(WARDROBE_BUCKET)
      .upload(`${a.userId}/evil.webp`, await png(), { contentType: "image/webp" });
    expect(up.error).not.toBeNull();
  });

  it("signed-out visitors cannot read anything", async () => {
    const anon = anonClient();
    const { data } = await anon.from("wardrobe_items").select("id").limit(1);
    expect(data ?? []).toEqual([]);
    const dl = await anon.storage.from(WARDROBE_BUCKET).download(aPath);
    expect(dl.data).toBeNull();
  });

  it("User B cannot create an item from User A's uploaded image", async () => {
    await expect(createItem(b, aItem.assetId, item())).rejects.toBeInstanceOf(ServiceError);
    // Direct insert pointing at A's asset is rejected by the composite FK.
    const { error } = await b.supabase.from("wardrobe_items").insert({
      user_id: b.userId,
      name: "x",
      category: "tops",
      primary_image_asset_id: aItem.assetId,
    });
    expect(error).not.toBeNull();
    // Inserting a row owned by A is rejected by RLS.
    const { error: rls } = await b.supabase
      .from("wardrobe_items")
      .insert({ user_id: a.userId, name: "x", category: "tops" });
    expect(rls).not.toBeNull();
  });

  it("User B cannot read, edit, delete, or build outfits from User A's data", async () => {
    expect(await getOutfit(b, aOutfitId)).toBeNull();
    await expect(deleteOutfit(b, aOutfitId)).rejects.toBeInstanceOf(ServiceError);
    await expect(
      saveOutfit(b, {
        name: "Mine now",
        occasion: null,
        style: null,
        season: null,
        notes: null,
        items: [{ slot: "top", wardrobe_item_id: aItem.id }],
      }),
    ).rejects.toBeInstanceOf(ServiceError);
    await expect(
      saveOutfit(
        b,
        {
          name: "Edit",
          occasion: null,
          style: null,
          season: null,
          notes: null,
          items: [{ slot: "top", wardrobe_item_id: aItem.id }],
        },
        { outfitId: aOutfitId },
      ),
    ).rejects.toBeInstanceOf(ServiceError);
    // Bypassing the service: the DB function + composite FKs still refuse A's item.
    const { error } = await b.supabase.rpc("save_outfit", {
      p_outfit_id: null as unknown as string,
      p_name: "direct",
      p_occasion: null as unknown as string,
      p_style: null as unknown as string,
      p_season: null as unknown as string,
      p_notes: null as unknown as string,
      p_items: [{ slot: "top", wardrobe_item_id: aItem.id }],
    });
    expect(error?.code).toBe("23503");
    const { error: rpcEdit } = await b.supabase.rpc("save_outfit", {
      p_outfit_id: aOutfitId,
      p_name: "direct",
      p_occasion: null as unknown as string,
      p_style: null as unknown as string,
      p_season: null as unknown as string,
      p_notes: null as unknown as string,
      p_items: [{ slot: "top", wardrobe_item_id: aItem.id }],
    });
    expect(rpcEdit).not.toBeNull();
    const { data: links } = await b.supabase
      .from("outfit_items")
      .select("id")
      .eq("outfit_id", aOutfitId);
    expect(links).toEqual([]);
    expect((await getOutfit(a, aOutfitId))?.pieces).toHaveLength(2);
  });
});

describe.skipIf(!hasSupabase)("upload processing", () => {
  let u: TestUser;
  beforeAll(async () => {
    u = await createTestUser("upload");
  });
  afterAll(async () => deleteTestUser(u));

  it("strips EXIF/GPS metadata and stores WebP main + thumbnail privately", async () => {
    const original = await jpegWithExif();
    expect((await sharp(original).metadata()).exif).toBeDefined();
    const processed = await processUpload(original);
    const meta = await sharp(processed.main).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
    const assetId = await storeWardrobeImage(u, processed);
    const { data } = await u.supabase.from("media_assets").select("*").eq("id", assetId).single();
    expect(data?.processing_status).toBe("ready");
    expect(data?.storage_path).toBe(`${u.userId}/${assetId}.webp`);
    const dl = await u.supabase.storage.from(WARDROBE_BUCKET).download(data!.storage_path);
    expect(dl.data).not.toBeNull();
    const stored = Buffer.from(await dl.data!.arrayBuffer());
    expect((await sharp(stored).metadata()).exif).toBeUndefined();
  });

  it("users cannot write storage directly, bypassing server-side validation", async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    );
    const own = await u.supabase.storage
      .from(WARDROBE_BUCKET)
      .upload(`${u.userId}/sneaky.webp`, svg, { contentType: "image/webp" });
    expect(own.error).not.toBeNull();
  });

  it("rejects disguised, unsupported, and undersized files", async () => {
    const svg = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    );
    await expect(processUpload(svg)).rejects.toThrow(/JPEG, PNG and WebP/);
    const gif = Buffer.from("GIF89a\x01\x00\x01\x00\x00\x00\x00;", "binary");
    await expect(processUpload(gif)).rejects.toThrow(/JPEG, PNG and WebP/);
    // PNG magic bytes followed by garbage.
    const fake = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(200, 7),
    ]);
    await expect(processUpload(fake)).rejects.toThrow(/couldn't be read/);
    await expect(processUpload(await png(100, 100))).rejects.toThrow(/at least 200px/);
    await expect(processUpload(new Uint8Array())).rejects.toThrow(/empty/);
  });

  it("creating an item is idempotent per uploaded image", async () => {
    const assetId = await storeWardrobeImage(u, await processUpload(await png()));
    const first = await createItem(u, assetId, item());
    const retry = await createItem(u, assetId, item());
    expect(retry.id).toBe(first.id);
  });

  it("deleting an item removes its files and leaves a removed slot in outfits", async () => {
    const top = await addItem(u, { name: "Linen shirt" });
    const shoes = await addItem(u, {
      name: "White sneakers",
      category: "footwear",
      subcategory: "sneakers",
      colors: ["white"],
    });
    const { id: outfitId } = await saveOutfit(u, {
      name: "Weekend",
      occasion: null,
      style: null,
      season: null,
      notes: null,
      items: [
        { slot: "top", wardrobe_item_id: top.id },
        { slot: "footwear", wardrobe_item_id: shoes.id },
      ],
    });
    const { data: asset } = await u.supabase
      .from("media_assets")
      .select("storage_path, thumb_path")
      .eq("id", top.assetId)
      .single();

    const res = await deleteItem(u, top.id);
    expect(res.imageRemoved).toBe(true);
    expect(await getItem(u, top.id)).toBeNull();
    const { data: assetAfter } = await u.supabase
      .from("media_assets")
      .select("id")
      .eq("id", top.assetId);
    expect(assetAfter).toEqual([]);
    expect(
      (await u.supabase.storage.from(WARDROBE_BUCKET).download(asset!.storage_path)).data,
    ).toBeNull();
    expect(
      (await u.supabase.storage.from(WARDROBE_BUCKET).download(asset!.thumb_path!)).data,
    ).toBeNull();

    const outfit = await getOutfit(u, outfitId);
    expect(outfit?.pieces).toHaveLength(2);
    expect(outfit?.removedCount).toBe(1);
    expect(outfit?.pieces.find((p) => p.slot === "top")?.item).toBeNull();
  });

  it("cleans up abandoned uploads that were never attached to an item", async () => {
    const orphan = await storeWardrobeImage(u, await processUpload(await png()));
    const linked = await addItem(u, { name: "Kept" });
    const later = Date.now() + 25 * 60 * 60 * 1000;
    const res = await cleanupMedia(u.supabase, { userId: u.userId, now: later });
    expect(res.purged).toBeGreaterThanOrEqual(1);
    const { data } = await u.supabase
      .from("media_assets")
      .select("id")
      .in("id", [orphan, linked.assetId]);
    expect(data?.map((d) => d.id)).toEqual([linked.assetId]);
  });
});
