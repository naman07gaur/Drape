# DRAPE

A private digital wardrobe: add the clothes you own, build outfits from them, and get explainable, rule-based outfit suggestions. The product spec is in [`product_specs.md`](product_specs.md).

**Status:** the MVP (spec §17) and the spec's near-term features are implemented and tested against a local Supabase stack. The near-term features are the outfit calendar and wear history, wardrobe insights, weather-aware suggestions, AI photo tagging and stylist, and a private avatar profile. AI features stay off until `ANTHROPIC_API_KEY` is set and the user consents; they have not been verified with a real key.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS v4 · Supabase (Auth, Postgres + RLS, private Storage) · Zod · sharp · Vitest · Playwright.

See [docs/architecture.md](docs/architecture.md) and [docs/decisions.md](docs/decisions.md).

## Prerequisites

- **Node.js 22 LTS recommended.** Node 20.9+ works: `.npmrc` enables `--experimental-websocket`, which supabase-js needs on Node 20.
- Docker Desktop, running. The local Supabase stack runs in containers.
- About 3 GB of disk for the Supabase images on first start.

## Local setup

```bash
npm install
npm run db:start          # starts local Supabase on ports 55321-55329 and applies migrations
npm run env:local         # writes .env.local from the running stack (add --force to overwrite)
npm run seed:demo         # optional: labelled sample wardrobe for demo@drape.local
npm run dev               # http://localhost:3000
```

Demo login (local only): `demo@drape.local` / `drape-demo-2026`. Every seeded item and outfit shows a **Sample** badge. The images are simple illustrations generated locally by the seed script.

Other local services:
- Supabase Studio: http://127.0.0.1:55323
- Mailpit (catches password-reset emails): http://127.0.0.1:55324

