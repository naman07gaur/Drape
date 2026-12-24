import { Wordmark } from "@/components/brand/wordmark";
import { GarmentIllustration } from "@/components/brand/garment-illustration";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <aside className="bg-paper-2 relative hidden flex-col justify-between overflow-hidden p-10 lg:flex">
        <Wordmark />
        <div className="relative mx-auto grid w-full max-w-md grid-cols-2 gap-4" aria-hidden>
          <GarmentIllustration
            kind="shirt"
            color="#ece3cf"
            className="bg-card aspect-[4/5] rounded-md"
          />
          <GarmentIllustration
            kind="trousers"
            color="#1f2a44"
            className="bg-card mt-10 aspect-[4/5] rounded-md"
          />
          <GarmentIllustration
            kind="coat"
            color="#b48a5f"
            className="bg-card -mt-6 aspect-[4/5] rounded-md"
          />
          <GarmentIllustration
            kind="shoe"
            color="#1c1b1a"
            className="bg-card mt-4 aspect-[4/5] rounded-md"
          />
        </div>
        <p className="text-display text-ink-2 max-w-sm text-3xl">
          Know what you own. Discover more ways to wear it.
        </p>
      </aside>
      <main id="main" className="flex flex-col px-6 py-8 sm:px-12">
        <Wordmark className="lg:hidden" />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
          {children}
        </div>
      </main>
    </div>
  );
}
