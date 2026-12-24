import type { Metadata } from "next";
import Link from "next/link";
import { ChartColumn, ChevronRight, LogOut, Settings, Sparkles, UserRound } from "lucide-react";
import { requireUser } from "@/server/auth";
import { signOutAction } from "@/server/actions/auth";
import { PageHeader } from "@/components/ui/feedback";

export const metadata: Metadata = { title: "More" };

const LINKS = [
  {
    href: "/app/insights",
    label: "Insights",
    body: "What you wear, what you don't, and gaps in your wardrobe.",
    icon: ChartColumn,
  },
  {
    href: "/app/stylist",
    label: "Stylist",
    body: "Ask for outfit ideas in your own words.",
    icon: Sparkles,
  },
  {
    href: "/app/avatar",
    label: "My avatar",
    body: "Optional reference photo and measurements, with consent.",
    icon: UserRound,
  },
  {
    href: "/app/settings",
    label: "Settings",
    body: "Profile, preferences, weather location, privacy and account.",
    icon: Settings,
  },
] as const;

export default async function MorePage() {
  const auth = await requireUser();
  return (
    <>
      <PageHeader title="More" description={auth.email ?? undefined} />
      <ul className="divide-line border-line divide-y border-y">
        {LINKS.map(({ href, label, body, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="hover:bg-paper-2 flex items-center gap-4 px-1 py-4">
              <Icon aria-hidden className="text-ink-2 h-5 w-5 shrink-0" strokeWidth={1.6} />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{label}</span>
                <span className="text-muted block text-sm">{body}</span>
              </span>
              <ChevronRight aria-hidden className="text-muted h-4 w-4" />
            </Link>
          </li>
        ))}
      </ul>
      <form action={signOutAction} className="mt-8">
        <button
          type="submit"
          className="text-ink-2 hover:text-ink flex items-center gap-2 text-sm font-medium"
        >
          <LogOut aria-hidden className="h-4 w-4" /> Sign out
        </button>
      </form>
    </>
  );
}