> The local stack uses the 553xx ports because another Supabase project on this machine already uses the defaults (543xx). Change them in `supabase/config.jsonc` if needed.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` / `build` / `start` | Next.js dev server, production build, production server |
| `npm run lint` · `npm run typecheck` | ESLint · route typegen + `tsc --noEmit` |
| `npm test` (= `test:unit`) | Domain unit tests: taxonomy, schemas, image validation, outfit rules, recommender, calendar, insights, weather, AI-output validation |
| `npm run test:integration` | Ownership, RLS, storage and deletion tests against the local Supabase |
| `npm run test:e2e` | Playwright journeys against a production build. Run `npm run build` first. Uses port 3100 |
| `npm run db:start` / `db:stop` | Start / stop the local Supabase stack |
| `npm run db:migrate` | Apply new migrations to the running local DB |
| `npm run db:reset` | Recreate the local DB from migrations (**deletes local data**) |
| `npm run db:types` | Regenerate `src/lib/database.types.ts` from the schema |
| `npm run seed:demo` | Create or refresh the labelled demo account (refuses to run against non-local URLs) |
| `npm run cleanup:media` | Retry-safe removal of orphaned or failed uploads. Schedule it in production |

## Database

Migrations live in `supabase/migrations/`:
- `20261224000001_init.sql`: profiles, preferences, media assets, wardrobe items, outfits, outfit items and recommendation feedback. Includes RLS on every table, the private `wardrobe` bucket and folder-scoped storage policies.
- `20261224000002_save_outfit.sql`: `save_outfit()`, an atomic, security-invoker create/update of an outfit and its items.
- `20261224000003_server_only_uploads.sql`: removes user write access to storage, so only validated, re-encoded images are stored.
- `20261224000004_near_term_features.sql`: outfit calendar entries, weather location and AI consent on preferences, and avatar profiles. RLS and composite foreign keys, as before.

Ownership is enforced three times: the service layer filters by the session user, Postgres RLS checks `user_id = auth.uid()`, and composite `(id, user_id)` foreign keys make it impossible to attach another user's image or item.

To deploy to a hosted Supabase project, run `npx supabase link --project-ref <ref>` and then `npx supabase db push`. Enable email confirmation and configure SMTP in the Supabase dashboard.

## What's in the MVP

- Sign up, sign in, sign out, password reset. `/app/*` is protected server-side.
- Optional onboarding (display name, location, styles, colours, occasions, temperature). It can be skipped.
- Private uploads with progress and retry. Files are checked by magic bytes, size (10 MB) and dimensions, then resized to WebP and a thumbnail, with **EXIF/GPS stripped**. JPEG, PNG and WebP only.
- Wardrobe CRUD, favourites, archive, search, combinable filters with chips, sort and pagination.
- Outfit builder: slots, swap, remove, a searchable picker, save, reopen, edit, delete and favourite. If an item is later deleted, its slot shows a "removed" state.
- Rule-based suggestions with reasons, plus save, like, "not for me", dismiss and regenerate.
- A dashboard built from real data, with actionable empty states.
- Settings: profile, preferences, privacy information, JSON export, permanent account deletion.

## Near-term features

- **Calendar** (`/app/calendar`): plan outfits for days ahead and log what you wore. Past plans ask "Did you wear these?"; nothing is marked worn automatically. Outfit and item pages show wear history and cost per wear.
- **Insights** (`/app/insights`): what you own, colour mix, most worn, not worn yet, resting pieces, pieces not in any outfit, cost per wear, and gaps (missing basics, season coverage, your chosen occasions).
- **Weather** (Settings → Weather, then "Dress for today's weather" on Outfits): uses Open-Meteo for a city you choose and adds a layer when it's cool. It never uses your device location.
- **AI assistance** (Settings → AI assistance): "Suggest details with AI" when adding or editing an item, and the **Stylist** (`/app/stylist`). Requires `ANTHROPIC_API_KEY` and consent. Output is validated against your real wardrobe and only fills blank fields.
- **My avatar** (`/app/avatar`): consent-first private reference photo and optional measurements, all deletable. Virtual try-on shows "Not available yet" because no try-on provider is connected.

Still not built: background removal, virtual try-on generation, Discover/trends and analytics events. See [docs/integrations.md](docs/integrations.md) and [docs/progress-log.md](docs/progress-log.md).

### Optional environment variables

| Variable | Effect |
| --- | --- |
| `ANTHROPIC_API_KEY` | Turns on AI tagging and the stylist (server-only, billed per use) |
| `DRAPE_AI_MODEL` | Overrides the default model `claude-opus-5-5` |
| `WEATHER_PROVIDER` | `open-meteo` (default) or `none` |
| `OPEN_METEO_API_KEY` | Uses Open-Meteo's commercial endpoints |

## Known limitations

- **Rate limiting is in-memory per instance** (uploads: 30 per 10 min per user; exports: 10 per hour; AI tagging: 30 per 10 min; stylist: 20 per 10 min; place search: 30 per min). Use a shared store before scaling out.
- **Open-Meteo's free API is for non-commercial use.** A commercial launch needs their paid plan or another provider.
- **Wear counts follow each outfit's current pieces**, so editing an outfit later changes which items its past wears count towards (decision #28).
- **Upload bodies are buffered by the route handler.** The 10 MB limit is checked from `Content-Length` and then from the parsed file. Put a reverse-proxy body limit in front in production.
- **Signed image URLs are bearer links for 15 minutes.** Anyone holding one can view that image until it expires. This is how private-bucket signed URLs work.
- **No Content-Security-Policy yet.** Other security headers are set. A nonce-based CSP is a hardening follow-up.
- **HEIC photos aren't supported.** iPhone users can choose "Most Compatible" or export as JPEG.
- **Product analytics events (spec §4) are not implemented** (decision #20).
- `cleanup:media` must be scheduled (cron) in production. In the app it only runs opportunistically after each upload.
- Email confirmation is off locally. Turn it on for hosted environments.
- Privacy and terms pages are placeholders and need legal review before launch.
