"use client";

/* eslint-disable @next/next/no-img-element -- local blob previews */
import Link from "next/link";
import { useActionState, useCallback, useEffect, useId, useRef, useState } from "react";
import { Check, ImagePlus, Loader2, RotateCcw, X } from "lucide-react";
import { createItemAction } from "@/server/actions/wardrobe";
import { precheckFile, UPLOAD_LIMITS } from "@/domain/image-validation";
import type { ActionResult } from "@/lib/result";
import { Alert } from "@/components/ui/feedback";
import { Button, LinkButton } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { ItemFields, readItemDraft } from "./item-fields";
import { SuggestDetails, type AiState } from "@/components/ai/suggest-details";
import { mergeSuggestion } from "@/domain/ai";
import type { WardrobeItem } from "@/server/services/wardrobe";
import { cn } from "@/lib/cn";

type Entry = {
  key: string;
  file: File;
  preview: string;
  status: "queued" | "uploading" | "uploaded" | "failed" | "saved";
  progress: number;
  assetId?: string;
  itemId?: string;
  error?: string;
};

type UploadResponse = ActionResult<{ assetId: string; previewUrl: string | null }>;

function uploadWithProgress(file: File, onProgress: (p: number) => void): Promise<UploadResponse> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/media/upload");
    xhr.responseType = "json";
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      const body = xhr.response as UploadResponse | null;
      if (body && typeof body === "object" && "ok" in body) resolve(body);
      else
        resolve({
          ok: false,
          error: { code: "internal", message: "Upload failed. Please try again." },
        });
    };
    xhr.onerror = () =>
      resolve({
        ok: false,
        error: { code: "internal", message: "Network error. Check your connection and retry." },
      });
    xhr.ontimeout = () =>
      resolve({
        ok: false,
        error: { code: "internal", message: "The upload timed out. Please retry." },
      });
    xhr.timeout = 120_000;
    const body = new FormData();
    body.append("file", file);
    xhr.send(body);
  });
}

