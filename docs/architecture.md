# DRAPE — Architecture

## Stack

| Concern | Choice | Why |
| --- | --- | --- |
| Web framework | Next.js 16 App Router, React 19, TypeScript strict | Server components by default, server actions with built-in origin checks, one deployable. |
| Styling | Tailwind CSS v4 with CSS-variable design tokens | Small, fast, and the tokens keep a consistent editorial look. No component kit: a few hand-built primitives avoid the generic template appearance. |
| Icons | lucide-react | As specified. |
| Auth, DB, storage | Supabase (Auth, Postgres 17, private Storage) via `@supabase/ssr` | Cookie sessions, RLS as defence in depth, private buckets with signed URLs. |
| Validation | Zod | Runtime validation of every form, query string and route body. |
| Image processing | sharp | Decode-validates uploads, strips metadata (EXIF/GPS), resizes, and re-encodes to WebP. |
| Tests | Vitest (unit + integration against local Supabase), Playwright (E2E) | |

No ORM, queue, cache or extra services. The Supabase query builder is the data access layer, behind service modules.

## Directory layout

```
src/
  app/                       Routes only: layout, data loading, composition
    (marketing)/             Public: /, /privacy, /terms
    (auth)/                  /login, /signup, /forgot-password, /reset-password
    auth/callback/           PKCE code exchange (password reset)
    app/                     Protected product area (/app/...)
    api/media/upload/        Multipart upload endpoint (needs progress events)
    api/account/export/      JSON data export
  components/                UI: ui/ primitives, wardrobe/, outfits/, app-shell/ ...
  domain/                    Pure, framework-free logic, fully unit-tested
    taxonomy.ts              Single source for categories, subcategories, slots, colours, seasons, occasions, styles
    recommendations/         Deterministic engine, colour rules, config weights
    outfits.ts               Outfit composition validation
  server/                    Server-only (import 'server-only')
    env.ts                   Validated server env
    supabase/                Server / admin client factories
    auth.ts                  requireUser() derives identity from the verified session
    services/                profile, wardrobe, media, outfits, recommendations, account
    actions/                 Server actions: thin wrappers that validate → call service → revalidate
  lib/                       Shared client-safe helpers (public env, result types, formatting)
supabase/
  config.jsonc               Local stack config (CLI 3.x format)
  migrations/                SQL migrations (schema, RLS, storage policies)
scripts/                     seed-demo.ts (labelled demo data), cleanup-media.ts, write-local-env.mjs
tests/unit, tests/integration, e2e/
```

## Request and data flow

