import "server-only";
import type {
  BackgroundRemover,
  StylingProvider,
  VirtualTryOnProvider,
  WardrobeClassifier,
} from "./types";
import { ClaudeProvider, DEFAULT_AI_MODEL } from "./anthropic";

/**
 * Provider registry. Each getter returns null when the capability isn't
 * configured, so the UI shows an honest "not set up" state instead of fake output.
 */
let claude: ClaudeProvider | null | undefined;
let override: { classifier?: WardrobeClassifier | null; stylist?: StylingProvider | null } = {};

function getClaude(): ClaudeProvider | null {
  if (claude !== undefined) return claude;
  const key = process.env.ANTHROPIC_API_KEY?.trim();
  const model = process.env.DRAPE_AI_MODEL?.trim() || DEFAULT_AI_MODEL;
  claude = key ? new ClaudeProvider(key, model) : null;
  return claude;
}

export function getClassifier(): WardrobeClassifier | null {
  if ("classifier" in override) return override.classifier ?? null;
  return getClaude();
}

export function getStylist(): StylingProvider | null {
  if ("stylist" in override) return override.stylist ?? null;
  return getClaude();
}

/** No background-removal provider is integrated yet. */
export function getBackgroundRemover(): BackgroundRemover | null {
  return null;
}

/** No virtual try-on provider is integrated yet (spec §5 "Later"). */
export function getTryOnProvider(): VirtualTryOnProvider | null {
  return null;
}

/** For tests: replace providers with fakes; call with {} to reset. */
export function setProvidersForTests(next: typeof override) {
  override = next;
}
