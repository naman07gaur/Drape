/**
 * Provider interfaces for optional AI capabilities (spec §8.7). Implementations
 * run server-side only, validate responses with schemas, apply timeouts, and
 * never fall back to fake output.
 */

export type ImageReference = { assetId: string };

export type ImagePayload = {
  mediaType: "image/webp" | "image/jpeg" | "image/png";
  base64: string;
};

/** Raw provider suggestion; the service re-validates every value against the taxonomy. */
export type ClassificationSuggestion =
  | { isClothing: false }
  | {
      isClothing: true;
      name: string;
      category: string | null;
      subcategory: string | null;
      colors: string[];
      pattern: string | null;
      seasons: string[];
      occasions: string[];
      styleTags: string[];
      confidence: "high" | "medium" | "low";
    };

export interface WardrobeClassifier {
  readonly providerName: string;
  classifyWardrobeImage(
    image: ImagePayload,
    signal: AbortSignal,
  ): Promise<ClassificationSuggestion>;
}

export interface BackgroundRemover {
  readonly providerName: string;
  removeImageBackground(image: ImageReference, signal: AbortSignal): Promise<ImageReference>;
}

export type StylingInventoryItem = {
  /** Short opaque reference ("i1"), mapped back to a wardrobe id by the service. */
  ref: string;
  slot: string;
  name: string;
  colors: string[];
  pattern: string | null;
  seasons: string[];
  occasions: string[];
  styleTags: string[];
  isFavorite: boolean;
};

export type StylingRequest = {
  message: string;
  items: StylingInventoryItem[];
  preferredStyles: string[];
  preferredColors: string[];
  weather?: string;
};

export type StylingResult = {
  reply: string;
  outfits: { title: string; itemRefs: string[]; explanation: string }[];
};

export interface StylingProvider {
  readonly providerName: string;
  generateStylingSuggestions(req: StylingRequest, signal: AbortSignal): Promise<StylingResult>;
}

export type TryOnJob = {
  jobId: string;
  status: "queued" | "processing" | "succeeded" | "failed" | "cancelled";
};

export interface VirtualTryOnProvider {
  readonly providerName: string;
  generateVirtualTryOn(
    person: ImageReference,
    garments: ImageReference[],
    options: { consentVersion: string },
  ): Promise<TryOnJob>;
}

export class ProviderError extends Error {
  constructor(
    public readonly code:
      "busy" | "misconfigured" | "timeout" | "unavailable" | "refused" | "invalid",
    message: string,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}
