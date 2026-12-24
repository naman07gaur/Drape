import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { ChartColumn } from "lucide-react";
import { requireUser } from "@/server/auth";
import { getUserToday } from "@/server/today";
import { getInsights } from "@/server/services/insights";
import { MIN_ITEMS_FOR_INSIGHTS, RESTING_DAYS } from "@/domain/insights";
import { formatDay } from "@/domain/calendar";
import { Alert, EmptyState, PageHeader } from "@/components/ui/feedback";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Insights" };

function Card({
  id,
  title,
  description,
  children,
  className,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`border-line bg-card rounded-lg border p-5 ${className ?? ""}`}
    >
      <h2 id={id} className="text-display text-2xl">
        {title}
      </h2>
      {description && <p className="text-muted mt-1 text-xs">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** Single-series horizontal bars: value labels are always visible, so no legend is needed. */
function BarList({
  rows,
  label,
}: {
  rows: { key: string; label: ReactNode; value: number; valueLabel: string; swatch?: string }[];
  label: string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul aria-label={label} className="space-y-2.5">
      {rows.map((r) => (
        <li
          key={r.key}
          className="grid grid-cols-[7rem_1fr_auto] items-center gap-3 text-sm"
          title={`${typeof r.label === "string" ? r.label : r.key}: ${r.valueLabel}`}
        >
          <span className="text-ink-2 flex min-w-0 items-center gap-2 truncate">
            {r.swatch && (
              <span
                aria-hidden
                className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                style={{ background: r.swatch }}
              />
            )}
            <span className="truncate">{r.label}</span>
          </span>
          <span className="bg-paper-2 h-2 overflow-hidden rounded-r" aria-hidden>
            <span
              className="bg-ink block h-full rounded-r"
              style={{ width: `${r.value === 0 ? 0 : Math.max(3, (r.value / max) * 100)}%` }}
            />
          </span>
          <span className="text-ink w-12 text-right tabular-nums">{r.valueLabel}</span>
        </li>
      ))}
    </ul>
  );
}

function ItemLinks({
  items,
  empty,
}: {
  items: { id: string; name: string; detail?: string }[];
  empty: string;
}) {
  if (!items.length) return <p className="text-ink-2 text-sm">{empty}</p>;
  return (
    <ul className="divide-line divide-y text-sm">
      {items.map((i) => (
        <li key={i.id} className="flex items-baseline justify-between gap-3 py-2">
          <Link
            href={`/app/wardrobe/${i.id}`}
            className="min-w-0 truncate font-medium hover:underline"
          >
            {i.name}
          </Link>
          {i.detail && <span className="text-muted shrink-0 text-xs">{i.detail}</span>}
        </li>
      ))}
    </ul>
  );
}

export default async function InsightsPage() {
  const auth = await requireUser();
  const today = await getUserToday();
  const insights = await getInsights(auth, today);
  const { totals } = insights;

  if (!insights.enoughData) {
    return (
      <>
        <PageHeader eyebrow="Your wardrobe" title="Insights" />
        <EmptyState
          icon={<ChartColumn className="h-8 w-8" strokeWidth={1.2} />}
          title="A few more pieces first"
          action={<LinkButton href="/app/wardrobe/new">Add items</LinkButton>}
        >
          Insights appear once you have at least {MIN_ITEMS_FOR_INSIGHTS} active pieces (you have{" "}
          {totals.active}). With fewer, the numbers wouldn&apos;t say much.
        </EmptyState>
      </>
    );
  }

  const colorRows = insights.colors.map((c) => ({
    key: c.id,
    label: c.label,
    value: c.count,
    valueLabel: `${Math.round(c.share * 100)}%`,
    swatch: c.hex,
  }));

  return (
    <>
      <PageHeader
        eyebrow="Your wardrobe"
        title="Insights"
        description="Calculated from your own pieces, outfits and the days you logged as worn. Nothing here is estimated or compared with other people."
      />

      <dl className="divide-line border-line mb-10 grid grid-cols-2 divide-x border-y sm:grid-cols-4">
        {[
          { label: "Active pieces", value: totals.active },
          { label: "Archived", value: totals.archived },
          { label: "Saved outfits", value: totals.outfits },
          { label: "Days logged as worn", value: totals.wornDays },
        ].map((s) => (
          <div key={s.label} className="px-3 py-5 first:pl-0 sm:px-6">
            <dt className="eyebrow">{s.label}</dt>
            <dd className="text-display mt-1 text-4xl tabular-nums">{s.value}</dd>
          </div>
        ))}
      </dl>

      {insights.gaps.length > 0 && (
        <section aria-labelledby="gaps-heading" className="mb-10">
          <h2 id="gaps-heading" className="text-display mb-4 text-3xl">
            Gaps worth filling
          </h2>
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {insights.gaps.map((g) => (
              <li key={g.code} className="border-line bg-card rounded-lg border p-5">
                <p className="font-medium">{g.title}</p>
                <p className="text-ink-2 mt-1 text-sm">{g.body}</p>
              </li>
            ))}
          </ul>
          <p className="text-muted mt-3 text-xs">
            Based on your season and occasion tags and the occasions you chose in your preferences.
          </p>
        </section>
      )}

      {insights.untaggedCount > 0 && (
        <Alert tone="info" className="mb-10" title="Tag more pieces for better insights">
          {insights.untaggedCount} of your {totals.active} pieces have no season or occasion tags,
          so they can&apos;t count towards gaps.{" "}
          <Link href="/app/wardrobe" className="font-medium underline underline-offset-4">
            Open your wardrobe
          </Link>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card id="slots-h" title="What you own" description="Active pieces by outfit role.">
          <BarList
            label="Pieces by outfit role"
            rows={insights.bySlot.map((s) => ({
              key: s.slot,
              label: s.label,
              value: s.count,
              valueLabel: String(s.count),
            }))}
          />
        </Card>

        <Card
          id="colors-h"
          title="Colours"
          description="Share of pieces by their main colour (the first one you tagged)."
        >
          {colorRows.length ? (
            <BarList label="Pieces by main colour" rows={colorRows} />
          ) : (
            <p className="text-ink-2 text-sm">No colours tagged yet.</p>
          )}
        </Card>

        <Card
          id="worn-h"
          title="Most worn"
          description="From days you logged as worn on the calendar."
        >
          {insights.mostWorn.length ? (
            <BarList
              label="Most worn pieces"
              rows={insights.mostWorn.map((i) => ({
                key: i.id,
                label: (
                  <Link href={`/app/wardrobe/${i.id}`} className="hover:underline">
                    {i.name}
                  </Link>
                ),
                value: i.value,
                valueLabel: String(i.value),
              }))}
            />
          ) : (
            <p className="text-ink-2 text-sm">
              Nothing logged yet.{" "}
              <Link href="/app/calendar" className="font-medium underline underline-offset-4">
                Log what you wore
              </Link>{" "}
              to see your most-worn pieces.
            </p>
          )}
        </Card>

        <Card
          id="cpw-h"
          title="Cost per wear"
          description="Purchase price divided by logged wears, for pieces with a price."
        >
          <ItemLinks
            items={insights.costPerWear}
            empty="Add purchase prices to pieces and log wears to see this."
          />
        </Card>

        <Card id="never-h" title="Not worn yet" description="Active pieces with no logged wear.">
          {totals.wornDays === 0 ? (
            <p className="text-ink-2 text-sm">
              Shown once you&apos;ve logged at least one day as worn.
            </p>
          ) : (
            <ItemLinks
              items={insights.neverWorn}
              empty="Every piece has been worn at least once."
            />
          )}
        </Card>

        <Card
          id="resting-h"
          title="Resting"
          description={`Worn before, but not in the last ${RESTING_DAYS} days.`}
        >
          <ItemLinks
            items={insights.resting.map((r) => ({
              ...r,
              detail: `Last worn ${formatDay(r.lastWorn, { year: "numeric", weekday: undefined })}`,
            }))}
            empty="Nothing resting right now."
          />
        </Card>

        <Card
          id="unused-h"
          title="Not in any outfit"
          description="Pieces you haven't put in a saved outfit yet."
          className="lg:col-span-2"
        >
          <ItemLinks items={insights.notInOutfits} empty="Every piece is in at least one outfit." />
          {insights.notInOutfits.length > 0 && (
            <LinkButton href="/app/outfits/new" variant="secondary" size="sm" className="mt-4">
              Build an outfit
            </LinkButton>
          )}
        </Card>
      </div>
    </>
  );
}
