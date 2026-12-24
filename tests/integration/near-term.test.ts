import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import {
  adminClient,
  anonClient,
  createTestUser,
  deleteTestUser,
  hasSupabase,
  type TestUser,
} from "../support/supabase";
import { png } from "../support/images";
import { processUpload, storeWardrobeImage, WARDROBE_BUCKET } from "@/server/services/media";
import { createItem } from "@/server/services/wardrobe";
import { deleteOutfit, saveOutfit } from "@/server/services/outfits";
import {
  createEntry,
  deleteEntry,
  getItemWearStats,
  getOutfitHistory,
  listEntries,
  setEntryStatus,
} from "@/server/services/calendar";
import {
  attachReferencePhoto,
  deleteAvatarProfile,
  getAvatarProfile,
  giveAvatarConsent,
  updateMeasurements,
} from "@/server/services/avatar";
import {
  askStylist,
  grantAiConsent,
  suggestItemDetails,
  withdrawAiConsent,
} from "@/server/services/ai";
import { getWeatherState, setWeatherLocation } from "@/server/services/weather";
import { getSuggestions } from "@/server/services/recommendations";
import { exportUserData } from "@/server/services/account";
import { setProvidersForTests } from "@/server/providers";
import { setWeatherProviderForTests, WeatherUnavailableError } from "@/server/providers/weather";
import type { StylingRequest } from "@/server/providers/types";
import { calendarEntrySchema, wardrobeItemFields } from "@/domain/schemas";
import { ServiceError } from "@/server/log";

async function addItem(user: TestUser, over: Record<string, unknown>) {
  const assetId = await storeWardrobeImage(user, await processUpload(await png()));
  const { id } = await createItem(user, assetId, wardrobeItemFields.parse(over));
  return { id, assetId };
}

async function wardrobe(user: TestUser, prefix: string) {
  const top = await addItem(user, {
    name: `${prefix} shirt`,
    category: "tops",
    subcategory: "shirt",
    colors: ["white"],
  });
  const bottom = await addItem(user, {
    name: `${prefix} jeans`,
    category: "bottoms",
    subcategory: "jeans",
    colors: ["denim"],
  });
  const shoes = await addItem(user, {
    name: `${prefix} sneakers`,
    category: "footwear",
    subcategory: "sneakers",
    colors: ["white"],
  });
  const coat = await addItem(user, {
    name: `${prefix} coat`,
    category: "tops",
    subcategory: "coat",
    colors: ["grey"],
    seasons: ["winter"],
  });
  const outfit = await saveOutfit(user, {
    name: `${prefix} outfit`,
    occasion: null,
    style: null,
    season: null,
    notes: null,
    items: [
      { slot: "top", wardrobe_item_id: top.id },
      { slot: "bottom", wardrobe_item_id: bottom.id },
      { slot: "footwear", wardrobe_item_id: shoes.id },
    ],
  });
  return { top, bottom, shoes, coat, outfitId: outfit.id };
}

const entry = (outfit_id: string, entry_date: string, status = "planned") =>
  calendarEntrySchema.parse({ outfit_id, entry_date, status });

async function expectServiceError(p: Promise<unknown>, code: ServiceError["code"]) {
  const err = await p.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(ServiceError);
  expect((err as ServiceError).code).toBe(code);
}

