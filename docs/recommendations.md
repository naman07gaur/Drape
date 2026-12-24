# DRAPE — Recommendation Rules (MVP)

The engine lives in `src/domain/recommendations/`. It is pure TypeScript with no I/O or AI. Weights and the curated colour pairs are in `config.ts`. Tests are in `tests/unit/recommendations.test.ts`.

These rules are conservative styling *guidelines*. The UI words them as such ("a commonly worn pairing") and never presents them as objective truth.

## Inputs
- The authenticated user's **active** items. Archived items, and items whose category doesn't map to an outfit slot, are ignored.
- The optional request: occasion, season, style, and a `seed` (used by "Regenerate" and "Surprise me").
- Preferences: preferred styles and preferred colours.
- Feedback history: liked, disliked, dismissed and saved combinations.

## Steps
1. **Score each item** against the request:
   - Occasion: +3 if tagged for it. −2 if tagged only for other occasions. 0 if untagged.
   - Season: +2 if it matches or is all-season. −4 if tagged only for other seasons. Outerwear like that is excluded entirely.
   - Style: +2.5 for the requested style, otherwise +1 for a preferred style.
   - +0.75 when the main colour is a preferred colour. +0.5 for favourites.
2. **Build cores**: every top × bottom and every one-piece (traditional wear defaults to one-piece). Each core is tried with its 3 best-fitting footwear options. A user without footwear still gets looks, plus guidance to add shoes.
3. **Colour harmony** uses each piece's main colour:
   - All neutral: +1.5.
   - One accent colour against neutrals: +1.5.
   - Two accents from the same colour family: +1.
   - A curated pair: +1.
   - Otherwise a clash: −2 for each extra accent.
   - Fewer than two known colours makes no colour claim.
4. **Patterns**: −1.5 for each additional bold pattern beyond the first.
5. **Optional pieces**: outerwear only for autumn or winter requests (+1), and one accessory when it doesn't worsen the colour verdict. If an option has hit its appearance cap, the next best alternative is used.
6. **Feedback**: dismissed and disliked combinations (matched on core + footwear) are never shown again. Liked combinations get +3. Feedback is upserted per combination, so it is idempotent.
7. **Diversity**: up to 6 results. Two looks are too similar if they share the same main garments, or if 3-piece looks differ by just one piece. No item appears in more than 2 suggestions.
8. **Regenerate**: a seeded perturbation of up to 1.25 points reorders near-ties. The same seed always gives the same result.

## Output
Each suggestion has slots with **real item IDs** from the input, a score, reason codes, and a short explanation. The explanation is built only from reasons that actually applied. If none applied, it says the look was built from compatible pieces and suggests adding tags. Guidance codes explain empty results: `empty_wardrobe`, `need_top`, `need_bottom`, `need_core`, `add_footwear`, `all_filtered`.
