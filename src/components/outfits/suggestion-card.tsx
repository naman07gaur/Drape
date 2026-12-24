"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Bookmark, Loader2, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { saveSuggestionAction, suggestionFeedbackAction } from "@/server/actions/outfits";
import { Button } from "@/components/ui/button";
import { SampleBadge } from "@/components/ui/feedback";
import { OutfitComposition } from "./outfit-composition";
import type { OutfitSlot } from "@/domain/taxonomy";

export type SuggestionCardData = {
  key: string;
  explanation: string;
  reasons: { code: string; text: string }[];
  pieces: {
    slot: OutfitSlot;
    id: string;
    name: string;
    thumbUrl: string | null;
    isDemo: boolean;
  }[];
};

export function SuggestionCard({
  suggestion,
  context,
  index,
}: {
  suggestion: SuggestionCardData;
  context: { occasion?: string; season?: string; style?: string };
  index: number;
}) {
  const router = useRouter();
  const [hidden, setHidden] = useState(false);
  const [liked, setLiked] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);
  const ids = suggestion.pieces.map((p) => p.id);

  if (hidden) {
    return (
      <li
        className="border-line text-muted flex items-center rounded-lg border border-dashed px-4 py-6 text-sm"
        aria-live="polite"
      >
        Dismissed. We won&apos;t suggest this combination again.
      </li>
    );
  }

  function run(kind: "save" | "liked" | "disliked" | "dismissed") {
    setError(null);
    setBusy(kind);
    start(async () => {
      if (kind === "save") {
        const res = await saveSuggestionAction(
          suggestion.pieces.map((p) => ({ slot: p.slot, wardrobe_item_id: p.id })),
          context,
        );
        if (res.ok) router.push(`/app/outfits/${res.data.id}?saved=1`);
        else setError(res.error.message);
      } else {
        const res = await suggestionFeedbackAction(ids, kind);
        if (!res.ok) setError(res.error.message);
        else if (kind === "liked") setLiked(true);
        else setHidden(true);
      }
      setBusy(null);
    });
  }

  const spinner = (k: string) =>
    busy === k ? <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" /> : null;

  return (
    <li className="border-line bg-card flex flex-col rounded-lg border p-3">
      <OutfitComposition
        pieces={suggestion.pieces.map((p) => ({
          key: p.id,
          slot: p.slot,
          name: p.name,
          thumbUrl: p.thumbUrl,
        }))}
      />
      <div className="flex flex-1 flex-col px-1 pt-4">
        <h3 className="sr-only">Suggestion {index + 1}</h3>
        <ul className="text-ink-2 space-y-0.5 text-xs">
          {suggestion.pieces.map((p) => (
            <li key={p.id} className="flex items-center gap-1.5 truncate">
              {p.name} {p.isDemo && <SampleBadge />}
            </li>
          ))}
        </ul>
        <p className="text-ink mt-3 text-sm">{suggestion.explanation}</p>
        {error && (
          <p role="alert" className="text-danger mt-2 text-xs">
            {error}
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-1 pt-4">
          <Button size="sm" onClick={() => run("save")} disabled={pending}>
            {spinner("save") ?? <Bookmark aria-hidden className="h-3.5 w-3.5" />} Save
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => run("liked")}
            disabled={pending || liked}
            aria-pressed={liked}
            aria-label="Like this suggestion"
          >
            {spinner("liked") ?? (
              <ThumbsUp aria-hidden className={liked ? "fill-ink h-3.5 w-3.5" : "h-3.5 w-3.5"} />
            )}
            {liked ? "Liked" : <span className="sr-only sm:not-sr-only">Like</span>}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => run("disliked")}
            disabled={pending}
            aria-label="Not for me"
          >
            {spinner("disliked") ?? <ThumbsDown aria-hidden className="h-3.5 w-3.5" />}
            <span className="sr-only sm:not-sr-only">Not for me</span>
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => run("dismissed")}
            disabled={pending}
            aria-label="Dismiss suggestion"
            className="ml-auto"
          >
            {spinner("dismissed") ?? <X aria-hidden className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>
    </li>
  );
}
