import type { Metadata } from "next";
import { Plus, Shirt } from "lucide-react";
import { requireUser } from "@/server/auth";
import { listItems } from "@/server/services/wardrobe";
import { wardrobeQuerySchema } from "@/domain/schemas";
import { ItemCard } from "@/components/wardrobe/item-card";
import { Pagination, WardrobeFilters, activeFilters } from "@/components/wardrobe/wardrobe-filters";
import { Alert, EmptyState, PageHeader } from "@/components/ui/feedback";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Wardrobe" };

export default async function WardrobePage({ searchParams }: PageProps<"/app/wardrobe">) {
  const auth = await requireUser();
  const sp = await searchParams;
  const query = wardrobeQuerySchema.parse(
    Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])),
  );
  const result = await listItems(auth, query);
  const filtered = activeFilters(query).length > 0;

  return (
    <>
      <PageHeader
        eyebrow="My wardrobe"
        title="Wardrobe"
        description={
          result.total > 0
            ? `${result.total} ${result.total === 1 ? "piece" : "pieces"}${filtered ? " match" : ""}`
            : undefined
        }
        actions={
          // On mobile the sticky header already has "Add".
          <LinkButton href="/app/wardrobe/new" className="max-lg:hidden">
            <Plus aria-hidden className="h-4 w-4" /> Add item
          </LinkButton>
        }
      />
      {sp.notice === "deleted" && (
        <Alert tone="success" className="mb-6">
          Item deleted, along with its photo.
        </Alert>
      )}
      {sp.welcome === "1" && result.total === 0 && !filtered && (
        <Alert tone="info" className="mb-6" title="You're all set">
          Start with a handful of pieces you wear often. Five is plenty to begin building outfits.
        </Alert>
      )}

      {(result.total > 0 || filtered) && <WardrobeFilters query={query} />}

      {result.items.length === 0 ? (
        filtered ? (
          <EmptyState
            title="Nothing matches those filters"
            action={
              <LinkButton href="/app/wardrobe" variant="secondary">
                Clear filters
              </LinkButton>
            }
          >
            Try removing a filter or searching for a different word.
          </EmptyState>
        ) : query.page > 1 ? (
          <EmptyState
            title="This page is empty"
            action={
              <LinkButton href="/app/wardrobe" variant="secondary">
                Back to first page
              </LinkButton>
            }
          />
        ) : (
          <EmptyState
            icon={<Shirt className="h-8 w-8" strokeWidth={1.2} />}
            title="Add your first items"
            action={
              <LinkButton href="/app/wardrobe/new" size="lg">
                Add your first items
              </LinkButton>
            }
          >
            Photograph a few pieces you own, such as a top, a bottom and a pair of shoes, and DRAPE
            will help you combine them.
          </EmptyState>
        )
      ) : (
        <ul
          className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 lg:grid-cols-4"
          aria-label="Wardrobe items"
        >
          {result.items.map((item, i) => (
            <ItemCard key={item.id} item={item} priority={i < 4} />
          ))}
        </ul>
      )}
      <Pagination query={{ ...query }} pageCount={result.pageCount} />
    </>
  );
}
