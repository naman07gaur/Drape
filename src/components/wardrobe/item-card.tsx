import Link from "next/link";
import { categoryLabel, subcategoryLabel } from "@/domain/taxonomy";
import type { WardrobeItem } from "@/server/services/wardrobe";
import { ItemImage } from "./item-image";
import { FavoriteButton } from "./favorite-button";
import { SampleBadge } from "@/components/ui/feedback";

export function ItemCard({ item, priority }: { item: WardrobeItem; priority?: boolean }) {
  const kind = subcategoryLabel(item.category, item.subcategory) ?? categoryLabel(item.category);
  return (
    <li className="group relative">
      <Link
        href={`/app/wardrobe/${item.id}`}
        className="block rounded-md focus-visible:outline-offset-4"
      >
        <ItemImage
          src={item.image?.thumbUrl}
          alt={item.name}
          eager={priority}
          className="aspect-[4/5] rounded-md transition-opacity group-hover:opacity-95"
        />
        <div className="mt-2.5 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{item.name}</p>
            <p className="text-muted truncate text-xs">{kind}</p>
          </div>
          {item.isDemo && <SampleBadge className="mt-0.5 shrink-0" />}
        </div>
      </Link>
      <FavoriteButton
        itemId={item.id}
        isFavorite={item.isFavorite}
        itemName={item.name}
        className="absolute top-2 right-2"
      />
    </li>
  );
}
