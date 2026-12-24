"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { weatherLocationSchema } from "@/domain/schemas";
import { fail, type ActionResult } from "@/lib/result";
import { rateLimit } from "@/server/rate-limit";
import { runAuthed } from "./run";
import { searchPlaces, setWeatherLocation } from "@/server/services/weather";
import { ServiceError } from "@/server/log";
import type { Place } from "@/server/providers/weather";

export async function searchPlacesAction(query: string): Promise<ActionResult<Place[]>> {
  const parsed = z.string().trim().min(2, "Type at least two letters.").max(80).safeParse(query);
  if (!parsed.success)
    return fail("validation", parsed.error.issues[0]?.message ?? "Invalid search.");
  return runAuthed("weather.search", async (auth) => {
    if (!rateLimit(`places:${auth.userId}`, 30, 60_000).ok)
      throw new ServiceError("rate_limited", "Too many searches. Wait a moment and try again.");
    return searchPlaces(parsed.data);
  });
}

export async function setWeatherLocationAction(place: unknown): Promise<ActionResult<null>> {
  const parsed = weatherLocationSchema.safeParse(place);
  if (!parsed.success) return fail("validation", "Choose a place from the list.");
  const result = await runAuthed("weather.setLocation", async (auth) => {
    await setWeatherLocation(auth, parsed.data);
    return null;
  });
  if (result.ok) revalidatePath("/app", "layout");
  return result;
}

export async function clearWeatherLocationAction(): Promise<ActionResult<null>> {
  const result = await runAuthed("weather.clearLocation", async (auth) => {
    await setWeatherLocation(auth, null);
    return null;
  });
  if (result.ok) revalidatePath("/app", "layout");
  return result;
}
