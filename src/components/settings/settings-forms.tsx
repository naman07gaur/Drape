"use client";

import { useActionState, type ReactNode } from "react";
import { updatePreferencesAction, updateProfileAction } from "@/server/actions/profile";
import { deleteAccountAction } from "@/server/actions/account";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";

function Status({ state }: { state: { ok: boolean; error?: { message: string } } | null }) {
  if (!state) return null;
  if (state.ok) return <Alert tone="success">Saved.</Alert>;
  return <Alert tone="error">{state.error?.message}</Alert>;
}

export function ProfileForm({ children }: { children: ReactNode }) {
  const [state, action] = useActionState(updateProfileAction, null);
  return (
    <form action={action} className="space-y-5">
      <Status state={state} />
      {children}
      <SubmitButton pendingLabel="Saving…">Save profile</SubmitButton>
    </form>
  );
}

export function PreferencesForm({ children }: { children: ReactNode }) {
  const [state, action] = useActionState(updatePreferencesAction, null);
  return (
    <form action={action} className="space-y-6">
      <Status state={state} />
      {children}
      <SubmitButton pendingLabel="Saving…">Save preferences</SubmitButton>
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action] = useActionState(deleteAccountAction, null);
  const errors = state && !state.ok ? state.error.fieldErrors : undefined;
  return (
    <form action={action} className="space-y-4">
      {state && !state.ok && !errors?.confirm && <Alert tone="error">{state.error.message}</Alert>}
      <Field label="Type DELETE to confirm" htmlFor="confirm-delete" error={errors?.confirm}>
        <Input
          id="confirm-delete"
          name="confirm"
          autoComplete="off"
          className="max-w-xs"
          aria-invalid={!!errors?.confirm}
        />
      </Field>
      <SubmitButton variant="danger" pendingLabel="Deleting…">
        Permanently delete my account
      </SubmitButton>
    </form>
  );
}
