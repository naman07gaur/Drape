import "server-only";
import { z } from "zod";
import type { WeatherSnapshot } from "@/domain/weather";
import { logError } from "@/server/log";

/**
 * Weather provider adapter (spec §8.9). Server-side only. The default provider
 * is Open-Meteo: no key needed for non-commercial use; set OPEN_METEO_API_KEY to
 * use the commercial endpoints. WEATHER_PROVIDER=none turns weather off.
 */
export type Place = {
  name: string;
  /** e.g. "Pune, Maharashtra, India" */
  label: string;
  latitude: number;
  longitude: number;
  timezone: string | null;
};

export interface WeatherProvider {
  readonly providerName: string;
  searchPlaces(query: string, signal: AbortSignal): Promise<Place[]>;
  getCurrent(
    place: { name: string; latitude: number; longitude: number },
    signal: AbortSignal,
  ): Promise<WeatherSnapshot>;
}

export class WeatherUnavailableError extends Error {
  constructor(message = "Weather is unavailable right now.") {
    super(message);
    this.name = "WeatherUnavailableError";
  }
}

const TIMEOUT_MS = 6000;
const CACHE_MS = 20 * 60 * 1000;

const geocodeSchema = z.object({
  results: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        timezone: z.string().max(64).optional(),
        country: z.string().max(80).optional(),
        admin1: z.string().max(120).optional(),
      }),
    )
    .optional()
    .default([]),
});

const forecastSchema = z.object({
  timezone: z.string().max(64).optional(),
  current: z.object({
    time: z.string().max(32),
    temperature_2m: z.number(),
    apparent_temperature: z.number(),
    precipitation: z.number().min(0),
    weather_code: z.number().int(),
    wind_speed_10m: z.number().optional(),
  }),
  daily: z
    .object({
      temperature_2m_max: z.array(z.number().nullable()),
      temperature_2m_min: z.array(z.number().nullable()),
      precipitation_probability_max: z.array(z.number().nullable()).optional(),
    })
    .optional(),
});

async function getJson(url: string, outer: AbortSignal): Promise<unknown> {
  const signal = AbortSignal.any([outer, AbortSignal.timeout(TIMEOUT_MS)]);
  let res: Response;
  try {
    res = await fetch(url, { signal, cache: "no-store", headers: { Accept: "application/json" } });
  } catch (error) {
    logError("weather.fetch", error);
    throw new WeatherUnavailableError();
  }
  if (!res.ok) {
    logError("weather.status", new Error(`HTTP ${res.status}`));
    throw new WeatherUnavailableError();
  }
  return res.json();
}

const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

class OpenMeteoProvider implements WeatherProvider {
  readonly providerName = "Open-Meteo";
  private readonly cache = new Map<string, { at: number; value: WeatherSnapshot }>();

  constructor(private readonly apiKey: string | undefined) {}

  private url(kind: "geocoding" | "forecast", path: string, params: Record<string, string>) {
    const host =
      kind === "geocoding"
        ? this.apiKey
          ? "https://customer-geocoding-api.open-meteo.com"
          : "https://geocoding-api.open-meteo.com"
        : this.apiKey
          ? "https://customer-api.open-meteo.com"
          : "https://api.open-meteo.com";
    const qs = new URLSearchParams({ ...params, ...(this.apiKey ? { apikey: this.apiKey } : {}) });
    return `${host}${path}?${qs}`;
  }

  async searchPlaces(query: string, signal: AbortSignal): Promise<Place[]> {
    const raw = await getJson(
      this.url("geocoding", "/v1/search", {
        name: query,
        count: "6",
        language: "en",
        format: "json",
      }),
      signal,
    );
    const parsed = geocodeSchema.safeParse(raw);
    if (!parsed.success) {
      logError("weather.geocode.schema", parsed.error);
      throw new WeatherUnavailableError();
    }
    return parsed.data.results.map((r) => ({
      name: r.name,
      label: [r.name, r.admin1 !== r.name ? r.admin1 : null, r.country].filter(Boolean).join(", "),
      // City-level precision is all we keep.
      latitude: round(r.latitude),
      longitude: round(r.longitude),
      timezone: r.timezone ?? null,
    }));
  }

  async getCurrent(
    place: { name: string; latitude: number; longitude: number },
    signal: AbortSignal,
  ): Promise<WeatherSnapshot> {
    const key = `${round(place.latitude)}:${round(place.longitude)}`;
    const hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return { ...hit.value, locationName: place.name };

    const raw = await getJson(
      this.url("forecast", "/v1/forecast", {
        latitude: String(round(place.latitude)),
        longitude: String(round(place.longitude)),
        current: "temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m",
        daily: "temperature_2m_max,temperature_2m_min,precipitation_probability_max",
        timezone: "auto",
        forecast_days: "1",
      }),
      signal,
    );
    const parsed = forecastSchema.safeParse(raw);
    if (!parsed.success) {
      logError("weather.forecast.schema", parsed.error);
      throw new WeatherUnavailableError();
    }
    const { current, daily } = parsed.data;
    const value: WeatherSnapshot = {
      locationName: place.name,
      temperatureC: current.temperature_2m,
      feelsLikeC: current.apparent_temperature,
      highC: daily?.temperature_2m_max[0] ?? null,
      lowC: daily?.temperature_2m_min[0] ?? null,
      precipitationMm: current.precipitation,
      precipitationChance: daily?.precipitation_probability_max?.[0] ?? null,
      weatherCode: current.weather_code,
      windKmh: current.wind_speed_10m ?? null,
      observedAtLocal: current.time,
      timezone: parsed.data.timezone ?? null,
      fetchedAt: new Date().toISOString(),
      provider: this.providerName,
    };
    this.cache.set(key, { at: Date.now(), value });
    if (this.cache.size > 2000) this.cache.clear();
    return value;
  }
}

let provider: WeatherProvider | null | undefined;

/** The configured weather provider, or null when weather is turned off. */
export function getWeatherProvider(): WeatherProvider | null {
  if (provider !== undefined) return provider;
  const choice = (process.env.WEATHER_PROVIDER ?? "open-meteo").trim().toLowerCase();
  provider =
    choice === "open-meteo"
      ? new OpenMeteoProvider(process.env.OPEN_METEO_API_KEY || undefined)
      : null;
  return provider;
}

/** For tests. */
export function setWeatherProviderForTests(p: WeatherProvider | null | undefined) {
  provider = p;
}
