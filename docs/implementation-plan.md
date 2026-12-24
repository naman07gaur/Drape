# DRAPE — Implementation Plan

Source of truth: [`product_specs.md`](../product_specs.md). This plan covers the MVP (spec §5 "MVP" and §17 Definition of Done).

## Phase 0 audit (2026-12-24)

| Item | Finding |
| --- | --- |
| Repository contents | `product_specs.md`, `claude_code_prompt.md`, `.DS_Store`. No code, no package manifest, no schema. |
| Version control | Not a git repository. Nothing to preserve beyond the two markdown files. |
| Tooling | Node 20.18, npm 10.8, pnpm 10.11, Docker Desktop 28 (4 GB VM), no global Supabase CLI. |
| Existing conventions | None, so the technical defaults from the brief apply. |

## Product in one paragraph

DRAPE is a private digital wardrobe. A person photographs clothes they already own, gets them into an organised visual closet, combines them into saved outfits, and gets explainable outfit suggestions built from only their own items. AI classification, try-on, weather, trends, calendar and commerce come later, and are never faked.

## MVP boundary

In scope: auth (sign up / in / out / password reset), optional onboarding, private image upload, wardrobe CRUD + favourites + archive + search/filters/sort/pagination, outfit builder + saved outfits CRUD, deterministic recommendations with feedback, dashboard from real data, settings (profile, preferences, data export, account deletion), privacy/terms placeholders, labelled demo seed data.

Out of scope for this release (routes deferred, not stubbed): `/app/stylist`, `/app/avatar`, `/app/discover`, `/app/calendar`, analytics, weather, AI classification, try-on, social, commerce.

## Main user journeys

- **A. First-time user**: landing → sign up → onboarding (skippable) → empty wardrobe → add first item.
- **B. Manage clothing**: add item (upload → details) → see it in the grid → open, edit, favourite, archive, delete.
- **C. Build an outfit**: builder → pick per slot from own active items → swap/remove → save → reopen/edit/delete.
- **D. Suggestions**: choose occasion/season/style or "Surprise me" → ranked, explained combos → save / like / dislike / dismiss → feedback affects ranking.

## Slices and checklist

### Slice 1 — Foundation
- [x] Next.js App Router + strict TS + Tailwind v4 + ESLint + Prettier
- [x] Typed env validation (public vs server-only)
- [x] Design tokens, typography, app shell, responsive nav
- [x] README, `.env.example`
- [x] Build passes

### Slice 2 — Auth & profile
- [x] Supabase local stack config + first migration (profiles, preferences, RLS)
- [x] Sign up / sign in / sign out / password reset
- [x] Server-side route protection (proxy + per-page `requireUser`)
- [x] Onboarding persistence (skippable)
- [x] RLS isolation tests for profiles

### Slice 3 — Wardrobe
- [x] `media_assets`, `wardrobe_items` migrations, private bucket + storage policies
- [x] Upload endpoint: magic-byte sniffing, size + dimension checks, EXIF strip, resize to WebP + thumbnail
- [x] Create / list / detail / edit / archive / delete, favourites
- [x] Search, combinable filters, chips, clear, sort, pagination
- [x] Orphan cleanup (unlinked uploads + failed storage deletes)
- [x] Cross-user isolation tests (rows + storage objects)

### Slice 4 — Outfits
- [x] `outfits`, `outfit_items` with same-owner composite FKs
- [x] Builder (slots, swap, remove), save, detail, edit, delete, favourite
- [x] Deleted-item state in saved outfits
- [x] Integration tests

### Slice 5 — Recommendations & dashboard
- [x] Pure recommendation engine + unit tests
- [x] Feedback (save / like / dislike / dismiss) persisted and applied
- [x] Dashboard from real data, actionable empty states
- [x] Test: results only reference the current user's items

### Slice 6 — Hardening & handoff
- [x] Settings: profile, preferences, export, account deletion
- [x] Seed script for labelled demo data
- [x] E2E (Playwright): signup → add item → search → build → save → reopen/edit → cross-user denial
- [x] Accessibility / responsive pass, reduced motion
- [x] Docs: README, architecture, integrations, known limitations

All items were verified on 2026-12-24. See [progress-log.md](progress-log.md) for the commands run and their results. Remaining work is listed under "Next milestones" there.

### Step 5 — Near-term features (spec §5)
- [x] Migration 0004: calendar entries, weather/AI-consent preferences, avatar profiles (RLS + composite FKs)
- [x] Outfit calendar and user-confirmed wear history (`/app/calendar`, outfit and item pages)
- [x] Wardrobe insights and gap analysis (`/app/insights`)
- [x] Weather-aware suggestions (Open-Meteo, explicit city choice, graceful failure)
- [x] AI photo tagging and AI stylist (Claude, consent-gated, output validated); **not verified with a real key**
- [x] Avatar profile: consent, private reference photo, measurements, deletion; try-on shown as unavailable
- [x] Tests: 18 unit, 9 integration, 4 E2E added; all suites green (see progress-log.md)

