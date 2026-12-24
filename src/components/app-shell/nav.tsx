"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  ChartColumn,
  Ellipsis,
  Home,
  Layers,
  Settings,
  Shirt,
  Sparkles,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/cn";

type NavItem = {
  href: string;
  label: string;
  icon: typeof Home;
  exact?: boolean;
  /** Other paths that should highlight this item (bottom nav "More"). */
  also?: readonly string[];
};

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/app", label: "Home", icon: Home, exact: true },
  { href: "/app/wardrobe", label: "Wardrobe", icon: Shirt },
  { href: "/app/outfits", label: "Outfits", icon: Layers },
  { href: "/app/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/app/insights", label: "Insights", icon: ChartColumn },
  { href: "/app/stylist", label: "Stylist", icon: Sparkles },
  { href: "/app/avatar", label: "My avatar", icon: UserRound },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

/** Mobile bottom bar: four destinations plus "More" for the rest. */
const BOTTOM_ITEMS: readonly NavItem[] = [
  ...NAV_ITEMS.slice(0, 4),
  {
    href: "/app/more",
    label: "More",
    icon: Ellipsis,
    also: ["/app/insights", "/app/stylist", "/app/avatar", "/app/settings"],
  },
];

function useIsActive() {
  const pathname = usePathname();
  const matches = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  return ({ href, exact, also }: NavItem) =>
    exact ? pathname === href : matches(href) || (also ?? []).some(matches);
}

export function SidebarNav() {
  const isActive = useIsActive();
  return (
    <nav aria-label="Primary" className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const { href, label, icon: Icon } = item;
        const active = isActive(item);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-10 items-center gap-3 rounded-md px-3 text-sm transition-colors",
              active ? "bg-ink text-paper" : "text-ink-2 hover:bg-paper-2 hover:text-ink",
            )}
          >
            <Icon aria-hidden className="h-4 w-4" strokeWidth={1.75} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav() {
  const isActive = useIsActive();
  return (
    <nav
      aria-label="Primary"
      className="border-line bg-paper/95 fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
    >
      <ul className="grid grid-cols-5">
        {BOTTOM_ITEMS.map((item) => {
          const { href, label, icon: Icon } = item;
          const active = isActive(item);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-[0.7rem]",
                  active ? "text-ink" : "text-muted",
                )}
              >
                <Icon aria-hidden className="h-5 w-5" strokeWidth={active ? 2 : 1.6} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
