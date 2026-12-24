import type { Metadata } from "next";
import { OnboardingForm } from "@/components/profile/onboarding-form";
import { PreferenceFields, ProfileFields } from "@/components/profile/preference-fields";
import { requireUser } from "@/server/auth";
import { getPreferences, getProfile } from "@/server/services/profile";
import { skipOnboardingAction } from "@/server/actions/profile";

export const metadata: Metadata = { title: "Welcome" };

export default async function WelcomePage() {
  const auth = await requireUser();
  const [profile, prefs] = await Promise.all([getProfile(auth), getPreferences(auth)]);
  return (
    <div className="max-w-2xl">
      <p className="eyebrow mb-3">Welcome to DRAPE</p>
      <h1 className="text-display text-4xl sm:text-5xl">A few details, all optional</h1>
      <p className="text-ink-2 mt-3 max-w-lg text-sm">
        Tell us a little about your style so suggestions feel like yours. Skip anything. We never
        ask for gender, age, measurements, or body photos.
      </p>
      <form action={skipOnboardingAction} className="mt-5">
        <button type="submit" className="text-ink text-sm font-medium underline underline-offset-4">
          Skip for now and go to my wardrobe
        </button>
      </form>
      <div className="mt-10">
        <OnboardingForm
          profileFields={<ProfileFields profile={profile} />}
          preferenceFields={<PreferenceFields prefs={prefs} />}
        />
      </div>
    </div>
  );
}
