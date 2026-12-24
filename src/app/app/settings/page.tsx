import type { Metadata } from "next";
import { Download } from "lucide-react";
import { requireUser } from "@/server/auth";
import { getPreferences, getProfile } from "@/server/services/profile";
import { getClassifier } from "@/server/providers";
import { getWeatherProvider } from "@/server/providers/weather";
import { AI_CONSENT_VERSION } from "@/domain/ai";
import { WeatherLocationForm } from "@/components/settings/weather-location";
import { AiConsentCard, AiDataNotice, WithdrawAiConsentButton } from "@/components/ai/ai-consent";
import { PreferenceFields, ProfileFields } from "@/components/profile/preference-fields";
import {
  DeleteAccountForm,
  PreferencesForm,
  ProfileForm,
} from "@/components/settings/settings-forms";
import { PageHeader } from "@/components/ui/feedback";
import { buttonClass } from "@/components/ui/button";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Settings" };

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="border-line grid gap-6 border-t py-10 lg:grid-cols-[16rem_1fr]"
    >
      <div>
        <h2 id={id} className="text-display text-2xl">
          {title}
        </h2>
        {description && <p className="text-ink-2 mt-1 text-sm">{description}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

export default async function SettingsPage() {
  const auth = await requireUser();
  const [profile, prefs] = await Promise.all([getProfile(auth), getPreferences(auth)]);
  const classifier = getClassifier();
  const weather = getWeatherProvider();
  const aiOn = prefs.aiConsent?.version === AI_CONSENT_VERSION;

  return (
    <div className="max-w-4xl">
      <PageHeader eyebrow="Account" title="Settings" />

      <Section
        id="profile-h"
        title="Profile"
        description={`Signed in as ${auth.email ?? "your account"}.`}
      >
        <ProfileForm>
          <ProfileFields profile={profile} />
        </ProfileForm>
      </Section>

      <Section
        id="prefs-h"
        title="Style preferences"
        description="Used to rank outfit suggestions. Everything is optional."
      >
        <PreferencesForm>
          <PreferenceFields prefs={prefs} />
        </PreferencesForm>
      </Section>

      {weather && (
        <Section
          id="weather-h"
          title="Weather"
          description="Optional. Used for weather-aware suggestions."
        >
          <WeatherLocationForm current={prefs.weatherLocation?.name ?? null} />
          <p className="text-muted mt-4 text-xs">
            Only the city you choose is stored, at city-level precision. To show the forecast, its
            coordinates are sent to {weather.providerName}. We never ask for your device&apos;s
            location.
          </p>
        </Section>
      )}

      <Section
        id="ai-h"
        title="AI assistance"
        description="Optional photo tagging and the AI stylist."
      >
        {!classifier ? (
          <p className="text-ink-2 text-sm">
            No AI provider is configured on this server, so AI features are unavailable and nothing
            is sent to any AI service.
          </p>
        ) : aiOn ? (
          <div className="space-y-4">
            <p className="text-sm">
              AI assistance is <strong className="font-medium">on</strong> (since{" "}
              {new Date(prefs.aiConsent!.at).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
              ).
            </p>
            <AiDataNotice providerName={classifier.providerName} />
            <WithdrawAiConsentButton />
          </div>
        ) : (
          <div className="max-w-xl">
            <AiConsentCard providerName={classifier.providerName} />
          </div>
        )}
      </Section>

      <Section id="privacy-h" title="Privacy" description="What we store and how it's used.">
        <ul className="text-ink-2 space-y-3 text-sm">
          <li>
            Wardrobe and avatar photos are kept in private storage that only your account can
            access. Links to them expire after 15 minutes.
          </li>
          <li>Location and camera metadata are removed from photos when you upload them.</li>
          <li>
            Outfit suggestions on the Outfits page are calculated by rules on our servers.{" "}
            {classifier
              ? aiOn
                ? `AI tagging and the stylist use ${classifier.providerName}, only when you ask.`
                : `AI features (${classifier.providerName}) stay off until you turn them on above.`
              : "No AI provider is configured, and no photo is sent to any third party."}
          </li>
          <li>
            Your calendar and wear history only change when you add or confirm entries. Nothing is
            marked as worn automatically.
          </li>
          <li>
            We never ask for gender or age. A reference photo and measurements are only stored if
            you create an avatar profile, and you can delete them at any time.
          </li>
        </ul>
        <a href="/api/account/export" className={buttonClass("secondary", "md", "mt-6")} download>
          <Download aria-hidden className="h-4 w-4" /> Export my data (JSON)
        </a>
      </Section>

      <Section id="danger-h" title="Delete account" description="This can't be undone.">
        <p className="text-ink-2 mb-5 text-sm">
          Deleting your account permanently removes your profile, preferences, wardrobe items, every
          uploaded photo (including any avatar photo), your outfits, calendar, wear history,
          measurements and suggestion history. Export your data first if you want a copy.
        </p>
        <DeleteAccountForm />
      </Section>
    </div>
  );
}