1. **Proxy** (`src/proxy.ts`, Next 16's renamed middleware) refreshes the Supabase session cookie on each request. It redirects unauthenticated `/app/*` requests to `/login`. This is a convenience, not the security boundary.
2. **Pages and actions** call `requireUser()`. It calls `supabase.auth.getUser()`, which checks the JWT with the auth server, and redirects to `/login?expired=1` when there is no valid session. The resulting `user.id` is the only identity used. A user ID sent by the client is never accepted.
3. **Services** receive `(supabase, userId)`. They always filter with `.eq('user_id', userId)` **and** run under the user's JWT, so Postgres RLS enforces the same rule a second time.
4. **Server actions** validate `FormData` with Zod and return a typed `ActionResult` (`{ok:true,data}` or `{ok:false,error:{code,message,fieldErrors}}`). Unexpected errors are logged server-side with a code only, never payloads, and the client gets a generic message.

## Ownership and integrity

- Every user-owned table has `user_id` and RLS `using (user_id = auth.uid())`.
- `media_assets` has `unique (id, user_id)`. `wardrobe_items (primary_image_asset_id, user_id)` is a composite FK to it, so an item can never point at another user's image, even through a bug in the app.
- `outfit_items` carries `user_id`, with composite FKs to `outfits (id, user_id)` and `wardrobe_items (id, user_id)`. Both sides of every association must belong to the same user; the database enforces this.
- Deleting a wardrobe item sets `outfit_items.wardrobe_item_id` to NULL (column-scoped `ON DELETE SET NULL`). The slot row stays, so saved outfits render a "removed item" placeholder instead of breaking.
- Deleting the auth user cascades to every row.

## Storage

- Bucket `wardrobe` is **private**, with a 10 MB limit and allowed types `image/webp`.
- Object paths are `{user_id}/{asset_id}.webp` and `{user_id}/{asset_id}.thumb.webp`. They contain no names or filenames. Storage RLS gives users read and delete on their own folder (`= auth.uid()`) only; writes are server-only.
- Upload flow (`POST /api/media/upload`, same-origin only):
  1. Authenticate and apply the rate limit (per user, in memory, documented limitation).
  2. Check the declared size (≤ 10 MB) and sniff magic bytes: JPEG, PNG and WebP are accepted. SVG, GIF, HEIC and anything else are rejected explicitly.
  3. Decode with sharp, which rejects corrupt files. Enforce 200–8000 px per side and ≤ 40 MP.
  4. Auto-rotate, strip all metadata, resize to max 1600 px and a 600 px thumbnail, and encode as WebP.
  5. Insert a `media_assets` row (`pending`) under the user's session, upload both objects with the server-only secret-key client (users have no storage write policy, see decision #25), then mark it `ready`. If the upload fails, the row is marked `failed` and partial objects are removed.
  6. Return the `asset_id`. The client uploads with `XMLHttpRequest` to show progress.
- An item is created only with a `ready` asset owned by the user that no other item uses.
- **Orphans**: `cleanupOrphanedMedia()` deletes assets that are unlinked and more than 24 h old, plus assets soft-deleted (`deleted_at`) whose storage removal previously failed. It runs opportunistically after each upload for that user, and globally through `npm run cleanup:media`.
- **Signed URLs** last 15 minutes. They are created in batches only after the owning rows have been read under RLS, and they are never logged.

## Recommendations

`src/domain/recommendations` is pure TypeScript with no I/O. The service loads the user's active items, preferences and feedback, then calls `recommendOutfits()`. That function:

1. Groups items into slots using the taxonomy.
2. Builds the cores (`top + bottom` and `one_piece`), adds the best footwear, adds outerwear when the season is cold, and adds one accessory when the colour fit is neutral or better.
3. Scores each combination with configurable weights (occasion, season, style, preferred colours, colour harmony, favourites, feedback).
4. Removes dismissed and disliked combinations and greedily selects diverse results (no two share core pieces, and each item appears at most twice).
5. Returns slots holding real item IDs, a score, reason codes and short explanations, plus guidance when the wardrobe is too small.

The recommendation key is the sorted item IDs, which makes feedback idempotent per combination.

## Near-term features (Step 5)

- **Calendar** (`outfit_calendar_entries`): one row per (user, outfit, day) with status `planned | worn | skipped`, and a composite FK to the outfit (cascade on outfit delete). Services: `src/server/services/calendar.ts`. Item wear counts join worn entries to `outfit_items` (decision #28). "Today" comes from `src/server/today.ts`, using the browser time-zone cookie.
- **Insights**: `src/domain/insights.ts` (pure) is fed by `src/server/services/insights.ts`, using the user's active items, outfit links and worn entries.
- **Weather**: `src/server/providers/weather.ts` (Open-Meteo adapter, timeout, Zod, cache) → `src/server/services/weather.ts`, which returns a `WeatherState` (`off | no_location | unavailable | ok`) and never throws. `src/domain/weather.ts` turns a snapshot into `RecoWeather` (season tags + layer), which `recommendOutfits()` uses only when no explicit season is chosen.
- **AI**: `src/server/providers/anthropic.ts` (Claude, structured outputs) behind `WardrobeClassifier` / `StylingProvider` in `providers/index.ts` (null without `ANTHROPIC_API_KEY`). `src/server/services/ai.ts` checks consent (versioned, on `user_preferences`) and the rate limit, reads the user's own thumbnail under RLS, and validates every response with `src/domain/ai.ts`.
- **Avatar** (`avatar_profiles`): exists only after consent. The reference photo goes through the normal upload pipeline (`?kind=avatar_reference`, consent checked in the route) as `media_assets.asset_type = avatar_reference` in the user's folder. `cleanupMedia` covers these assets too.

## Integration boundaries

`src/server/providers/` holds the interfaces and registries. Each getter returns `null` when its capability isn't configured, and the UI shows an honest state. Background removal and virtual try-on have interfaces but no provider. See [integrations.md](integrations.md).
