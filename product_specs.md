# DRAPE — Product Specification

**Document status:** V1 product definition  
**Product name:** DRAPE (working name; conduct trademark and domain checks before public launch)  
**Product category:** Personal wardrobe management and AI-assisted styling  
**Primary experience:** Digitize what you own → build outfits → understand your style → optionally visualize looks on a personal representation.

---

## 1. Product summary

DRAPE is a personal digital wardrobe and styling platform. A user adds the clothes they already own, organizes them in a visual closet, combines those items into outfits, and receives recommendations based primarily on their own wardrobe. Over time, DRAPE can add photo-based virtual try-on, weather-aware styling, seasonal guidance, trend discovery, and shopping suggestions for genuine wardrobe gaps.

DRAPE is **not primarily an online store**. Its first job is to make a user's existing wardrobe easier to understand and use. Shopping and affiliate revenue are possible later, but recommendations must not be driven by a requirement to purchase products.

### Product promise

> Know what you own. Discover more ways to wear it. Feel confident choosing what to wear.

### Core differentiator

The product connects a user's actual clothing inventory with outfit planning and personalized styling. Virtual try-on is an important future differentiator, but the product must still deliver value when no image-generation provider is configured.

## 2. Product principles

1. **Wardrobe-first:** Prioritize items the user owns. Clearly label any suggested item that is not in their wardrobe.
2. **Useful before magical:** The closet, filters, outfit builder, and saved looks must work without AI credentials.
3. **Honest AI:** Never label a placeholder, sample, or rule-based result as an AI-generated result. Show demo/sample labels where appropriate.
4. **User control:** AI-suggested categories and tags must be editable. Users can correct, remove, export, and delete their data.
5. **Privacy by default:** Personal photos, measurements, wardrobe images, and generated try-on images are private by default.
6. **Inclusive styling:** Do not force users into gender categories or assume a particular body type. Let users choose relevant fit and style preferences.
7. **Low-friction onboarding:** Users can get started with a small number of clothing items. Do not require a full wardrobe upload, body photo, or measurements.
8. **Mobile-ready:** Uploading and browsing must work well on mobile as well as desktop.
9. **Explain recommendations:** Where practical, explain why an outfit was suggested (weather, occasion, colour pairing, user preference, or under-worn item).
10. **Build in vertical slices:** Prefer a small number of complete, tested user journeys over many unfinished screens.

## 3. Target users and jobs to be done

### Primary user

A person who owns clothes but often feels they have “nothing to wear,” forgets what is in their closet, repeats the same outfits, or wants help combining existing pieces.

### Secondary users

- People who like experimenting with personal style.
- People planning outfits for work, events, travel, or changing seasons.
- People who want to buy fewer, more versatile pieces.

### Jobs to be done

- “Help me remember and find the clothes I own.”
- “Show me new combinations using my existing clothes.”
- “Help me choose an outfit for a specific occasion.”
- “Help me plan outfits for the week or a trip.”
- “Show me how an outfit might look on a representation of me.”
- “Tell me what is missing from my wardrobe without pushing unnecessary purchases.”

## 4. Goals, success metrics, and non-goals

### Product goals

- A new user can create an account and add their first wardrobe items without assistance.
- A user can find, edit, and remove an item quickly.
- A user can create and save an outfit from owned items.
- A user can get useful outfit suggestions without a paid AI API.
- The system is architected so image intelligence and virtual try-on can be added without rewriting core wardrobe functionality.

### Early success metrics

Track these as product analytics events, not as sensitive personal content:

- Onboarding completion rate.
- Percentage of new users who add at least 5 items.
- Time from account creation to first saved outfit.
- Weekly active users who view or manage their wardrobe.
- Outfit suggestions saved / dismissed.
- Repeat usage of outfit planning.
- Upload failure rate and image-processing failure rate.

Do not optimize the MVP around revenue, social virality, or trend-page views before the core wardrobe loop is useful.

### Non-goals for the first release

