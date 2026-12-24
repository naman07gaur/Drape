import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { requireUser } from "@/server/auth";
import { getUserToday } from "@/server/today";
import { listEntries, listUnconfirmed, type CalendarEntry } from "@/server/services/calendar";
import { listOutfitOptions } from "@/server/services/outfits";
import {
  addMonths,
  formatDay,
  formatMonth,
  isValidDay,
  monthGrid,
  monthKey,
  monthOfDay,
  parseMonth,
} from "@/domain/calendar";
import { OCCASIONS, optionLabel } from "@/domain/taxonomy";
import { OutfitComposition } from "@/components/outfits/outfit-composition";
import { AddToCalendarForm, EntryControls, StatusPill } from "@/components/calendar/calendar-forms";
import { Alert, EmptyState, PageHeader, SampleBadge } from "@/components/ui/feedback";
import { LinkButton, buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Calendar" };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function EntryRow({ entry, today }: { entry: CalendarEntry; today: string }) {
  const o = entry.outfit;
  return (
    <li className="flex gap-4 py-4">
      <div className="w-20 shrink-0">
        <OutfitComposition
          size="sm"
          pieces={(o?.pieces ?? []).map((p) => ({
            key: p.id,
            slot: p.slot,
            name: p.item?.name ?? null,
            thumbUrl: p.item?.image?.thumbUrl ?? null,
          }))}
        />
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          {o ? (
            <Link href={`/app/outfits/${o.id}`} className="font-medium hover:underline">
              {o.name}
            </Link>
          ) : (
            <span className="text-muted italic">Outfit unavailable</span>
          )}
          <StatusPill status={entry.status} />
          {entry.isDemo && <SampleBadge />}
        </div>
        {entry.occasion && (
          <p className="text-muted text-xs">{optionLabel(OCCASIONS, entry.occasion)}</p>
        )}
        <EntryControls
          entryId={entry.id}
          status={entry.status}
          outfitId={o?.id}
          isPast={entry.day < today}
        />
      </div>
    </li>
  );
}

