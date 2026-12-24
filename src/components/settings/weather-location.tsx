"use client";

import { useState, useTransition } from "react";
import { MapPin, Search, X } from "lucide-react";
import {
  clearWeatherLocationAction,
  searchPlacesAction,
  setWeatherLocationAction,
} from "@/server/actions/weather";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";

type Place = {
  name: string;
  label: string;
  latitude: number;
  longitude: number;
  timezone: string | null;
};

/**
 * Choose a city for weather-aware suggestions. Only a place the user picks is
 * stored (city-level); the device's location is never requested.
 */
export function WeatherLocationForm({ current }: { current: string | null }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Place[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const search = () =>
    start(async () => {
      setError(null);
      setSaved(null);
      const res = await searchPlacesAction(query);
      if (res.ok) setResults(res.data);
      else {
        setResults(null);
        setError(res.error.message);
      }
    });

  const choose = (p: Place) =>
    start(async () => {
      setError(null);
      const res = await setWeatherLocationAction({
        name: p.name,
        latitude: p.latitude,
        longitude: p.longitude,
        timezone: p.timezone,
      });
      if (res.ok) {
        setResults(null);
        setQuery("");
        setSaved(p.label);
      } else setError(res.error.message);
    });

  const clear = () =>
    start(async () => {
      setError(null);
      const res = await clearWeatherLocationAction();
      if (res.ok) setSaved(null);
      else setError(res.error.message);
    });

  return (
    <div className="space-y-4">
      {current ? (
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <MapPin aria-hidden className="text-ink-2 h-4 w-4" />
          Weather location: <strong className="font-medium">{current}</strong>
          <Button size="sm" variant="ghost" onClick={clear} disabled={pending}>
            <X aria-hidden className="h-3.5 w-3.5" /> Remove
          </Button>
        </p>
      ) : (
        <p className="text-ink-2 text-sm">
          No weather location set. Weather-aware suggestions are off.
        </p>
      )}
      {saved && <Alert tone="success">Weather location set to {saved}.</Alert>}
      {error && <Alert tone="error">{error}</Alert>}
      <form
        role="search"
        className="flex max-w-md gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          search();
        }}
      >
        <label htmlFor="place-q" className="sr-only">
          Search for a city
        </label>
        <Input
          id="place-q"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={current ? "Change city…" : "Search for your city"}
          autoComplete="off"
          maxLength={80}
        />
        <Button type="submit" variant="secondary" disabled={pending || query.trim().length < 2}>
          <Search aria-hidden className="h-4 w-4" /> Search
        </Button>
      </form>
      {results && (
        <div aria-live="polite">
          {results.length === 0 ? (
            <p className="text-ink-2 text-sm">No places found. Try a different spelling.</p>
          ) : (
            <ul className="divide-line border-line max-w-md divide-y rounded-md border">
              {results.map((p) => (
                <li key={`${p.latitude},${p.longitude}`}>
                  <button
                    type="button"
                    onClick={() => choose(p)}
                    disabled={pending}
                    className="hover:bg-paper-2 w-full px-3 py-2.5 text-left text-sm"
                  >
                    {p.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
