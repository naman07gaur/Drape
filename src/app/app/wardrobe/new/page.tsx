import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/server/auth";
import { getAiState } from "@/server/services/ai-state";
import { AddItemsFlow } from "@/components/wardrobe/add-items-flow";
import { PageHeader } from "@/components/ui/feedback";

export const metadata: Metadata = { title: "Add items" };

export default async function NewItemPage() {
  const auth = await requireUser();
  const ai = await getAiState(auth);
  return (
    <div className="max-w-4xl">
      <Link href="/app/wardrobe" className="text-ink-2 hover:text-ink mb-6 inline-block text-sm">
        ← Wardrobe
      </Link>
      <PageHeader
        eyebrow="Add to wardrobe"
        title="Add items"
        description="Upload one or more photos, then confirm a few details for each piece."
      />
      <AddItemsFlow ai={ai} />
    </div>
  );
}
