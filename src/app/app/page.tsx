import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Layers, Plus, Shirt } from "lucide-react";
import { requireUser } from "@/server/auth";
import { getPreferences, getProfile } from "@/server/services/profile";
import { listUnconfirmed, listUpcoming } from "@/server/services/calendar";
import { getUserToday } from "@/server/today";
import { formatDay } from "@/domain/calendar";
import { WeatherCard } from "@/components/weather/weather-card";
import { StatusPill } from "@/components/calendar/calendar-forms";
import { getWardrobeStats, listItems } from "@/server/services/wardrobe";
import { listOutfits } from "@/server/services/outfits";
import { getSuggestions } from "@/server/services/recommendations";
import { wardrobeQuerySchema } from "@/domain/schemas";
import { SLOT_LABELS, type OutfitSlot } from "@/domain/taxonomy";
import { ItemCard } from "@/components/wardrobe/item-card";
import { OutfitCard } from "@/components/outfits/outfit-card";
import { SuggestionCard } from "@/components/outfits/suggestion-card";
import { Alert, Badge, EmptyState } from "@/components/ui/feedback";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Home" };

type Step = { title: string; body: string; href: string; cta: string };

function nextSteps(bySlot: Record<OutfitSlot, number>, outfitCount: number, total: number): Step[] {
  const steps: Step[] = [];
  const missing: OutfitSlot[] = [];
  if (bySlot.top === 0 && bySlot.one_piece === 0) missing.push("top");
  if (bySlot.bottom === 0 && bySlot.one_piece === 0) missing.push("bottom");
  if (bySlot.footwear === 0) missing.push("footwear");
  if (missing.length) {
    steps.push({
      title: `Add ${missing
        .map((s) => SLOT_LABELS[s].toLowerCase())
        .join(", ")
        .replace(/, ([^,]*)$/, " and $1")}`,
      body: "Suggestions need at least a top and bottom (or a one-piece), plus shoes to complete the look.",
      href: "/app/wardrobe/new",
      cta: "Add items",
    });
  }
  if (total > 0 && total < 5) {
    steps.push({
      title: "Reach five pieces",
      body: `You have ${total}. A few more pieces unlock many more combinations.`,
      href: "/app/wardrobe/new",
      cta: "Add items",
    });
  }
  if (outfitCount === 0 && total > 0) {
    steps.push({
      title: "Save your first outfit",
      body: "Combine pieces in the builder, or save a suggestion you like.",
      href: "/app/outfits/new",
      cta: "Open builder",
    });
  }
  return steps;
}

