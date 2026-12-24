"use server";

import { redirect } from "next/navigation";
import { fail, type ActionResult } from "@/lib/result";
import { runAuthed } from "./run";
import { deleteAccount } from "@/server/services/account";
import { createSupabaseAdminClient } from "@/server/supabase/admin";

export async function deleteAccountAction(
  _prev: ActionResult<null> | null,
  form: FormData,
): Promise<ActionResult<null>> {
  if (String(form.get("confirm") ?? "").trim() !== "DELETE") {
    return fail("validation", "Type DELETE to confirm.", {
      confirm: ["Type DELETE in capitals to confirm."],
    });
  }
  const result = await runAuthed("account.delete", async (auth) => {
    await deleteAccount(createSupabaseAdminClient(), auth.userId);
    // Clear the now-invalid session cookies; failure here is harmless.
    await auth.supabase.auth.signOut().catch(() => undefined);
    return null;
  });
  if (!result.ok) return result;
  redirect("/login?reason=account_deleted");
}
