"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "./button";
import type { ActionResult } from "@/lib/result";

/** Native <dialog> confirmation: focus-trapped, Esc to close, accessible by default. */
export function ConfirmDialog({
  triggerLabel,
  triggerClassName,
  title,
  body,
  confirmLabel,
  onConfirm,
  tone = "danger",
}: {
  triggerLabel: ReactNode;
  triggerClassName?: string;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  onConfirm: () => Promise<ActionResult<unknown> | void>;
  tone?: "danger" | "primary";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <>
      <Button
        variant="ghost"
        className={triggerClassName}
        onClick={() => {
          setError(null);
          ref.current?.showModal();
        }}
      >
        {triggerLabel}
      </Button>
      <dialog
        ref={ref}
        aria-labelledby="confirm-title"
        className="border-line bg-card text-ink backdrop:bg-ink/40 m-auto w-[min(92vw,26rem)] rounded-lg border p-6 shadow-[var(--shadow-soft)]"
      >
        <h2 id="confirm-title" className="text-display text-2xl">
          {title}
        </h2>
        <div className="text-ink-2 mt-2 text-sm">{body}</div>
        {error && (
          <p role="alert" className="text-danger mt-3 text-sm">
            {error}
          </p>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => ref.current?.close()} disabled={pending}>
            Cancel
          </Button>
          <Button
            variant={tone === "danger" ? "danger" : "primary"}
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await onConfirm();
                if (res && !res.ok) setError(res.error.message);
                else ref.current?.close();
              })
            }
          >
            {pending && <Loader2 aria-hidden className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </Button>
        </div>
      </dialog>
    </>
  );
}