- Building or training a proprietary foundation model.
- Guaranteeing garment size, fit, drape, or physical appearance from measurements.
- A marketplace, checkout system, or full e-commerce catalog.
- Public social profiles, followers, messaging, or a creator marketplace.
- Scraping fashion websites or social networks for trends.
- Automatically inferring sensitive attributes from a user's photograph.
- A fully accurate 3D body scanner or medical/body-measurement tool.

## 5. Release scope and priorities

### MVP — must work end to end

1. Authentication and account management.
2. Lightweight onboarding and style preferences.
3. Private wardrobe image upload.
4. Wardrobe item creation, editing, deletion, search, filters, and category views.
5. Manual item metadata, with optional AI-assisted suggestions behind a provider interface.
6. Outfit builder using items in the user's wardrobe.
7. Save, edit, favourite, and delete outfits.
8. Basic explainable outfit suggestions using deterministic rules and user preferences.
9. Responsive dashboard with useful empty states and next actions.
10. Secure user data isolation, private storage, and account deletion flow.
11. Demo/seed mode for local development, clearly distinguished from real user data and real AI output.

### Near-term — design for it, but do not block MVP

- AI clothing classification and background removal.
- AI stylist chat using the user's actual wardrobe inventory.
- User avatar profile and private reference-photo upload.
- Weather-aware recommendations.
- Outfit calendar and wear history.
- Wardrobe analytics and wardrobe-gap insights.

### Later — separate integrations and validation

- Photo-based virtual try-on with a real provider/model.
- Compare multiple generated looks.
- Live or curated trend intelligence with source attribution and freshness dates.
- Travel packing assistant.
- Laundry availability tracking.
- Shopping/affiliate suggestions for items that fill a real wardrobe gap.
- Social sharing with explicit user choice and privacy controls.

### Scope rule

Do not implement every later feature as a fake screen in the MVP. It is acceptable to show a clearly marked “Coming later” entry or omit it until its underlying workflow can be implemented honestly.

## 6. Primary user journeys

### Journey A — first-time user

1. Visitor lands on the DRAPE marketing page.
2. Visitor creates an account or signs in.
3. User completes a short onboarding flow: display name, optional location, preferred styles, preferred colours, and common occasions.
4. User lands on an empty wardrobe state with a clear “Add your first items” action.
5. User uploads one or more clothing images.
6. User confirms or edits the category and basic details.
7. User sees the new items in their wardrobe and a next-step suggestion to build an outfit.

**Acceptance criteria**
- Optional profile details can be skipped.
- The user can reach the wardrobe without uploading a body photo or entering measurements.
- Upload progress and failures are visible.
- A successful upload creates an item associated only with the authenticated user.

### Journey B — add and manage clothing

1. User opens My Wardrobe and selects Add item.
2. User chooses files from device or camera where supported.
3. Client and server validate file type and size.
4. The image is uploaded to private storage.
5. User enters or confirms item details.
6. Item appears in the correct category and in All items.
7. User can open details, edit metadata, favourite, archive (optional), or delete the item.

**Acceptance criteria**
- Supported formats and size limits are documented in the UI.
- An upload error does not create a broken wardrobe record.
- Deleting an item removes or schedules deletion of its private image and related records safely.
- Filters can be combined and can be cleared.

### Journey C — build and save an outfit

1. User opens Outfit Builder.
2. User selects a top, bottom, footwear, and optional accessories from their own wardrobe.
3. User sees a visual composition of the chosen item images.
4. User can swap or remove individual pieces.
5. User saves the outfit with an optional name, occasion, and notes.
6. Saved outfit appears in My Outfits and can be edited or deleted.

**Acceptance criteria**
- Only the current user's active wardrobe items can be added.
- The user can build a valid outfit even if some slots are omitted (for example, no accessory).
- Saving persists item relationships, not just a flattened screenshot.
- Removing or deleting an item later does not crash the saved-outfit page; show a missing/removed-item state.

### Journey D — receive outfit suggestions

1. User chooses an occasion, style, weather context (optional), or “Surprise me.”
2. Recommendation logic searches eligible items belonging to that user.
3. System returns a small set of outfit combinations with short explanations.
4. User can save, regenerate, or dismiss a suggestion.
5. Feedback is stored to improve future ranking.

