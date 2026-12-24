import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  adminClient,
  createTestUser,
  deleteTestUser,
  hasSupabase,
  type TestUser,
} from "../support/supabase";
import { png } from "../support/images";
import { processUpload, storeWardrobeImage, WARDROBE_BUCKET } from "@/server/services/media";
import { createItem } from "@/server/services/wardrobe";
import { getSuggestions, recordFeedback, saveSuggestion } from "@/server/services/recommendations";
import { getOutfit, saveOutfit } from "@/server/services/outfits";
import { deleteAccount, exportUserData } from "@/server/services/account";
import { wardrobeItemFields } from "@/domain/schemas";
import { ServiceError } from "@/server/log";

async function add(user: TestUser, fields: Record<string, unknown>) {
  const assetId = await storeWardrobeImage(user, await processUpload(await png()));
  return (await createItem(user, assetId, wardrobeItemFields.parse(fields))).id;
}

async function stock(user: TestUser) {
  return {
    top: await add(user, {
      name: "White tee",
      category: "tops",
      subcategory: "t_shirt",
      colors: ["white"],
      occasions: ["everyday"],
    }),
    bottom: await add(user, {
      name: "Blue jeans",
      category: "bottoms",
      subcategory: "jeans",
      colors: ["denim"],
      occasions: ["everyday"],
    }),
    shoes: await add(user, {
      name: "White sneakers",
      category: "footwear",
      subcategory: "sneakers",
      colors: ["white"],
    }),
  };
}

describe.skipIf(!hasSupabase)("recommendations use only the current user's items", () => {
  let a: TestUser;
  let b: TestUser;
  let aIds: string[];
  let bIds: string[];

  beforeAll(async () => {
    [a, b] = await Promise.all([createTestUser("reco-a"), createTestUser("reco-b")]);
    aIds = Object.values(await stock(a));
    bIds = Object.values(await stock(b));
  });
  afterAll(async () => Promise.all([deleteTestUser(a), deleteTestUser(b)]));

  it("returns suggestions that reference only owned item ids", async () => {
    for (const [user, own, other] of [
      [a, aIds, bIds],
      [b, bIds, aIds],
    ] as const) {
      const res = await getSuggestions(user, { seed: 0, occasion: "everyday" });
      expect(res.suggestions.length).toBeGreaterThan(0);
      const ids = res.suggestions.flatMap((s) => s.pieces.map((p) => p.item.id));
      for (const id of ids) {
        expect(own).toContain(id);
        expect(other).not.toContain(id);
      }
    }
  });

  it("rejects feedback and saves that reference another user's items", async () => {
    await expect(recordFeedback(b, aIds, "liked")).rejects.toBeInstanceOf(ServiceError);
    await expect(
      saveSuggestion(b, [{ slot: "top", wardrobe_item_id: aIds[0]! }], {
        occasion: null,
        season: null,
        style: null,
      }),
    ).rejects.toBeInstanceOf(ServiceError);
  });

  it("stores dismissals and stops suggesting that combination", async () => {
    const before = await getSuggestions(a, { seed: 0 });
    const first = before.suggestions[0]!;
    await recordFeedback(
      a,
      first.pieces.map((p) => p.item.id),
      "dismissed",
    );
    await recordFeedback(
      a,
      first.pieces.map((p) => p.item.id),
      "dismissed",
    ); // idempotent
    const after = await getSuggestions(a, { seed: 0 });
    expect(after.suggestions.map((s) => s.key)).not.toContain(first.key);
    const { data } = await a.supabase
      .from("recommendation_feedback")
      .select("id")
      .eq("user_id", a.userId);
    expect(data).toHaveLength(1);
  });

  it("saving a suggestion twice returns the same outfit", async () => {
    const slots = [
      { slot: "top" as const, wardrobe_item_id: bIds[0]! },
      { slot: "bottom" as const, wardrobe_item_id: bIds[1]! },
      { slot: "footwear" as const, wardrobe_item_id: bIds[2]! },
    ];
    const first = await saveSuggestion(b, slots, {
      occasion: "everyday",
      season: null,
      style: null,
    });
    const again = await saveSuggestion(b, slots, {
      occasion: "everyday",
      season: null,
      style: null,
    });
    expect(again.id).toBe(first.id);
    const outfit = await getOutfit(b, first.id);
    expect(outfit?.source).toBe("suggestion");
    expect(outfit?.pieces).toHaveLength(3);
  });
});

describe.skipIf(!hasSupabase)("account export and deletion", () => {
  let u: TestUser;
  let other: TestUser;
  beforeAll(async () => {
    [u, other] = await Promise.all([createTestUser("delete-me"), createTestUser("bystander")]);
  });
  afterAll(async () => {
    await deleteTestUser(other);
    await deleteTestUser(u).catch(() => undefined);
  });

  it("exports the user's own data only", async () => {
    const ids = await stock(u);
    await stock(other);
    await saveOutfit(u, {
      name: "Export me",
      occasion: null,
      style: null,
      season: null,
      notes: null,
      items: [{ slot: "top", wardrobe_item_id: ids.top }],
    });
    const data = await exportUserData(u);
    expect(data.wardrobe_items).toHaveLength(3);
    expect(data.outfits).toHaveLength(1);
    expect(data.outfits[0]!.items).toHaveLength(1);
    expect(JSON.stringify(data)).not.toContain(other.userId);
  });

  it("deletes every row and stored file, without touching other users", async () => {
    const admin = adminClient();
    const before = await admin.storage.from(WARDROBE_BUCKET).list(u.userId);
    expect(before.data!.length).toBeGreaterThan(0);
    await deleteAccount(admin, u.userId);

    const after = await admin.storage.from(WARDROBE_BUCKET).list(u.userId);
    expect(after.data).toEqual([]);
    for (const table of [
      "wardrobe_items",
      "media_assets",
      "outfits",
      "outfit_items",
      "recommendation_feedback",
    ] as const) {
      const { count } = await admin
        .from(table)
        .select("*", { count: "exact", head: true })
        .eq("user_id", u.userId);
      expect(count, table).toBe(0);
    }
    const { count: profiles } = await admin
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("id", u.userId);
    expect(profiles).toBe(0);
    const otherFiles = await admin.storage.from(WARDROBE_BUCKET).list(other.userId);
    expect(otherFiles.data!.length).toBeGreaterThan(0);
  });
});
