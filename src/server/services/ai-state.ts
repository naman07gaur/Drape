import "server-only";
import type { UserScope } from "@/server/supabase/types";
import { AI_CONSENT_VERSION } from "@/domain/ai";
import { getClassifier } from "@/server/providers";
import { getPreferences, type Preferences } from "./profile";

/** What the UI needs to know about AI assistance for this user. */
export async function getAiState(scope: UserScope, prefs?: Preferences) {
  const classifier = getClassifier();
  if (!classifier) return { configured: false, consented: false, providerName: null };
  const p = prefs ?? (await getPreferences(scope));
  return {
    configured: true,
    consented: p.aiConsent?.version === AI_CONSENT_VERSION,
    providerName: classifier.providerName,
  };
}
