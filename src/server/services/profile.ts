import "server-only";
import type { UserScope as AuthContext } from "@/server/supabase/types";
import type { PreferencesInput, ProfileInput } from "@/domain/schemas";
import { logError } from "@/server/log";

export type Profile = {
  displayName: string | null;
  countryCode: string | null;
  city: string | null;
  onboardingCompletedAt: string | null;
};

export type Preferences = {
  preferredStyles: string[];
  preferredColors: string[];
  commonOccasions: string[];
  temperaturePreference: string | null;
  /** City-level place the user chose for weather; null = weather not set up. */
  weatherLocation: {
    name: string;
    latitude: number;
    longitude: number;
    timezone: string | null;
  } | null;
  /** When the user agreed to AI-assisted features (photos/inventory sent to the provider). */
  aiConsent: { version: string; at: string } | null;
};

export const EMPTY_PREFERENCES: Preferences = {
  preferredStyles: [],
  preferredColors: [],
  commonOccasions: [],
  temperaturePreference: null,
  weatherLocation: null,
  aiConsent: null,
};

export async function getProfile({ supabase, userId }: AuthContext): Promise<Profile> {
  const { data, error } = await supabase
    .from("profiles")
    .select("display_name, country_code, city, onboarding_completed_at")
    .eq("id", userId)
    .maybeSingle();
  if (error) {
    logError("profile.get", error);
    throw error;
  }
  return {
    displayName: data?.display_name ?? null,
    countryCode: data?.country_code ?? null,
    city: data?.city ?? null,
    onboardingCompletedAt: data?.onboarding_completed_at ?? null,
  };
}

export async function getPreferences({ supabase, userId }: AuthContext): Promise<Preferences> {
  const { data, error } = await supabase
    .from("user_preferences")
    .select(
      "preferred_styles, preferred_colors, common_occasions, temperature_preference, weather_location_name, weather_latitude, weather_longitude, weather_timezone, ai_consent_version, ai_consented_at",
    )
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    logError("preferences.get", error);
    throw error;
  }
  if (!data) return EMPTY_PREFERENCES;
  return {
    preferredStyles: data.preferred_styles,
    preferredColors: data.preferred_colors,
    commonOccasions: data.common_occasions,
    temperaturePreference: data.temperature_preference,
    weatherLocation:
      data.weather_location_name &&
      data.weather_latitude !== null &&
      data.weather_longitude !== null
        ? {
            name: data.weather_location_name,
            latitude: Number(data.weather_latitude),
            longitude: Number(data.weather_longitude),
            timezone: data.weather_timezone,
          }
        : null,
    aiConsent:
      data.ai_consent_version && data.ai_consented_at
        ? { version: data.ai_consent_version, at: data.ai_consented_at }
        : null,
  };
}

export async function updateProfile({ supabase, userId }: AuthContext, input: ProfileInput) {
  const { error } = await supabase.from("profiles").update(input).eq("id", userId);
  if (error) {
    logError("profile.update", error);
    throw error;
  }
}

export async function updatePreferences(
  { supabase, userId }: AuthContext,
  input: PreferencesInput,
) {
  const { error } = await supabase.from("user_preferences").update(input).eq("user_id", userId);
  if (error) {
    logError("preferences.update", error);
    throw error;
  }
}

/** Idempotent: keeps the first completion timestamp. */
export async function completeOnboarding({ supabase, userId }: AuthContext) {
  const { error } = await supabase
    .from("profiles")
    .update({ onboarding_completed_at: new Date().toISOString() })
    .eq("id", userId)
    .is("onboarding_completed_at", null);
  if (error) {
    logError("profile.completeOnboarding", error);
    throw error;
  }
}
