/**
 * Weather → wardrobe terms (spec §8.9). Pure and provider-independent: the
 * provider adapter produces a WeatherSnapshot, this module decides which season
 * tags suit it and whether a layer is worth adding.
 */
import type { RecoWeather } from "./recommendations/engine";

export type WeatherSnapshot = {
  locationName: string;
  temperatureC: number;
  feelsLikeC: number;
  highC: number | null;
  lowC: number | null;
  precipitationMm: number;
  precipitationChance: number | null;
  weatherCode: number;
  windKmh: number | null;
  /** Local time at the location, as reported by the provider ("YYYY-MM-DDTHH:mm"). */
  observedAtLocal: string;
  timezone: string | null;
  /** When we fetched it (ISO instant). */
  fetchedAt: string;
  provider: string;
};

export type TemperaturePreference = "runs_cold" | "neutral" | "runs_warm" | null;

/** WMO weather interpretation codes, grouped. */
export function describeWeatherCode(code: number): string {
  if (code === 0) return "Clear";
  if (code === 1) return "Mostly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Fog";
  if (code >= 51 && code <= 57) return "Drizzle";
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return "Rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "Snow";
  if (code >= 95) return "Thunderstorm";
  return "Mixed";
}

export function isWet(
  w: Pick<WeatherSnapshot, "weatherCode" | "precipitationMm" | "precipitationChance">,
) {
  const c = w.weatherCode;
  const wetCode = (c >= 51 && c <= 67) || (c >= 71 && c <= 86) || c >= 95;
  return wetCode || w.precipitationMm >= 0.2 || (w.precipitationChance ?? 0) >= 50;
}

/** Comfort shift in °C: people who run cold experience the same weather as colder. */
const PREFERENCE_SHIFT: Record<Exclude<TemperaturePreference, null>, number> = {
  runs_cold: -3,
  neutral: 0,
  runs_warm: 3,
};

export const WEATHER_BANDS = {
  /** Below this (felt) temperature: winter clothes. */
  winterBelow: 8,
  /** Below this: a layer is worth adding. */
  layerBelow: 16,
  /** At or above this: summer clothes. */
  summerFrom: 24,
} as const;

export type WeatherAdvice = RecoWeather & {
  feltC: number;
  wet: boolean;
  /** Plain-language note for the UI, e.g. "Rain is likely: an umbrella may help." */
  note: string | null;
};

export function weatherAdvice(
  w: WeatherSnapshot,
  preference: TemperaturePreference = null,
): WeatherAdvice {
  const shift = preference ? PREFERENCE_SHIFT[preference] : 0;
  // Plan for the cooler of "feels like now" and the day's low, weighted to now.
  const basis =
    w.lowC === null ? w.feelsLikeC : Math.min(w.feelsLikeC, (w.feelsLikeC + w.lowC) / 2);
  const felt = Math.round((basis + shift) * 10) / 10;
  let seasons: string[];
  if (felt < WEATHER_BANDS.winterBelow) seasons = ["winter"];
  else if (felt < WEATHER_BANDS.layerBelow) seasons = ["autumn", "winter", "spring"];
  else if (felt < WEATHER_BANDS.summerFrom) seasons = ["spring", "autumn", "summer"];
  else seasons = ["summer"];
  const wet = isWet(w);
  const summary = `${Math.round(w.temperatureC)}°C${wet ? " and wet" : ""} in ${w.locationName}`;
  return {
    seasons,
    needsLayer: felt < WEATHER_BANDS.layerBelow,
    summary,
    feltC: felt,
    wet,
    note: wet
      ? "Rain or snow is likely: an umbrella or water-resistant shoes may help."
      : felt >= 30
        ? "It's hot: light, breathable fabrics will be most comfortable."
        : null,
  };
}

/** e.g. "14:00" from "2026-12-24T14:00". */
export function localTimeOf(observedAtLocal: string): string {
  return /T(\d{2}:\d{2})/.exec(observedAtLocal)?.[1] ?? observedAtLocal;
}