**Acceptance criteria**
- Suggestions only reference real wardrobe item IDs owned by the user.
- The system does not invent wardrobe items or image URLs.
- Empty or insufficient wardrobes produce a helpful message and a path to add missing categories.
- Reasons shown to users reflect actual inputs used by the recommendation logic.

### Journey E — avatar and virtual try-on (future)

1. User opens My Avatar and reads a clear explanation of what is stored and how it is used.
2. User explicitly consents before uploading a personal reference photo.
3. User uploads an image and may optionally enter measurements.
4. User can replace or delete reference images and measurements.
5. When a real try-on provider is configured, user selects eligible clothing items and submits a generation job.
6. User sees queued, processing, complete, or failed status and can delete generated output.

**Important product limitation**
A measurement form alone does not create a photorealistic personal avatar. A generated image is a visual approximation, not a guarantee of fit, size, body shape, or exact garment behaviour. Do not describe it as a fitting or sizing guarantee.

## 7. Information architecture and routes

The application has a public marketing surface and an authenticated product area.

### Public

- `/` — landing page explaining the product and showing the primary call to action.
- `/login` — sign in.
- `/signup` — create account.
- `/privacy` — privacy overview (full legal policy may be supplied separately).
- `/terms` — terms placeholder requiring legal review before launch.

### Authenticated

- `/app` — dashboard / home.
- `/app/wardrobe` — all wardrobe items, filters, and search.
- `/app/wardrobe/new` — add item.
- `/app/wardrobe/[itemId]` — item detail and edit.
- `/app/outfits` — saved outfits and suggestions.
- `/app/outfits/new` — outfit builder.
- `/app/outfits/[outfitId]` — outfit detail/edit.
- `/app/stylist` — stylist experience; only show functional AI chat when configured.
- `/app/avatar` — avatar profile and consent-controlled reference photo management; try-on may be marked unavailable until integrated.
- `/app/discover` — curated/demo style inspiration; label sample content and show source/freshness when real trend data is added.
- `/app/calendar` — future or near-term outfit planner.
- `/app/settings` — profile, preferences, privacy, export, and account deletion.

If the implementation chooses different route conventions, preserve equivalent separation and access control.

## 8. Functional requirements

### 8.1 Authentication and account

- Support sign-up, sign-in, sign-out, and password reset through the selected auth provider.
- Protect all `/app` routes on the server, not only with client-side route guards.
- Every database query and mutation must be scoped to the authenticated user.
- Provide a clear unauthenticated state and session-expiry handling.

### 8.2 Onboarding and preferences

Store optional fields:

- Display name.
- Country/region and city or coarse location, only when voluntarily provided or selected.
- Preferred styles (multi-select; examples: minimal, casual, smart casual, formal, streetwear, classic, ethnic/traditional, sporty).
- Preferred colours (multi-select).
- Common occasions (multi-select).
- Temperature/comfort preference (optional).

Do not require gender, age, body measurements, or photos to use the core product.

### 8.3 Wardrobe item model and UI

Each item should support:

- Name (required; can be suggested but user can edit).
- Category (required).
- Subcategory (optional).
- Primary image (required for image-based item creation; allow metadata-only records only if there is a deliberate UX for it).
- Additional images (optional, future-ready).
- Main and secondary colours (optional).
- Pattern (optional).
- Material/fabric (optional; never invent if unknown).
- Season tags (optional; all-season is valid).
- Occasion tags (optional).
- Style tags (optional).
- Brand (optional).
- Purchase price and currency (optional).
- Notes (optional).
- Favourite flag.
- Created and updated timestamps.

Initial categories should be inclusive and configurable:

- Tops: T-shirt, shirt, blouse, kurta, sweater, hoodie, jacket, coat, other.
- Bottoms: jeans, trousers, chinos, shorts, skirt, other.
- One-piece: dress, jumpsuit, suit/set, other.
- Footwear: sneakers, formal shoes, boots, sandals, heels, flats, other.
- Accessories: bag, belt, watch, jewellery, sunglasses, cap/hat, scarf, other.
- Traditional/occasion wear: category or tag system that can represent regional clothing without forcing it into a narrow list.

