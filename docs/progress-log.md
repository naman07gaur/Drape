# DRAPE — Progress Log

A record of what was done in each phase, written as the work happened. Commands listed under "Verified" were actually run, and their outcomes are reported as observed.

## Phase 0 — Repository audit and plan

- The repo held only `product_specs.md` and `claude_code_prompt.md`. It was not a git repository and had no code to preserve.
- Tooling found: Node 20.18, npm 10.8, and Docker Desktop (the daemon was stopped, so I started it). There was no global Supabase CLI, so it was installed as a dev dependency.
- Another local Supabase project (`project-1`) was already running on the default ports 54321–54324. I **left it running** and gave DRAPE's stack the ports **55321–55329**.
- Wrote `docs/implementation-plan.md`, `docs/architecture.md`, `docs/decisions.md` and `docs/integrations.md`.

## Slice 1 — Foundation

- Scaffolded Next.js 16.5 (App Router, TS strict, Tailwind v4, ESLint) in the scratchpad and copied it in, so nothing in the repo was overwritten.
- Read the bundled Next 16 docs. Key differences from older versions: `middleware` is now `proxy.ts`, and `cacheComponents` is on by default. I **disabled Cache Components** (decision #21) because every app page is per-user.
- Added stricter TS (`noUncheckedIndexedAccess`), Prettier, security headers, and validated env (`src/lib/env.ts` for public values, `src/server/env.ts` for server-only).
- Built the design tokens (warm paper, ink, stone, taupe, oxblood accent), Instrument Serif and Geist typography, UI primitives, the app shell (desktop sidebar, mobile top bar and bottom tabs), and global error, loading and not-found states.
- Built the landing page, plus privacy and terms placeholders clearly marked as needing legal review.
- Verified: `npx tsc --noEmit` passes. `npx next build` succeeds.

## Slice 2 — Authentication and profile

- Supabase local config (`supabase/config.jsonc`) runs only the services the MVP needs: realtime, edge runtime, analytics and vector storage are disabled.
- Migration `20261224000001_init.sql` holds the whole MVP schema with RLS (see architecture.md). It applied cleanly with `supabase start`.
- Sign up, sign in, sign out and password reset (PKCE callback + reset page). The proxy refreshes the session, and pages call `requireUser()` server-side.
- Onboarding at `/app/welcome`, where every field is optional and "Skip" works. Profile and preferences persist.
- Verified: auth flows are exercised by the E2E suite (sign up, sign out, protected-route redirect). The password-reset email flow was **not** run end to end (it needs Mailpit interaction). The code path is implemented and documented.

## Slice 3 — Wardrobe

- `media_assets` and `wardrobe_items` tables. Composite `(id, user_id)` FKs ensure an item can only use its owner's image, and a unique index allows one item per image.
- Upload endpoint `POST /api/media/upload`:
  - Same-origin check, then auth, then rate limit (30 per 10 min).
  - Magic-byte sniffing (JPEG, PNG and WebP only; SVG, GIF and HEIC are rejected with clear messages).
  - Full decode with sharp, dimension limits of 200–8000 px and 40 MP.
  - **EXIF/GPS stripped**, resized to WebP at 1600 px plus a 600 px thumbnail.
  - Stored privately as `{user_id}/{asset_id}.webp`, with rollback on failure.
- Client flow: multi-file select (camera on mobile), XHR progress bars, retry and remove per file, then a details form per photo.
- Item CRUD, favourites (optimistic), archive/restore, and delete with a confirm dialog. Delete warns how many outfits use the item.
- Search on name and notes (LIKE-escaped, trigram index), combinable filters (category, colour, season, occasion, style, favourites, archived), sort, removable chips, "Clear all", and 24-per-page pagination. Filters are a plain GET form, so they work without JS.
- Orphan handling: unlinked uploads older than 24 h and failed deletes are purged by `cleanupMedia()`. It runs after each upload for that user and globally via `npm run cleanup:media`.
- **Hardening (migration `…0003`):** users have no direct storage write access. Only the server writes, after validation (decision #25).

## Slice 4 — Outfits

- `outfits` and `outfit_items`. Both sides of every association must share the owner (composite FKs). Deleting an item sets `wardrobe_item_id` to NULL, so the slot is kept.
- `save_outfit()` SQL function (migration `…0002`): atomic create/update, security invoker, so RLS still applies.
- Domain rules (`src/domain/outfits.ts`): slot capacity (accessories ×4, others ×1), no duplicates, item slot must match, archived items are only allowed if already in the outfit, and a default name is built from the pieces.
- Builder: per-slot picker with search and paging (never loads the whole wardrobe), swap, remove, metadata, and a "start with this item" entry from the item page. The edit mode reuses the builder.
- Outfit detail with a captioned flat-lay, a removed-item state with a "choose a replacement" link, favourite and delete.

## Slice 5 — Recommendations and dashboard

- Pure engine in `src/domain/recommendations/`. Rules are documented in `docs/recommendations.md`.
- Feedback (like / not for me / dismiss / save) is upserted per combination, so it is idempotent. Dismissed and disliked combinations never return, and liked ones are boosted. Saving a suggestion twice returns the same outfit.
- Suggestions are labelled "Rule-based … not AI". Explanations are built only from reasons that actually applied.
- Dashboard: real counts, next steps based on missing slots and the number of pieces, one suggestion, recent items, recent outfits. The empty state leads to "Add your first items".
- **Bug found by tests and fixed:** the diversity rule treated "different dress, same shoes" as near-duplicates. **Bug found in visual QA and fixed:** a popular pair of shoes hitting its 2-appearance cap stopped the list early, so the "Work" request showed only 2 looks. Each core now tries its top 3 shoes, and optional pieces fall back to alternatives. A regression test was added.

## Slice 6 — Settings, seed, hardening, handoff

- Settings: profile, preferences, a privacy explanation (states that no AI provider is configured), JSON export (`/api/account/export`, rate-limited), and account deletion. Deletion requires typing DELETE, clears storage first (the account is kept if that fails, so it can be retried), then deletes the auth user and cascades every row.
- `npm run seed:demo`: 15 sample items and 2 sample outfits. All are flagged `is_demo` and shown with a "Sample" badge. Images are generated locally from SVG silhouettes. The seed is idempotent and refuses to run against non-local URLs.
- Visual QA via Playwright screenshots, desktop and mobile. Fixed the large outfit composition layout (captions overlapped) and the duplicate "Add" on mobile. Flat-lays use contained images.
- Accessibility: semantic landmarks, skip link, labelled controls, real inputs behind chips, `aria-pressed` toggles, native `<dialog>`, visible focus ring, live regions for upload progress, reduced-motion support, and AA contrast tokens.
- Node 20 issue: supabase-js now needs a global WebSocket, so `.npmrc` sets `--experimental-websocket` (decision #24). Node 22 is recommended.

### Verified (final run, 2026-12-24)

| Command | Result |
| --- | --- |
| `npx eslint .` | 0 errors, 0 warnings |
| `npx tsc --noEmit` (after `next typegen`) | passes |
| `npm run test:unit` | **35 passed** (2 files) |
| `npm run test:integration` | **19 passed** (2 files): cross-user isolation for rows, storage, outfits and RPC; anonymous access; EXIF stripping; bad uploads; direct storage writes denied; idempotency; delete → removed slot; orphan cleanup; suggestions only use own items; feedback ownership; export scope; account deletion |
| `npm run build` | succeeds |
| `npx playwright test` | **5 passed**, run 3× consecutively: landing and protected routes; full wardrobe → search/filter → favourite → build → save → reopen/edit → suggestions → second user denied (item, outfit, unsigned file URL) → sign-out; item deletion leaves a removed placeholder, then account deletion; session expiry mid-upload plus unconfigured-AI message; mobile nav |
| `npm run seed:demo` (twice) | 15 items, 2 outfits, 30 files each run (idempotent) |

## Step 5 — Near-term features (2026-12-24)

You asked for the spec's remaining features (§5 "Near-term"). Each one is built to work for real. Anything that depends on a paid service is wired up but stays off until a key is added, and says so in the UI.

- **Migration `…0004_near_term_features.sql`** (applied locally) adds:
  - `outfit_calendar_entries`, with RLS, composite `(outfit_id, user_id)` FK and one entry per outfit per day.
  - Weather-location and AI-consent columns on `user_preferences`, each with all-or-nothing checks.
  - `avatar_profiles`, with RLS and a composite FK for the reference photo.
- **Outfit calendar and wear history** (`/app/calendar`, spec §8.11):
  - Month grid; a day panel to plan or log outfits; a "Did you wear these?" prompt for past planned days.
  - Nothing is ever marked worn automatically, and future days can't be logged as worn (checked on the server).
  - Outfit pages show wear history and let you plan or log; item pages show "worn N times" and cost per wear when a price is set.
  - "Today" follows the browser's time zone, sent in a cookie.
- **Wardrobe insights** (`/app/insights`, spec §8.12):
  - Pieces by role, main-colour share, most worn, not worn yet, resting (worn before but not in 90 days), not in any outfit, cost per wear.
  - Gaps: missing core pieces, winter/summer coverage, and occasions you chose with no complete outfit.
  - Below 5 pieces it shows guidance instead of charts; "not worn" lists appear only once something has been logged.
  - Pure function `computeInsights`, unit-tested.
- **Weather-aware suggestions** (spec §8.9):
  - Open-Meteo adapter: free for non-commercial use, no key, server-side, 6 s timeout, Zod-validated, 20-minute cache.
  - You pick a city in Settings; coordinates are rounded to city level and the device location is never requested.
  - "Dress for today's weather" on Outfits; the home page uses it automatically once a city is set.
  - Weather sets the season tags and whether a layer is added, adjusted by your "I feel cold/warm" preference. An explicit season choice wins.
  - The weather card shows place, local time and source. If weather fails, suggestions still work and the card says so.
- **AI photo tagging and AI stylist** (spec §8.7), via the Anthropic SDK (`claude-opus-5-5`, override with `DRAPE_AI_MODEL`):
  - Off unless `ANTHROPIC_API_KEY` is set **and** the user turns AI on (consent version stored).
  - Tagging sends the 600 px thumbnail, with metadata already stripped. The prompt describes the garment only, never the person.
  - The stylist sends a text inventory (opaque refs like `i3`, names and tags; no photos, no ids).
  - Responses use structured outputs, then are re-checked against the taxonomy (`sanitizeItemSuggestion`) and against your real items (`vetStylistOutfit`). Invented or incomplete outfits are dropped, and the UI says how many.
  - Suggestions only fill fields you left blank and are never saved automatically.
  - Rate limits: 30 taggings and 20 stylist requests per 10 min. Uses the server-side refusal fallback (`fallbacks: "default"`).
  - **Not tested with a real key**, because none is configured. It's tested with fake providers.
- **Avatar profile** (`/app/avatar`, spec §8.10):
  - Explicit consent creates the profile.
  - Optional private reference photo through the same validated upload pipeline (`?kind=avatar_reference`, refused without consent; replacing a photo deletes the old file).
  - Optional measurements in cm or in, with sanity ranges only. Delete the photo or the whole profile at any time.
  - **Virtual try-on is shown as "Not available yet"**, because no try-on provider exists. No fake previews.
- **Also:**
  - Navigation: Calendar, Insights, Stylist and My avatar in the sidebar; a mobile "More" page.
  - Settings: Weather and AI assistance sections, plus an updated privacy list and public privacy page.
  - Export is now version 2 and includes calendar, weather/AI preferences and the avatar profile.
  - Account deletion already covered the new data (cascade plus storage folder).
  - Demo seed adds 7 sample calendar entries relative to today.
- **Fixed during visual QA:** the weather card was cramped in narrow columns (now stacked), and the outfit image grid stretched next to the longer detail column.

### Verified (Step 5 run, 2026-12-24)

| Command | Result |
| --- | --- |
| `npx eslint .` / `npx tsc --noEmit` | clean / passes |
| `npm run test:unit` | **53 passed** (3 files; 18 new: calendar dates and time zones, insights, weather bands and layering, AI output sanitising, merging and vetting, measurement ranges) |
| `npm run test:integration` | **28 passed** (3 files; 9 new: calendar isolation and FK checks, future-worn blocked, cascade on outfit delete, avatar consent/replace/delete and cross-user denial, weather on/off/failure, AI consent plus classifier validation, stylist sees only own inventory, export v2) |
| `npm run build` | succeeds; no secrets or provider hosts in client bundles (`grep .next/static`) |
| `npx playwright test` | **9 passed**, 3 consecutive runs (4 new: calendar plan/log/duplicate/remove plus item wear count; avatar consent → photo → measurements → delete; AI and weather "not set up" states; mobile More menu) |
| Live Open-Meteo call through the adapter | worked (Pune: 29 °C → no layer; London: 12 °C → layer) |
| `npm run seed:demo` | 15 items, 2 outfits, 7 calendar entries |

## Not done / next milestones

1. **Initialize git and commit.** The folder is still not a repository.
2. **AI features need an Anthropic API key** (`ANTHROPIC_API_KEY` in `.env.local`, billed per use). Once added, try tagging and the stylist with real photos before relying on them.
3. **Background removal:** the interface exists, but no provider has been chosen.
4. **Virtual try-on** (spec "Later"): needs a real provider, a job table and its own consent. Not started on purpose.
5. **Discover / trends** (spec "Later"): needs licensed, dated sources. Not started.
6. Hosted Supabase and deployment (you said not yet). Then: email confirmation and SMTP, a scheduled `cleanup:media`, a shared rate-limit store, and a CSP.
7. Product analytics events once a provider is chosen; an end-to-end test of the password-reset email flow.
8. Open-Meteo's free tier is for non-commercial use. A commercial launch needs their paid plan (`OPEN_METEO_API_KEY`) or another provider.
