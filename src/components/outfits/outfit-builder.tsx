"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Heart, Loader2, Plus, Repeat2, Search, X } from "lucide-react";
import { pickerItemsAction, saveOutfitAction, type PickerItem } from "@/server/actions/outfits";
import { SLOT_CAPACITY, SLOT_ORDER } from "@/domain/outfits";
import { OCCASIONS, SEASONS, SLOT_LABELS, STYLES, type OutfitSlot } from "@/domain/taxonomy";
import { Alert, SampleBadge } from "@/components/ui/feedback";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { ItemImage } from "@/components/wardrobe/item-image";
import { OutfitComposition } from "./outfit-composition";
import { cn } from "@/lib/cn";

export type BuilderPiece = { slot: OutfitSlot; item: PickerItem | null; key: string };
export type BuilderMeta = {
  name: string;
  occasion: string;
  style: string;
  season: string;
  notes: string;
};

const SLOT_HINTS: Partial<Record<OutfitSlot, string>> = {
  one_piece: "Dresses, jumpsuits, sets and traditional wear",
  outerwear: "Jackets and coats",
  accessory: "Up to four: bags, belts, jewellery…",
};

export function OutfitBuilder({
  outfitId,
  initialPieces,
  initialMeta,
  slotCounts,
}: {
  outfitId: string | null;
  initialPieces: BuilderPiece[];
  initialMeta: BuilderMeta;
  /** How many active items the user owns per slot, for empty states. */
  slotCounts: Record<OutfitSlot, number>;
}) {
  const router = useRouter();
  const [pieces, setPieces] = useState<BuilderPiece[]>(initialPieces);
  const [picker, setPicker] = useState<{ slot: OutfitSlot; replaceKey: string | null } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, startSaving] = useTransition();
  const removedCount = pieces.filter((p) => !p.item).length;
  const filled = pieces.filter((p): p is BuilderPiece & { item: PickerItem } => Boolean(p.item));

  function choose(slot: OutfitSlot, item: PickerItem, replaceKey: string | null) {
    setPieces((list) => {
      const without = list.filter((p) => p.item?.id !== item.id || p.key === replaceKey);
      if (replaceKey) return without.map((p) => (p.key === replaceKey ? { ...p, item } : p));
      const inSlot = without.filter((p) => p.slot === slot);
      if (inSlot.length >= SLOT_CAPACITY[slot]) {
        // Single-piece slots: choosing again swaps the piece.
        const target = inSlot[inSlot.length - 1]!;
        return without.map((p) => (p.key === target.key ? { ...p, item } : p));
      }
      return [...without, { slot, item, key: crypto.randomUUID() }];
    });
    setPicker(null);
  }

  function remove(key: string) {
    setPieces((list) => list.filter((p) => p.key !== key));
  }

  function save(form: FormData) {
    setError(null);
    if (filled.length === 0) {
      setError("Add at least one item to save this outfit.");
      return;
    }
    const payload = {
      name: String(form.get("name") ?? ""),
      occasion: String(form.get("occasion") ?? ""),
      style: String(form.get("style") ?? ""),
      season: String(form.get("season") ?? ""),
      notes: String(form.get("notes") ?? ""),
      items: filled.map((p) => ({ slot: p.slot, wardrobe_item_id: p.item.id })),
    };
    startSaving(async () => {
      const res = await saveOutfitAction(outfitId, payload);
      if (!res.ok) {
        if (res.error.code === "unauthenticated") {
          router.push(
            `/login?reason=session&next=${encodeURIComponent(outfitId ? `/app/outfits/${outfitId}` : "/app/outfits/new")}`,
          );
          return;
        }
        setError(res.error.message);
        return;
      }
      router.push(`/app/outfits/${res.data.id}?saved=1`);
    });
  }

  const composition = filled.map((p) => ({
    key: p.key,
    slot: p.slot,
    name: p.item.name,
    thumbUrl: p.item.thumbUrl,
  }));

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <div className="lg:sticky lg:top-10 lg:self-start">
        {filled.length ? (
          <OutfitComposition pieces={composition} className="mx-auto max-w-md" />
        ) : (
          <div className="border-line-strong bg-card mx-auto flex aspect-[4/5] max-w-md flex-col items-center justify-center rounded-md border border-dashed p-8 text-center">
            <p className="text-display text-2xl">Start with one piece</p>
            <p className="text-ink-2 mt-2 text-sm">
              Choose a top, a bottom or a one-piece, then build around it. Every slot is optional.
            </p>
          </div>
        )}
      </div>

      <form action={save} className="space-y-8">
        {removedCount > 0 && (
          <Alert
            tone="info"
            title={`${removedCount} ${removedCount === 1 ? "piece was" : "pieces were"} deleted from your wardrobe`}
          >
            Choose a replacement, or remove the empty slot. It is dropped when you save.
          </Alert>
        )}

        <section aria-labelledby="pieces-heading">
          <h2 id="pieces-heading" className="eyebrow mb-3">
            Pieces
          </h2>
          <ul className="divide-line border-line bg-card divide-y rounded-lg border">
            {SLOT_ORDER.map((slot) => {
              const inSlot = pieces.filter((p) => p.slot === slot);
              const canAdd = inSlot.length < SLOT_CAPACITY[slot];
              return (
                <li key={slot} className="p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{SLOT_LABELS[slot]}</p>
                      {SLOT_HINTS[slot] && <p className="text-muted text-xs">{SLOT_HINTS[slot]}</p>}
                    </div>
                    {canAdd && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => setPicker({ slot, replaceKey: null })}
                        aria-label={`Add ${SLOT_LABELS[slot].toLowerCase()}`}
                      >
                        <Plus aria-hidden className="h-3.5 w-3.5" />{" "}
                        {inSlot.length ? "Add another" : "Choose"}
                      </Button>
                    )}
                  </div>
                  {inSlot.length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {inSlot.map((p) => (
                        <li key={p.key} className="flex items-center gap-3">
                          <ItemImage
                            src={p.item?.thumbUrl}
                            alt={p.item?.name ?? "Removed item"}
                            removed={!p.item}
                            className="h-14 w-11 shrink-0 rounded-sm"
                          />
                          <p
                            className={cn(
                              "min-w-0 flex-1 truncate text-sm",
                              !p.item && "text-muted italic",
                            )}
                          >
                            {p.item?.name ?? "Item removed from wardrobe"}
                          </p>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setPicker({ slot, replaceKey: p.key })}
                            aria-label={`Swap ${p.item?.name ?? "removed item"}`}
                          >
                            <Repeat2 aria-hidden className="h-3.5 w-3.5" /> Swap
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => remove(p.key)}
                            aria-label={`Remove ${p.item?.name ?? "removed item"}`}
                          >
                            <X aria-hidden className="h-3.5 w-3.5" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {picker?.slot === slot && (
                    <SlotPicker
                      slot={slot}
                      ownedCount={slotCounts[slot]}
                      selectedIds={new Set(filled.map((p) => p.item.id))}
                      onPick={(item) => choose(slot, item, picker.replaceKey)}
                      onClose={() => setPicker(null)}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="meta-heading" className="space-y-5">
          <h2 id="meta-heading" className="eyebrow">
            Details
          </h2>
          <Field
            label="Name"
            htmlFor="outfit-name"
            optional
            hint="Leave blank to name it after its pieces."
          >
            <Input id="outfit-name" name="name" maxLength={120} defaultValue={initialMeta.name} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-3">
            <MetaSelect
              id="outfit-occasion"
              name="occasion"
              label="Occasion"
              options={OCCASIONS}
              value={initialMeta.occasion}
            />
            <MetaSelect
              id="outfit-style"
              name="style"
              label="Style"
              options={STYLES}
              value={initialMeta.style}
            />
            <MetaSelect
              id="outfit-season"
              name="season"
              label="Season"
              options={SEASONS}
              value={initialMeta.season}
            />
          </div>
          <Field label="Notes" htmlFor="outfit-notes" optional>
            <Textarea
              id="outfit-notes"
              name="notes"
              maxLength={2000}
              defaultValue={initialMeta.notes}
            />
          </Field>
        </section>

        {error && <Alert tone="error">{error}</Alert>}
        <div className="flex flex-wrap gap-3">
          <Button
            type="submit"
            size="lg"
            disabled={saving || filled.length === 0}
            aria-busy={saving}
          >
            {saving && <Loader2 aria-hidden className="h-4 w-4 animate-spin" />}
            {outfitId ? "Save changes" : "Save outfit"}
          </Button>
          <Link
            href={outfitId ? `/app/outfits/${outfitId}` : "/app/outfits"}
            className="text-ink-2 inline-flex h-12 items-center px-3 text-sm underline-offset-4 hover:underline"
          >
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}

function MetaSelect({
  id,
  name,
  label,
  options,
  value,
}: {
  id: string;
  name: string;
  label: string;
  options: readonly { id: string; label: string }[];
  value: string;
}) {
  return (
    <Field label={label} htmlFor={id} optional>
      <Select id={id} name={name} defaultValue={value}>
        <option value="">—</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </Select>
    </Field>
  );
}

function SlotPicker({
  slot,
  ownedCount,
  selectedIds,
  onPick,
  onClose,
}: {
  slot: OutfitSlot;
  ownedCount: number;
  selectedIds: Set<string>;
  onPick: (item: PickerItem) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState("");
  const [items, setItems] = useState<PickerItem[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const reqId = useRef(0);

  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  useEffect(() => {
    const id = ++reqId.current;
    const t = setTimeout(
      async () => {
        setLoading(true);
        setError(null);
        const res = await pickerItemsAction(slot, q, page);
        if (id !== reqId.current) return;
        setLoading(false);
        if (!res.ok) {
          setError(res.error.message);
          return;
        }
        setItems((prev) => (page === 1 ? res.data.items : [...prev, ...res.data.items]));
        setHasMore(res.data.hasMore);
      },
      q ? 250 : 0,
    );
    return () => clearTimeout(t);
  }, [slot, q, page]);

  const label = SLOT_LABELS[slot].toLowerCase();

  return (
    <div
      className="border-line-strong bg-paper mt-4 rounded-md border p-3"
      role="region"
      aria-label={`Choose ${label}`}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
    >
      <div className="mb-3 flex items-center gap-2">
        <div className="relative flex-1">
          <Search
            aria-hidden
            className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
          />
          <label htmlFor={`picker-${slot}`} className="sr-only">
            Search your {label} items
          </label>
          <Input
            ref={searchRef}
            id={`picker-${slot}`}
            type="search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
            placeholder={`Search your ${label} items`}
            className="pl-9"
          />
        </div>
        <Button size="sm" variant="ghost" onClick={onClose}>
          Close
        </Button>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {!error && ownedCount === 0 ? (
        <div className="text-ink-2 px-2 py-6 text-center text-sm">
          You don&apos;t have any {label} items yet.{" "}
          <Link
            href="/app/wardrobe/new"
            className="text-ink font-medium underline underline-offset-4"
          >
            Add one
          </Link>
          .
        </div>
      ) : (
        <>
          {!loading && items.length === 0 && !error && (
            <p className="text-ink-2 px-2 py-6 text-center text-sm">
              No {label} items match “{q}”.
            </p>
          )}
          <ul className="grid max-h-80 grid-cols-3 gap-2 overflow-y-auto sm:grid-cols-4">
            {items.map((item) => {
              const selected = selectedIds.has(item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onPick(item)}
                    aria-pressed={selected}
                    aria-label={`${selected ? "Selected: " : "Choose "}${item.name}`}
                    className={cn(
                      "group block w-full rounded-sm text-left",
                      selected && "ring-ink ring-offset-paper ring-2 ring-offset-2",
                    )}
                  >
                    <div className="relative">
                      <ItemImage src={item.thumbUrl} alt="" className="aspect-[4/5] rounded-sm" />
                      {item.isFavorite && (
                        <Heart
                          aria-hidden
                          className="fill-accent text-accent absolute top-1.5 right-1.5 h-3.5 w-3.5"
                        />
                      )}
                    </div>
                    <span className="mt-1 block truncate text-xs">{item.name}</span>
                    {item.isDemo && <SampleBadge className="mt-0.5" />}
                  </button>
                </li>
              );
            })}
          </ul>
          {loading && (
            <p
              className="text-muted flex items-center justify-center gap-2 py-3 text-xs"
              aria-live="polite"
            >
              <Loader2 aria-hidden className="h-3.5 w-3.5 animate-spin" /> Loading…
            </p>
          )}
          {hasMore && !loading && (
            <div className="mt-2 text-center">
              <Button size="sm" variant="secondary" onClick={() => setPage((p) => p + 1)}>
                Load more
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
