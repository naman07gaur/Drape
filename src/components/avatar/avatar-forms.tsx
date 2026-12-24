"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2, Upload } from "lucide-react";
import {
  deleteAvatarProfileAction,
  giveAvatarConsentAction,
  removeReferencePhotoAction,
  saveMeasurementsAction,
} from "@/server/actions/avatar";
import { MEASUREMENTS, type Measurement } from "@/domain/schemas";
import { Alert } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

const LABELS: Record<Measurement, string> = {
  height: "Height",
  chest: "Chest / bust",
  waist: "Waist",
  hips: "Hips",
  inseam: "Inside leg",
};

export function AvatarConsentForm({ renewing }: { renewing: boolean }) {
  const [state, action] = useActionState(giveAvatarConsentAction, null);
  const errors = state && !state.ok ? state.error.fieldErrors : undefined;
  return (
    <form action={action} className="space-y-4">
      {state && !state.ok && !errors?.consent && <Alert tone="error">{state.error.message}</Alert>}
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="consent" value="yes" className="accent-ink mt-0.5 h-4 w-4" />
        <span>
          I&apos;ve read this notice and want to create a private avatar profile. I understand that
          photos and measurements are optional and that I can delete them at any time.
        </span>
      </label>
      {errors?.consent && (
        <p role="alert" className="text-danger text-xs">
          {errors.consent.join(" ")}
        </p>
      )}
      <SubmitButton pendingLabel="Saving…">
        {renewing ? "Agree to the updated notice" : "Create my avatar profile"}
      </SubmitButton>
    </form>
  );
}

export function ReferencePhoto({ url, hasPhoto }: { url: string | null; hasPhoto: boolean }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const upload = (file: File) =>
    start(async () => {
      setError(null);
      setNotice(null);
      const body = new FormData();
      body.append("file", file);
      try {
        const res = await fetch("/api/media/upload?kind=avatar_reference", {
          method: "POST",
          body,
        });
        const json = (await res.json()) as { ok: boolean; error?: { message: string } };
        if (!json.ok) setError(json.error?.message ?? "Upload failed. Please try again.");
        else {
          setNotice("Reference photo saved.");
          router.refresh();
        }
      } catch {
        setError("Network error. Check your connection and retry.");
      }
    });

  return (
    <div className="space-y-4">
      {hasPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed URL
        <img
          src={url ?? undefined}
          alt="Your reference photo"
          className="bg-paper-2 aspect-[3/4] w-full max-w-xs rounded-lg object-cover"
        />
      ) : (
        <div className="border-line-strong text-muted flex aspect-[3/4] w-full max-w-xs items-center justify-center rounded-lg border border-dashed text-sm">
          No photo
        </div>
      )}
      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        aria-label="Choose a reference photo"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload(f);
          e.target.value = "";
        }}
      />
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={pending} onClick={() => input.current?.click()}>
          {pending ? (
            <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
          ) : (
            <Upload aria-hidden className="h-4 w-4" />
          )}
          {hasPhoto ? "Replace photo" : "Upload a photo"}
        </Button>
        {hasPhoto && (
          <ConfirmDialog
            title="Delete your reference photo?"
            confirmLabel="Delete photo"
            body={<p>The photo is permanently deleted from storage. Your measurements are kept.</p>}
            onConfirm={async () => {
              const res = await removeReferencePhotoAction();
              if (res.ok) router.refresh();
              return res;
            }}
            triggerClassName="text-danger hover:bg-danger-soft"
            triggerLabel={
              <>
                <Trash2 aria-hidden className="h-4 w-4" /> Delete photo
              </>
            }
          />
        )}
      </div>
    </div>
  );
}

export function MeasurementsForm({
  unit,
  values,
}: {
  unit: "cm" | "in";
  values: Record<Measurement, number | null>;
}) {
  const [state, action] = useActionState(saveMeasurementsAction, null);
  const errors = state && !state.ok ? state.error.fieldErrors : undefined;
  const [currentUnit, setUnit] = useState(unit);
  return (
    <form action={action} className="space-y-5">
      {state?.ok && <Alert tone="success">Measurements saved.</Alert>}
      {state && !state.ok && <Alert tone="error">{state.error.message}</Alert>}
      <Field label="Units" htmlFor="m-unit" className="max-w-40">
        <Select
          id="m-unit"
          name="measurement_unit"
          value={currentUnit}
          onChange={(e) => setUnit(e.target.value as "cm" | "in")}
        >
          <option value="cm">Centimetres (cm)</option>
          <option value="in">Inches (in)</option>
        </Select>
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        {MEASUREMENTS.map((m) => (
          <Field
            key={m}
            label={`${LABELS[m]} (${currentUnit})`}
            htmlFor={`m-${m}`}
            optional
            error={errors?.[m]}
          >
            <Input
              id={`m-${m}`}
              name={m}
              type="number"
              inputMode="decimal"
              step="0.1"
              min={0}
              defaultValue={values[m] ?? ""}
              aria-invalid={!!errors?.[m]}
            />
          </Field>
        ))}
      </div>
      <p className="text-muted text-xs">
        Leave any field blank. Changing units doesn&apos;t convert numbers you&apos;ve already
        entered, so check them before saving.
      </p>
      <SubmitButton pendingLabel="Saving…">Save measurements</SubmitButton>
    </form>
  );
}

export function DeleteAvatarButton() {
  const router = useRouter();
  return (
    <ConfirmDialog
      title="Delete your avatar profile?"
      confirmLabel="Delete everything"
      body={
        <p>
          This permanently deletes your reference photo and measurements, and withdraws your
          consent. Your wardrobe and outfits aren&apos;t affected.
        </p>
      }
      onConfirm={async () => {
        const res = await deleteAvatarProfileAction();
        if (res.ok) router.refresh();
        return res;
      }}
      triggerClassName="text-danger hover:bg-danger-soft"
      triggerLabel={
        <>
          <Trash2 aria-hidden className="h-4 w-4" /> Delete avatar profile
        </>
      }
    />
  );
}
