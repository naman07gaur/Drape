import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Layers } from "lucide-react";
import { requireUser } from "@/server/auth";
import { getItem } from "@/server/services/wardrobe";
import { outfitsUsingItem } from "@/server/services/outfits";
import {
  categoryLabel,
  getColor,
  optionLabel,
  OCCASIONS,
  SEASONS,
  STYLES,
  subcategoryLabel,
  SLOT_LABELS,
} from "@/domain/taxonomy";
import { ItemImage } from "@/components/wardrobe/item-image";
import { FavoriteButton } from "@/components/wardrobe/favorite-button";
import { ItemEditForm, ItemManageActions } from "@/components/wardrobe/item-editor";
import { Badge, SampleBadge } from "@/components/ui/feedback";
import { LinkButton } from "@/components/ui/button";
import { getItemWearStats } from "@/server/services/calendar";
import { formatDay } from "@/domain/calendar";
import { formatMoney } from "@/domain/insights";
import { getAiState } from "@/server/services/ai-state";

export const metadata: Metadata = { title: "Item" };

export default async function ItemPage({ params }: PageProps<"/app/wardrobe/[itemId]">) {
  const auth = await requireUser();
  const { itemId } = await params;
  const item = await getItem(auth, itemId);
  if (!item) notFound();
  const [usedIn, wearStats, ai] = await Promise.all([
    outfitsUsingItem(auth, item.id),
    getItemWearStats(auth),
    getAiState(auth),
  ]);
  const wear = wearStats.get(item.id);
  const kind = subcategoryLabel(item.category, item.subcategory);
  const tags = [
    ...item.seasons.map((s) => optionLabel(SEASONS, s)),
    ...item.occasions.map((o) => optionLabel(OCCASIONS, o)),
    ...item.styleTags.map((s) => optionLabel(STYLES, s)),
  ].filter(Boolean);

  return (
    <div>
      <Link href="/app/wardrobe" className="text-ink-2 hover:text-ink mb-6 inline-block text-sm">
        ← Wardrobe
      </Link>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="space-y-5 lg:sticky lg:top-10 lg:self-start">
          <ItemImage
            src={item.image?.url ?? item.image?.thumbUrl}
            alt={item.name}
            eager
            className="aspect-[4/5] rounded-lg"
          />
          <div className="flex flex-wrap items-center gap-2">
            {item.isDemo && <SampleBadge />}
            {item.status === "archived" && <Badge>Archived</Badge>}
            {item.slot && <Badge>{SLOT_LABELS[item.slot]}</Badge>}
          </div>
        </div>

        <div className="space-y-10">
          <header>
            <p className="eyebrow mb-2">
              {categoryLabel(item.category)}
              {kind ? ` · ${kind}` : ""}
            </p>
            <h1 className="text-display text-4xl sm:text-5xl">{item.name}</h1>
            {item.colors.length > 0 && (
              <ul className="text-ink-2 mt-4 flex flex-wrap gap-3 text-sm" aria-label="Colours">
                {item.colors.map((c) => (
                  <li key={c} className="flex items-center gap-1.5">
                    <span
                      aria-hidden
                      className="h-3.5 w-3.5 rounded-full border border-black/15"
                      style={{ background: getColor(c)?.hex }}
                    />
                    {getColor(c)?.label ?? c}
                  </li>
                ))}
              </ul>
            )}
            {tags.length > 0 && <p className="text-muted mt-3 text-sm">{tags.join(" · ")}</p>}
            <div className="mt-6 flex flex-wrap gap-2">
              <FavoriteButton
                itemId={item.id}
                isFavorite={item.isFavorite}
                itemName={item.name}
                variant="inline"
              />
              {item.status === "active" && item.slot && (
                <LinkButton href={`/app/outfits/new?with=${item.id}`} variant="primary">
                  <Layers aria-hidden className="h-4 w-4" /> Build an outfit with this
                </LinkButton>
              )}
            </div>
          </header>

          <section aria-labelledby="used-heading">
            <h2 id="used-heading" className="eyebrow mb-3">
              In your outfits
            </h2>
            {usedIn.length ? (
              <ul className="flex flex-wrap gap-2">
                {usedIn.map((o) => (
                  <li key={o.id}>
                    <Link
                      href={`/app/outfits/${o.id}`}
                      className="border-line-strong hover:border-ink inline-flex h-8 items-center rounded-full border px-3 text-sm"
                    >
                      {o.name}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-2 text-sm">Not in any saved outfit yet.</p>
            )}
            <p className="text-ink-2 mt-4 text-sm">
              {wear
                ? `Worn ${wear.count} ${wear.count === 1 ? "time" : "times"}, most recently ${formatDay(wear.lastWorn!, { year: "numeric" })}.`
                : "Not logged as worn yet. Log outfits on the calendar to track this."}
              {wear && item.purchasePrice !== null && item.currency && (
                <> About {formatMoney(item.purchasePrice / wear.count, item.currency)} per wear.</>
              )}
            </p>
          </section>

          <div className="border-line border-t pt-8">
            <ItemEditForm item={item} ai={ai} />
          </div>

          <section aria-labelledby="manage-heading" className="border-line border-t pt-8">
            <h2 id="manage-heading" className="text-display mb-4 text-2xl">
              Manage
            </h2>
            <ItemManageActions item={item} outfitCount={usedIn.length} />
          </section>
        </div>
      </div>
    </div>
  );
}
