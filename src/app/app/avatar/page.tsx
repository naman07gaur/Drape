import type { Metadata } from "next";
import type { ReactNode } from "react";
import { requireUser } from "@/server/auth";
import { AVATAR_CONSENT_VERSION, getAvatarProfile } from "@/server/services/avatar";
import { getTryOnProvider } from "@/server/providers";
import {
  AvatarConsentForm,
  DeleteAvatarButton,
  MeasurementsForm,
  ReferencePhoto,
} from "@/components/avatar/avatar-forms";
import { Alert, Badge, PageHeader } from "@/components/ui/feedback";

export const metadata: Metadata = { title: "My avatar" };

function Notice() {
  return (
    <ul className="text-ink-2 list-disc space-y-2 pl-5 text-sm">
      <li>
        Your avatar profile is{" "}
        <strong className="font-medium">separate from your account profile</strong> and completely
        optional.
      </li>
      <li>
        A reference photo is stored in private storage that only your account can read, with
        location and camera data removed. Links to it expire after 15 minutes.
      </li>
      <li>
        Measurements are optional, can be in centimetres or inches, and are only checked for typos
        (for example, a height of 3 cm). We don&apos;t judge, rate or infer anything from them or
        from your photo.
      </li>
      <li>
        Nothing here is sent to any other service. If virtual try-on is added later, it will ask for
        your permission separately before any photo leaves DRAPE.
      </li>
      <li>
        You can replace or delete the photo and measurements, or the whole profile, at any time.
      </li>
    </ul>
  );
}

function Section({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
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

export default async function AvatarPage() {
  const auth = await requireUser();
  const profile = await getAvatarProfile(auth);
  const current = profile?.consentVersion === AVATAR_CONSENT_VERSION;
  const tryOn = getTryOnProvider();

  return (
    <div className="max-w-4xl">
      <PageHeader
        eyebrow="Optional"
        title="My avatar"
        description="A private reference photo and measurements for future visual try-on."
      />

      {!profile || !current ? (
        <div className="border-line bg-card max-w-2xl space-y-6 rounded-lg border p-6">
          <h2 className="text-display text-2xl">Before you start</h2>
          <Notice />
          {profile && !current && (
            <Alert tone="info">
              Our avatar notice has changed. Please read and agree to it again.
            </Alert>
          )}
          <AvatarConsentForm renewing={Boolean(profile)} />
        </div>
      ) : (
        <>
          <p className="text-muted mb-2 text-xs">
            Consent given{" "}
            {new Date(profile.consentedAt).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
            .
          </p>
          <Section
            id="photo-h"
            title="Reference photo"
            description="A clear, front-facing, full-length photo works best. JPEG, PNG or WebP up to 10 MB."
          >
            <ReferencePhoto
              url={profile.photo?.url ?? profile.photo?.thumbUrl ?? null}
              hasPhoto={Boolean(profile.photo)}
            />
          </Section>
          <Section id="measure-h" title="Measurements" description="All optional.">
            <MeasurementsForm unit={profile.unit} values={profile.measurements} />
          </Section>
          <Section id="tryon-h" title="Virtual try-on">
            {tryOn ? (
              <p className="text-ink-2 text-sm">Try-on is provided by {tryOn.providerName}.</p>
            ) : (
              <div className="space-y-2">
                <Badge>Not available yet</Badge>
                <p className="text-ink-2 text-sm">
                  No try-on provider is connected, so DRAPE can&apos;t generate try-on images. We
                  won&apos;t show fake previews. When try-on arrives, any generated image will be a
                  visual approximation, not a guarantee of fit or size.
                </p>
              </div>
            )}
          </Section>
          <Section
            id="avatar-delete-h"
            title="Delete"
            description="Withdraw consent and remove everything on this page."
          >
            <DeleteAvatarButton />
          </Section>
          <details className="border-line mt-2 rounded-md border p-4 text-sm">
            <summary className="cursor-pointer font-medium">Read the notice again</summary>
            <div className="mt-3">
              <Notice />
            </div>
          </details>
        </>
      )}
    </div>
  );
}
