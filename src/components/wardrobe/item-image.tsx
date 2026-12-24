/* eslint-disable @next/next/no-img-element -- signed, short-lived private URLs must not go through the shared image optimiser cache. */
import { ImageOff, Shirt } from "lucide-react";
import { cn } from "@/lib/cn";

export function ItemImage({
  src,
  alt,
  className,
  removed,
  eager,
  fit = "cover",
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  removed?: boolean;
  eager?: boolean;
  /** "contain" keeps the whole garment visible (used in outfit flat-lays). */
  fit?: "cover" | "contain";
}) {
  if (!src) {
    return (
      <div
        className={cn("img-frame text-taupe flex items-center justify-center", className)}
        role="img"
        aria-label={removed ? "Item removed" : `${alt} (image unavailable)`}
      >
        {removed ? (
          <ImageOff aria-hidden className="h-6 w-6" strokeWidth={1.4} />
        ) : (
          <Shirt aria-hidden className="h-6 w-6" strokeWidth={1.4} />
        )}
      </div>
    );
  }
  return (
    <div className={cn("img-frame", className)}>
      <img
        src={src}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        referrerPolicy="no-referrer"
        className={cn("h-full w-full", fit === "contain" ? "object-contain p-1" : "object-cover")}
      />
    </div>
  );
}
