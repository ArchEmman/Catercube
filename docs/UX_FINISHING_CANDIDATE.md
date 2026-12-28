# V1 UX finishing candidate — code-session record (round 25)

Branch `arena/93c462e8-catercube`. Versions: `versionName 0.2.1`, `versionCode 5` (was 0.2.0 / 4).
Reference: `docs/UX_FINISHING_BRIEF.md` on `arena/e4382f25-catercube` @ `7b3dbdbb…` (read via `git show`; vault key supplied by the owner for this session only, never written to the repo).

## Implemented
- **App icon (brief 3.1):** supplied mark unchanged (sha256 pinned); icon-specific exports scale it inward; adaptive/iOS-rounded simulated masks re-rendered (`.rendercheck/out/icon-masks/`): before = circle clips C-tips/cube edges; after = complete mark with clear space.
- **Tracking (A):** shared `StageProgress` (one line icon per stage, connector rail, explicit Done / Now / Upcoming text). Lifecycle order and labels come from the core's `eventTimelineModel`, unchanged.
- **Discovery (B):** shared `FixtureCaterCard` — "Demo fixture" kicker, name first, cuisines, guests + lead time from existing data, `Simulated approval state: …` wording, synthetic disclosure. Headings changed from "Verified Pilot Caterers" to "Pilot caterers". Pill "VERIFIED_PILOT_PARTNER" removed from the UI.
- **Estimate (C):** `GuestCountTicket` (exact entry, ±1, ±10; bounds from the listed caterers; 44dp targets; independent labels; outline not solid fill) + `EstimateReceipt` (dashed burnt-orange perforation on the top edge only; itemised lines from the unchanged `calculateQuoteSnapshot`; stronger total; non-binding caveat).
- **Navigation (D):** a line icon per destination; selected = accent top rule + icon + bold label (no filled block). Destinations and labels unchanged.
- **Hero (E):** 48dp cloche on the event overview card. The supplied logo stays on the welcome gate.
- **Planner (F):** active-step card; progress counts only explicit draft checks (caterer, dish, venue ≥6 chars, terms accepted).

## Decisions
- **Discovery visibility rule kept:** only caterers with recorded demo approval are listed. The second fixture (Konkan, `DOCUMENTS_UNDER_REVIEW`) stays hidden, as before. Showing it would change a visibility rule, so it is an owner decision, not part of this pass.
- **Guest bounds** come from the listed caterers' min/max (no invented limits).
- **G — background motif: NOT shipped.** The brief's promotion test needs side-by-side rendered review of a composited motif against real text contrast. That review was not possible in this session without a native device, and the brief's default is omit. Reopen only with that evidence.
- **Icons:** the line-icon family is built from View primitives (no icon package installed, no new dependency). Legibility is partial: "Sent" and "Crew assigned" glyphs and the fixture tile (utensils) read weakly at 20–24dp. Logged as a known gap for owner review.

## Round 26 changes (this candidate revision)
- **Icons:** the View-built glyphs were replaced by one SVG source rendered to PNG (`.rendercheck/gen-line-icons.mjs` → `apps/mobile/assets/line-icons/`, 12 icons × 4 tones). Stage icons: send, shield, guests (crew assigned), box (equipment), pin (on site), cloche (serving), check (completed). Test `line-icon-assets.test.ts` fails if any icon/tone is missing.
- **Planner (F):** now matches the approved reference structure: "N of 8 steps done", "Now on step X of 8", one marker per step with accessible labels.
- **320dp estimate:** recaptured after the spacing change; "+1" no longer crowds the count.
- **Reference check:** planner headline and marker row compared with `Screenshot_20261227-234240.jpg` (matched). Hero and stage-strip references were not compared side by side in this revision.

## Evidence
- Real Chromium (headless, from the npm registry) rendered the live preview at 320, 360 and 390dp: Overview, Caterers (discovery, ticket, receipt), My Events stage row, planner progress. No horizontal overflow; no page errors.
- Gates on the candidate tree: typecheck exit 0; mobile tests 441/441; live smoke 112/112; icon tests pass.

## Not tested (stated, not inferred)
- Native Android/iOS devices; real launcher masks; screen readers; TalkBack/VoiceOver; reduced-motion and reduced-transparency settings; system large-text scaling; dark mode; computed WCAG contrast of composited pairs (no calculator run in this pass).

## Limits
- Simulated/synthetic data only. No payment, invoice, receipt number, booking, verification, rating, or fulfillment claim was added.