export function AddItemsFlow({ ai }: { ai: AiState }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [rejections, setRejections] = useState<string[]>([]);
  const [sessionExpired, setSessionExpired] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  const patch = useCallback((key: string, p: Partial<Entry>) => {
    setEntries((list) => list.map((e) => (e.key === key ? { ...e, ...p } : e)));
  }, []);

  const startUpload = useCallback(
    async (entry: Entry) => {
      patch(entry.key, { status: "uploading", progress: 0, error: undefined });
      const res = await uploadWithProgress(entry.file, (progress) =>
        patch(entry.key, { progress }),
      );
      if (res.ok)
        patch(entry.key, { status: "uploaded", progress: 100, assetId: res.data.assetId });
      else {
        if (res.error.code === "unauthenticated") setSessionExpired(true);
        patch(entry.key, { status: "failed", error: res.error.message });
      }
    },
    [patch],
  );

  useEffect(() => {
    return () => entries.forEach((e) => URL.revokeObjectURL(e.preview));
    // Revoke previews only on unmount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onFiles(files: FileList | null) {
    if (!files?.length) return;
    const rejected: string[] = [];
    const accepted: Entry[] = [];
    for (const file of Array.from(files).slice(0, 12)) {
      const problem = precheckFile(file);
      if (problem) rejected.push(`${file.name}: ${problem}`);
      else
        accepted.push({
          key: crypto.randomUUID(),
          file,
          preview: URL.createObjectURL(file),
          status: "queued",
          progress: 0,
        });
    }
    setRejections(rejected);
    setEntries((list) => [...list, ...accepted]);
    // Upload sequentially to keep mobile connections responsive.
    void (async () => {
      for (const e of accepted) await startUpload(e);
    })();
    if (inputRef.current) inputRef.current.value = "";
  }

  function remove(key: string) {
    setEntries((list) => {
      const e = list.find((x) => x.key === key);
      if (e) URL.revokeObjectURL(e.preview);
      return list.filter((x) => x.key !== key);
    });
  }

  const current = entries.find((e) => e.status === "uploaded");
  const savedCount = entries.filter((e) => e.status === "saved").length;
  const busy = entries.some((e) => e.status === "uploading" || e.status === "queued");
  const allDone = entries.length > 0 && entries.every((e) => e.status === "saved");

  return (
    <div className="space-y-8">
      {sessionExpired && (
        <Alert tone="error" title="Your session has ended">
          <Link href="/login?next=/app/wardrobe/new" className="underline">
            Sign in again
          </Link>{" "}
          to keep uploading. Items you already saved are safe.
        </Alert>
      )}

      <div>
        <label
          htmlFor={inputId}
          className="border-line-strong bg-card hover:border-ink focus-within:outline-accent flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-6 py-10 text-center transition-colors focus-within:outline-2 focus-within:outline-offset-2"
        >
          <ImagePlus aria-hidden className="text-taupe mb-3 h-6 w-6" strokeWidth={1.5} />
          <span className="font-medium">
            {entries.length ? "Add more photos" : "Choose photos"}
          </span>
          <span className="text-muted mt-1 text-sm">
            {UPLOAD_LIMITS.label}. Up to 12 at a time. On a phone you can use the camera.
          </span>
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept={UPLOAD_LIMITS.acceptAttr}
            multiple
            className="sr-only"
            onChange={(e) => onFiles(e.target.files)}
          />
        </label>
        <p className="text-muted mt-2 text-xs">
          Photos are stored privately. We resize them and remove location and camera metadata.
        </p>
      </div>

      {rejections.length > 0 && (
        <Alert tone="error" title="Some files weren't added">
          <ul className="list-disc pl-4">
            {rejections.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </Alert>
      )}

      {entries.length > 0 && (
        <ul aria-label="Uploads" className="flex gap-3 overflow-x-auto pb-2">
          {entries.map((e, i) => (
            <li
              key={e.key}
              className={cn(
                "relative w-24 shrink-0",
                current?.key === e.key &&
                  "ring-ink ring-offset-paper rounded-md ring-2 ring-offset-2",
              )}
            >
              <img
                src={e.preview}
                alt={`Photo ${i + 1}`}
                className="aspect-[4/5] w-full rounded-md object-cover"
              />
              <div className="bg-ink/75 text-paper absolute inset-x-0 bottom-0 rounded-b-md px-1.5 py-1 text-[0.65rem]">
                {e.status === "uploading" || e.status === "queued" ? (
                  <span className="flex items-center gap-1" aria-live="polite">
                    <Loader2 aria-hidden className="h-3 w-3 animate-spin" />{" "}
                    {e.status === "queued" ? "Waiting" : `${e.progress}%`}
                  </span>
                ) : e.status === "failed" ? (
                  "Failed"
                ) : e.status === "saved" ? (
                  <span className="flex items-center gap-1">
                    <Check aria-hidden className="h-3 w-3" /> Saved
                  </span>
                ) : (
                  "Needs details"
                )}
              </div>
              {e.status === "uploading" && (
                <div
                  className="bg-ink/20 absolute inset-x-0 top-0 h-1 overflow-hidden rounded-t-md"
                  role="progressbar"
                  aria-valuenow={e.progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Uploading photo ${i + 1}`}
                >
                  <div
                    className="bg-accent h-full transition-[width]"
                    style={{ width: `${e.progress}%` }}
                  />
                </div>
              )}
              {e.status !== "saved" && e.status !== "uploading" && (
                <button
                  type="button"
                  onClick={() => remove(e.key)}
                  className="bg-card/90 text-ink absolute top-1 right-1 flex h-6 w-6 items-center justify-center rounded-full"
                  aria-label={`Remove photo ${i + 1}`}
                >
                  <X aria-hidden className="h-3.5 w-3.5" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {entries
        .filter((e) => e.status === "failed")
        .map((e) => (
          <Alert key={e.key} tone="error" title={`${e.file.name} didn't upload`}>
            <p>{e.error}</p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => void startUpload(e)}>
                <RotateCcw aria-hidden className="h-3.5 w-3.5" /> Retry
              </Button>
              <Button size="sm" variant="ghost" onClick={() => remove(e.key)}>
                Remove
              </Button>
            </div>
          </Alert>
        ))}

      {current && (
        <DetailsStep
          key={current.key}
          entry={current}
          index={entries.indexOf(current) + 1}
          total={entries.length}
          ai={ai}
          onSaved={(itemId) => patch(current.key, { status: "saved", itemId })}
        />
      )}

      {!current && busy && (
        <p className="text-ink-2 flex items-center gap-2 text-sm" aria-live="polite">
          <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> Uploading… you can add details as
          soon as a photo is ready.
        </p>
      )}

      {allDone && (
        <Alert
          tone="success"
          title={`${savedCount} ${savedCount === 1 ? "item" : "items"} added to your wardrobe`}
        >
          <div className="mt-3 flex flex-wrap gap-2">
            <LinkButton href="/app/wardrobe" size="sm">
              View wardrobe
            </LinkButton>
            <LinkButton href="/app/outfits/new" size="sm" variant="secondary">
              Build an outfit
            </LinkButton>
          </div>
        </Alert>
      )}
    </div>
  );
}

function DetailsStep({
  entry,
  index,
  total,
  ai,
  onSaved,
}: {
  entry: Entry;
  index: number;
  total: number;
  ai: AiState;
  onSaved: (itemId: string) => void;
}) {
  const [state, action] = useActionState(createItemAction, null);
  const formRef = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState<Partial<WardrobeItem> | undefined>(undefined);
  const [fieldsKey, setFieldsKey] = useState(0);
  useEffect(() => {
    if (state?.ok) onSaved(state.data.id);
  }, [state, onSaved]);
  const errors = state && !state.ok ? state.error.fieldErrors : undefined;

  return (
    <section
      aria-labelledby="details-heading"
      className="border-line bg-card grid gap-8 rounded-lg border p-5 sm:p-8 lg:grid-cols-[220px_1fr]"
    >
      <div>
        <img src={entry.preview} alt="" className="aspect-[4/5] w-full rounded-md object-cover" />
      </div>
      <form ref={formRef} action={action} className="space-y-6">
        <div>
          <p className="eyebrow mb-1">
            Item {index} of {total}
          </p>
          <h2 id="details-heading" className="text-display text-3xl">
            Describe this piece
          </h2>
        </div>
        {entry.assetId && (
          <SuggestDetails
            assetId={entry.assetId}
            ai={ai}
            onApply={(sug) => {
              if (!formRef.current) return;
              setDraft(mergeSuggestion(readItemDraft(formRef.current), sug));
              setFieldsKey((k) => k + 1);
            }}
          />
        )}
        {state && !state.ok && <Alert tone="error">{state.error.message}</Alert>}
        <input type="hidden" name="asset_id" value={entry.assetId} />
        <ItemFields
          key={fieldsKey}
          item={draft}
          errors={errors}
          idPrefix={`new-${entry.key.slice(0, 8)}`}
        />
        <SubmitButton size="lg" pendingLabel="Saving…">
          Save item
        </SubmitButton>
      </form>
    </section>
  );
}
