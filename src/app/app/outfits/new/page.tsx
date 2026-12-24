import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth";
import { getItem, getWardrobeStats } from "@/server/services/wardrobe";
import { OutfitBuilder, type BuilderPiece } from "@/components/outfits/outfit-builder";
import { EmptyState, PageHeader } from "@/components/ui/feedback";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Build an outfit" };

export default async function NewOutfitPage({ searchParams }: PageProps<"/app/outfits/new">) {
  const auth = await requireUser();
  const sp = await searchParams;
  const stats = await getWardrobeStats(auth);
  const withId = typeof sp.with === "string" ? sp.with : null;
  const start = withId ? await getItem(auth, withId) : null;
  const initialPieces: BuilderPiece[] =
    start && start.status === "active" && start.slot
      ? [
          {
            key: start.id,
            slot: start.slot,
            item: {
              id: start.id,
              name: start.name,
              thumbUrl: start.image?.thumbUrl ?? null,
              isDemo: start.isDemo,
              isFavorite: start.isFavorite,
            },
          },
        ]
      : [];

  return (
    <div>
      <Link href="/app/outfits" className="text-ink-2 hover:text-ink mb-6 inline-block text-sm">
        ← Outfits
      </Link>
      <PageHeader
        eyebrow="Outfit builder"
        title="Build an outfit"
        description="Pick pieces from your wardrobe, swap them freely, and save the look."
      />
      {stats.total === 0 ? (
        <EmptyState
          title="Your wardrobe is empty"
          action={<LinkButton href="/app/wardrobe/new">Add your first items</LinkButton>}
        >
          Add a few pieces first, and they&apos;ll appear here to combine.
        </EmptyState>
      ) : (
        <OutfitBuilder
          outfitId={null}
          initialPieces={initialPieces}
          initialMeta={{ name: "", occasion: "", style: "", season: "", notes: "" }}
          slotCounts={stats.bySlot}
        />
      )}
    </div>
  );
}
