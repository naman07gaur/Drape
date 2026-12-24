import Link from "next/link";
import type { Metadata } from "next";
import { ForgotPasswordForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow mb-3">Account recovery</p>
        <h1 className="text-display text-4xl">Reset your password</h1>
        <p className="text-ink-2 mt-3 text-sm">We&apos;ll email you a single-use link.</p>
      </div>
      <ForgotPasswordForm />
      <Link href="/login" className="text-ink-2 text-sm underline underline-offset-4">
        Back to sign in
      </Link>
    </div>
  );
}
