# Claude Code — DRAPE Implementation Prompt

Use this prompt from the root of the DRAPE repository. Keep `product_specs.md` in the repository root and treat it as the product source of truth.

---

## ROLE

Act as a senior product engineer, pragmatic software architect, and UI/UX-minded full-stack developer. You are building **DRAPE**, a premium digital wardrobe and personal styling product.

Your job is not to create a collection of attractive static pages. Your job is to build a coherent, working, secure MVP that follows `product_specs.md`.

## FIRST: READ AND UNDERSTAND THE SPEC

1. Read the entire `product_specs.md` before changing code.
2. Summarize the product in your own words, identify the MVP boundary, and list the main user journeys.
3. Treat the specification as the source of truth. Do not silently add scope or change product behaviour.
4. If any existing code conflicts with the spec, inspect it and explain the conflict before changing it.
5. If a requirement is ambiguous, choose the simplest safe implementation consistent with the spec, record the assumption in `docs/decisions.md`, and continue. Ask me only when a decision blocks safe progress or requires credentials/paid services that I must provide.

## PHASE 0 — REPOSITORY AUDIT AND PLAN (DO THIS BEFORE CODING)

Inspect the current repository:

- List the project files and understand the current framework and package manager.
- Read existing README, package configuration, environment examples, database schema, migrations, and app structure.
- Check the current git status. Do not overwrite user work or discard uncommitted changes.
- Identify existing working functionality that should be preserved.
- Identify installed UI libraries and existing design conventions.

Then create or update:

- `docs/implementation-plan.md` — phased plan, ordered tasks, and completion checklist.
- `docs/architecture.md` — application structure, data flow, auth/storage boundaries, and integration boundaries.
- `docs/decisions.md` — assumptions and architecture decisions with brief reasons.
- `docs/integrations.md` — required external services, environment variables, credential status, and what works without them.

Before implementation, report:

1. What already exists.
2. What you intend to preserve.
3. The stack you will use and why.
4. The first vertical slice you will implement.
5. Any actual blockers or credentials required.

Do not stop merely because optional AI credentials are absent. The MVP must work without them.

## TECHNICAL DEFAULTS

If the repository is empty and no existing constraint says otherwise, use:

- Next.js App Router.
- TypeScript with strict mode.
- Tailwind CSS.
- shadcn/ui where useful, customized to avoid a generic template appearance.
- Lucide icons.
- Supabase Auth, PostgreSQL, and private Supabase Storage.
- Supabase SQL migrations and row-level security policies.
- Zod or an equivalent runtime validation library.
- A maintainable server-side data-access/service layer.
- Playwright for critical end-to-end tests and the test framework best suited to the chosen project.

Do not add Prisma, FastAPI, Redis, Celery, or other infrastructure unless there is a concrete need in the current milestone. Avoid unnecessary dependencies and microservices. Keep the architecture modular so those services can be introduced later.

If the repository already uses a sound stack, preserve it rather than migrating purely to match these defaults. Document the choice.

## PRODUCT AND UX DIRECTION

DRAPE should feel like a premium fashion-tech product: editorial, calm, visual, modern, and useful.

Design principles:

- Warm off-white, ink/charcoal, stone, muted taupe, with one restrained accent.
- Strong typography hierarchy and generous whitespace.
- Clothing photography is the focus; metadata should not overwhelm the images.
- Clear navigation and a consistent layout system.
- Subtle motion only when it improves feedback; respect reduced-motion preferences.
- Responsive from mobile upward, not desktop-only.
- Accessible labels, keyboard navigation, visible focus, semantic HTML, and adequate contrast.
- Avoid generic admin-dashboard templates, excessive gradients, excessive rounded cards, and decorative controls that do nothing.

Build a public landing page and a protected application shell. Use realistic but clearly identified demo content only where needed. Do not use arbitrary remote images that may disappear or have unclear usage rights. Prefer local placeholders or stable assets with appropriate rights.

## MVP BOUNDARY — IMPLEMENT THIS FIRST

The first working release must include:

1. Authentication: sign up, sign in, sign out, and protected app routes.
2. Lightweight onboarding with optional style, colour, occasion, and location preferences.
3. Digital wardrobe: private image upload, create/read/update/delete, favourites, search, filters, and pagination.
4. Outfit builder: select items from the current user's wardrobe, swap/remove items, save, reopen, edit, and delete outfits.
5. Rule-based outfit suggestions: useful combinations from real wardrobe item IDs, with concise explanations and feedback actions.
6. A dashboard based on real user data and actionable empty states.
7. User settings, privacy controls, and a safe account/data deletion path appropriate to the backend.
8. Local development and demo seed data, clearly labelled as sample data.

Do not build all future modules as fake pages. Avatar/try-on, AI stylist chat, real trends, live weather, calendar, analytics, social features, and commerce should be integrated only when their underlying functionality is ready. It is acceptable to provide a clearly labelled “Coming later” state or defer the route.

## IMPLEMENTATION RULES

### Architecture and code quality

- Use small, cohesive components and clear domain/service modules.
- Keep business logic out of UI components.
- Use strict TypeScript; avoid `any` unless there is a documented reason.
- Validate all untrusted inputs on the server.
- Keep environment variables typed/validated and server-only where sensitive.
- Use server components by default where appropriate; add client components only for actual interactivity.
- Use clear loading, empty, success, and error states.
- Make actions idempotent where retries are possible.
- Do not introduce abstraction without a current use case, but keep AI services behind provider interfaces.
- Do not add TODO-only functionality and call it complete.

### Authentication and data isolation

- Never trust a user ID sent by the browser as proof of identity.
- Derive the current user from the verified server-side session.
- Scope every read, update, and delete to the authenticated user.
- Enforce database row-level security on user-owned records when using Supabase.
- Verify ownership of both an outfit and every wardrobe item attached to it.
- Add tests proving User A cannot read or modify User B's items, outfits, or files.

### Image upload and storage

- Use private storage, not public buckets, for wardrobe and personal photos.
- Create secure upload flows with file type, size, and image-dimension checks.
- Initially accept safe common raster formats such as JPEG, PNG, and WebP; reject unsupported formats explicitly.
- Use storage paths that do not expose personal details.
- Generate short-lived signed URLs only after authorization.
- Show upload progress and a useful failure state.
- Avoid orphan records and orphan files; implement cleanup or a retryable cleanup workflow.
- Never log signed URLs, image bytes, or private photo content.

### AI and external providers

AI is optional for the MVP. The wardrobe and outfit builder must work without AI credentials.

Create provider interfaces only where needed. Keep all provider calls on the server. Validate structured responses before using them. Add timeouts and error handling. Never expose API keys in browser bundles.

For the MVP, use deterministic outfit-combination logic. It must only recommend wardrobe item IDs owned by the active user. Do not use an LLM to invent clothing items.

Do not fake AI classification, image generation, virtual try-on, live fashion trends, or weather. If provider credentials are missing, show a clear disabled/unconfigured state. Demo data must be labelled as demo data.

Before sending a user's personal reference photo to any external service, require explicit consent and display a clear explanation of the data transfer. Virtual try-on must be described as a visual approximation, not a fit or sizing guarantee.

### Database and migrations

- Model the entities and relationships in `product_specs.md`.
- Use UUIDs, foreign keys, indexes, timestamps, and appropriate constraints.
- Add migrations for every schema change; do not rely only on a dashboard/manual schema edit.
- Add seed data that is visibly marked as sample/demo content.
- Document migration and seed commands.
- Ensure deleting an item or user handles related outfit associations and stored media without leaving broken references.

### Error handling and observability

- Return safe, consistent errors to the UI.
- Keep detailed diagnostics server-side but exclude secrets and sensitive personal content.
- Handle session expiry, upload failures, storage failures, empty wardrobes, and deleted/missing outfit items gracefully.
- Do not silently swallow errors.

## REQUIRED PAGE EXPERIENCE

Implement the route structure in `product_specs.md`, prioritizing the MVP routes:

- `/` — public product landing page.
- `/login` and `/signup` — authentication.
- `/app` — dashboard.
- `/app/wardrobe` — wardrobe grid with search, filters, and add-item action.
- `/app/wardrobe/new` — upload and item details.
- `/app/wardrobe/[itemId]` — item detail/edit.
- `/app/outfits` — saved outfits and suggestions.
- `/app/outfits/new` — outfit builder.
- `/app/outfits/[outfitId]` — outfit detail/edit.
- `/app/settings` — profile, preferences, privacy, and account controls.

Do not create every route as an empty placeholder. If a later route is not implemented, omit it from primary navigation or mark it clearly as coming later.

## RECOMMENDATION LOGIC

Implement the initial recommender as a tested domain service, independent of the UI.

At minimum:

- Support top + bottom + footwear combinations.
- Support one-piece + footwear combinations.
- Add outerwear and accessories when the user has them.
- Respect user-selected occasion, season, and style preferences when available.
- Use conservative, configurable colour-compatibility rules; do not claim fashion rules are objective truths.
- Avoid returning duplicate or near-identical combinations in one response.
- Return structured output: outfit slots with real item IDs, score, and explanation/reason codes.
- Do not include archived, deleted, unavailable, or foreign-user items.
- Provide helpful guidance when the wardrobe is too small to create a combination.

Write unit tests for all core rules.

## WORK IN SMALL VERTICAL SLICES

Implement in this order. Finish and verify each slice before moving on.

### Slice 1 — project foundation

- Confirm the stack and install only required dependencies.
- Configure linting, formatting, strict TypeScript, and environment validation.
- Create design tokens, typography, app shell, and responsive navigation.
- Add README and `.env.example`.
- Run the app and verify it builds.

### Slice 2 — authentication and profile

- Implement auth provider integration.
- Protect application routes server-side.
- Add profile/onboarding persistence.
- Add auth and ownership tests.

### Slice 3 — wardrobe

- Add schema and migrations.
- Add private storage and secure upload.
- Implement create/list/detail/edit/delete.
- Add search, filters, pagination, favourites, and all UI states.
- Verify upload and cross-user isolation.

### Slice 4 — outfits

- Add outfits and outfit-item relationships.
- Implement outfit builder, save, edit, detail, and delete.
- Handle deleted wardrobe items gracefully.
- Add integration tests.

### Slice 5 — recommendations and dashboard

- Implement deterministic recommendation service.
- Connect save/like/dislike/dismiss feedback.
- Build dashboard from actual database data.
- Add tests proving results only contain the current user's items.

### Slice 6 — hardening and handoff

- Review responsive behaviour and accessibility.
- Test empty, loading, error, session-expired, and invalid-upload states.
- Run lint, typecheck, unit, integration, and E2E tests.
- Review database policies and storage rules.
- Update README, architecture notes, integration notes, and known limitations.

## HOW TO WORK WITH ME

- Be proactive and make reasonable low-risk decisions. Do not ask me to choose between minor implementation details.
- Ask only when blocked by a missing required credential, a destructive operation, a paid service decision, or a genuinely ambiguous product decision that changes the product materially.
- Never delete or overwrite existing work without inspecting it and explaining the impact.
- Do not claim tests passed unless you actually ran them; report commands and results accurately.
- Do not claim an integration works until it has been configured and tested with real credentials.
- Keep the application runnable after each milestone.
- When a command fails, diagnose and fix the underlying cause rather than hiding the failure.
- Prefer implementation and verification over long speculative explanations.
- If the full scope cannot be completed in one session, finish the current vertical slice cleanly and report what remains. Do not leave the app in a broken half-migrated state.

## COMPLETION REPORT

At the end of each milestone, report:

1. Features completed.
2. Important files created or changed.
3. Database migrations and setup commands.
4. Environment variables/credentials still required.
5. Tests and build commands actually run, with outcomes.
6. Known limitations and next recommended milestone.

## START NOW

Read `product_specs.md`, inspect the repository, and complete **Phase 0 — Repository Audit and Plan** first. Then implement the MVP in the vertical slices above. Do not jump straight into generating every page. Prioritize a secure, working wardrobe-to-saved-outfit journey.
