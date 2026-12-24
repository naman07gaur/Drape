"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Check, Loader2, Send } from "lucide-react";
import {
  askStylistAction,
  saveStylistOutfitAction,
  type StylistAnswerView,
} from "@/server/actions/ai";
import type { OutfitSlot } from "@/domain/taxonomy";
import { OutfitComposition } from "@/components/outfits/outfit-composition";
import { Alert, Badge, SampleBadge } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";

const EXAMPLES = [
  "Something smart but comfortable for a long workday",
  "A relaxed weekend look using my favourites",
  "What can I wear to a friend's wedding?",
  "Help me wear my least-used pieces",
];

type Turn = { id: number; question: string; answer: StylistAnswerView };

function SaveIdea({ outfit }: { outfit: StylistAnswerView["outfits"][number] }) {
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (saved)
    return (
      <Link
        href={`/app/outfits/${saved}`}
        className="text-success inline-flex items-center gap-1 text-sm font-medium"
      >
        <Check aria-hidden className="h-4 w-4" /> Saved · view outfit
      </Link>
    );
  return (
    <div>
      <Button
        size="sm"
        variant="secondary"
        disabled={pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await saveStylistOutfitAction(
              outfit.title,
              outfit.explanation,
              outfit.pieces.map((p) => ({ slot: p.slot, wardrobe_item_id: p.id })),
            );
            if (res.ok) setSaved(res.data.id);
            else setError(res.error.message);
          })
        }
      >
        Save outfit
      </Button>
      {error && (
        <p role="alert" className="text-danger mt-1 text-xs">
          {error}
        </p>
      )}
    </div>
  );
}

export function StylistChat({ weatherLocation }: { weatherLocation: string | null }) {
  const [message, setMessage] = useState("");
  const [useWeather, setUseWeather] = useState(Boolean(weatherLocation));
  const [turns, setTurns] = useState<Turn[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const ask = (text: string) =>
    start(async () => {
      setError(null);
      const res = await askStylistAction(text, useWeather);
      if (!res.ok) {
        setError(res.error.message);
        return;
      }
      setTurns((t) => [{ id: Date.now(), question: text, answer: res.data }, ...t]);
      setMessage("");
    });

  return (
    <div className="space-y-8">
      <form
        className="border-line bg-card space-y-3 rounded-lg border p-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (message.trim().length >= 3) ask(message.trim());
        }}
      >
        <label htmlFor="stylist-q" className="text-sm font-medium">
          What do you need an outfit for?
        </label>
        <Textarea
          id="stylist-q"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={500}
          placeholder="e.g. Dinner with friends on Friday, somewhere a bit dressy"
          className="min-h-20"
        />
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setMessage(ex)}
              className="border-line-strong text-ink-2 hover:border-ink rounded-full border px-3 py-1 text-xs"
            >
              {ex}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {weatherLocation ? (
            <label className="text-ink-2 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={useWeather}
                onChange={(e) => setUseWeather(e.target.checked)}
                className="accent-ink h-4 w-4"
              />
              Consider today&apos;s weather in {weatherLocation}
            </label>
          ) : (
            <span />
          )}
          <Button type="submit" disabled={pending || message.trim().length < 3}>
            {pending ? (
              <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
            ) : (
              <Send aria-hidden className="h-4 w-4" />
            )}
            {pending ? "Thinking…" : "Ask the stylist"}
          </Button>
        </div>
        {pending && (
          <p className="text-muted text-xs" aria-live="polite">
            This can take up to a minute.
          </p>
        )}
      </form>

      {error && <Alert tone="error">{error}</Alert>}

      {turns.map((t) => (
        <section key={t.id} className="space-y-4" aria-label={`Answer to: ${t.question}`}>
          <p className="text-muted text-sm">
            You asked: <span className="text-ink">{t.question}</span>
          </p>
          <div className="space-y-2">
            <p className="flex flex-wrap items-center gap-2 text-xs">
              <Badge tone="accent">AI-generated</Badge>
              <span className="text-muted">
                by {t.answer.providerName}
                {t.answer.usedWeather ? ` · weather: ${t.answer.usedWeather}` : ""} · may be
                imperfect
              </span>
            </p>
            {t.answer.reply && (
              <p className="text-ink-2 text-sm whitespace-pre-line">{t.answer.reply}</p>
            )}
          </div>
          {t.answer.outfits.length > 0 && (
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {t.answer.outfits.map((o, i) => (
                <li key={i} className="border-line bg-card flex flex-col rounded-lg border p-4">
                  <OutfitComposition
                    pieces={o.pieces.map((p) => ({
                      key: p.id,
                      slot: p.slot as OutfitSlot,
                      name: p.name,
                      thumbUrl: p.thumbUrl,
                    }))}
                  />
                  <p className="mt-3 font-medium">{o.title}</p>
                  <p className="text-ink-2 mt-1 flex-1 text-sm">{o.explanation}</p>
                  <ul className="text-muted mt-2 text-xs">
                    {o.pieces.map((p) => (
                      <li key={p.id} className="flex items-center gap-1.5">
                        <Link href={`/app/wardrobe/${p.id}`} className="hover:underline">
                          {p.name}
                        </Link>
                        {p.isDemo && <SampleBadge />}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3">
                    <SaveIdea outfit={o} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          {t.answer.discarded > 0 && (
            <p className="text-muted text-xs">
              {t.answer.discarded === 1 ? "One idea was" : `${t.answer.discarded} ideas were`} left
              out because
              {t.answer.discarded === 1 ? " it" : " they"} didn&apos;t match pieces in your
              wardrobe.
            </p>
          )}
        </section>
      ))}
    </div>
  );
}
