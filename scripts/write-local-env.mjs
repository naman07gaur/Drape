// Writes .env.local from the running local Supabase stack (`npx supabase start` first).
import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";

const raw = execFileSync("npx", ["supabase", "status", "-o", "json"], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "ignore"],
});
const status = JSON.parse(raw.slice(raw.indexOf("{")));
if (existsSync(".env.local") && !process.argv.includes("--force")) {
  console.log(".env.local already exists. Re-run with --force to overwrite.");
  process.exit(0);
}
writeFileSync(
  ".env.local",
  `# Generated from \`npx supabase status\` for the LOCAL stack only. Never commit.
NEXT_PUBLIC_SUPABASE_URL=${status.API_URL}
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${status.PUBLISHABLE_KEY}
SUPABASE_SECRET_KEY=${status.SECRET_KEY}
NEXT_PUBLIC_SITE_URL=http://localhost:3000
`,
  { mode: 0o600 },
);
console.log("Wrote .env.local for", status.API_URL);
