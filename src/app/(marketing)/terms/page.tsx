import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms" };

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-2xl px-5 py-12 sm:px-8">
      <p className="eyebrow mb-3">Terms</p>
      <h1 className="text-display text-5xl">Terms of use</h1>
      <p className="border-line-strong text-ink-2 mt-4 rounded-md border border-dashed px-4 py-3 text-sm">
        Placeholder. DRAPE&apos;s terms of use have not been written yet and require legal review
        before public launch. During early access, please only upload photos you have the right to
        use.
      </p>
    </article>
  );
}
