import { ArrowRight, Lock, Search, Sparkles } from "lucide-react";
import { LinkButton } from "@/components/ui/button";
import { GarmentIllustration } from "@/components/brand/garment-illustration";
import type { GarmentKind } from "@/lib/garments";

const LOOKBOOK: { kind: GarmentKind; color: string; label: string; offset?: string }[] = [
  { kind: "coat", color: "#b48a5f", label: "Tan coat" },
  { kind: "shirt", color: "#f7f5f0", label: "White shirt", offset: "sm:mt-16" },
  { kind: "trousers", color: "#1f2a44", label: "Navy trousers" },
  { kind: "dress", color: "#6d2433", label: "Burgundy dress", offset: "sm:-mt-10" },
  { kind: "shoe", color: "#1c1b1a", label: "Black shoes", offset: "sm:mt-6" },
  { kind: "bag", color: "#6b4a33", label: "Brown bag" },
];

const FEATURES = [
  {
    icon: Search,
    title: "Know what you own",
    body: "Photograph a piece, confirm a few details, and it lives in a calm, searchable closet. Filter by colour, season, occasion and more.",
  },
  {
    icon: Sparkles,
    title: "More ways to wear it",
    body: "Build looks from your own pieces, or ask for suggestions. Every suggestion is assembled from items you already own and tells you why it was chosen.",
  },
  {
    icon: Lock,
    title: "Private by default",
    body: "Your photos are stored privately, location metadata is stripped on upload, and you can export or delete everything whenever you like.",
  },
];

export default function LandingPage() {
  return (
    <>
      <section className="mx-auto grid max-w-6xl gap-12 px-5 pt-8 pb-20 sm:px-8 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:pt-16">
        <div>
          <p className="eyebrow mb-5">A private, digital wardrobe</p>
          <h1 className="text-display text-[3.25rem] sm:text-7xl">
            Your wardrobe,
            <br />
            <em className="text-accent">considered.</em>
          </h1>
          <p className="text-ink-2 mt-6 max-w-md text-lg">
            Know what you own. Discover more ways to wear it. Feel confident choosing what to wear.
          </p>
          <div className="mt-9 flex flex-wrap gap-3">
            <LinkButton href="/signup" size="lg">
              Create your wardrobe <ArrowRight aria-hidden className="h-4 w-4" />
            </LinkButton>
            <LinkButton href="/login" size="lg" variant="secondary">
              Sign in
            </LinkButton>
          </div>
          <p className="text-muted mt-5 text-sm">
            Start with five pieces. No body photos or measurements needed.
          </p>
        </div>

        <figure
          aria-label="Illustration of a wardrobe lookbook"
          className="grid grid-cols-3 gap-3 sm:gap-4"
        >
          {LOOKBOOK.map((g) => (
            <div key={g.label} className={g.offset}>
              <GarmentIllustration
                kind={g.kind}
                color={g.color}
                className="bg-paper-2 aspect-[4/5] w-full rounded-md"
              />
            </div>
          ))}
          <figcaption className="text-muted col-span-3 text-right text-xs">Illustration</figcaption>
        </figure>
      </section>

      <section className="border-line bg-card border-y">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 md:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <div key={title}>
              <Icon aria-hidden className="text-accent mb-4 h-5 w-5" strokeWidth={1.6} />
              <h2 className="text-display text-2xl">{title}</h2>
              <p className="text-ink-2 mt-2 text-sm leading-relaxed">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
          <div>
            <p className="eyebrow mb-3">How it works</p>
            <h2 className="text-display text-4xl">Wardrobe first. Shopping never required.</h2>
          </div>
          <ol className="space-y-6">
            {[
              ["Add a few pieces", "Upload photos from your phone or computer and tag the basics."],
              [
                "Build looks",
                "Pick a top, bottom, shoes and extras, swap pieces freely, and save the outfit.",
              ],
              [
                "Get suggestions",
                "Choose an occasion or season and get combinations from your own closet, with the reasons behind each one.",
              ],
            ].map(([title, body], i) => (
              <li key={title} className="border-line flex gap-5 border-b pb-6">
                <span className="text-display text-taupe text-3xl">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="font-medium">{title}</h3>
                  <p className="text-ink-2 mt-1 text-sm">{body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <p className="border-line-strong text-ink-2 mt-14 rounded-md border border-dashed px-5 py-4 text-sm">
          <span className="text-ink font-medium">Also in DRAPE:</span> an outfit calendar with wear
          history, wardrobe insights, weather-aware suggestions, and an optional AI stylist and
          private avatar profile, each with its own consent. Visual try-on isn&apos;t available yet,
          and we won&apos;t pretend otherwise.
        </p>
      </section>
    </>
  );
}
