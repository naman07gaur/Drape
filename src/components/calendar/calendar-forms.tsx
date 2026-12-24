"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { Check, Trash2, X } from "lucide-react";
import {
  addCalendarEntryAction,
  deleteCalendarEntryAction,
  setCalendarStatusAction,
} from "@/server/actions/calendar";
import { CALENDAR_STATUS_LABELS, type CalendarStatus } from "@/domain/calendar";
import { Alert } from "@/components/ui/feedback";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

type OutfitOption = { id: string; name: string; isDemo: boolean };

/**
 * Plan an outfit for a day, or log that it was worn. Either the outfit is fixed
 * (outfit page) or chosen from a list (calendar day panel).
 */
export function AddToCalendarForm({
  outfitId,
  outfits,
  defaultDay,
  today,
  idPrefix = "cal",
  compact = false,
}: {
  outfitId?: string;
  outfits?: OutfitOption[];
  defaultDay: string;
  today: string;
  idPrefix?: string;
  compact?: boolean;
}) {
  const [state, action] = useActionState(addCalendarEntryAction, null);
  const [day, setDay] = useState(defaultDay);
  const [status, setStatus] = useState<CalendarStatus>(defaultDay < today ? "worn" : "planned");
  const formRef = useRef<HTMLFormElement>(null);
  const errors = state && !state.ok ? state.error.fieldErrors : undefined;

  // Past days default to "worn", future days to "planned"; the user can still change it.
  const onDayChange = (value: string) => {
    setDay(value);
    if (!value) return;
    if (value < today) setStatus("worn");
    else if (value > today) setStatus("planned");
  };

  useEffect(() => {
    if (state?.ok && outfits) formRef.current?.reset();
  }, [state, outfits]);

  return (
    <form ref={formRef} action={action} className="space-y-4">
      {state?.ok && (
        <Alert tone="success">
          {status === "worn" ? "Logged as worn." : "Added to your calendar."}
        </Alert>
      )}
      {state && !state.ok && !errors?.entry_date && !errors?.outfit_id && (
        <Alert tone="error">{state.error.message}</Alert>
      )}
      {outfitId ? (
        <input type="hidden" name="outfit_id" value={outfitId} />
      ) : (
        <Field label="Outfit" htmlFor={`${idPrefix}-outfit`} error={errors?.outfit_id}>
          <Select id={`${idPrefix}-outfit`} name="outfit_id" defaultValue="" required>
            <option value="" disabled>
              Choose an outfit
            </option>
            {outfits?.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
                {o.isDemo ? " (sample)" : ""}
              </option>
            ))}
          </Select>
        </Field>
      )}
      <div className={cn("grid gap-4", compact ? "grid-cols-2" : "sm:grid-cols-2")}>
        <Field label="Date" htmlFor={`${idPrefix}-date`} error={errors?.entry_date}>
          <Input
            id={`${idPrefix}-date`}
            type="date"
            name="entry_date"
            min="2000-01-01"
            max="2100-12-31"
            value={day}
            onChange={(e) => onDayChange(e.target.value)}
            required
          />
        </Field>
        <Field label="Status" htmlFor={`${idPrefix}-status`}>
          <Select
            id={`${idPrefix}-status`}
            name="status"
            value={status}
            onChange={(e) => setStatus(e.target.value as CalendarStatus)}
          >
            <option value="planned">Planned</option>
            <option value="worn">Worn</option>
          </Select>
        </Field>
      </div>
      <SubmitButton pendingLabel="Saving…" variant={compact ? "secondary" : "primary"}>
        {status === "worn" ? "Log as worn" : "Add to calendar"}
      </SubmitButton>
    </form>
  );
}

/** Confirm a planned day as worn / not worn, or remove the entry. */
export function EntryControls({
  entryId,
  status,
  outfitId,
  isPast,
}: {
  entryId: string;
  status: CalendarStatus;
  outfitId?: string;
  isPast: boolean;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<{ ok: boolean; error?: { message: string } }>) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (!res.ok) setError(res.error?.message ?? "Something went wrong.");
    });

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {status !== "worn" && (isPast || status === "skipped") && (
        <Button
          size="sm"
          variant="secondary"
          disabled={pending}
          onClick={() => run(() => setCalendarStatusAction(entryId, "worn", outfitId))}
        >
          <Check aria-hidden className="h-3.5 w-3.5" /> I wore this
        </Button>
      )}
      {status === "planned" && isPast && (
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => run(() => setCalendarStatusAction(entryId, "skipped", outfitId))}
        >
          <X aria-hidden className="h-3.5 w-3.5" /> Didn&apos;t wear
        </Button>
      )}
      {status !== "planned" && !isPast && (
        <Button
          size="sm"
          variant="ghost"
          disabled={pending}
          onClick={() => run(() => setCalendarStatusAction(entryId, "planned", outfitId))}
        >
          Mark as planned
        </Button>
      )}
      <Button
        size="sm"
        variant="ghost"
        className="text-danger hover:bg-danger-soft"
        disabled={pending}
        aria-label="Remove from calendar"
        onClick={() => run(() => deleteCalendarEntryAction(entryId, outfitId))}
      >
        <Trash2 aria-hidden className="h-3.5 w-3.5" /> Remove
      </Button>
      {error && (
        <p role="alert" className="text-danger w-full text-xs">
          {error}
        </p>
      )}
    </div>
  );
}

export function StatusPill({ status }: { status: CalendarStatus }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-[0.6875rem] font-medium",
        status === "worn" && "bg-success-soft text-success",
        status === "planned" && "bg-accent-soft text-accent",
        status === "skipped" && "bg-paper-2 text-muted",
      )}
    >
      {CALENDAR_STATUS_LABELS[status]}
    </span>
  );
}
