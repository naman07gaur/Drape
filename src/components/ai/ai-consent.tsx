"use client";

import { useState, useTransition } from "react";
import { ShieldCheck } from "lucide-react";
import { grantAiConsentAction, withdrawAiConsentAction } from "@/server/actions/ai";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";

/** What AI assistance sends, in plain words. Shown wherever consent is asked. */
export function AiDataNotice({ providerName }: { providerName: string }) {
  return (
    <ul className="text-ink-2 list-disc space-y-1 pl-5 text-sm">
      <li>
        <strong className="font-medium">Photo tagging</strong> sends the photo you choose (a resized
        copy with location and camera data already removed) to {providerName}.
      </li>
      <li>
        <strong className="font-medium">The stylist</strong> sends your question, a text list of
        your active pieces (names, roles, colours and tags; no photos) and your style preferences.
      </li>
      <li>Nothing is sent until you ask. Suggestions are never saved unless you save them.</li>
      <li>AI suggestions can be wrong. You can turn this off at any time in Settings.</li>
    </ul>
  );
}

export function AiConsentCard({
  providerName,
  compact = false,
}: {
  providerName: string;
  compact?: boolean;
}) {
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="border-line bg-paper-2 space-y-3 rounded-lg border p-4">
      <p className="flex items-center gap-2 text-sm font-medium">
        <ShieldCheck aria-hidden className="h-4 w-4" /> Turn on AI assistance
      </p>
      {!compact && <AiDataNotice providerName={providerName} />}
      {compact && (
        <p className="text-ink-2 text-sm">
          The photo is sent to {providerName} to suggest details. Nothing is sent until you ask.
        </p>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
          className="accent-ink mt-0.5 h-4 w-4"
        />
        I agree to send this data to {providerName} when I use AI features.
      </label>
      <Button
        size="sm"
        disabled={!agreed || pending}
        onClick={() =>
          start(async () => {
            setError(null);
            const res = await grantAiConsentAction();
            if (!res.ok) setError(res.error.message);
          })
        }
      >
        Turn on
      </Button>
    </div>
  );
}

export function WithdrawAiConsentButton() {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      {error && <Alert tone="error">{error}</Alert>}
      <Button
        variant="secondary"
        size="sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await withdrawAiConsentAction();
            if (!res.ok) setError(res.error.message);
          })
        }
      >
        Turn off AI assistance
      </Button>
    </div>
  );
}
