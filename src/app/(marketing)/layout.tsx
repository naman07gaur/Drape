import Link from "next/link";
import { Wordmark } from "@/components/brand/wordmark";
import { LinkButton } from "@/components/ui/button";
import { getAuth } from "@/server/auth";

export default async function MarketingLayout({ children }: LayoutProps<"/">) {
  const auth = await getAuth();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-6 sm:px-8">
        <Wordmark />
        <nav aria-label="Account" className="flex items-center gap-2">
          {auth ? (
            <LinkButton href="/app">Open my wardrobe</LinkButton>
          ) : (
            <>
              <LinkButton href="/login" variant="ghost">
                Sign in
              </LinkButton>
              <LinkButton href="/signup">Get started</LinkButton>
            </>
          )}
        </nav>
      </header>
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="border-line border-t">
        <div className="text-muted mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>DRAPE is a working name in early access.</p>
          <nav aria-label="Legal" className="flex gap-5">
            <Link href="/privacy" className="hover:text-ink">
              Privacy
            </Link>
            <Link href="/terms" className="hover:text-ink">
              Terms
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
