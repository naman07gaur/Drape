import { AppShell } from "@/components/app-shell/app-shell";
import { requireUser } from "@/server/auth";
import { getProfile } from "@/server/services/profile";

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const auth = await requireUser();
  const profile = await getProfile(auth);
  return (
    <AppShell accountLabel={profile.displayName ?? auth.email ?? "Your account"}>
      {children}
    </AppShell>
  );
}
