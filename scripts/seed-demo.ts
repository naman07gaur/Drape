/**
 * Seeds a clearly-labelled DEMO account for local development.
 *
 *   npm run seed:demo
 *
 * Signs in as demo@drape.local (password printed below), replaces that account's
 * sample items and outfits, and generates simple garment illustrations locally (no
 * third-party images). Every seeded row has is_demo = true and shows a "Sample"
 * badge in the UI. Refuses to run against a non-local Supabase URL.
 */
import { config } from "dotenv";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { garmentSvg, type GarmentKind } from "@/lib/garments";
import { getColor } from "@/domain/taxonomy";
import { wardrobeItemFields } from "@/domain/schemas";
import { processUpload, storeWardrobeImage, WARDROBE_BUCKET } from "@/server/services/media";
import { createItem, deleteItem } from "@/server/services/wardrobe";
import { saveOutfit } from "@/server/services/outfits";
import { addDays } from "@/domain/calendar";

config({ path: ".env.local", quiet: true });

const DEMO_EMAIL = "demo@drape.local";
const DEMO_PASSWORD = "drape-demo-2026";

type Seed = { key: string; kind: GarmentKind; fields: Record<string, unknown> };

const ITEMS: Seed[] = [
  {
    key: "oxford",
    kind: "shirt",
    fields: {
      name: "White oxford shirt",
      category: "tops",
      subcategory: "shirt",
      colors: ["white"],
      seasons: ["all_season"],
      occasions: ["work", "everyday"],
      style_tags: ["classic", "smart_casual"],
      material: "Cotton",
    },
  },
  {
    key: "tee",
    kind: "tshirt",
    fields: {
      name: "Grey crew tee",
      category: "tops",
      subcategory: "t_shirt",
      colors: ["grey"],
      seasons: ["spring", "summer"],
      occasions: ["everyday", "travel"],
      style_tags: ["minimal", "casual"],
    },
  },
  {
    key: "knit",
    kind: "sweater",
    fields: {
      name: "Navy merino sweater",
      category: "tops",
      subcategory: "sweater",
      colors: ["navy"],
      seasons: ["autumn", "winter"],
      occasions: ["work", "everyday"],
      style_tags: ["smart_casual", "classic"],
      pattern: "textured",
    },
  },
  {
    key: "kurta",
    kind: "shirt",
    fields: {
      name: "Ivory linen kurta",
      category: "tops",
      subcategory: "kurta",
      colors: ["cream"],
      seasons: ["summer", "spring"],
      occasions: ["festive", "everyday"],
      style_tags: ["traditional"],
    },
  },
  {
    key: "coat",
    kind: "coat",
    fields: {
      name: "Camel wool coat",
      category: "tops",
      subcategory: "coat",
      colors: ["tan"],
      seasons: ["autumn", "winter"],
      occasions: ["work", "everyday"],
      style_tags: ["classic"],
    },
  },
  {
    key: "jacket",
    kind: "coat",
    fields: {
      name: "Olive field jacket",
      category: "tops",
      subcategory: "jacket",
      colors: ["olive"],
      seasons: ["spring", "autumn"],
      occasions: ["everyday", "travel"],
      style_tags: ["casual"],
    },
  },
  {
    key: "jeans",
    kind: "trousers",
    fields: {
      name: "Dark denim jeans",
      category: "bottoms",
      subcategory: "jeans",
      colors: ["denim"],
      seasons: ["all_season"],
      occasions: ["everyday", "travel", "date"],
      style_tags: ["casual", "streetwear"],
    },
  },
  {
    key: "chinos",
    kind: "trousers",
    fields: {
      name: "Stone chinos",
      category: "bottoms",
      subcategory: "chinos",
      colors: ["beige"],
      seasons: ["spring", "summer"],
      occasions: ["work", "everyday"],
      style_tags: ["smart_casual"],
    },
  },
  {
    key: "trousers",
    kind: "trousers",
    fields: {
      name: "Black tailored trousers",
      category: "bottoms",
      subcategory: "trousers",
      colors: ["black"],
      seasons: ["all_season"],
      occasions: ["work", "formal"],
      style_tags: ["formal", "minimal"],
    },
  },
  {
    key: "dress",
    kind: "dress",
    fields: {
      name: "Burgundy midi dress",
      category: "one_piece",
      subcategory: "dress",
      colors: ["burgundy"],
      seasons: ["autumn", "spring"],
      occasions: ["party", "date"],
      style_tags: ["classic"],
    },
  },
  {
    key: "saree",
    kind: "saree",
    fields: {
      name: "Mustard silk saree",
      category: "traditional",
      subcategory: "saree",
      colors: ["mustard", "gold"],
      seasons: ["all_season"],
      occasions: ["festive"],
      style_tags: ["traditional"],
      pattern: "embroidered",
    },
  },
  {
    key: "sneakers",
    kind: "shoe",
    fields: {
      name: "White leather sneakers",
      category: "footwear",
      subcategory: "sneakers",
      colors: ["white"],
      seasons: ["all_season"],
      occasions: ["everyday", "travel"],
      style_tags: ["casual", "minimal"],
    },
  },
  {
    key: "boots",
    kind: "boot",
    fields: {
      name: "Brown suede boots",
      category: "footwear",
      subcategory: "boots",
      colors: ["brown"],
      seasons: ["autumn", "winter"],
      occasions: ["everyday", "date"],
      style_tags: ["classic"],
    },
  },
  {
    key: "loafers",
    kind: "shoe",
    fields: {
      name: "Black leather loafers",
      category: "footwear",
      subcategory: "formal_shoes",
      colors: ["black"],
      seasons: ["all_season"],
      occasions: ["work", "formal"],
      style_tags: ["formal", "classic"],
    },
  },
  {
    key: "bag",
    kind: "bag",
    fields: {
      name: "Tan leather tote",
      category: "accessories",
      subcategory: "bag",
      colors: ["tan"],
      seasons: ["all_season"],
      occasions: ["work", "everyday"],
      style_tags: ["classic", "minimal"],
    },
  },
];

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  if (
    !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?/.test(url) &&
    !process.argv.includes("--allow-remote")
  ) {
    throw new Error(
      `Refusing to seed demo data into a non-local Supabase (${url}). Pass --allow-remote to override.`,
    );
  }
  const admin = createClient<Database>(url, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
  const userClient = createClient<Database>(
    url,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    { auth: { persistSession: false } },
  );

  // Find or create the demo user.
  let userId: string | undefined;
  for (let page = 1; page < 20 && !userId; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    userId = data.users.find((u) => u.email === DEMO_EMAIL)?.id;
    if (data.users.length < 200) break;
  }
  if (!userId) {
    const { data, error } = await admin.auth.admin.createUser({
      email: DEMO_EMAIL,
      password: DEMO_PASSWORD,
      email_confirm: true,
    });
    if (error) throw error;
    userId = data.user.id;
  } else {
    await admin.auth.admin.updateUserById(userId, { password: DEMO_PASSWORD });
  }
  const { error: signInError } = await userClient.auth.signInWithPassword({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
  });
  if (signInError) throw signInError;
  const scope = { supabase: userClient, userId };

  // Replace previous sample data (only rows flagged is_demo).
  await userClient.from("outfits").delete().eq("user_id", userId).eq("is_demo", true);
  const { data: oldItems } = await userClient
    .from("wardrobe_items")
    .select("id")
    .eq("user_id", userId)
    .eq("is_demo", true);
  for (const it of oldItems ?? []) await deleteItem(scope, it.id);

  await userClient
    .from("profiles")
    .update({ display_name: "Demo", onboarding_completed_at: new Date().toISOString() })
    .eq("id", userId);
  await userClient
    .from("user_preferences")
    .update({
      preferred_styles: ["smart_casual", "classic"],
      preferred_colors: ["navy", "white"],
      common_occasions: ["work", "everyday"],
    })
    .eq("user_id", userId);

  const ids: Record<string, string> = {};
  for (const seed of ITEMS) {
    const color = getColor((seed.fields.colors as string[])[0]!)?.hex ?? "#999999";
    const png = await sharp(Buffer.from(garmentSvg(seed.kind, color)))
      .png()
      .toBuffer();
    const assetId = await storeWardrobeImage(scope, await processUpload(png));
    const fields = wardrobeItemFields.parse({
      ...seed.fields,
      notes: "Sample item created by the DRAPE demo seed.",
    });
    const { id } = await createItem(scope, assetId, fields);
    ids[seed.key] = id;
  }
  await userClient
    .from("wardrobe_items")
    .update({ is_demo: true })
    .in("id", Object.values(ids))
    .eq("user_id", userId);
  await userClient
    .from("wardrobe_items")
    .update({ is_favorite: true })
    .in("id", [ids.oxford!, ids.jeans!])
    .eq("user_id", userId);

  const outfits = [
    {
      name: "Monday, sharpened",
      occasion: "work",
      items: [
        ["top", "oxford"],
        ["bottom", "trousers"],
        ["footwear", "loafers"],
        ["accessory", "bag"],
      ],
    },
    {
      name: "Weekend layers",
      occasion: "everyday",
      items: [
        ["outerwear", "jacket"],
        ["top", "tee"],
        ["bottom", "jeans"],
        ["footwear", "sneakers"],
      ],
    },
  ] as const;
  const outfitIds: string[] = [];
  for (const o of outfits) {
    const { id } = await saveOutfit(scope, {
      name: o.name,
      occasion: o.occasion,
      style: null,
      season: null,
      notes: "Sample outfit created by the DRAPE demo seed.",
      items: o.items.map(([slot, key]) => ({ slot, wardrobe_item_id: ids[key]! })),
    });
    outfitIds.push(id);
  }
  await userClient
    .from("outfits")
    .update({ is_demo: true })
    .in("id", outfitIds)
    .eq("user_id", userId);

  // Sample calendar: a few logged wears, one unconfirmed past plan, and upcoming plans.
  // Dates are relative to today so the calendar always has something to show.
  const today = new Date().toISOString().slice(0, 10);
  const calendar: [number, number, "worn" | "planned"][] = [
    [-12, 0, "worn"],
    [-9, 1, "worn"],
    [-6, 0, "worn"],
    [-4, 1, "worn"],
    [-1, 0, "planned"],
    [1, 1, "planned"],
    [3, 0, "planned"],
  ];
  const { error: calError } = await userClient.from("outfit_calendar_entries").insert(
    calendar.map(([offset, outfit, status]) => ({
      user_id: userId,
      outfit_id: outfitIds[outfit]!,
      entry_date: addDays(today, offset),
      status,
      is_demo: true,
      notes: "Sample calendar entry created by the DRAPE demo seed.",
    })),
  );
  if (calError) throw calError;

  const { data: files } = await admin.storage.from(WARDROBE_BUCKET).list(userId, { limit: 1000 });
  console.log(
    `Seeded ${ITEMS.length} sample items, ${outfitIds.length} sample outfits, ${calendar.length} calendar entries, ${files?.length ?? 0} image files.`,
  );
  console.log(
    `Sign in at http://localhost:3000/login with ${DEMO_EMAIL} / ${DEMO_PASSWORD} (local demo only).`,
  );
}

main().catch((e) => {
  console.error("Seed failed:", e instanceof Error ? e.message : e);
  process.exit(1);
});
