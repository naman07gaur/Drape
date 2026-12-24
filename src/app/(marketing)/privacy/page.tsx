import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy overview" };

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-2xl px-5 py-12 sm:px-8">
      <p className="eyebrow mb-3">Privacy overview</p>
      <h1 className="text-display text-5xl">How DRAPE treats your data</h1>
      <p className="border-line-strong text-ink-2 mt-4 rounded-md border border-dashed px-4 py-3 text-sm">
        This is a plain-language summary for early access. It is not a full legal privacy policy,
        which requires legal review before public launch.
      </p>
      <div className="text-ink-2 mt-10 space-y-8 text-[0.95rem] leading-relaxed">
        <section>
          <h2 className="text-display text-ink mb-2 text-2xl">What we store</h2>
          <p>
            Your email and password (managed by our authentication provider), optional profile
            details you choose to enter, your wardrobe photos and item details, outfits you save,
            and feedback you give on suggestions.
          </p>
        </section>
        <section>
          <h2 className="text-display text-ink mb-2 text-2xl">Photos</h2>
          <p>
            Wardrobe photos are kept in private storage that only your account can access. On upload
            we resize images and remove embedded metadata such as camera details and GPS location.
            Images are shown to you through short-lived links that expire after a few minutes.
          </p>
        </section>
        <section>
          <h2 className="text-display text-ink mb-2 text-2xl">AI and third parties</h2>
          <p>
            Outfit suggestions on the Outfits page are produced by transparent rules on our own
            servers. Optional AI features (photo tagging and the AI stylist) stay off until you turn
            them on in Settings, which names the provider. Once on, data is sent only when you use
            the feature: the chosen photo for tagging, or your question and a text list of your
            pieces for the stylist. AI output is shown as a suggestion and is never saved unless you
            save it.
          </p>
          <p className="mt-3">
            If you choose a city for weather, its coordinates (city-level only) are sent to our
            weather provider to fetch the forecast. We never request your device&apos;s location.
          </p>
        </section>
        <section>
          <h2 className="text-display text-ink mb-2 text-2xl">Avatar, calendar and measurements</h2>
          <p>
            An avatar profile is optional and created only with your explicit consent. Its reference
            photo is private, and measurements are optional and deletable. Nothing on it is sent to
            another service. Your outfit calendar and wear history change only when you add or
            confirm entries.
          </p>
        </section>
        <section>
          <h2 className="text-display text-ink mb-2 text-2xl">Your controls</h2>
          <p>
            You can edit or delete any item, export your data as a file, and permanently delete your
            account and photos from Settings. We do not use your photos to train models.
          </p>
        </section>
      </div>
    </article>
  );
}
