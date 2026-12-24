import Link from "next/link";
import { Search, SlidersHorizontal, X } from "lucide-react";
import {
  CATEGORIES,
  COLORS,
  OCCASIONS,
  SEASONS,
  STYLES,
  categoryLabel,
  optionLabel,
  getColor,
} from "@/domain/taxonomy";
import type { WardrobeQuery } from "@/domain/schemas";
import { Input, Select } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { hrefWith } from "@/lib/query-string";

const DEFAULTS = { status: "active", sort: "recent", page: 1 };
const FILTER_KEYS = [
  "q",
  "category",
  "color",
  "season",
  "occasion",
  "style",
  "favorite",
  "status",
] as const;

function chipLabel(key: (typeof FILTER_KEYS)[number], value: string): string {
  switch (key) {
    case "q":
      return `“${value}”`;
    case "category":
      return categoryLabel(value);
    case "color":
      return getColor(value)?.label ?? value;
    case "season":
      return optionLabel(SEASONS, value) ?? value;
    case "occasion":
      return optionLabel(OCCASIONS, value) ?? value;
    case "style":
      return optionLabel(STYLES, value) ?? value;
    case "favorite":
      return "Favourites";
    case "status":
      return "Archived";
  }
}

export function activeFilters(query: WardrobeQuery) {
  return FILTER_KEYS.flatMap((key) => {
    const value = query[key];
    if (!value || (key === "status" && value === "active")) return [];
    return [{ key, value: String(value) }];
  });
}

export function WardrobeFilters({ query }: { query: WardrobeQuery }) {
  const active = activeFilters(query);
  const base = { ...query, page: undefined } as Record<string, string | number | undefined>;
  const hasAdvanced = active.some((a) => a.key !== "q");

  return (
    <div className="mb-8 space-y-4">
      <form
        method="get"
        action="/app/wardrobe"
        role="search"
        aria-label="Search and filter wardrobe"
        className="space-y-3"
      >
        <div className="flex gap-2">
          <label htmlFor="wardrobe-q" className="sr-only">
            Search by name or notes
          </label>
          <div className="relative flex-1">
            <Search
              aria-hidden
              className="text-muted pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
            />
            <Input
              id="wardrobe-q"
              name="q"
              type="search"
              placeholder="Search name or notes"
              defaultValue={query.q ?? ""}
              className="pl-9"
              maxLength={100}
            />
          </div>
          <Button type="submit" variant="primary">
            Search
          </Button>
        </div>

        <details className="group border-line bg-card rounded-md border" open={hasAdvanced}>
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-sm font-medium marker:hidden">
            <SlidersHorizontal aria-hidden className="h-4 w-4" /> Filters and sort
          </summary>
          <div className="border-line grid gap-3 border-t p-4 sm:grid-cols-2 lg:grid-cols-4">
            <FilterSelect
              name="category"
              label="Category"
              value={query.category}
              options={CATEGORIES}
            />
            <FilterSelect name="color" label="Colour" value={query.color} options={COLORS} />
            <FilterSelect name="season" label="Season" value={query.season} options={SEASONS} />
            <FilterSelect
              name="occasion"
              label="Occasion"
              value={query.occasion}
              options={OCCASIONS}
            />
            <FilterSelect name="style" label="Style" value={query.style} options={STYLES} />
            <div className="space-y-1">
              <label htmlFor="f-sort" className="text-ink-2 text-xs font-medium">
                Sort by
              </label>
              <Select id="f-sort" name="sort" defaultValue={query.sort}>
                <option value="recent">Recently added</option>
                <option value="name">Name (A–Z)</option>
                <option value="favorites">Favourites first</option>
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor="f-status" className="text-ink-2 text-xs font-medium">
                Showing
              </label>
              <Select id="f-status" name="status" defaultValue={query.status}>
                <option value="active">Active items</option>
                <option value="archived">Archived items</option>
              </Select>
            </div>
            <label className="flex h-10 items-center gap-2 self-end text-sm">
              <input
                type="checkbox"
                name="favorite"
                value="1"
                defaultChecked={query.favorite === "1"}
                className="h-4 w-4 accent-[var(--color-ink)]"
              />
              Favourites only
            </label>
            <div className="flex gap-2 sm:col-span-2 lg:col-span-4">
              <Button type="submit" size="sm">
                Apply filters
              </Button>
              <Link
                href="/app/wardrobe"
                className="text-ink-2 inline-flex h-8 items-center px-3 text-sm underline-offset-4 hover:underline"
              >
                Reset
              </Link>
            </div>
          </div>
        </details>
      </form>

      {active.length > 0 && (
        <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
          {active.map(({ key, value }) => (
            <Link
              key={key}
              href={hrefWith("/app/wardrobe", { ...base, [key]: undefined }, DEFAULTS)}
              className="bg-ink text-paper hover:bg-ink-2 inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs"
              aria-label={`Remove filter: ${chipLabel(key, value)}`}
            >
              {chipLabel(key, value)} <X aria-hidden className="h-3 w-3" />
            </Link>
          ))}
          <Link
            href="/app/wardrobe"
            className="text-ink ml-1 text-xs font-medium underline underline-offset-4"
          >
            Clear all
          </Link>
        </div>
      )}
    </div>
  );
}

function FilterSelect({
  name,
  label,
  value,
  options,
}: {
  name: string;
  label: string;
  value: string | undefined;
  options: readonly { id: string; label: string }[];
}) {
  return (
    <div className="space-y-1">
      <label htmlFor={`f-${name}`} className="text-ink-2 text-xs font-medium">
        {label}
      </label>
      <Select id={`f-${name}`} name={name} defaultValue={value ?? ""}>
        <option value="">Any</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </Select>
    </div>
  );
}

export function Pagination({
  query,
  pageCount,
  basePath = "/app/wardrobe",
}: {
  query: Record<string, string | number | undefined>;
  pageCount: number;
  basePath?: string;
}) {
  if (pageCount <= 1) return null;
  const page = Number(query.page ?? 1);
  const link = (p: number) => hrefWith(basePath, { ...query, page: p }, DEFAULTS);
  return (
    <nav
      aria-label="Pagination"
      className="border-line mt-10 flex items-center justify-between border-t pt-5 text-sm"
    >
      {page > 1 ? (
        <Link
          href={link(page - 1)}
          className="font-medium underline-offset-4 hover:underline"
          rel="prev"
        >
          ← Previous
        </Link>
      ) : (
        <span aria-hidden className="text-muted">
          ← Previous
        </span>
      )}
      <span className="text-muted">
        Page {page} of {pageCount}
      </span>
      {page < pageCount ? (
        <Link
          href={link(page + 1)}
          className="font-medium underline-offset-4 hover:underline"
          rel="next"
        >
          Next →
        </Link>
      ) : (
        <span aria-hidden className="text-muted">
          Next →
        </span>
      )}
    </nav>
  );
}