export default async function CalendarPage({ searchParams }: PageProps<"/app/calendar">) {
  const auth = await requireUser();
  const sp = await searchParams;
  const today = await getUserToday();
  const dayParam = typeof sp.day === "string" && isValidDay(sp.day) ? sp.day : null;
  const month = parseMonth(
    typeof sp.month === "string" ? sp.month : undefined,
    monthOfDay(dayParam ?? today),
  );
  const selected = dayParam && monthKey(monthOfDay(dayParam)) === monthKey(month) ? dayParam : null;
  const focusDay = selected ?? (monthKey(monthOfDay(today)) === monthKey(month) ? today : null);

  const grid = monthGrid(month);
  const first = grid[0]![0]!.day;
  const last = grid[grid.length - 1]![6]!.day;

  const [entries, outfitOptions, unconfirmed] = await Promise.all([
    listEntries(auth, first, last),
    listOutfitOptions(auth),
    listUnconfirmed(auth, today),
  ]);
  const byDay = new Map<string, CalendarEntry[]>();
  for (const e of entries) byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]);

  const prev = monthKey(addMonths(month, -1));
  const next = monthKey(addMonths(month, 1));
  const dayHref = (day: string) => `/app/calendar?month=${monthKey(month)}&day=${day}`;
  const focusEntries = focusDay ? (byDay.get(focusDay) ?? []) : [];
  const wornThisMonth = entries.filter(
    (e) => e.status === "worn" && monthKey(monthOfDay(e.day)) === monthKey(month),
  ).length;

  return (
    <>
      <PageHeader
        eyebrow="Plan and track"
        title="Calendar"
        description="Plan outfits for the days ahead and keep a record of what you actually wore. Days are only marked as worn when you say so."
      />

      {outfitOptions.length === 0 ? (
        <EmptyState
          icon={<CalendarDays className="h-8 w-8" strokeWidth={1.2} />}
          title="Save an outfit first"
          action={<LinkButton href="/app/outfits">Go to outfits</LinkButton>}
        >
          The calendar works with your saved outfits. Save a suggestion or build one, then plan it
          for a day.
        </EmptyState>
      ) : (
        <>
          {unconfirmed.length > 0 && (
            <Alert tone="info" title="Did you wear these?" className="mb-8">
              <ul className="divide-line mt-1 divide-y">
                {unconfirmed.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                    <span>
                      <span className="text-ink font-medium">
                        {e.outfit?.name ?? "Outfit unavailable"}
                      </span>{" "}
                      · planned for {formatDay(e.day)}
                    </span>
                    <EntryControls
                      entryId={e.id}
                      status={e.status}
                      outfitId={e.outfit?.id}
                      isPast
                    />
                  </li>
                ))}
              </ul>
            </Alert>
          )}

          <div className="grid gap-10 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <section aria-labelledby="month-heading">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 id="month-heading" className="text-display text-3xl">
                  {formatMonth(month)}
                </h2>
                <div className="flex items-center gap-1">
                  <Link
                    href={`/app/calendar?month=${prev}`}
                    className={buttonClass("ghost", "icon")}
                    aria-label="Previous month"
                  >
                    <ChevronLeft aria-hidden className="h-4 w-4" />
                  </Link>
                  <Link
                    href="/app/calendar"
                    className={buttonClass("secondary", "sm")}
                    aria-label="Go to today"
                  >
                    Today
                  </Link>
                  <Link
                    href={`/app/calendar?month=${next}`}
                    className={buttonClass("ghost", "icon")}
                    aria-label="Next month"
                  >
                    <ChevronRight aria-hidden className="h-4 w-4" />
                  </Link>
                </div>
              </div>
              <p className="text-muted mb-3 text-xs">
                {wornThisMonth === 0
                  ? "Nothing logged as worn this month yet."
                  : `${wornThisMonth} ${wornThisMonth === 1 ? "day" : "days"} logged as worn this month.`}
              </p>

              <table className="w-full table-fixed border-collapse text-sm">
                <caption className="sr-only">
                  {formatMonth(month)}. Choose a day to see or add outfits.
                </caption>
                <thead>
                  <tr>
                    {WEEKDAYS.map((d) => (
                      <th key={d} scope="col" className="text-muted pb-2 text-xs font-medium">
                        {d}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {grid.map((week) => (
                    <tr key={week[0]!.day}>
                      {week.map(({ day, inMonth }) => {
                        const dayEntries = byDay.get(day) ?? [];
                        const isToday = day === today;
                        const isFocus = day === focusDay;
                        return (
                          <td key={day} className="border-line h-20 border p-0 align-top sm:h-24">
                            <Link
                              href={dayHref(day)}
                              aria-current={isFocus ? "date" : undefined}
                              aria-label={`${formatDay(day, { weekday: "long", month: "long" })}${
                                dayEntries.length
                                  ? `, ${dayEntries.length} ${dayEntries.length === 1 ? "outfit" : "outfits"}`
                                  : ""
                              }`}
                              className={cn(
                                "hover:bg-paper-2 flex h-full flex-col gap-1 p-1.5 transition-colors",
                                !inMonth && "text-muted bg-paper/60",
                                isFocus && "bg-paper-2 ring-ink ring-2 ring-inset",
                              )}
                            >
                              <span
                                className={cn(
                                  "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs",
                                  isToday && "bg-ink text-paper font-medium",
                                )}
                              >
                                {Number(day.slice(8))}
                              </span>
                              <span className="flex min-w-0 flex-col gap-0.5">
                                {dayEntries.slice(0, 2).map((e) => (
                                  <span
                                    key={e.id}
                                    className={cn(
                                      "hidden truncate rounded px-1 py-0.5 text-[0.65rem] sm:block",
                                      e.status === "worn" && "bg-success-soft text-success",
                                      e.status === "planned" && "bg-accent-soft text-accent",
                                      e.status === "skipped" &&
                                        "bg-paper-2 text-muted line-through",
                                    )}
                                  >
                                    {e.outfit?.name ?? "Outfit"}
                                  </span>
                                ))}
                                {dayEntries.length > 0 && (
                                  <span className="flex gap-0.5 sm:hidden" aria-hidden>
                                    {dayEntries.slice(0, 3).map((e) => (
                                      <span
                                        key={e.id}
                                        className={cn(
                                          "h-1.5 w-1.5 rounded-full",
                                          e.status === "worn" && "bg-success",
                                          e.status === "planned" && "bg-accent",
                                          e.status === "skipped" && "bg-taupe",
                                        )}
                                      />
                                    ))}
                                  </span>
                                )}
                                {dayEntries.length > 2 && (
                                  <span className="text-muted hidden text-[0.65rem] sm:block">
                                    +{dayEntries.length - 2} more
                                  </span>
                                )}
                              </span>
                            </Link>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            <section aria-labelledby="day-heading" className="lg:pt-12">
              {focusDay ? (
                <>
                  <h2 id="day-heading" className="text-display text-2xl">
                    {formatDay(focusDay, { weekday: "long", month: "long" })}
                    {focusDay === today && <span className="text-muted text-base"> · Today</span>}
                  </h2>
                  {focusEntries.length === 0 ? (
                    <p className="text-ink-2 mt-2 text-sm">Nothing planned or logged.</p>
                  ) : (
                    <ul className="divide-line border-line mt-3 divide-y border-y">
                      {focusEntries.map((e) => (
                        <EntryRow key={e.id} entry={e} today={today} />
                      ))}
                    </ul>
                  )}
                  <div className="border-line bg-card mt-6 rounded-lg border p-4">
                    <h3 className="mb-3 text-sm font-medium">
                      {focusDay < today ? "Log an outfit" : "Plan an outfit"}
                    </h3>
                    <AddToCalendarForm
                      key={focusDay}
                      outfits={outfitOptions}
                      defaultDay={focusDay}
                      today={today}
                      compact
                    />
                  </div>
                </>
              ) : (
                <p id="day-heading" className="text-ink-2 text-sm">
                  Choose a day to see its outfits or plan a new one.
                </p>
              )}
            </section>
          </div>
        </>
      )}
    </>
  );
}