describe.skipIf(!hasSupabase)("calendar and wear history", () => {
  let a: TestUser;
  let b: TestUser;
  let aw: Awaited<ReturnType<typeof wardrobe>>;
  let bw: Awaited<ReturnType<typeof wardrobe>>;

  beforeAll(async () => {
    [a, b] = await Promise.all([createTestUser("cal-a"), createTestUser("cal-b")]);
    [aw, bw] = await Promise.all([wardrobe(a, "A"), wardrobe(b, "B")]);
  });
  afterAll(async () => {
    await Promise.all([deleteTestUser(a), deleteTestUser(b)]);
  });

  it("records planned and worn days, and counts item wears only when confirmed", async () => {
    const planned = await createEntry(a, entry(aw.outfitId, "2026-12-30"));
    const worn = await createEntry(a, entry(aw.outfitId, "2026-12-20", "worn"));
    await expectServiceError(createEntry(a, entry(aw.outfitId, "2026-12-20")), "conflict");

    const listed = await listEntries(a, "2026-12-01", "2026-12-31");
    expect(listed.map((e) => e.id).sort()).toEqual([planned.id, worn.id].sort());
    expect(listed.find((e) => e.id === worn.id)?.outfit?.name).toBe("A outfit");

    let stats = await getItemWearStats(a);
    expect(stats.get(aw.top.id)).toEqual({ count: 1, lastWorn: "2026-12-20" });
    expect(stats.get(aw.coat.id)).toBeUndefined();

    // A future planned day can't be confirmed as worn yet.
    await expectServiceError(setEntryStatus(a, planned.id, "worn", "2026-12-25"), "not_found");
    await setEntryStatus(a, planned.id, "skipped");
    stats = await getItemWearStats(a);
    expect(stats.get(aw.top.id)?.count).toBe(1);

    const history = await getOutfitHistory(a, aw.outfitId);
    expect(history.wornCount).toBe(1);
    expect(history.entries).toHaveLength(2);
  });

  it("isolates calendar entries between users", async () => {
    const aEntry = await createEntry(a, entry(aw.outfitId, "2026-11-11"));
    expect(await listEntries(b, "2026-11-01", "2026-11-30")).toEqual([]);
    const { data: direct } = await b.supabase
      .from("outfit_calendar_entries")
      .select("id")
      .eq("id", aEntry.id);
    expect(direct).toEqual([]);

    // B can't plan A's outfit, through the service or by writing directly.
    await expectServiceError(createEntry(b, entry(aw.outfitId, "2026-11-12")), "not_found");
    const { error: fkError } = await b.supabase
      .from("outfit_calendar_entries")
      .insert({ user_id: b.userId, outfit_id: aw.outfitId, entry_date: "2026-11-12" });
    expect(fkError).not.toBeNull();
    const { error: rlsError } = await b.supabase
      .from("outfit_calendar_entries")
      .insert({ user_id: a.userId, outfit_id: aw.outfitId, entry_date: "2026-11-13" });
    expect(rlsError).not.toBeNull();

    await expectServiceError(setEntryStatus(b, aEntry.id, "worn"), "not_found");
    await expectServiceError(deleteEntry(b, aEntry.id), "not_found");
    const { data: still } = await a.supabase
      .from("outfit_calendar_entries")
      .select("status")
      .eq("id", aEntry.id)
      .single();
    expect(still?.status).toBe("planned");

    const { data: anon } = await anonClient().from("outfit_calendar_entries").select("id");
    expect(anon ?? []).toEqual([]);
  });

  it("removes an outfit's entries when the outfit is deleted", async () => {
    const extra = await saveOutfit(b, {
      name: "Temp",
      occasion: null,
      style: null,
      season: null,
      notes: null,
      items: [{ slot: "top", wardrobe_item_id: bw.top.id }],
    });
    await createEntry(b, entry(extra.id, "2026-10-01", "worn"));
    await deleteOutfit(b, extra.id);
    expect(await listEntries(b, "2026-10-01", "2026-10-31")).toEqual([]);
  });
});

