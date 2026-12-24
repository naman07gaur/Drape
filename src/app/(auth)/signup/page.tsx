import Link from "next/link";
import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Create account" };

export default function SignUpPage() {
  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow mb-3">Start with a few pieces</p>
        <h1 className="text-display text-4xl">Create your wardrobe</h1>
        <p className="text-ink-2 mt-3 text-sm">
          Free while in early access. Your photos stay private to you.
        </p>
      </div>
      <SignUpForm />
      <p className="text-ink-2 text-sm">
        Already have an account?{" "}
        <Link href="/login" className="text-ink font-medium underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </div>
  );
}
