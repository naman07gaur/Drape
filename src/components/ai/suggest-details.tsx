"use client";

import { useState, useTransition } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { suggestItemDetailsAction } from "@/server/actions/ai";
import type { ItemSuggestion } from "@/domain/ai";
import {
  COLORS,
  OCCASIONS,
  PATTERNS,
  SEASONS,
  STYLES,
  categoryLabel,
  optionLabel,
  subcategoryLabel,
} from "@/domain/taxonomy";
import { Alert, Badge } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { AiConsentCard } from "./ai-consent";

export type AiState = { configured: boolean; consented: boolean; providerName: string | null };

/**
 * "Suggest details with AI" for one uploaded photo. Suggestions only fill fields
 * the user left blank, and nothing is saved until the user saves the form.
 */
export function SuggestDetails({
  assetId,
  ai,
  onApply,
}: {
  assetId: string;
  ai: AiState;
  onApply: (s: ItemSuggestion) => void;
}) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<
    { kind: "ok"; s: ItemSuggestion } | { kind: "none" } | { kind: "error"; message: string } | null
  >(null);

  if (!ai.configured)
    return (
      <p className="text-muted text-xs">
        AI tagging isn&apos;t set up on this server. Enter the details yourself; only name and
        category are required.
      </p>
    );
  if (!ai.consented)
    return <AiConsentCard providerName={ai.providerName ?? "the AI provider"} compact />;

  const s = result?.kind === "ok" ? result.s : null;
  const summary = s
    ? [
        s.name,
        s.category &&
          [categoryLabel(s.category), subcategoryLabel(s.category, s.subcategory)]
            .filter(Boolean)
            .join(" · "),
        s.colors.map((c) => optionLabel(COLORS, c)).join(", "),
        optionLabel(PATTERNS, s.pattern),
        s.seasons.map((x) => optionLabel(SEASONS, x)).join(", "),
        s.occasions.map((x) => optionLabel(OCCASIONS, x)).join(", "),
        s.styleTags.map((x) => optionLabel(STYLES, x)).join(", "),
      ].filter(Boolean)
    : [];

  return (
    <div className="space-y-3" aria-live="polite">
      <Button
        variant="secondary"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await suggestItemDetailsAction(assetId);
            if (!res.ok) setResult({ kind: "error", message: res.error.message });
            else if (!res.data.suggestion) setResult({ kind: "none" });
            else setResult({ kind: "ok", s: res.data.suggestion });
          })
        }
      >
        {pending ? (
          <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
        ) : (
          <Sparkles aria-hidden className="h-4 w-4" />
        )}
        {pending ? "Looking at your photo…" : "Suggest details with AI"}
      </Button>
      {result?.kind === "error" && <Alert tone="error">{result.message}</Alert>}
      {result?.kind === "none" && (
        <Alert tone="info">
          This doesn&apos;t look like a clothing item to the AI. Enter the details yourself.
        </Alert>
      )}
      {s && (
        <div className="border-line bg-paper-2 space-y-2 rounded-md border p-3 text-sm">
          <p className="flex flex-wrap items-center gap-2 font-medium">
            <Badge tone="accent">AI suggestion</Badge>
            <span className="text-muted text-xs font-normal">
              {s.confidence === "high"
                ? "Fairly confident"
                : s.confidence === "medium"
                  ? "Somewhat confident"
                  : "Not very confident"}
              {" · check before saving"}
            </span>
          </p>
          {summary.length ? (
            <p className="text-ink-2">{summary.join(" · ")}</p>
          ) : (
            <p className="text-ink-2">No details could be suggested for this photo.</p>
          )}
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={() => {
                onApply(s);
                setResult(null);
              }}
              disabled={summary.length === 0}
            >
              Fill in blank fields
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setResult(null)}>
              Dismiss
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
