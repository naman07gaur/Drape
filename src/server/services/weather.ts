import "server-only";
import type { UserScope } from "@/server/supabase/types";
import type { WeatherLocationInput } from "@/domain/schemas";
import {
  weatherAdvice,
  type TemperaturePreference,
  type WeatherAdvice,
  type WeatherSnapshot,
} from "@/domain/weather";
import {
  getWeatherProvider,
  WeatherUnavailableError,
  type Place,
} from "@/server/providers/weather";
import { getPreferences, type Preferences } from "./profile";
import { logError, ServiceError } from "@/server/log";

export type WeatherState =
  | { status: "off" }
  | { status: "no_location"; providerName: string }
  | { status: "unavailable"; locationName: string; providerName: string }
  | {
      status: "ok";
      snapshot: WeatherSnapshot;
      advice: WeatherAdvice;
      providerName: string;
    };

/**
 * Current weather for the user's chosen place. Never throws: weather is optional
 * and a failure must not block the rest of the page (spec §8.9).
 */
export async function getWeatherState(
  scope: UserScope,
  prefs?: Preferences,
): Promise<WeatherState> {
  const provider = getWeatherProvider();
  if (!provider) return { status: "off" };
  let preferences = prefs;
  try {
    preferences ??= await getPreferences(scope);
  } catch {
    return { status: "off" };
  }
  const location = preferences.weatherLocation;
  if (!location) return { status: "no_location", providerName: provider.providerName };
  try {
    const snapshot = await provider.getCurrent(location, AbortSignal.timeout(8000));
    return {
      status: "ok",
      snapshot,
      advice: weatherAdvice(snapshot, preferences.temperaturePreference as TemperaturePreference),
      providerName: provider.providerName,
    };
  } catch (error) {
    if (!(error instanceof WeatherUnavailableError)) logError("weather.current", error);
    return {
      status: "unavailable",
      locationName: location.name,
      providerName: provider.providerName,
    };
  }
}

export async function searchPlaces(query: string): Promise<Place[]> {
  const provider = getWeatherProvider();
  if (!provider) throw new ServiceError("validation", "Weather isn't available on this server.");
  try {
    return await provider.searchPlaces(query, AbortSignal.timeout(8000));
  } catch (error) {
    if (error instanceof WeatherUnavailableError)
      throw new ServiceError("storage", "Place search is unavailable right now. Try again soon.");
    throw error;
  }
}

export async function setWeatherLocation(
  { supabase, userId }: UserScope,
  input: WeatherLocationInput | null,
): Promise<void> {
  const { error } = await supabase
    .from("user_preferences")
    .update({
      weather_location_name: input?.name ?? null,
      // City-level only.
      weather_latitude: input ? Math.round(input.latitude * 100) / 100 : null,
      weather_longitude: input ? Math.round(input.longitude * 100) / 100 : null,
      weather_timezone: input?.timezone ?? null,
    })
    .eq("user_id", userId);
  if (error) {
    logError("weather.location.save", error);
    throw error;
  }
}
