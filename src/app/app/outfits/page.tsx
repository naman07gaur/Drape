import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { requireUser } from "@/server/auth";
import { listOutfits } from "@/server/services/outfits";
import { getSuggestions } from "@/server/services/recommendations";
import { recommendationRequestSchema } from "@/domain/schemas";
import { SuggestionsPanel } from "@/components/outfits/suggestions-panel";
import { OutfitCard } from "@/components/outfits/outfit-card";
import { Pagination } from "@/components/wardrobe/wardrobe-filters";
import { Alert, EmptyState, PageHeader } from "@/components/ui/feedback";
import { LinkButton } from "@/components/ui/button";
import { z } from "zod";
import { getWeatherProvider } from "@/server/providers/weather";

export const metadata: Metadata = { title: "Outfits" };

export default async function OutfitsPage({ searchParams }: PageProps<"/app/outfits">) {
  const auth = await requireUser();
  const sp = Object.fromEntries(
    Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  );
  const request = recommendationRequestSchema.parse(sp);
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .max(1000)
    .catch(1)
    .parse(sp.page ?? 1);
  const [suggestions, saved] = await Promise.all([
    getSuggestions(auth, request),
    listOutfits(auth, { page }),
  ]);

  return (
    <>
      <PageHeader
        eyebrow="Get dressed"
        title="Outfits"
        actions={
          <LinkButton href="/app/outfits/new">
            <Plus aria-hidden className="h-4 w-4" /> Build an outfit
          </LinkButton>
        }
      />
      {sp.notice === "deleted" && (
        <Alert tone="success" className="mb-6">
          Outfit deleted. The items are still in your wardrobe.
        </Alert>
      )}

      <SuggestionsPanel
        request={request}
        result={suggestions}
        weatherAvailable={getWeatherProvider() !== null}
      />

      <section aria-labelledby="saved-heading">
        <h2 id="saved-heading" className="text-display mb-5 text-3xl">
          Saved outfits{" "}
          {saved.total > 0 && <span className="text-muted text-xl">({saved.total})</span>}
        </h2>
        {saved.outfits.length === 0 ? (
          <EmptyState
            title={page > 1 ? "This page is empty" : "No saved outfits yet"}
            action={<LinkButton href="/app/outfits/new">Build your first outfit</LinkButton>}
          >
            Save a suggestion above, or build a look yourself from pieces you own.
          </EmptyState>
        ) : (
          <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
            {saved.outfits.map((o) => (
              <OutfitCard key={o.id} outfit={o} />
            ))}
          </ul>
        )}
        <Pagination
          basePath="/app/outfits"
          query={{ ...request, seed: request.seed || undefined, page }}
          pageCount={saved.pageCount}
        />
      </section>
    </>
  );
}
