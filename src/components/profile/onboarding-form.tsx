"use client";

import { useActionState } from "react";
import { saveOnboardingAction } from "@/server/actions/profile";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/feedback";
import type { ReactNode } from "react";

/** Client wrapper: server-rendered field groups are passed in as children. */
export function OnboardingForm({
  profileFields,
  preferenceFields,
}: {
  profileFields: ReactNode;
  preferenceFields: ReactNode;
}) {
  const [state, action] = useActionState(saveOnboardingAction, null);
  return (
    <form action={action} className="space-y-12">
      {state && !state.ok && <Alert tone="error">{state.error.message}</Alert>}
      <section aria-labelledby="about-heading" className="space-y-5">
        <h2 id="about-heading" className="text-display text-2xl">
          About you
        </h2>
        {profileFields}
      </section>
      <section aria-labelledby="taste-heading" className="space-y-5">
        <div>
          <h2 id="taste-heading" className="text-display text-2xl">
            Your taste
          </h2>
          <p className="text-ink-2 mt-1 text-sm">
            Suggestions favour these. You can change them any time in Settings.
          </p>
        </div>
        {preferenceFields}
      </section>
      <SubmitButton size="lg" pendingLabel="Saving…">
        Save and continue
      </SubmitButton>
    </form>
  );
}