export default async function DashboardPage({ searchParams }: PageProps<"/app">) {
  const auth = await requireUser();
  const profile = await getProfile(auth);
  if (!profile.onboardingCompletedAt) redirect("/app/welcome");
  const sp = await searchParams;

  const [prefs, today] = await Promise.all([getPreferences(auth), getUserToday()]);
  const [stats, recentItems, outfits, suggestions, upcoming, unconfirmed] = await Promise.all([
    getWardrobeStats(auth),
    listItems(auth, { ...wardrobeQuerySchema.parse({}), page: 1 }),
    listOutfits(auth, { page: 1, pageSize: 4 }),
    getSuggestions(auth, { seed: 0, weather: prefs.weatherLocation ? "1" : undefined }, 1),
    listUpcoming(auth, today, 3),
    listUnconfirmed(auth, today, 5),
  ]);
  const steps = nextSteps(stats.bySlot, outfits.total, stats.total);
  const top = suggestions.suggestions[0];

  return (
    <div className="space-y-14">
      <header>
        <p className="eyebrow mb-2">Home</p>
        <h1 className="text-display text-4xl sm:text-5xl">
          {profile.displayName ? `Hello, ${profile.displayName}` : "Your wardrobe"}
        </h1>
        {sp.notice === "password_updated" && (
          <Alert tone="success" className="mt-5">
            Your password has been updated.
          </Alert>
        )}
      </header>

      {stats.total === 0 ? (
        <EmptyState
          icon={<Shirt className="h-8 w-8" strokeWidth={1.2} />}
          title="Let's start with a few pieces"
          action={
            <LinkButton href="/app/wardrobe/new" size="lg">
              <Plus aria-hidden className="h-4 w-4" /> Add your first items
            </LinkButton>
          }
        >
          Photograph a top, a bottom and a pair of shoes you wear often. That&apos;s enough for your
          first outfit suggestion.
        </EmptyState>
      ) : (
        <>
          <dl className="divide-line border-line grid grid-cols-3 divide-x border-y">
            {[
              { label: "Pieces", value: stats.total, href: "/app/wardrobe" },
              { label: "Outfits", value: outfits.total, href: "/app/outfits" },
              { label: "Favourites", value: stats.favorites, href: "/app/wardrobe?favorite=1" },
            ].map((s) => (
              <div key={s.label} className="px-2 py-5 first:pl-0 sm:px-6">
                <dt className="eyebrow">{s.label}</dt>
                <dd className="text-display mt-1 text-4xl">
                  <Link href={s.href} className="hover:text-accent">
                    {s.value}
                  </Link>
                </dd>
              </div>
            ))}
          </dl>

          {(upcoming.length > 0 || unconfirmed.length > 0) && (
            <section aria-labelledby="plans-heading">
              <div className="mb-4 flex items-end justify-between">
                <h2 id="plans-heading" className="text-display text-3xl">
                  Your plans
                </h2>
                <Link href="/app/calendar" className="text-sm font-medium hover:underline">
                  Open calendar
                </Link>
              </div>
              {unconfirmed.length > 0 && (
                <Alert tone="info" className="mb-4" title="Did you wear these?">
                  {unconfirmed.length === 1
                    ? "One planned outfit is"
                    : `${unconfirmed.length} planned outfits are`}{" "}
                  waiting for you to confirm.{" "}
                  <Link href="/app/calendar" className="font-medium underline underline-offset-4">
                    Review on the calendar
                  </Link>
                </Alert>
              )}
              {upcoming.length > 0 && (
                <ul className="divide-line border-line divide-y border-y">
                  {upcoming.map((e) => (
                    <li key={e.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                      <span className="min-w-0 truncate">
                        <span className="text-muted">
                          {e.day === today ? "Today" : formatDay(e.day)} ·{" "}
                        </span>
                        {e.outfit ? (
                          <Link
                            href={`/app/outfits/${e.outfit.id}`}
                            className="font-medium hover:underline"
                          >
                            {e.outfit.name}
                          </Link>
                        ) : (
                          "Outfit unavailable"
                        )}
                      </span>
                      <StatusPill status={e.status} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {steps.length > 0 && (
            <section aria-labelledby="steps-heading">
              <h2 id="steps-heading" className="text-display mb-4 text-3xl">
                Next steps
              </h2>
              <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {steps.map((s) => (
                  <li
                    key={s.title}
                    className="border-line bg-card flex flex-col rounded-lg border p-5"
                  >
                    <p className="font-medium">{s.title}</p>
                    <p className="text-ink-2 mt-1 flex-1 text-sm">{s.body}</p>
                    <Link
                      href={s.href}
                      className="text-accent mt-4 inline-flex items-center gap-1 text-sm font-medium hover:underline"
                    >
                      {s.cta} <ArrowRight aria-hidden className="h-3.5 w-3.5" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section
            aria-labelledby="idea-heading"
            className="grid gap-8 lg:grid-cols-[1fr_1.3fr] lg:items-start"
          >
            <div>
              <h2 id="idea-heading" className="text-display text-3xl">
                An idea from your wardrobe
              </h2>
              <p className="text-ink-2 mt-2 flex flex-wrap items-center gap-2 text-sm">
                <Badge>Rule-based</Badge> Built only from pieces you own.
              </p>
              {suggestions.weather && suggestions.weather.status !== "no_location" && (
                <WeatherCard state={suggestions.weather} className="mt-4" />
              )}
              <LinkButton
                href={prefs.weatherLocation ? "/app/outfits?weather=1" : "/app/outfits"}
                variant="secondary"
                className="mt-5"
              >
                <Layers aria-hidden className="h-4 w-4" /> More suggestions
              </LinkButton>
            </div>
            {top ? (
              <ul className="max-w-sm">
                <SuggestionCard
                  index={0}
                  context={{}}
                  suggestion={{
                    key: top.key,
                    explanation: top.explanation,
                    reasons: top.reasons,
                    pieces: top.pieces.map((p) => ({
                      slot: p.slot,
                      id: p.item.id,
                      name: p.item.name,
                      thumbUrl: p.item.image?.thumbUrl ?? null,
                      isDemo: p.item.isDemo,
                    })),
                  }}
                />
              </ul>
            ) : (
              <Alert tone="info" title="No suggestion yet">
                {suggestions.guidance[0]?.message ?? "Add a few more pieces to get suggestions."}
              </Alert>
            )}
          </section>

          <section aria-labelledby="recent-heading">
            <div className="mb-5 flex items-end justify-between">
              <h2 id="recent-heading" className="text-display text-3xl">
                Recently added
              </h2>
              <Link href="/app/wardrobe" className="text-sm font-medium hover:underline">
                View all
              </Link>
            </div>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-6">
              {recentItems.items.slice(0, 6).map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </ul>
          </section>

          {outfits.outfits.length > 0 && (
            <section aria-labelledby="outfits-heading">
              <div className="mb-5 flex items-end justify-between">
                <h2 id="outfits-heading" className="text-display text-3xl">
                  Your outfits
                </h2>
                <Link href="/app/outfits" className="text-sm font-medium hover:underline">
                  View all
                </Link>
              </div>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4">
                {outfits.outfits.map((o) => (
                  <OutfitCard key={o.id} outfit={o} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
