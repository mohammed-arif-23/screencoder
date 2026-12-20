# ScreenCoder development plan

Updated on 20 December 2026.

## Project goal

Build a free AI-powered tool that accepts sketches, screenshots, and other reference images, understands their content, and generates complete, editable, responsive interfaces. Users should be able to preview the result, edit components, and export usable frontend code.

## Completed and verified

- Connected the local FreeLLMAPI gateway at `http://127.0.0.1:31415/v1`.
- Configured Gemini 3.1 Flash-Lite as the primary vision model and Gemini 3.5 Flash-Lite as the first fallback. Direct Groq Qwen 3.8 27B is the final optional fallback.
- Verified image understanding, OCR, visual question answering, and basic sketch generation with real model requests.
- Added the **Analyze image** control with an optional question in the editor.
- Verified that the Campus Build Day sketch generates an editable design with nested cards, correct text, and mobile stacking. Component editing worked in the browser.
- Added automatic fallback when a provider returns an empty response or invalid design. The backend validates and retries generated documents.

All three configured models support free-tier usage. Availability remains dependent on provider quotas and rate limits.

## Screenshot reconstruction improvements in progress

The earlier social-feed screenshot test exposed a large gap in reconstruction quality. The AI extracted some text but omitted the header, profile sidebar, navigation, media, and detailed right sidebar, and flattened the result into simple cards.

### Implemented changes

| Area | Changes |
|---|---|
| `server.js` | Added a separate vision pass to map reference-image regions, desktop columns, spatial hierarchy, and photographic assets. |
| `server.js` | Added a compact flat-node generation format and a compiler that constructs nested, responsive grids from the vision map. |
| `server.js` | Added validation for missing regions, incomplete region content, empty containers, and omitted media. |
| `src/schema.js` | Added inputs, icons, dividers, grid layouts, additional typography and sizing controls, and normalized image-crop metadata. |
| `src/renderer.js` | Added multi-column layouts, icon controls, inputs, dividers, and more flexible styling. |
| `src/editor.js` | Added original-image crop extraction, image optimization for large uploads, and inspector controls for the new component and layout properties. |
| `public/design.css` | Extracted shared interface styles for both the editor preview and exported pages. |
| `test/generator.test.js` | Added regression coverage for missing layout regions and reference-image crop metadata. |

### Latest status (updated after region-repair implementation)

- Implemented retained-region repair, accidental empty nested-container pruning, type-alias normalization during flat-node compilation, and exported compiler/validator helpers in `server.js`.
- Expanded `test/generator.test.js` with direct unit tests for the flat-node compiler, empty-container pruning, malformed flat nodes, `parseLayoutPlan` `box_2d`/crop bounds, and cross-fallback retained-region repair.
- Restarted ScreenCoder on port 3000 with the latest working tree.
- Verified the live editor in the browser (0 console errors): **Analyze image** and **Export HTML / CSS** controls present, sample design loads cleanly, responsive widths (1440 px, 900 px clamped, 375 px mobile stacking) have no horizontal overflow, **Save design** / **Reopen saved** persist cleanly, and **Export HTML / CSS** triggers a standalone `text/html` download (`campus-build-day.html`).
- Updated `README.md` to document the two-stage pipeline, retained-region repair, new components, and standalone HTML/CSS export.
- **Blocked on live provider quota:** live `/api/generate` tests against the local FreeLLMAPI gateway currently return HTTP 429 (`gemini-3.1-flash-lite` cooldown ~6h reset) and direct Groq `qwen/qwen3.8-27b` hits its 1,000 OTPM free-tier limit. Once provider quotas reset, re-run the dense screenshot end-to-end check.

## Code export

### Implemented, awaiting end-to-end verification

- Added an **Export HTML / CSS** button.
- Added a standalone HTML document generator using the same renderer and shared stylesheet as the editor.
- The export includes inline CSS, responsive layout rules, component markup, and embedded cropped image assets when available.
- Existing JSON import and export are retained.

### Pending

- Download an exported page from the browser and open it independently.
- Verify exported desktop and mobile appearance against the live preview.
- Verify that embedded photographic assets survive export and that the exported page can open without the ScreenCoder server, provided no external assets are used.
- Verify that exported component markup and styles are usable and readable. Interactive application logic is outside the current visual-prototype implementation.

## Next implementation steps, in priority order

1. **Finish dense-screen generation.** Retain validated regions from the initial result and regenerate only regions that are missing or incomplete. Correct or remove accidental empty containers where this preserves the intended structure. Keep the current vision map and its validation requirements as the acceptance criteria.
2. **Improve visual coverage.** Confirm that the actual screenshot produces a header, three distinct desktop columns, all major cards and controls, readable text, and photographic media. For existing commercial interfaces, preserve functional structure while using an original visual identity.
3. **Verify responsive rendering.** Test the generated layout at 1440 px, 900 px, and 375 px, including column stacking, navigation behavior, image sizing, and absence of horizontal overflow.
4. **Verify media and persistence.** Check actual crop boundaries in the browser, embedded-image size, save/reopen, and JSON export/import. Ensure older saved designs remain valid.
5. **Complete code export verification.** Download and open the standalone HTML/CSS page and compare it visually with the editor.
6. **Expand regression coverage.** Test the new flat-node compiler directly, including malformed output, incomplete regions, crop bounds, and a representative complex layout.
7. **Update documentation and restart the server.** Document the two-stage generation, new components, asset extraction, and HTML/CSS export. Restart with the latest working tree and verify the current editor session safely.

## Acceptance criteria

- Basic sketches and complex screenshots generate valid designs through the normal **Generate draft** action.
- The result retains the reference's major regions, desktop layout, readable content, and meaningful visual media.
- Components remain individually editable and adapt to mobile widths.
- HTML/CSS export opens as a standalone responsive page.
- Existing automated tests and the new detailed-generation and export checks pass.
- Generation continues to use the configured free vision providers with clear fallback and failure messages.

## Current workspace status

- Latest verification has **30 passing schema checks and 7 passing API integration tests**. JavaScript syntax checks and `git diff --check` also passed.
- The latest screenshot generation has a documented live failure; it should be addressed before claiming the feature is ready.
- Source changes are currently uncommitted on `main`, including the new `public/design.css` file. The local `.env` contains the provider configuration and is ignored by Git.
- The local gateway is reachable. The ScreenCoder process on port 3000 was started before the latest screenshot and export changes, so it needs to be restarted when those changes have been verified.
