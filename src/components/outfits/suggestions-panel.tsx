import Link from "next/link";
import { RefreshCw, Shuffle } from "lucide-react";
import { OCCASIONS, SEASONS, STYLES } from "@/domain/taxonomy";
import type { RecommendationRequest } from "@/domain/schemas";
import type { SuggestionsResult } from "@/server/services/recommendations";
import { Select } from "@/components/ui/field";
import { Button, LinkButton } from "@/components/ui/button";
import { Alert, Badge } from "@/components/ui/feedback";
import { hrefWith } from "@/lib/query-string";
import { SuggestionCard } from "./suggestion-card";
import { WeatherCard } from "@/components/weather/weather-card";

export function SuggestionsPanel({
  request,
  result,
  weatherAvailable = false,
}: {
  request: RecommendationRequest;
  result: SuggestionsResult;
  /** A weather provider is configured on this server. */
  weatherAvailable?: boolean;
}) {
  const params = {
    occasion: request.occasion,
    season: request.season,
    style: request.style,
    weather: request.weather,
  };
  const regenerate = hrefWith("/app/outfits", { ...params, seed: request.seed + 1 }, { seed: 0 });
  const surprise = hrefWith("/app/outfits", { seed: (request.seed * 7 + 13) % 100_000 || 1 });
  const context = { occasion: request.occasion, season: request.season, style: request.style };

  return (
    <section aria-labelledby="suggestions-heading" className="mb-16">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="suggestions-heading" className="text-display text-3xl">
            Suggestions
          </h2>
          <p className="text-ink-2 mt-1 flex flex-wrap items-center gap-2 text-sm">
            <Badge>Rule-based</Badge> Combined from your own wardrobe using transparent styling
            rules, not AI.
          </p>
        </div>
      </div>

      <form
        method="get"
        action="/app/outfits"
        className="border-line bg-card mb-6 grid gap-3 rounded-lg border p-4 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto] sm:items-end"
      >
        {weatherAvailable && (
          <label className="text-ink-2 flex items-center gap-2 text-sm sm:col-span-4">
            <input
              type="checkbox"
              name="weather"
              value="1"
              defaultChecked={request.weather === "1"}
              className="accent-ink h-4 w-4"
            />
            Dress for today&apos;s weather
            <span className="text-muted text-xs">(a season you pick below takes priority)</span>
          </label>
        )}
        <FilterSelect
          name="occasion"
          label="Occasion"
          value={request.occasion}
          options={OCCASIONS}
        />
        <FilterSelect name="season" label="Season" value={request.season} options={SEASONS} />
        <FilterSelect name="style" label="Style" value={request.style} options={STYLES} />
        <div className="flex gap-2">
          <Button type="submit">Suggest</Button>
          <LinkButton href={surprise} variant="secondary" aria-label="Surprise me">
            <Shuffle aria-hidden className="h-4 w-4" />{" "}
            <span className="sm:sr-only lg:not-sr-only">Surprise me</span>
          </LinkButton>
        </div>
      </form>

      {result.weather && <WeatherCard state={result.weather} className="mb-6" />}

      {result.guidance.map((g) => (
        <Alert
          key={g.code}
          tone="info"
          className="mb-4"
          title={g.code === "add_footwear" ? "Tip" : "Not enough to work with yet"}
        >
          {g.message}{" "}
          <Link href="/app/wardrobe/new" className="font-medium underline underline-offset-4">
            Add items
          </Link>
        </Alert>
      ))}

      {result.suggestions.length > 0 && (
        <>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {result.suggestions.map((s, i) => (
              <SuggestionCard
                key={`${s.key}-${request.seed}`}
                index={i}
                context={context}
                suggestion={{
                  key: s.key,
                  explanation: s.explanation,
                  reasons: s.reasons,
                  pieces: s.pieces.map((p) => ({
                    slot: p.slot,
                    id: p.item.id,
                    name: p.item.name,
                    thumbUrl: p.item.image?.thumbUrl ?? null,
                    isDemo: p.item.isDemo,
                  })),
                }}
              />
            ))}
          </ul>
          <div className="mt-5">
            <LinkButton href={regenerate} variant="quiet" size="sm">
              <RefreshCw aria-hidden className="h-3.5 w-3.5" /> Show different combinations
            </LinkButton>
          </div>
        </>
      )}
    </section>
  );
}

function FilterSelect({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value?: string;
  options: readonly { id: string; label: string }[];
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={`s-${name}`} className="text-ink-2 text-xs font-medium">
        {label}
      </label>
      <Select id={`s-${name}`} name={name} defaultValue={value ?? ""}>
        <option value="">Any</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </Select>
    </div>
  );
}