The category taxonomy must be editable in one central place and not duplicated as scattered string literals.

### 8.4 Search and filters

- Search by item name and notes.
- Filter by category/subcategory, colour, season, occasion, favourite, and optionally style.
- Sort by recently added, name, and favourites.
- Show active filter chips and a one-click clear action.
- Paginate or incrementally load items; do not load an unlimited wardrobe into the browser.

### 8.5 Outfit builder and saved outfits

An outfit contains:

- Name (optional; default can be generated from date or item names).
- Item associations and role/slot (top, bottom, one-piece, footwear, accessory, outerwear).
- Occasion, style, season (optional).
- Notes (optional).
- Favourite flag.
- Status (planned, worn, archived; keep MVP simple if only saved is implemented).
- Created and updated timestamps.

The builder must support replacing an item without rebuilding the entire outfit. It should show a graceful empty state when the user has no eligible items for a slot.

### 8.6 Recommendation engine — MVP

Start with a deterministic, testable recommendation service. Do not require an LLM for basic outfit generation.

Inputs may include:

- User wardrobe items.
- Occasion.
- Preferred styles and colours.
- Season or weather context if supplied.
- User feedback on past suggestions.

Initial logic:

1. Exclude archived/deleted items and any items marked unavailable (if availability is implemented).
2. Construct combinations using compatible wardrobe roles (for example top + bottom + footwear, or a one-piece + footwear).
3. Score compatible combinations using explicit rules: selected occasion/season tags, preferred styles, colour compatibility rules, and feedback history.
4. Avoid near-duplicate recommendations in the same response.
5. Return the item IDs, score/reason codes, and a concise explanation.
6. Never invent an item, brand, garment attribute, or URL.

Keep scoring weights configurable and document the initial rules. A recommendation can be imperfect, so users must be able to swap pieces and provide feedback.

### 8.7 AI provider interfaces

Create server-side provider interfaces, not direct provider calls scattered through UI components.

Suggested capabilities:

- `classifyWardrobeImage(imageReference)` → suggested category, subcategory, colours, pattern, and tags, each with optional confidence.
- `removeImageBackground(imageReference)` → processed private image reference.
- `generateStylingSuggestions(userContext, wardrobeItems, request)` → structured outfit suggestions with wardrobe item IDs and explanations.
- `generateVirtualTryOn(personReference, garmentReferences, options)` → asynchronous job reference and status.

Requirements:

- Provider is configured only through server-side environment variables.
- Validate all provider responses against schemas before saving or displaying them.
- Treat AI outputs as suggestions, not truth; require user confirmation for metadata changes.
- Add timeouts, rate limits, retry policy where safe, and useful error messages.
- Do not send user photos to an external provider without clear notice and consent.
- Do not store provider secrets or sensitive payloads in logs.
- If no provider is configured, disable the real action and show an honest setup/demo state.

### 8.8 Discover and trends

For MVP, Discover can contain curated editorial/sample content. Every sample/demo card must be labelled as such.

When live trends are introduced, each trend record must have:

- Title and short description.
- Image or visual reference with usage rights.
- Category/style/season tags.
- Source name and source URL where available.
- Published/observed date and last-verified date.
- Region/market applicability where relevant.

Do not claim a trend is “trending now” without a source and recent verification date. Do not scrape sites without checking their terms and permissions.

### 8.9 Weather-aware recommendations

Weather is a later integration. Use a provider adapter and explicit location permission/selection. Keep weather optional; failure to fetch weather must not block wardrobe use. Show the location and timestamp used for weather context. Never infer precise location silently.

### 8.10 Avatar and try-on

- Separate the avatar profile from a user's general profile.
- Reference photos must be private and require explicit consent.
- Measurements must be optional, editable, and deletable.
- Store measurement units explicitly (cm/in) and validate plausible numeric ranges without making medical or fit claims.
- Try-on should be an asynchronous job with statuses: `queued`, `processing`, `succeeded`, `failed`, `cancelled`.
- Store provider/job IDs safely; do not expose provider credentials.
- Preserve the original user photo and generated result as separate assets with clear deletion behaviour.
- Make no claim that generated imagery predicts fit or exact physical appearance.