describe.skipIf(!hasSupabase)("avatar profile", () => {
  let a: TestUser;
  let b: TestUser;

  beforeAll(async () => {
    [a, b] = await Promise.all([createTestUser("av-a"), createTestUser("av-b")]);
  });
  afterAll(async () => {
    await Promise.all([deleteTestUser(a), deleteTestUser(b)]);
  });

  it("requires consent before storing anything", async () => {
    const assetId = await storeWardrobeImage(
      a,
      await processUpload(await png()),
      "avatar_reference",
    );
    await expectServiceError(attachReferencePhoto(a, assetId), "validation");
    await expectServiceError(
      updateMeasurements(a, {
        measurement_unit: "cm",
        height: 170,
        chest: null,
        waist: null,
        hips: null,
        inseam: null,
      }),
      "validation",
    );
    expect(await getAvatarProfile(a)).toBeNull();
  });

  it("stores, replaces and deletes the reference photo and measurements", async () => {
    await giveAvatarConsent(a);
    const first = await storeWardrobeImage(a, await processUpload(await png()), "avatar_reference");
    await attachReferencePhoto(a, first);
    await updateMeasurements(a, {
      measurement_unit: "in",
      height: 68,
      chest: null,
      waist: 30,
      hips: null,
      inseam: null,
    });
    let profile = await getAvatarProfile(a);
    expect(profile?.photo?.assetId).toBe(first);
    expect(profile?.photo?.url).toMatch(/^http/);
    expect(profile).toMatchObject({
      unit: "in",
      measurements: { height: 68, waist: 30, chest: null },
    });

    const second = await storeWardrobeImage(
      a,
      await processUpload(await png()),
      "avatar_reference",
    );
    await attachReferencePhoto(a, second);
    const { data: oldRow } = await a.supabase.from("media_assets").select("id").eq("id", first);
    expect(oldRow).toEqual([]);
    const { data: oldFile } = await adminClient()
      .storage.from(WARDROBE_BUCKET)
      .list(a.userId, { search: first });
    expect(oldFile ?? []).toEqual([]);

    // B can't see A's avatar, its photo, or point their own profile at A's photo.
    const { data: bView } = await b.supabase.from("avatar_profiles").select("user_id");
    expect(bView).toEqual([]);
    const { data: path } = await a.supabase
      .from("media_assets")
      .select("storage_path")
      .eq("id", second)
      .single();
    const { data: stolen } = await b.supabase.storage
      .from(WARDROBE_BUCKET)
      .download(path!.storage_path);
    expect(stolen).toBeNull();
    await giveAvatarConsent(b);
    const { error: fkError } = await b.supabase
      .from("avatar_profiles")
      .update({ reference_asset_id: second })
      .eq("user_id", b.userId);
    expect(fkError).not.toBeNull();
    const { data: overwritten } = await b.supabase
      .from("avatar_profiles")
      .update({ height: 1 })
      .eq("user_id", a.userId)
      .select("user_id");
    expect(overwritten).toEqual([]);

    const res = await deleteAvatarProfile(a);
    expect(res.photoRemoved).toBe(true);
    expect(await getAvatarProfile(a)).toBeNull();
    const { data: files } = await adminClient()
      .storage.from(WARDROBE_BUCKET)
      .list(a.userId, { search: second });
    expect(files ?? []).toEqual([]);
    profile = await getAvatarProfile(b);
    expect(profile).not.toBeNull();
  });
});

