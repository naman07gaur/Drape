import type { ReactNode } from "react";
import { LogOut, Plus } from "lucide-react";
import { Wordmark } from "@/components/brand/wordmark";
import { LinkButton } from "@/components/ui/button";
import { signOutAction } from "@/server/actions/auth";
import { BottomNav, SidebarNav } from "./nav";
import { TimezoneSync } from "./timezone-sync";

export function AppShell({
  children,
  accountLabel,
}: {
  children: ReactNode;
  accountLabel: string;
}) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-line sticky top-0 hidden h-dvh flex-col border-r px-5 py-7 lg:flex">
        <Wordmark href="/app" className="mb-10 px-3" />
        <LinkButton href="/app/wardrobe/new" className="mb-6 w-full">
          <Plus aria-hidden className="h-4 w-4" /> Add item
        </LinkButton>
        <SidebarNav />
        <div className="border-line mt-auto border-t pt-5">
          <p className="text-muted truncate px-3 text-xs" title={accountLabel}>
            {accountLabel}
          </p>
          <form action={signOutAction}>
            <button
              type="submit"
              className="text-ink-2 hover:bg-paper-2 hover:text-ink mt-2 flex h-9 w-full items-center gap-3 rounded-md px-3 text-sm"
            >
              <LogOut aria-hidden className="h-4 w-4" strokeWidth={1.75} /> Sign out
            </button>
          </form>
        </div>
      </aside>

      <header className="border-line bg-paper/95 sticky top-0 z-30 flex h-14 items-center justify-between border-b px-4 backdrop-blur lg:hidden">
        <Wordmark href="/app" className="text-xl" />
        <LinkButton href="/app/wardrobe/new" size="sm" aria-label="Add item">
          <Plus aria-hidden className="h-4 w-4" /> Add
        </LinkButton>
      </header>

      <main
        id="main"
        className="mx-auto w-full max-w-6xl px-4 pt-6 pb-28 sm:px-8 lg:px-12 lg:py-12"
      >
        {children}
      </main>
      <BottomNav />
      <TimezoneSync />
    </div>
  );
}