### 8.11 Calendar and wear tracking

Later feature. A planned outfit links a user-owned outfit to a date and optional occasion. Wear history should be user-editable. Do not automatically mark an outfit as worn merely because a calendar date passed.

### 8.12 Analytics

Later feature. Calculate counts and summaries from the user's wardrobe/outfit data. Avoid displaying fabricated statistics. For small or empty wardrobes, show an onboarding/helpful state rather than misleading charts.

## 9. Data model — logical schema

Use PostgreSQL with UUID primary keys, UTC timestamps, foreign keys, indexes, and explicit ownership. Exact table names may follow the framework's conventions, but preserve these relationships.

### `profiles`

- `id` UUID primary key; references auth user ID.
- `display_name` nullable text.
- `country_code` nullable text.
- `city` nullable text.
- `onboarding_completed_at` nullable timestamp.
- `created_at`, `updated_at`.

### `user_preferences`

- `user_id` UUID primary key / foreign key to profiles.
- `preferred_styles` text array or normalized relation.
- `preferred_colors` text array or normalized relation.
- `common_occasions` text array or normalized relation.
- `temperature_preference` nullable text.
- `created_at`, `updated_at`.

### `wardrobe_items`

- `id` UUID primary key.
- `user_id` UUID foreign key.
- `name` text.
- `category` text/enum backed by central taxonomy.
- `subcategory` nullable text.
- `primary_image_asset_id` nullable UUID during upload workflow; required before active item publication.
- `colors` JSONB or normalized colour relation.
- `pattern`, `material`, `brand` nullable text.
- `seasons`, `occasions`, `style_tags` arrays or relations.
- `purchase_price` nullable numeric; `currency` nullable char(3).
- `notes` nullable text.
- `is_favorite` boolean default false.
- `status` active/archived/deleted as appropriate.
- `created_at`, `updated_at`.

### `media_assets`

- `id` UUID primary key.
- `user_id` UUID foreign key.
- `storage_bucket` text.
- `storage_path` text; never use a public URL as the source of truth.
- `asset_type` (wardrobe, avatar_reference, try_on_result, etc.).
- `mime_type`, `size_bytes`, `width`, `height` nullable.
- `processing_status` pending/ready/failed.
- `created_at`, `deleted_at` nullable.

### `outfits`

- `id` UUID primary key.
- `user_id` UUID foreign key.
- `name` text.
- `occasion`, `style`, `season` nullable text.
- `notes` nullable text.
- `is_favorite` boolean default false.
- `created_at`, `updated_at`.

### `outfit_items`

- `id` UUID primary key.
- `outfit_id` UUID foreign key.
- `wardrobe_item_id` UUID foreign key.
- `slot` text (top, bottom, one_piece, footwear, outerwear, accessory, etc.).
- Unique constraint suitable for preventing accidental duplicate associations.

### `recommendation_feedback`

- `id` UUID primary key.
- `user_id` UUID foreign key.
- `recommendation_key` or recommendation record ID.
- `action` saved/liked/disliked/dismissed.
- Optional reason code.
- `created_at`.

### Future tables

- `avatar_profiles` — user ID, consent timestamp/version, measurement values and units, status, timestamps.
- `virtual_try_on_jobs` — user ID, provider, provider job ID, status, input asset IDs, output asset ID, error code, timestamps.
- `outfit_calendar_entries` — user ID, outfit ID, date, occasion, status.
- `fashion_trends` — title, description, source, source URL, observed/published/verified timestamps, region, tags, licensed media reference.

### Data integrity rules

- Every user-owned row must have a `user_id` or be reachable through a row that is securely ownership-checked.
- Every relation must verify that both referenced records belong to the same authenticated user.
- Do not trust user IDs supplied by the client; derive identity from the authenticated session.
- Use database constraints and row-level security as defense in depth where supported.
- Delete media through a controlled server-side workflow; account for storage failures and retry safely.

