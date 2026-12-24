import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

/** Remove users (and, via cascade, their data) created by E2E runs. Storage is cleared first. */
export default async function globalTeardown() {
  config({ path: ".env.local", quiet: true });
  const admin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false } },
  );
  for (let page = 1; page < 50; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error || !data.users.length) break;
    for (const u of data.users.filter(
      (x) => x.email?.startsWith("e2e-") && x.email.endsWith("@drape.test"),
    )) {
      const { data: files } = await admin.storage.from("wardrobe").list(u.id, { limit: 1000 });
      if (files?.length)
        await admin.storage.from("wardrobe").remove(files.map((f) => `${u.id}/${f.name}`));
      await admin.auth.admin.deleteUser(u.id);
    }
    if (data.users.length < 200) break;
  }
}
