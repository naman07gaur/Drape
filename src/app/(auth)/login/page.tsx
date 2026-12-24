import Link from "next/link";
import type { Metadata } from "next";
import { SignInForm } from "@/components/auth/forms";
import { Alert } from "@/components/ui/feedback";
import { safeNextPath } from "@/domain/schemas";

export const metadata: Metadata = { title: "Sign in" };

const REASONS: Record<string, { tone: "info" | "error"; text: string }> = {
  session: { tone: "info", text: "Your session ended. Sign in again to continue." },
  signed_out: { tone: "info", text: "You've been signed out." },
  link_expired: {
    tone: "error",
    text: "That link has expired or was already used. Request a new one.",
  },
  account_deleted: { tone: "info", text: "Your account and wardrobe data have been deleted." },
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const reason = typeof sp.reason === "string" ? REASONS[sp.reason] : undefined;
  const next = safeNextPath(sp.next);
  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow mb-3">Welcome back</p>
        <h1 className="text-display text-4xl">Sign in to your wardrobe</h1>
      </div>
      {reason && <Alert tone={reason.tone}>{reason.text}</Alert>}
      <SignInForm next={next} />
      <p className="text-ink-2 text-sm">
        New to DRAPE?{" "}
        <Link href="/signup" className="text-ink font-medium underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </div>
  );
}