## 10. API and service boundaries

Use the framework's preferred server-side route/action convention, but keep domain logic out of page components.

Example logical operations:

- `GET /api/wardrobe` — list with search/filter/pagination.
- `POST /api/wardrobe/upload-url` — create a short-lived upload authorization or upload session.
- `POST /api/wardrobe` — create item after validating owned media asset.
- `GET /api/wardrobe/:id` — item detail with ownership check.
- `PATCH /api/wardrobe/:id` — update item.
- `DELETE /api/wardrobe/:id` — delete/archive item and clean media safely.
- `POST /api/outfits` — create outfit and item associations.
- `PATCH /api/outfits/:id` — edit outfit and associations.
- `DELETE /api/outfits/:id` — delete outfit.
- `POST /api/recommendations` — return rule-based suggestions from the authenticated user's wardrobe.
- `POST /api/ai/classify-item` — optional provider-backed metadata suggestions.
- `POST /api/try-on` — future provider-backed asynchronous job.

Use consistent response/error shapes, server-side validation, pagination, and safe error messages. Do not return stack traces or provider secrets to clients.

## 11. UX and visual design direction

### Brand feel

Premium, modern, editorial, warm, understated, and fashion-led. It should feel like a thoughtful fashion product, not a generic admin panel or a template dashboard.

### Visual system

- Base palette: warm off-white, ink/charcoal, stone, muted taupe, and restrained accent colour.
- Typography: expressive editorial heading paired with highly legible interface text.
- Layout: generous whitespace, clear hierarchy, strong clothing photography, consistent image ratios.
- Components: restrained borders, subtle shadows, useful hover/focus states, clear loading/empty/error states.
- Motion: subtle and purposeful; respect reduced-motion preferences.
- Use realistic image placeholders only when their source and licence permit; avoid random mismatched fashion imagery.

### Interaction requirements

- Desktop: sidebar or compact primary navigation with a clear content area.
- Mobile: compact navigation and touch-friendly controls; upload flow must be usable on a phone.
- Wardrobe imagery should dominate item browsing; avoid overly dense metadata cards.
- Use accessible labels, keyboard navigation, focus indicators, sufficient contrast, and semantic HTML.
- Every clickable control must work. Do not render decorative buttons that imply functionality.

### Required UI states

For every data-driven page, design:

- Loading/skeleton state.
- Empty state.
- Success state.
- Recoverable error state.
- Permission/unauthenticated state where relevant.
- Mobile layout.

## 12. Privacy, security, and trust requirements

The product handles personal photos, body measurements, and personal wardrobe data. Treat these as sensitive user data.

- Use private object storage buckets.
- Use short-lived signed URLs only when a user is authorized to view an asset.
- Enforce ownership on every server-side read/write and in database policies.
- Validate actual file content/MIME type, extension, size, and image dimensions.
- Restrict uploads to safe raster formats initially; reject SVG and executable content unless a secure sanitization workflow is explicitly implemented.
- Rate-limit uploads, AI calls, and generation jobs.
- Use CSRF-safe patterns and secure session/cookie settings appropriate to the chosen framework.
- Keep provider API keys server-side.
- Avoid logging image contents, signed URLs, body measurements, or raw prompt payloads containing private user context.
- Obtain explicit consent before sending photos to third-party AI services; show which provider/service is used when possible.
- Provide controls to delete avatar reference photos, generated try-on results, wardrobe items, and the account.
- Define retention and deletion behaviour for backups and external AI vendors before public launch.
- Do not use personal photos to train models unless a separate, explicit opt-in and legally reviewed policy is implemented.
- Before public launch, obtain legal review for privacy notice, terms, consent language, and applicable data protection obligations.

## 13. Performance, reliability, and accessibility

- Optimize and resize uploaded images; preserve the original only when needed and with user consent/clear purpose.
- Use responsive image loading and pagination.
- Avoid blocking page navigation while image processing or AI jobs run.
- Use background jobs for long-running provider calls when introduced.
- Provide retry-safe job handling and idempotency for uploads/generation requests.
- Aim for fast initial page rendering and avoid unnecessary client-side JavaScript.
- Target WCAG 2.2 AA practices for core flows where practical: keyboard support, labels, contrast, focus, alt text, and reduced motion.
- Ensure app errors do not expose user data or infrastructure details.

