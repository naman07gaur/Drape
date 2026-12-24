# DRAPE — Integrations

## Required

| Service | Purpose | Env vars | Status |
| --- | --- | --- | --- |
| Supabase (local via Docker, or hosted) | Auth, Postgres, private Storage | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (server-only) | **Local stack configured and tested.** A hosted project is not configured: you need to create one and supply keys before deploying. |
| App URL | Password-reset redirect and origin checks | `NEXT_PUBLIC_SITE_URL` | Defaults to `http://localhost:3000`. |

`SUPABASE_SECRET_KEY` is read only by `src/server/env.ts` (`server-only`). It is used for the validated upload write (users have no direct storage write access), account deletion, media cleanup and seeding. It never reaches the browser bundle.

## Optional

| Capability | Provider / interface | Env vars | Status |
| --- | --- | --- | --- |
| Weather | Open-Meteo (`src/server/providers/weather.ts`) | `WEATHER_PROVIDER` (`open-meteo` default, or `none`), `OPEN_METEO_API_KEY` (commercial endpoints) | **Working and tested live** (no key needed). Free tier is non-commercial only. The user picks a city; coordinates are rounded to city level. |
| AI clothing tagging | Anthropic Claude (`src/server/providers/anthropic.ts`, `WardrobeClassifier`) | `ANTHROPIC_API_KEY` (server-only), `DRAPE_AI_MODEL` (default `claude-opus-5-5`) | **Built; not configured here, so not verified with a real key.** Off without a key ("isn't set up"). Needs per-user consent. Sends the chosen photo's 600 px thumbnail. Billed per use. |
| AI stylist | Same Claude provider (`StylingProvider`) | same | **Built; not verified with a real key.** Sends a text inventory (refs, names, tags) and preferences, never photos. |
| Background removal | `BackgroundRemover` interface | — | No provider chosen. `getBackgroundRemover()` returns null. |
| Virtual try-on | `VirtualTryOnProvider` interface | — | No provider. The avatar page says "Not available yet". |
| Trends / Discover | — | — | Not integrated (needs licensed, dated sources). |
| Email (production) | Supabase Auth SMTP | Supabase dashboard | Local dev uses Mailpit at http://127.0.0.1:55324. |

### Turning on AI locally

1. Get an API key from the Claude Console (platform.claude.com). Usage is billed.
2. Add `ANTHROPIC_API_KEY=...` to `.env.local` and restart the app.
3. In the app: Settings → AI assistance → tick the box → Turn on.

### Rules for adding a provider

1. Implement the interface in `src/server/providers/<name>.ts`, reading keys via `getServerEnv()` in `src/server/env.ts` only.
2. Validate responses with Zod before use, and apply a timeout (`AbortSignal.timeout`).
3. On failure, show an honest error. Never fall back to a fake result.
4. If photos are sent externally, record consent (timestamp + version) first and name the provider in the UI.

## What works with no external credentials

Everything except the AI features: auth, onboarding, wardrobe, uploads, outfits, rule-based suggestions, calendar and wear history, insights, weather (Open-Meteo needs no key), avatar profile, settings, export, deletion and demo seed.
