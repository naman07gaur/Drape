import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { requireUser } from "@/server/auth";
import { getOutfit } from "@/server/services/outfits";
import { getWardrobeStats } from "@/server/services/wardrobe";
import { OCCASIONS, SEASONS, STYLES, SLOT_LABELS, optionLabel } from "@/domain/taxonomy";
import { OutfitComposition } from "@/components/outfits/outfit-composition";
import { OutfitBuilder } from "@/components/outfits/outfit-builder";
import { DeleteOutfitButton, OutfitFavoriteButton } from "@/components/outfits/outfit-actions";
import { Alert, Badge, SampleBadge } from "@/components/ui/feedback";
import { LinkButton } from "@/components/ui/button";
import { getOutfitHistory } from "@/server/services/calendar";
import { getUserToday } from "@/server/today";
import { formatDay } from "@/domain/calendar";
import { AddToCalendarForm, EntryControls, StatusPill } from "@/components/calendar/calendar-forms";

export const metadata: Metadata = { title: "Outfit" };

export default async function OutfitPage({
  params,
  searchParams,
}: PageProps<"/app/outfits/[outfitId]">) {
  const auth = await requireUser();
  const { outfitId } = await params;
  const sp = await searchParams;
  const outfit = await getOutfit(auth, outfitId);
  if (!outfit) notFound();
  const editing = sp.edit === "1";

  if (editing) {
    const stats = await getWardrobeStats(auth);
    return (
      <div>
        <Link
          href={`/app/outfits/${outfit.id}`}
          className="text-ink-2 hover:text-ink mb-6 inline-block text-sm"
        >
          ← Back to outfit
        </Link>
        <h1 className="text-display mb-8 text-4xl">Edit outfit</h1>
        <OutfitBuilder
          outfitId={outfit.id}
          slotCounts={stats.bySlot}
          initialPieces={outfit.pieces.map((p) => ({
            key: p.id,
            slot: p.slot,
            item: p.item
              ? {
                  id: p.item.id,
                  name: p.item.name,
                  thumbUrl: p.item.image?.thumbUrl ?? null,
                  isDemo: p.item.isDemo,
                  isFavorite: p.item.isFavorite,
                }
              : null,
          }))}
          initialMeta={{
            name: outfit.name,
            occasion: outfit.occasion ?? "",
            style: outfit.style ?? "",
            season: outfit.season ?? "",
            notes: outfit.notes ?? "",
          }}
        />
      </div>
    );
  }

  const [history, today] = await Promise.all([getOutfitHistory(auth, outfit.id), getUserToday()]);

  const meta = [
    optionLabel(OCCASIONS, outfit.occasion),
    optionLabel(STYLES, outfit.style),
    optionLabel(SEASONS, outfit.season),
  ].filter(Boolean);

  return (
    <div>
      <Link href="/app/outfits" className="text-ink-2 hover:text-ink mb-6 inline-block text-sm">
        ← Outfits
      </Link>
      {sp.saved === "1" && (
        <Alert tone="success" className="mb-6">
          Outfit saved.
        </Alert>
      )}
      <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <OutfitComposition
          size="lg"
          pieces={outfit.pieces.map((p) => ({
            key: p.id,
            slot: p.slot,
            name: p.item?.name ?? null,
            thumbUrl: p.item?.image?.url ?? p.item?.image?.thumbUrl ?? null,
          }))}
        />
        <div className="space-y-8">
          <header>
            <p className="eyebrow mb-2">
              {outfit.source === "suggestion" ? "Saved from a suggestion" : "Your outfit"}
            </p>
            <h1 className="text-display text-4xl sm:text-5xl">{outfit.name}</h1>
            {meta.length > 0 && <p className="text-ink-2 mt-3 text-sm">{meta.join(" · ")}</p>}
            <div className="mt-3 flex gap-2">{outfit.isDemo && <SampleBadge />}</div>
          </header>

          {outfit.removedCount > 0 && (
            <Alert tone="info" title="Some pieces are no longer in your wardrobe">
              {outfit.removedCount === 1 ? "One item was" : `${outfit.removedCount} items were`}{" "}
              deleted after this outfit was saved.{" "}
              <Link
                href={`/app/outfits/${outfit.id}?edit=1`}
                className="font-medium underline underline-offset-4"
              >
                Choose a replacement
              </Link>
              .
            </Alert>
          )}

          <section aria-labelledby="pieces-heading">
            <h2 id="pieces-heading" className="eyebrow mb-3">
              Pieces
            </h2>
            <ul className="divide-line border-line divide-y border-y">
              {outfit.pieces.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  {p.item ? (
                    <Link
                      href={`/app/wardrobe/${p.item.id}`}
                      className="font-medium hover:underline"
                    >
                      {p.item.name}
                    </Link>
                  ) : (
                    <span className="text-muted italic">Item removed from wardrobe</span>
                  )}
                  <span className="flex items-center gap-2">
                    {p.item?.status === "archived" && <Badge>Archived</Badge>}
                    <span className="text-muted">{SLOT_LABELS[p.slot]}</span>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          {outfit.notes && (
            <section aria-labelledby="notes-heading">
              <h2 id="notes-heading" className="eyebrow mb-2">
                Notes
              </h2>
              <p className="text-ink-2 text-sm whitespace-pre-line">{outfit.notes}</p>
            </section>
          )}

          <section aria-labelledby="history-heading">
            <h2 id="history-heading" className="eyebrow mb-1">
              Calendar &amp; wear history
            </h2>
            <p className="text-ink-2 mb-3 text-sm">
              {history.wornCount === 0
                ? "Not logged as worn yet."
                : `Worn ${history.wornCount} ${history.wornCount === 1 ? "time" : "times"}, most recently ${formatDay(history.lastWorn!)}.`}
            </p>
            {history.entries.length > 0 && (
              <ul className="divide-line border-line mb-4 divide-y border-y">
                {history.entries.slice(0, 8).map((e) => (
                  <li
                    key={e.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <span className="flex items-center gap-2 text-sm">
                      <Link
                        href={`/app/calendar?day=${e.day}`}
                        className="font-medium hover:underline"
                      >
                        {formatDay(e.day, { year: "numeric" })}
                      </Link>
                      <StatusPill status={e.status} />
                    </span>
                    <EntryControls
                      entryId={e.id}
                      status={e.status}
                      outfitId={outfit.id}
                      isPast={e.day < today}
                    />
                  </li>
                ))}
              </ul>
            )}
            <details className="border-line bg-card rounded-lg border p-4">
              <summary className="cursor-pointer text-sm font-medium">
                Plan this outfit or log that you wore it
              </summary>
              <div className="mt-4">
                <AddToCalendarForm outfitId={outfit.id} defaultDay={today} today={today} />
              </div>
            </details>
          </section>

          <div className="border-line flex flex-wrap gap-2 border-t pt-6">
            <LinkButton href={`/app/outfits/${outfit.id}?edit=1`}>
              <Pencil aria-hidden className="h-4 w-4" /> Edit outfit
            </LinkButton>
            <OutfitFavoriteButton outfitId={outfit.id} isFavorite={outfit.isFavorite} />
            <DeleteOutfitButton
              outfitId={outfit.id}
              name={outfit.name}
              calendarCount={history.entries.length}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