## 14. Testing requirements

### Unit tests

- Category/taxonomy validation.
- Recommendation compatibility and scoring.
- Outfit composition validation.
- Ownership checks and schema validation.

### Integration tests

- Authenticated wardrobe CRUD.
- Image upload authorization and ownership.
- Outfit creation/edit/delete and item relationships.
- Recommendation response references only owned items.
- Storage cleanup on item/account deletion.

### End-to-end tests

At minimum, automate:

1. Sign up/sign in (or a controlled test-user fixture).
2. Add wardrobe item.
3. Find it through search/filter.
4. Build and save an outfit.
5. Reopen and edit the outfit.
6. Verify another user cannot access the first user's item or image.

Also test empty states, invalid uploads, expired sessions, and provider-unavailable states.

## 15. Demo and development mode

A local developer must be able to run the product without paid AI credentials.

Provide:

- `.env.example` with descriptions and no real secrets.
- Database migrations/schema setup.
- Seed script for clearly labelled demo data.
- A documented local setup command sequence.
- Optional demo mode that uses seeded items and deterministic recommendations.
- Clear UI labels whenever sample data or simulated behaviour is shown.

Never silently fall back from a failed real AI request to a fake generated result.

## 16. Suggested implementation sequence

### Milestone 0 — repository and architecture

- Inspect repository and existing conventions.
- Confirm stack and environment.
- Create architecture notes and implementation plan.
- Identify required credentials and blockers.

### Milestone 1 — foundation

- App shell, design tokens, typography, responsive navigation.
- Auth and protected routes.
- Database schema/migrations and row-level security.
- Profile and onboarding.

### Milestone 2 — wardrobe vertical slice

- Private image upload.
- Item creation/edit/delete.
- Category taxonomy, search, filters, pagination.
- Empty/loading/error states.

### Milestone 3 — outfits vertical slice

- Outfit builder.
- Save/edit/delete outfits.
- Outfit detail/list pages.
- Rule-based recommendations and feedback.

### Milestone 4 — polish and verification

- Dashboard using real user data.
- Responsive and accessibility pass.
- Automated tests and security review.
- README and deployment instructions.

### Milestone 5 — optional integrations

Add classification, stylist LLM, weather, avatar, virtual try-on, trend data, calendar, and analytics one at a time. Each integration needs a documented provider, consent and cost considerations, error states, and tests.

## 17. Definition of Done for MVP

The MVP is complete only when:

- A user can sign up, sign in, and sign out.
- A user can add, view, search, filter, edit, favourite, and delete their wardrobe items.
- Uploaded images are private and only accessible to their owner.
- A user can build, save, reopen, edit, and delete outfits using their own items.
- The recommendation engine returns valid combinations and never invents wardrobe items.
- Core pages work on desktop and mobile.
- Loading, empty, success, and error states exist for important operations.
- Database migrations and seed data are provided.
- Tests cover core domain logic and ownership boundaries.
- `.env.example` and README are complete.
- No feature is represented as real AI unless a real integration is configured and tested.

## 18. Assumptions and decisions to revisit

These are deliberate starting assumptions, not permanent constraints:

- DRAPE is a working product name pending trademark/domain review.
- The first target audience is broad and inclusive; the product should not be gender-exclusive.
- The first release is wardrobe and outfit-planning led, not try-on led.
- The initial market can include India and international users; support traditional clothing and multiple measurement units/currencies without hardcoding one market.
- Use a single-region deployment initially, but avoid architecture that prevents future regional expansion.
- Real-time trends, weather, and virtual try-on require external sources/providers and should not be faked.
- Pricing and monetization are intentionally undecided until users validate recurring value.

---

**Source of truth:** When implementation shortcuts conflict with this document, preserve privacy, ownership, honest product behaviour, and the MVP Definition of Done first. Record any proposed product-spec change before implementing it.
