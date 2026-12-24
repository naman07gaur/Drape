"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  requestPasswordResetAction,
  signInAction,
  signUpAction,
  updatePasswordAction,
} from "@/server/actions/auth";
import { Field, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/feedback";

function FormError({ state }: { state: { ok: boolean; error?: { message: string } } | null }) {
  if (!state || state.ok || !state.error) return null;
  return <Alert tone="error">{state.error.message}</Alert>;
}

export function SignInForm({ next }: { next?: string }) {
  const [state, action] = useActionState(signInAction, null);
  const errors = state && !state.ok ? state.error.fieldErrors : undefined;
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormError state={state} />
      <input type="hidden" name="next" value={next ?? "/app"} />
      <Field label="Email" htmlFor="email" error={errors?.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          aria-invalid={!!errors?.email}
        />
      </Field>
      <Field label="Password" htmlFor="password" error={errors?.password}>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={!!errors?.password}
        />
      </Field>
      <div className="flex items-center justify-between">
        <Link
          href="/forgot-password"
          className="text-ink-2 text-sm underline-offset-4 hover:underline"
        >
          Forgot password?
        </Link>
      </div>
      <SubmitButton className="w-full" size="lg" pendingLabel="Signing in…">
        Sign in
      </SubmitButton>
    </form>
  );
}

export function SignUpForm() {
  const [state, action] = useActionState(signUpAction, null);
  const errors = state && !state.ok ? state.error.fieldErrors : undefined;
  if (state?.ok && state.data.needsConfirmation) {
    return (
      <Alert tone="success" title="Check your inbox">
        We sent a confirmation link to your email. Open it on this device to finish creating your
        account.
      </Alert>
    );
  }
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormError state={state} />
      <Field label="Email" htmlFor="email" error={errors?.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          aria-invalid={!!errors?.email}
        />
      </Field>
      <Field
        label="Password"
        htmlFor="password"
        hint="At least 8 characters."
        error={errors?.password}
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          aria-invalid={!!errors?.password}
          aria-describedby="password-hint"
        />
      </Field>
      <SubmitButton className="w-full" size="lg" pendingLabel="Creating account…">
        Create account
      </SubmitButton>
      <p className="text-muted text-xs">
        By creating an account you agree to the{" "}
        <Link className="underline" href="/terms">
          terms
        </Link>{" "}
        and{" "}
        <Link className="underline" href="/privacy">
          privacy overview
        </Link>
        . No body photos or measurements are needed.
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordResetAction, null);
  const errors = state && !state.ok ? state.error.fieldErrors : undefined;
  if (state?.ok) {
    return (
      <Alert tone="success" title="Check your inbox">
        If an account exists for that email, a reset link is on its way. The link works once, in
        this browser.
      </Alert>
    );
  }
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormError state={state} />
      <Field label="Email" htmlFor="email" error={errors?.email}>
        <Input id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <SubmitButton className="w-full" size="lg" pendingLabel="Sending…">
        Send reset link
      </SubmitButton>
    </form>
  );
}

export function ResetPasswordForm() {
  const [state, action] = useActionState(updatePasswordAction, null);
  const errors = state && !state.ok ? state.error.fieldErrors : undefined;
  return (
    <form action={action} className="space-y-5" noValidate>
      <FormError state={state} />
      <Field
        label="New password"
        htmlFor="password"
        hint="At least 8 characters."
        error={errors?.password}
      >
        <Input id="password" name="password" type="password" autoComplete="new-password" required />
      </Field>
      <Field label="Confirm new password" htmlFor="confirm" error={errors?.confirm}>
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <SubmitButton className="w-full" size="lg" pendingLabel="Saving…">
        Set new password
      </SubmitButton>
    </form>
  );
}
