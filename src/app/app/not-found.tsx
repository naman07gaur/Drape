import { LinkButton } from "@/components/ui/button";

export default function AppNotFound() {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <p className="eyebrow mb-3">Not found</p>
      <h1 className="text-display text-3xl">This isn&apos;t in your wardrobe</h1>
      <p className="text-ink-2 mt-3 text-sm">It may have been deleted, or the link may be wrong.</p>
      <div className="mt-6 flex justify-center gap-3">
        <LinkButton href="/app/wardrobe">Open wardrobe</LinkButton>
        <LinkButton href="/app/outfits" variant="secondary">
          Outfits
        </LinkButton>
      </div>
    </div>
  );
}
