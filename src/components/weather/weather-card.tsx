import Link from "next/link";
import { CloudSun, MapPin } from "lucide-react";
import type { WeatherState } from "@/server/services/weather";
import { describeWeatherCode, localTimeOf } from "@/domain/weather";
import { Alert } from "@/components/ui/feedback";
import { cn } from "@/lib/cn";

/** Shows the weather used for suggestions, with its place, time and source (spec §8.9). */
export function WeatherCard({ state, className }: { state: WeatherState; className?: string }) {
  if (state.status === "off") return null;
  if (state.status === "no_location")
    return (
      <Alert tone="info" className={className} title="Set a city for weather">
        Choose a city in{" "}
        <Link href="/app/settings#weather-h" className="font-medium underline underline-offset-4">
          Settings
        </Link>{" "}
        to get suggestions for today&apos;s weather. We never use your device&apos;s location.
      </Alert>
    );
  if (state.status === "unavailable")
    return (
      <Alert tone="info" className={className} title="Weather unavailable">
        We couldn&apos;t get the weather for {state.locationName} just now, so these suggestions
        don&apos;t take it into account.
      </Alert>
    );

  const { snapshot: w, advice } = state;
  return (
    <div className={cn("border-line bg-card space-y-2 rounded-lg border px-4 py-3", className)}>
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <CloudSun aria-hidden className="text-ink-2 h-6 w-6" strokeWidth={1.5} />
        <span className="text-display text-3xl tabular-nums">{Math.round(w.temperatureC)}°C</span>
        <span className="text-ink-2 text-sm">
          {describeWeatherCode(w.weatherCode)}
          <span className="text-muted block text-xs">
            Feels like {Math.round(w.feelsLikeC)}°C
            {w.highC !== null &&
              w.lowC !== null &&
              ` · ${Math.round(w.lowC)}–${Math.round(w.highC)}°C today`}
            {w.precipitationChance !== null && ` · ${w.precipitationChance}% chance of rain`}
          </span>
        </span>
      </p>
      <p className="text-ink-2 text-sm">
        {advice.needsLayer ? "Cool enough for a layer." : "No layer needed."}
        {advice.note && ` ${advice.note}`}
      </p>
      <p className="text-muted flex items-center gap-1 text-xs">
        <MapPin aria-hidden className="h-3 w-3 shrink-0" />
        {w.locationName} · as of {localTimeOf(w.observedAtLocal)} local time · {w.provider}
      </p>
    </div>
  );
}
