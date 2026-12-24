import Link from "next/link";
import type { Metadata } from "next";
import { ResetPasswordForm } from "@/components/auth/forms";
import { Alert } from "@/components/ui/feedback";
import { getAuth } from "@/server/auth";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function ResetPasswordPage() {
  const auth = await getAuth();
  return (
    <div className="space-y-8">
      <div>
        <p className="eyebrow mb-3">Account recovery</p>
        <h1 className="text-display text-4xl">Choose a new password</h1>
      </div>
      {auth ? (
        <ResetPasswordForm />
      ) : (
        <Alert tone="error" title="This reset link isn't valid any more">
          <Link href="/forgot-password" className="underline">
            Request a new link
          </Link>
          .
        </Alert>
      )}
    </div>
  );
}
