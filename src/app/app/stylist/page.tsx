import type { Metadata } from "next";
import { Sparkles } from "lucide-react";
import { requireUser } from "@/server/auth";
import { getStylist } from "@/server/providers";
import { getPreferences } from "@/server/services/profile";
import { getWardrobeStats } from "@/server/services/wardrobe";
import { AI_CONSENT_VERSION } from "@/domain/ai";
import { StylistChat } from "@/components/ai/stylist-chat";
import { AiConsentCard } from "@/components/ai/ai-consent";
import { EmptyState, PageHeader } from "@/components/ui/feedback";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "Stylist" };

export default async function StylistPage() {
  const auth = await requireUser();
  const stylist = getStylist();
  const [prefs, stats] = await Promise.all([getPreferences(auth), getWardrobeStats(auth)]);
  const consented = prefs.aiConsent?.version === AI_CONSENT_VERSION;

  return (
    <div className="max-w-5xl">
      <PageHeader
        eyebrow="AI assistance"
        title="Stylist"
        description="Ask for outfit ideas in your own words. The stylist only uses pieces you own, and every idea is checked against your wardrobe before it's shown."
      />
      {!stylist ? (
        <EmptyState
          icon={<Sparkles className="h-8 w-8" strokeWidth={1.2} />}
          title="The AI stylist isn't set up"
          action={<LinkButton href="/app/outfits">Get rule-based suggestions</LinkButton>}
        >
          This server has no AI provider configured, so nothing is sent anywhere. Rule-based outfit
          suggestions still work on the Outfits page.
        </EmptyState>
      ) : stats.total === 0 ? (
        <EmptyState
          icon={<Sparkles className="h-8 w-8" strokeWidth={1.2} />}
          title="Add some pieces first"
          action={<LinkButton href="/app/wardrobe/new">Add items</LinkButton>}
        >
          The stylist builds outfits only from your own wardrobe.
        </EmptyState>
      ) : !consented ? (
        <div className="max-w-2xl">
          <AiConsentCard providerName={stylist.providerName} />
        </div>
      ) : (
        <StylistChat weatherLocation={prefs.weatherLocation?.name ?? null} />
      )}
    </div>
  );
}