describe.skipIf(!hasSupabase)("weather and AI providers (fakes)", () => {
  let a: TestUser;
  let b: TestUser;
  let aw: Awaited<ReturnType<typeof wardrobe>>;
  let seen: StylingRequest | null = null;

  beforeAll(async () => {
    [a, b] = await Promise.all([createTestUser("ai-a"), createTestUser("ai-b")]);
    [aw] = await Promise.all([wardrobe(a, "A"), wardrobe(b, "B")]);
  });
  afterEach(() => {
    setProvidersForTests({});
    setWeatherProviderForTests(undefined);
  });
  afterAll(async () => {
    await Promise.all([deleteTestUser(a), deleteTestUser(b)]);
  });

  const fakeWeather = (temp: number, fail = false) => ({
    providerName: "FakeWeather",
    searchPlaces: async () => [],
    getCurrent: async (place: { name: string }) => {
      if (fail) throw new WeatherUnavailableError();
      return {
        locationName: place.name,
        temperatureC: temp,
        feelsLikeC: temp,
        highC: temp + 2,
        lowC: temp - 2,
        precipitationMm: 0,
        precipitationChance: 0,
        weatherCode: 1,
        windKmh: 5,
        observedAtLocal: "2026-12-24T09:00",
        timezone: "Europe/London",
        fetchedAt: new Date().toISOString(),
        provider: "FakeWeather",
      };
    },
  });

  it("uses weather only when a place is chosen, and degrades gracefully", async () => {
    setWeatherProviderForTests(fakeWeather(3));
    expect((await getWeatherState(a)).status).toBe("no_location");
    await setWeatherLocation(a, {
      name: "London",
      latitude: 51.5085,
      longitude: -0.1257,
      timezone: "Europe/London",
    });
    const { data: row } = await a.supabase
      .from("user_preferences")
      .select("weather_latitude, weather_longitude")
      .eq("user_id", a.userId)
      .single();
    expect(Number(row!.weather_latitude)).toBe(51.51); // city-level only

    const cold = await getSuggestions(a, { seed: 0, weather: "1" });
    expect(cold.weather?.status).toBe("ok");
    expect(cold.suggestions[0]?.pieces.map((p) => p.item.id)).toContain(aw.coat.id);

    setWeatherProviderForTests(fakeWeather(3, true));
    const failed = await getSuggestions(a, { seed: 0, weather: "1" });
    expect(failed.weather?.status).toBe("unavailable");
    expect(failed.suggestions.length).toBeGreaterThan(0);

    setWeatherProviderForTests(null);
    expect((await getWeatherState(a)).status).toBe("off");
  });

  it("requires AI consent and validates classifier output", async () => {
    setProvidersForTests({
      classifier: {
        providerName: "FakeAI",
        classifyWardrobeImage: async (img) => {
          expect(img.base64.length).toBeGreaterThan(100);
          return {
            isClothing: true,
            name: "White shirt",
            category: "tops",
            subcategory: "not-a-type",
            colors: ["white", "ultraviolet"],
            pattern: null,
            seasons: [],
            occasions: ["work"],
            styleTags: [],
            confidence: "high",
          };
        },
      },
    });
    await expectServiceError(suggestItemDetails(a, aw.top.assetId), "validation");
    await grantAiConsent(a);
    const res = await suggestItemDetails(a, aw.top.assetId);
    expect(res.suggestion).toMatchObject({
      category: "tops",
      subcategory: null,
      colors: ["white"],
      occasions: ["work"],
    });
    // Another user's photo can't be sent.
    await grantAiConsent(b);
    await expectServiceError(suggestItemDetails(b, aw.top.assetId), "not_found");
    await withdrawAiConsent(a);
    await expectServiceError(suggestItemDetails(a, aw.top.assetId), "validation");
  });

  it("sends the stylist only the user's own inventory and drops invented outfits", async () => {
    await grantAiConsent(a);
    setProvidersForTests({
      stylist: {
        providerName: "FakeAI",
        generateStylingSuggestions: async (req) => {
          seen = req;
          const ref = (name: string) => req.items.find((i) => i.name === name)!.ref;
          return {
            reply: "Here are some ideas.",
            outfits: [
              {
                title: "Easy day",
                itemRefs: [ref("A shirt"), ref("A jeans"), ref("A sneakers")],
                explanation: "Simple.",
              },
              { title: "Made up", itemRefs: ["i999"], explanation: "Nope." },
              { title: "Half", itemRefs: [ref("A shirt")], explanation: "Incomplete." },
            ],
          };
        },
      },
    });
    const answer = await askStylist(a, "Something casual");
    expect(seen!.items.map((i) => i.name).sort()).toEqual([
      "A coat",
      "A jeans",
      "A shirt",
      "A sneakers",
    ]);
    expect(JSON.stringify(seen)).not.toContain(aw.top.id); // only opaque refs leave the server
    expect(answer.outfits).toHaveLength(1);
    expect(answer.discarded).toBe(2);
    expect(answer.outfits[0]!.pieces.map((p) => p.item.id).sort()).toEqual(
      [aw.top.id, aw.bottom.id, aw.shoes.id].sort(),
    );
  });

  it("includes calendar, weather and avatar data in the export", async () => {
    await createEntry(a, entry(aw.outfitId, "2026-12-01", "worn"));
    await giveAvatarConsent(a);
    const data = await exportUserData(a);
    expect(data.version).toBe(2);
    expect(data.outfit_calendar).toHaveLength(1);
    expect(data.avatar_profile).toMatchObject({ measurement_unit: "cm" });
    expect(data.preferences).toMatchObject({ weather_location_name: "London" });
  });
});
