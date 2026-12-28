# CaterCube session handoff

**Update (S44 design freeze, 2026-12-28 — the owner approved the current design; it is now FROZEN;
no build, no merge, no V2):**

- **Spec of record: `docs/V1_DESIGN_FREEZE.md` (revision 1).** It carries the frozen tokens, the
  icon family and its meaning map, every shared component's API and location, the screen-by-screen
  composition, the copy contract, the state/semantics table and the measured contrast pairs.
  Implementation work must match it rather than re-derive the look from screenshots.
- **Drift is machine-checkable:** `npm run freeze:check` compares 18 hashed files (screens, shared
  components, tokens, brand assets, app.json, the S44 plan/report) against
  `docs/design-freeze.v1.json`. Pass = the approved surface is intact.
- **Frozen build:** app commit `5393163`, preview stamp `20261228132029`, `live.js` sha256
  `3dea1510…`. Frozen renders: `docs/ux-audit/finishing-s44/` (Overview, Caterers, Requests,
  Planner at 320/360/390 dp + the dish step), indexed by its own README.
- **Do not reopen the direction**: no repalette, no generic template, no second icon family, no
  icon plates/boxes, no trust signals on fixtures. Any change to a frozen file needs owner approval
  and a new revision (freeze doc §11); logic/tests/docs work is unaffected.
- **Still binding:** V1 synthetic/local boundaries, safety acknowledgements, authorization, exact
  guest entry + ±1/±10, non-binding estimate wording. Build/APK/EAS/merge remain separately
  authorised and have not been started.

**Update (Session 39, 2026-12-14 — art-direction pass; still NOT approved; no build, no merge):**

- `docs/ART_DIRECTION_S39.md` is the deliverable: eight references mapped to principle + what not to
  copy; the four V1 screens mapped to where/who/what/back; three palettes rendered on identical
  screens and measured; deuteranopia/protanopia/greyscale testing with its finding; two spatial
  compositions; and the planner contradiction explained and fixed.
- **Palette variants are real**: `tokens.ts` carries `harbour` / `tide` / `paper`, selected by
  `CATERCUBE_PALETTE`, rendered by `.rendercheck/render-palette-compare.mjs` and measured by
  `.rendercheck/palette-audit.mjs`. Semantic colours are identical across all three.
- **Two compositions**: `plate` (default) and `field` (`CATERCUBE_COMPOSITION=field`) — an
  illustrative AI-generated empty banquet room under a 0.86 ink scrim with a 96 %-opaque glass sheet,
  credited on the surface, with an opaque fallback (`CATERCUBE_NO_BACKDROP=1`) that is rendered as
  evidence. Backdrop contrast measured over the real JPEG: 12.2 / 5.85 / 8.35 worst case.
- **The “3 of 8 done while on step 1” contradiction is fixed**: step states are positional
  (`planStepStates`), with a regression test that asserts `done === currentStep − 1`.
- Evidence: `docs/ux-audit/{palette-compare,cvd,after-v39}/`; before = `docs/ux-audit/after-v38/`.
- Gates: `tsc` clean, mobile **469/469**, smoke **132/132**, contrast 51/0, per-palette audit 0 fails.
- **Not verified**: no browser click-through, no device/TalkBack/font-scaling, no tablet captures;
  the rasteriser cannot composite the photographic backdrop, so `field` is not visually evidenced.

---

**Update (Session 38, 2026-12-14 — preview REJECTED; provenance fixed; overview and planner rebuilt;
all local gates green; nothing merged; awaiting approval):**

The owner rejected the Session-37 preview: *"the same event-overview structure with a photo band and
overlapping panel; that is not the substantial redesign requested"*, and noted that the planner
grouping the report called out as pending was indeed pending. Both are addressed here, and the
preview now proves its own provenance.

### 1 · Provenance (first, because it was the first question)

- `docs/PREVIEW_PROVENANCE.md` documents it. `build-live.mjs` now records the commit, whether the
  tree was dirty, the build stamp, the token version and the **sha256 of `live.js`** into
  `out/build.json`, and the same short commit + stamp are printed in the page title, two meta tags
  and the on-screen build tag.
- The two stamps: `20261227000714` was the build of `1b025da` (the pass reported); `20261227001155`
  was a rebuild of the *same app bytes* after `10d6a5b`, which only changed the browser frame and
  added the tag. No screen differed. The screenshot was therefore current for its commit, and the
  report quoted a stamp that the code then changed — that is on the process, and the fix removes the
  hand-quoted stamp entirely.
- The preview must be opened with the cache-buster the live page itself carries: `/?v=<stamp>`.

### 2 · Event overview — rebuilt, not re-skinned

Photo band, overlapping panel, scrim and credit line are **deleted** (food photography is off this
screen again, per the owner's instruction; the smoke suite now asserts *zero* JPEGs on it).

New hierarchy, in reading order:
1. **The plate** — an edge-to-edge ink band that bleeds through the 16 dp gutter and meets the
   preview strip (square top edge, rounded bottom corners). Date, 80 guests at 44 px, venue, caterer,
   `Progress 3 of 4 done`, the journey rail, and the live status line.
2. **The instruction** — one sentence, set as type, no box.
3. **The sheet** — money and safety on one paper ground separated by hairlines: Estimate with the
   total at 34 px and a two-row ledger (Rates, Equipment), then the safety facts. No card-inside-card.
4. **The table** — the menu, on the canvas, deliberately the quietest block.

Depth is a luminance step (ink → paper → canvas), not a shadow, gradient or overlap. The previous
pass's overlap gesture is gone; the composition change is a full-bleed band against an inset sheet.

### 3 · Journey progress — three states, three carriers

`StageRibbon` was rebuilt: **shape** (filled dot / ringed dot / hollow ring, as typographic glyphs so
every renderer and every text-scale setting keeps them), **word** (`Done` / `Now` / `Next` under each
stage), and **label weight**. Colour is now the fourth signal, never the only one. The count
(`Progress 3 of 4 done`) sits above it.

### 4 · Planner — grouping implemented

- Three named acts (`PLAN_ACTS` in `event-builder.ts`): **The kitchen** (steps 1–2), **The event**
  (3–5), **Safety, cost and send** (6–8), each with a rule above it and `n of m done` beside it.
- A progress block above the first act: `6 of 8 steps done` + `Now on step 4 of 8` + an eight-cell
  meter (done / current / upcoming) — the count is the fact, the meter is the shape.
- Every `StepHeader` now carries a derived state: done (brand-subtle marker with a tick), current
  (solid brand marker + the words "You are here"), upcoming (hairline marker).
- State is **derived from the same draft the engine validates** (`planStepCompletion` →
  `planStepStates` → `planProgress`), so the progress shown can never disagree with what a send
  attempt complains about. Four new tests pin the grouping, the current/upcoming derivation, the
  acknowledgement rule and the allergen rule.
- `Send request to caterer` remains **enabled** at all times except during an actual send: pressing
  it runs the real validation, shows the error summary, inline errors and scrolls to the first
  invalid field (unchanged behaviour, re-read in this pass).

### 5 · Guest count and vendors

- `GuestCountControl` untouched: typeable exact count, ±1 nudge, ±10 secondary, clamped to the
  vendor's real bounds.
- Vendor rows now state what they are: `Sample menu: n dishes` and the line
  **"Synthetic demo record: sample menu, not a real kitchen"** beside each fixture. The emblem tiles
  remain illustrated marks with no people and no photography, and no row claims verification.

### 6 · Evidence

- `docs/ux-audit/after-v38/` — nine 320 px captures (welcome, overview, planner, planner-errors,
  caterer orders, switcher, equipment, supervisor, host events) plus 390 px overview and planner.
  `docs/ux-audit/after/` (Session 37) is, for this pass, the **before** set for the same screens.
- Gates run this pass: `tsc --noEmit` clean · mobile suite **468 pass / 0 fail** · live smoke
  **132/132** · `contrast.mjs` 51 pairs / 0 fails · renders as above.
- **Not run / not verified:** no native device, no TalkBack, no OS font-scaling, no tablet or
  desktop-width captures this pass; the raster harness mis-sizes raw `View` shapes (hence glyph
  markers) and draws tab icons as empty boxes; larger-text behaviour on device remains unverified;
  the Vercel project deploys `apps/admin`, which is *not* this preview.

### 7 · Status

Rejected-before, not approved-now. No merge to `93c`, no APK, no EAS, no V2-B, no production claim.
Awaiting owner approval of the live preview.

---

**Update (Session 37, 2026-12-14 — colour study + spatial hero; owner brief re-opened the visual
freeze; all gates green; nothing merged; awaiting approval of the live preview):**

- **The owner's three design-method prompts and twelve screenshots are NOT in this workspace.** I
  searched the whole checkout (`find` for png/jpg/pdf + grep for `Screenshot_2026`): the repo holds
  the brand assets, four dish photographs, two vendor tiles, the two earlier skill PDFs and the
  product brief — no new prompts, no new screenshots. Everything below therefore follows the
  written brief, the repo's own playbooks (`docs/skills/*`) and the assets that actually exist. The
  screenshots that earlier sessions recorded as missing are still the only gap in the evidence
  chain; I have not invented references to cover it.
- **Colour harmony study first** (`docs/COLOR_STUDY_S37.md`): three candidate harmonies measured on
  the same surfaces, with the reasoning and every WCAG ratio. Chosen: **"deep harbour"** — same
  single hue family, but the value range widened (paper `#FBFDFD` → canvas `#EDF2F4` → ink
  `#081014`) and the brand ramp given a usable bright end (`#5FE3C8` on ink, 12.16:1; `#0A6F5F` on
  light, 6.08:1). Photography is the second voice, not a second accent colour.
- **Tokens v7** (`apps/mobile/src/tokens.ts`): new `paper`, `ink`/`inkRaised`/`inkText`/`inkMuted`/
  `inkBorder`, `brandBright`/`brandBrightInk`, `focusRing`, `scrim`/`scrimSoft`, motion
  (120/180/240), radii to 22. Every screen inherits it from the one source of truth.
- **The spatial treatment, deliberately limited**: the host hero is a dish photograph (the dish the
  host actually ordered, from the repo's own `assets/menu`) above a solid ink panel that laps it by
  20 dp. No gradient, no translucent text over imagery — every word sits on opaque ink, so contrast
  is measured, not hoped (17.76:1 hero text, 8.51:1 caption). Opaque fallback: if
  `AccessibilityInfo.isReduceTransparencyEnabled()` says so, if the API cannot answer, or if the
  asset is missing, the same layout renders as a plain ink tile. The hero credits itself in words:
  "Illustrative dish photograph · synthetic demo menu".
- **Harness repairs needed to see it honestly** (recorded so they are not re-chased): the evidence
  shim had no `ImageBackground`, and the rasteriser returned `NaN` for percentage-sized images
  (`px()` keeps `100%` as a string). Both fixed: the shim hands the rasteriser a `data-backdrop-src`
  and the rasteriser paints it behind the node's children; percentage image sizes now resolve
  against the containing block.
- **Pins updated to the new truth, not the old one**: smoke now asserts **exactly one** credited hero
  photograph on Overview (was "no food photos", the Session-34 rule the brief supersedes), the new
  chrome/aqua values, and the paper-sheet pair. 132/132 checks pass.
- **Gates:** `tsc --noEmit` clean · mobile **458/458** · root 458/458 · core 403/403 ·
  `contrast.mjs` **51 pairs / 0 fails** · `signin-contrast.test.ts` (paper + signal pairs added) ·
  live-bundle smoke **132/132**.
- **Not done in this pass, and not claimed:** the planner's act-grouping (decision recorded below),
  the vendor identity pass beyond the existing synthetic tiles, tablet/desktop width checks,
  larger-text runs, and every on-device check. No APK, no EAS, no merge, no production claim.

**Planner decision (recorded, implementation next):** keep **one scrollable document with the eight
numbered sections**, and add a persistent "Step n of 8" progress affordance plus act grouping
(Plan / Safety & terms / Review & send) — a progressive, one-question-per-screen wizard would hide
the estimate and the safety checklist from each other, and the host's real task is to review one
document, jump back to the venue, then send. Numbering stays because the eight steps are a real
sequence.

**Update (Session 36, 2026-12-14 — "MORE LIFE": Session-35 is rejected as lifeless; research-led,
ink-tile system now leads the product; all gates green; no merge/APK/EAS/V2-B; awaiting approval):**

- **What the owner said:** not approved, "this looks lifeless, more life, more excitement without
  losing the plot", with Apple / Linear / Muji / Airbnb / Aesop / Stripe / Framer as the references
  to study and translate — not copy.
- **Research first, written down:** `docs/UX_BRAND_RESEARCH_S36.md` records what each of the seven
  products actually does and what CaterCube took or refused, with the sources read this session. The
  shared concept: **one surface rhythm (light → light → dark) instead of decoration; type as the
  illustration; one chromatic voice; whitespace as the material; density in behaviour
  (pressed/focused/disabled states + 120–180 ms motion), not in more widgets.**
- **The design change (`tokens.ts` v6 + screens):**
  - **Ink tiles.** `#0b1114` with one raised step, `#151d21`. Welcome opens on a full-bleed ink band
    (mark + 42 px Newsreader headline + diamond mark), the host Overview is an **ink hero**
    (date line, `80` guests at 44 px, venue, dark-tone stage rail, live status), and every
    caterer/crew/supervisor event card opens with a matching **ink stub** (guest figure, place,
    state). Elevation is a luminance step, never a shadow.
  - **Brand at two ends.** Petrol `#0f4150` on light; `brandBright #7fe0cf` on ink (12.2:1) for the
    current stage, completed rail and live dot; `brandBrightInk #0b4b45` for small labels on light
    (10.0:1). Status hues remain state-only, always with words.
  - **Type does the shouting.** New roles `displayXL` 42/44 (−1.0 tracking), `titleL` 28/33,
    `numericHero` 44/46 (−1.6), `bodyLarge` 18/27, `labelSmall` 12/16; all figures tabular.
  - **White space instead of boxes.** Overview nested cards replaced by one white sheet with
    hairline-separated sections sharing a single left edge; "Next step" is set as type, not a grey
    box; radii 8/12/16/22.
  - **Tactility.** `motion` tokens (120/180/240) now exist in the design system; pressed feedback
    (scale 0.98 + tone change) on primary, secondary, chip and CTA controls; reduced-motion gating
    unchanged; the stage rail lights only behind completed stages (connectors are positional, so
    progress reads as one line).
- **Two harness discoveries (recorded, do not re-chase):** (1) the raster engine positions siblings
  from a layout height that ignores a wrapper's padding when text wraps inside it — fix by putting
  background/radius on the outer box and all padding on an inner box (now the pattern in both ink
  tiles); (2) flex children with `height` but no basis measure 0 px wide there, so rail connectors
  carry `minWidth: 6` (they render continuously in the real bundle, where the smoke run reads the
  DOM).
- **Copy changed only where the structure did:** "Menu for this event" → "On the table" (smoke pin
  updated); the estimate total moved under its heading so a long figure can never clip.
- **Gates (all re-run on the final tree):** `npx tsc --noEmit` clean · mobile **458/458** · root
  **458/458** · third suite **105/105** · core **403/403** · contrast **44 pairs / 0 fails**
  (`signin-contrast.test.ts` **41/41**, now asserting every ink-tile pair) · live-bundle smoke
  **131/131**.
- **Evidence:** `docs/ux-audit/after/*-320.png` (8 screens, regenerated on this build),
  `docs/ux-audit/rejected-s34/` (previous candidate), `docs/UX_BRAND_RESEARCH_S36.md`,
  `docs/UX_REDESIGN_DIRECTION.md` (current section). Live preview: `.rendercheck/serve-live.mjs` on
  `0.0.0.0:8080` serving the rebuilt bundle.
- **Still unverified:** native fonts and text scaling, TalkBack/VoiceOver, gestures, safe-area insets,
  real-device performance; raster PNGs use DejaVu metrics, so they prove layout/overflow/colour but
  not typeface fidelity. No APK/EAS run, no merge, no production claim.

**Update (Session 35, 2026-12-14 — V1 VISUAL REDESIGN, pass 5 of 5: the Session-34 neutral
result is NOT approved either; a single cool-palette system with a new display face now
covers every V1 role; the three render defects from the pass-4 critique are fixed; all
gates green; NO merge/APK/EAS/V2-B; awaiting owner approval of the live preview):**

- **What changed in direction.** The owner's brief banned warm grounds, gradients, uppercase
  eyebrows, `·`/`•` meta-badge rows and the Fraunces display face — all four were still in the
  Session-34 build. The system is now **one cool palette** (`canvas #eef1f3`, `surface #fff`,
  `subtle #e6eaee`, `brandSubtle #e2ecef`, `border #d8dee4`, `borderStrong #6f7883`,
  `brand #0f4150`, `safeBg #e3efe7`, chrome `#0c0f12`) and **Newsreader 400/600 + IBM Plex
  Sans 400/600**, both bundled locally from OFL files in `apps/mobile/assets/fonts/`.
  `Fraunces` is no longer referenced anywhere in code; `fraunces`/`archivo`/`inter` remain in
  `apps/mobile/package.json` from earlier sessions and are **never** used.
- **Component rules that replaced the old chrome** (the part that makes it stop looking
  templated): status is a **dot + words line**, never a capsule with an icon; multi-stage
  progress is a **vertical rail** (18 dp circular markers, hairline connectors that turn brand
  only behind completed stages, the current stage brand-filled with a core, `— now` in the
  label), not a row of equal boxes; every fact is a **label-over-value row** (allergens,
  host-reported allergies/dietary, host notes, cost lines) instead of a sentence list; money
  rows give the label the leftover width (`flex: 1`) and **never** shrink a figure, so a long
  line item wraps under itself rather than pushing `₹` off the card; the guest control is a
  56 dp typeable field with ±1 next to it and ±10 beneath, clamped to the vendor's declared
  bounds; the app bar is two lines (name, role + `Switch`), so it stops wrapping at 320 dp.
- **Fixed this session (pass-4 critique → pass-5):** (1) the safety-brief heading now wraps
  inside its tinted block (`flexShrink: 1`, row aligned to `flex-start`) instead of overrunning
  the block edge; (2) the booking card's duplicate progress readout is gone — the caterer keeps
  the dot-and-words status line (no timeline), hosts/crew/supervisors read the rail's current
  row, so one card never shows the same state twice; (3) the estimate/menu money rows no longer
  clip (`quoteRowLabel flex: 1`, `quoteRowValue flexShrink: 0`, `priceRow` centred); (4) the
  welcome CTA keeps a guaranteed gap from the journey strip when the auto margin collapses;
  (5) vendor choice rows now carry a real hairline border and a brand border when selected, so
  selection is legible without relying on tint alone.
- **Gate results (all re-run after the last edit):** `npx tsc --noEmit` clean ·
  `apps/mobile npm test` **450/450** · root `npm test` **450/450** · `packages/core` **403/403**
  · `.rendercheck/contrast.mjs` **34 pairs / 0 fails** · `signin-contrast.test.ts` **33/33** ·
  `.rendercheck/smoke-live.mjs` **131/131** against the rebuilt live bundle.
- **Copy pins deliberately re-pointed at the new structure** (structure first, pins follow):
  `smoke-live` — `clickByText('Switch role')` → `clickByLabelPrefix('Switch role')` (the visible
  label is now `Switch`), hidden-venue pin → "the exact client venue stays hidden from the
  caterer", allergy pin → "Allergens on site" + "Reported by guests (host…"; `first-journey.test`
  — the Overview next-step pin now targets `{displayNextStep(model.nextStep)}` and the pure
  helper `displayNextStep()` (new, in `first-journey.ts`) has its own two unit tests. No product
  copy, safety wording, acknowledgement rule, bound, price or demo behaviour was changed.
- **Evidence:** `docs/ux-audit/after/*-320.png` (8 screens, 853 px wide at 320 dp),
  `docs/ux-audit/rejected-s34/*` (the previous candidate, kept for the chain of evidence),
  `docs/ux-audit/README.md` (how the set was verified and what it cannot prove). Live preview:
  `.rendercheck/out/live.html` + `live.js`, served by `.rendercheck/serve-live.mjs` on
  `0.0.0.0:8080`.
- **Honest limits:** the raster harness draws with DejaVu metrics (~2.665× at 320 dp) and does
  not expand box-model `padding` shorthand, so its PNGs are trustworthy for **layout, order,
  overflow and colour** and unreliable for **typeface fidelity** — Newsreader reads as a
  generic sans in the PNGs. Native fonts, TalkBack, text scaling, gestures, safe-area insets and
  real-device rendering remain **unverified**; no APK/EAS run, no merge, no production claim.
**Update (Session 34, 2026-12-14 — VISUAL RESET: neutral single-hue system replaces the
rejected green/ivory/turmeric preview; audit-first; all gates green; NO APK/EAS; PR #3
untouched; awaiting owner approval of the live preview):** the owner rejected the
Session-33 preview and reset the direction: modern Indian hospitality with operational
precision, semantic tokens first (neutral canvas/surfaces/text/borders, ONE primary
brand hue, status colours only on real statuses), decorative green/amber/beige removed,
imagery only where it earns space. **Delivered before code:** screen-by-screen audit
`docs/UX_SCREEN_AUDIT.md` (reference shows / borrow / don't copy / defect / fix for all
12 surfaces, from all 11 owner screenshots). **New system:** `tokens.ts` — canvas
`#f7f7f8`, surface `#fff`, sunken `#f0f0f2`, ink `#17181c`/`#565a63`, border `#e3e3e6`,
interactive `borderStrong #8b8f97` (3.24:1), brand `#14532d`/pressed `#0f3d24` (white
9.11/12.26), status safe `#155e33`/`#e9f4ec`, warn `#8a5200`/`#fdf3e1`, danger
`#9b2c1f`/`#fbeceb`, chrome `#101114` (approved logo identity); named type roles
(display/screenTitle/section Fraunces, body/supporting/control/numeric IBM Plex with
tabular figures); View-drawn icon family `src/icon.tsx` (check/chevron/plus/minus/
ring/dot/bang — no icon-font or SVG dep). **Screens:** welcome (accent rule removed,
serif display, neutral journey numerals); overview (food thumbs REMOVED, quote
collapsed to numeric line + notice, safety in a sunken block, equipment demoted under
quote, neutral status chip with tone from `statusToneFor`, tracker = check/dot/ring);
ribbon + vertical timeline + welcome strip share the check/dot/ring vocabulary with
aria state per stage; planner (dish rows = divided list + selection check + emblems,
**GuestCountControl**: tap-to-type exact count (numeric keypad) + ±1 primary + ±10
secondary clamped to vendor bounds — quote untouched, safety review in a careful
sunken frame with warn bang icon on critical); caterer Orders (brief-before-ack kept,
one primary per card); **My Kitchen rebuilt as a presentable profile** (synthetic demo
emblem + identity + check-marked verification + declared menu + demoted privacy box);
Caters browse rows get emblems; estimator uses the same guest control (bounds 30–250);
status pills tone-mapped (safe/danger/neutral via shared `statusToneFor`); crew/
supervisor now see the existing timeline too; pressed/disabled/error states on the
neutral system. **Imagery:** overview photos removed; dish-step photos kept (choice
context); 2 illustrated synthetic vendor emblems (`assets/vendor/*.png`, 256², 8–12
KB, no text/photos/proof; fixture "(Synthetic Fixture)" copy unchanged); cube logo
untouched. **Harness:** contrast.mjs neutral palette + ui-border kind (27/27),
smoke 126/126 (overview has 0 food imgs, dish step ≥4, ≥2 emblem pngs on caterers,
guest −1/+10 driven, computed-style checks: chrome header, Fraunces sections, brand
active tab, no amber fill), render hooks dispatch vendor emblems, signin-contrast
rewritten (26 pairs), 2 source-regex pins updated (next-step wrapper, timeline
condition `!== 'vendor'`). **Gates:** typecheck 0; tests **949/949**; smoke 126/126;
contrast 27/27; mode-check + 4 render scripts exit 0; `npm audit` 0; rasters at 320
(all 853 px — no overflow) + 360/390 exact; before/after set in `docs/ux-audit/` with
`README.md`. **Evidence honesty:** the image-display pipeline was wedged this session
(every workspace image read returned an owner reference screenshot instead — verified
across many attempts/fresh names); after-rasters were verified by pixel/region/DOM
probes, NOT eyeballed by the agent — the owner's live-preview review is the
authoritative visual pass (disclosed in `docs/ux-audit/README.md`). Device checklist
(TalkBack/zoom/gestures/font-scale on device) remains PENDING; no build authorized.
Preview rebuilt and serving (`catercube-live-preview-6b042b95`, 0.0.0.0:8080,
`/live.html` — live.js carries 4 dish jpgs + 2 emblems + icon as data URLs).

**Update (Session 33, 2026-12-23 — SUBSTANTIAL SINGLE-SYSTEM VISUAL REDESIGN SHIPPED for
owner review; all gates green; preview rebuilt; NO APK/EAS; PR #3 integration `4566971`
untouched; direction NOT yet owner-approved):** the owner rejected the Session-32
Editorial/Journal A/B toggle ("does not show a meaningful redesign") and required one
substantial system applied across every V1 host/caterer/crew/supervisor screen, plus a
food/event-visual-emphasis pass (explicitly superseding the earlier no-photography note).
**New system (presentation only — zero booking/authorization/safety/demo behavior change):**
single palette in `src/tokens.ts` — deep green `#17432e`, warm ivory `#f8f2e3` canvas /
`#fffdf7` surface, restrained turmeric `#8a5200` accent / `#e8a33d` fill (ink 7.08:1),
`brandSoft #e6eee7` role bars, pressed primary `#0f2f20` (onBrand 12.84:1), existing
safe/warn/danger semantics unchanged (green-tint statuses on light surfaces);
Fraunces (display/section/totals/numerals) + IBM Plex Sans (body) from bundled
`@expo-google-fonts` — DirectionToggle and treatment resolver REMOVED
(`review-shell.tsx` keeps persona/tab persistence); App header now green with serif
title + preserved cube icon, serif section titles, brand group labels/chevrons,
turmeric left-rule next-step hints, tab bar green active; welcome gets a turmeric
accent rule + serif headline/journey numerals; overview event card gets food-led menu
browsing (56px thumbnails via new `src/dish-images.ts` → 4 generated dish photos in
`apps/mobile/assets/menu/*.jpg`, honest generic food styling, no stock-model claims),
serif date/quote, ribbon current stage turmeric (non-colour cues kept: bold label +
filled marker + SR text); planner dish rows get 60px thumbnails; catering/crew/
supervisor screens inherit shell + section-title + pressed-state changes. **Harness:**
`build-live.mjs` jpg/png asset plugin (mime by extension) so the live bundle embeds the
dish photos as data URLs; render `__rnRequire` hooks dispatch dish jpg/icon/transparent;
`smoke-live.mjs` dropped 2 obsolete direction checks + gained a food-imagery check (≥4
`data:image/jpeg` imgs on overview); `contrast.mjs` palette + pressed + 3 new pairs;
**rasterize.mjs fixed** to honour explicit RN `height` on childless boxes (the welcome
accent rule measured 0 high before — harness-only bug, not app code). **QA/fix rounds:**
restyle round (all screens) → renderer/palette verification round; rasters at 320 px
(`.rendercheck/out/qa-*.png`, all 853px wide = no horizontal overflow vs prior audits;
390 px welcome/host re-checked) and personally inspected: welcome, overview+menu
thumbnails, planner dishes, host My Events (both stages), persona switcher, caterer
Orders, crew/supervisor Assigned Jobs — hierarchy, serif titles, green shell, turmeric
rules, food thumbs, intact safety briefs confirmed; equipment-return counters verified
PROGRAMMATICALLY only (image delivery pipeline was partially wedged — see below).
**Gates (all green after redesign):** typecheck **0**; tests **954/954** (single-palette
contrast suite rewritten: 31 pairs incl. pressed/disabled/defect-pin 1.24); live smoke
**115/115**; `.rendercheck/contrast.mjs` **28/28**; all render scripts exit 0; `npm audit
--audit-level=high` **0 vulnerabilities**. **Preview:** `catercube-live-preview-6b042b95`
(pid 3380, `0.0.0.0:8080`) serves the rebuilt bundle (`/live.html`, live.js contains the
4 dish jpegs + Fraunces); rebuild with `node .rendercheck/build-live.mjs`. **Evidence
honesty:** static rasters/jsdom/pixel probes only — no device, no TalkBack, no zoom/gesture
verification; `read_file` image delivery was wedged mid-session (returned the same photo
for every path) and recovered with lag/misordering — all quoted screen observations came
from delivered images after recovery, the one undelivered screen (equipment counters) is
flagged programmatic-only. **Open decision (blocks any rebuild/integration):** owner
approves this single direction + inspects the live preview; ledger
`docs/SKILL_LEDGER_V1_VISUAL_REDESIGN.md` + direction note `docs/UX_REDESIGN_DIRECTION.md`.

**Update (Session 32, 2026-12-23 — V1 VISUAL REDESIGN IMPLEMENTED for owner review; gates green;
NO APK/EAS; PR #3 integration `4566971` untouched; direction NOT yet owner-approved):**
superseding the freeze for this reviewable slice only, the "hospitality with operational
confidence" direction is now live in a clickable preview. **What shipped (presentation only —
zero booking/authorization/safety/demo behavior change):** dual-treatment token system
(`src/tokens.ts`: A Hospitality Editorial ivory+clay, B Modern Service Journal paper+service-blue,
shared status colours + radius/spacing/touch-target tokens, `?direction=`/sessionStorage resolver);
bundled licensed fonts (`src/font-loader.ts`: Fraunces+Inter for A, Archivo+IBM Plex Sans for B —
web grouped @font-face, native `expo-font` loadAsync); first-screen `JourneyStrip` (4 stages,
welcome) + event-card `StageRibbon` (derived `journeyStageIndex: 3` — stored bookings are
post-send, non-colour current-stage cue + full SR label); display/title typography roles on
headline/event title/builder title/header; `DirectionToggle` (Editorial/Journal chips on welcome +
workspace, web-session-only, clears first-run so the welcome greets in the new treatment, reloads —
`src/review-shell.tsx`); surface persistence (`cc-surface` persona+tab) so reload returns to the
same screen; **a11y fix:** RNW ≥0.18 stopped deriving `aria-checked`/`aria-selected` from
`accessibilityState` (proven empirically against 0.17.6/0.18.10/0.19.13/0.21.4) — source now emits
explicit `aria-checked`/`aria-selected`/`aria-busy` alongside the untouched RN `accessibilityState`
(native semantics unchanged; test pins byte-kept). **Harness:** `build-live.mjs` gained an
`expo-font` stub + `.ttf` asset loader; new `serve-live.mjs` binds `0.0.0.0:8080` (same-origin,
no external calls). **Gates:** full typecheck **0**; tests **955/955** (incl. new journey/ribbon
pins + treatment-B contrast pairs + accent pairs); live smoke **116/116** (jsdom through the real
bundle: welcome journey, direction toggle, stage ribbon, send/ack flow); all rendercheck scripts
exit 0 (renders, contrast **25/25**, mode-check); reviewed rasters at 320 px
(`.rendercheck/out/audit-v1-{welcome,overview,persona}-320.png` — welcome fits, ribbon fits).
**Evidence honesty:** rasters = structure/copy/colour at phone width (not device, not TalkBack);
live preview = esbuild+RNW bundle of the same sources (not Metro/native); native body-font pass
deferred until after owner approval; larger-text/gesture/safe-area/device checks remain PENDING
with the device checklist (no APK built or authorized). **Open decision (blocks any rebuild):**
owner picks Treatment A vs B and approves the visual direction in the live preview; ledger
`docs/SKILL_LEDGER_V1_VISUAL_REDESIGN.md`, direction note `docs/UX_REDESIGN_DIRECTION.md` §status.
**CI audit gate:** the push-triggered `npm audit --audit-level=high` gate started failing on
`plist <5.0.1` (GHSA-rwwr-mcmf-whxp) through expo → config-plugins → xcode → simple-plist, with
no non-breaking upstream fix (simple-plist still pins `plist ^3`; `npm audit fix --force` would
install expo@46). Fixed with a root `overrides: { "plist": "^5.0.1" }` — plist 5 is ESM-only but
loads fine through simple-plist on Node ≥22 (`require(esm)`), audit now **0 vulnerabilities**;
typecheck/tests/smoke/rendercheck re-verified green after the full lock re-resolve.

**Update (Session 31 round 20, 2026-12-14 — TWO PR #3 REVIEW BLOCKERS FIXED; gates green;
NO build; PR #3 kept OPEN for review):** (1) **Custom-only allergy** — submitting with only
user-reported entries no longer forces a known-allergen tick. Custom entries remain separate
from canonical allergens and are not automatically matched against the menu, but they **now
enter the safety evaluator**, which produces the required
`USER_REPORTED_ALLERGY_UNVERIFIED:client` acknowledgement (unverified, **NOT automatically
matched against the menu**, no allergen-free guarantee); a custom-only allergy can proceed
only through that explicit acknowledgement path. **Safety-evaluation behavior changed
(additive)** — this supersedes the round-19 "not safety-engine inputs" statement (D-031
decision 2 corrected; revision records the change). The brief keeps `allergens: []`;
`ALLERGY_DECLARED_WITHOUT_ALLERGEN` suppressed only when custom entries exist; notes-only /
unknown canonical labels / gate-off+custom still rejected; `NO_ALLERGEN_GUARANTEE` unchanged.
(2) **Allergen words in per-dish requests** — per-dish requests are checked for mentions of
known allergens (`analyzeFreeTextAllergens` over `specialRequests` texts); those mentions
produce a required warning/acknowledgement — undeclared mentions raise
`ALLERGEN_MENTIONED_IN_DISH_REQUEST` (attention, ack-required). The text still remains a
request — never a canonical allergen, approved menu option, or agreed modification (tests pin
verbatim text, untouched `selectedCustomizations`/pricing; declared mentions don't
double-warn). Both acknowledgements ride the existing
`safetyConflictAcknowledgement.acknowledgedFlagIds` (`code:discriminator` ids — no new booking
field): the caterer's brief shows the host-ack-on-file lines **before** the Acknowledge button;
the host sees both warnings in the safety review before Send. Vendor caption lines added in
App.tsx. **Harness fix:** `booking-create.test.ts` mutation tests now pass the pinned
`nowIso: NOW_ISO` (they used the real sandbox clock — observed `date -u` 2026-12-18, past the
fixture's 48h floor — product code untouched). **Records:** D-031 revision; PROGRESS round 20;
CHANGELOG; PR #3 body updated. **Gates:** typecheck 0; tests **939/0**; smoke **112/112**;
audit 0; renders regenerated + reviewed (eventbuilder-custom, firstjourney host/vendor cards);
20 PNGs in `.rendercheck/out/round2/`; CI **success** (CaterCube CI runs 50390188480 on
`2879b79`, 50390660226 + 50390651145 on `b9e3176`). **Next:** owner review of PR #3; device-only checks (8)
still untested; any further APK needs new explicit owner authorization; V2-B stays paused.

**Update (Session 31 round 19, 2026-12-14 — FOUR NEW V1 FINDINGS IMPLEMENTED on a follow-up PR
against current 93c; gates green; NO build; V2-B untouched):** branch `arena/4457c257-catercube`
fast-forwarded onto 93c `3fdf88e` (merged PR #2 + versionCode-3 build records preserved), then
the owner's findings 1–4 landed: per-dish **special requests** (distinct core field, length-only
validation, confirm-or-decline on the caterer card, stale-request cleanup on dish/caterer change);
**user-reported allergy/dietary entries** on the safety brief (never canonicalized, never
satisfy the structured-allergen rule, not safety-engine inputs, visible before acknowledgement
with the no-guarantee caption; visibility decided after reviewing `projectBookingForPrincipal`);
**checkmark-free selected state** (ivory fill + 2px strong border + weight step; roles/checked
state preserved; timeline ✓ kept); **reveal-on-send validation** (Send enabled except while
sending; error summary + inline errors + focus/scroll to first invalid field + clear-on-correct;
venue 6–240 hint beside the field; terms now fail in the core when unchecked — the submit used
to hardcode the terms version). Decisions **D-031**; ledger
`docs/SKILL_LEDGER_V1_FINDINGS_ROUND2.md`. **Gates:** typecheck 0; tests **934/0** (core 102,
admin 403, mobile 429); smoke **108/108**; audit 0; renders+contrast+mode-check green; 14
PNGs at 320+390 in `.rendercheck/out/round2/` (reviewed as images). **Next:** owner reviews the
follow-up PR; device-only checks (8) still untested; any further APK needs new explicit owner
authorization; V2-B stays paused. Prior-round outcomes re-verified as regressions (all green).

**Update (Session 31, 2026-12-14 — V1 USABILITY REMEDIATION IMPLEMENTED; gates green; NO build;
V1 owner acceptance still PENDING):** driven by the owner's Android report (11 screenshots,
treated as evidence not a complete bug list). **What changed:** Plan an event now sits on the host
Overview (and My Events' empty state) with the planner's Close control visible from step 1;
Caterers is browsing-only with an orientation hint; after a send the app lands on My Events with
the banner pointing at the first card + timeline, and tab history makes Back return to the origin
surface. Persona groups state their task; switching lands on the role's primary work area through
the new `getAppDestinationsForRole` (same list as the tab bar); the shared event survives every
switch; admin stays out. Equipment return is grouped per item with atomic Returned/Damaged
clusters (labels never split from their +/- at 320 px), pure-model bounds/disabled reasons/
value text/note gate, and the explicit **Record equipment return (demo)** action. Android Back is
a pure decision core (`src/android-back.ts`: welcome→dialog→switcher→planner→tab history→root
decline) wired Android-only in `App.tsx`, non-destructive (draft kept), with the switcher saving
`{principal, tabId}` for exact restore. First-time review extras: vendor accept gated behind the
allergy ack (was a dead always-error button), banners above the scroll area, My Kitchen shows the
declared catalog, Equipment tab shows per-event status + a jump to Assigned Jobs. Harness fixes:
shim maps RN a11y props to real ARIA (React 19 was dropping them — static a11y checks were
silently failing), rasterizer respects `min-width`/`flex-wrap` only, shim gained
`AccessibilityInfo`/`BackHandler`. **Evidence:** typecheck 0; **906/0 tests** (core 92 + admin
403 + mobile 411, +24 new); smoke **86/86**; all render scripts + contrast + mode-check green;
before/after PNGs at 320 px in `.rendercheck/out/{before,after}/` (before regenerated from a
pristine `c3928c3` worktree after a workspace cleanup lost the originals — stated plainly).
**Evidence kinds:** raster structure/copy/colour only — no emulator/device exists here, so
Android Back keypresses, TalkBack, text zoom and gestures are NOT claimed as passed; they remain
owner/device checks. **APK reconciliation (§5d):** installed APK = V1 `c240dde7…`/source
`d13be84`/sha256 `41b6e267…`; checkout is a strict superset (lacks V2-A + this remediation);
rebuild = versionCode 3, only after explicit owner authorization — **not requested**. Left-edge
widget judged OS-level (no absolute/zIndex/elevation in app source, guard-tested). **State:**
V2-B still paused; no EAS build; docs pushed for review; D-030 recorded; skill ledger
`docs/SKILL_LEDGER_V1_USABILITY_REMEDIATION.md`. Next: owner reviews renders + behavior notes →
authorizes (or rejects) the versionCode-3 rebuild → device pass (Back/TalkBack/larger text) →
then V1 acceptance.

**Owner device findings (recorded 2026-12-14 — OBSERVED ON THE INSTALLED V1 APK, build
`c240dde7…` / source `d13be84`):** event creation was hard to discover; the role/task flow was
unclear; the equipment return/damage controls were confusing and wrapped; Android hardware Back
exited unexpectedly from in-app screens. **Offline use of the demo journey is owner-reported,
not independently verified** (no device/emulator in this sandbox). **The fixes in `47ea69c` are
NOT in the installed APK and are NOT yet verified on-device** — static renders and logic tests
do not verify physical-device Back, TalkBack, text scaling, gestures, or a rebuilt APK.

**Updated:** 2026-12-12 (UTC — Implementation Session 28 (+ follow-ups) — **THE PILOT APK EXISTS: EAS build `26b6ecf7-b944-4de6-83bb-4f1baa28cc45` FINISHED** (version 0.1.0, versionCode 1, source SHA `24003f9…`, APK sha256 `a28de650…897a57840e`); the CI path (push-triggered, reviewer-gated `eas-pilot` environment) worked end-to-end after fixing the real root cause — `@catercube/core` was never compiled on the EAS builder (npm install does not build workspaces) → fixed by `prepare: "tsc"` (`042cbf9`); distribution gate: build ✅ Gitleaks ✅ checksum ✅ — **physical-device smoke test PENDING before any distribution**; APK + download URL never uploaded/printed (public repo); pilot profile built & verified (`D-025`). Route history: dispatch workflow 404-verified not dispatchable without main → parked; owner then AUTHORIZED a push-triggered, branch-restricted Actions path on this branch (no terminal available): preflight (exact-key-set integrity checks) + **real Gitleaks v8.21.2 (checksum-verified, --redact) PASSED** (run `48675577736`: one finding = the documented planted fake-JWT control in pilot-release-profile.test.ts:153, emitted as a warning, no undocumented findings; native allowlists proven not to apply in 8.21.2 — classification moved into the workflow), and the owner-gated `eas-pilot-build` job waits on the repository VARIABLE `EAS_PILOT_ENABLED=true` **and** the reviewer-gated environment `eas-pilot` (owner browser: create env + required reviewer, add `EXPO_TOKEN` as an environment secret, approve the gate). Build job: `eas init` on the runner (never committed), `eas build --profile pilot-android --non-interactive --wait --json` (stops on any charge/upgrade prompt), record fetched by EXPLICIT build ID (never latest), APK + its URL never uploaded/printed (repo is public) — APK stays in Expo's authenticated build area; Vercel previews auto-create per push (preview-target verified, SSO-protected, main untouched); distribution gate: build + checksum + device smoke still pending; includes the S27 handoff catch-up missed at S27 commit time)

**Update (S29 round 4, 2026-12-12):** the owner device-tested APK `26b6ecf7…` and rejected the
product impression ("sandbox identity chooser, not an early CaterCube product"). Round 4 is
IMPLEMENTED on this branch: the demo session starts as the event host on an event-first workspace
(new `first-journey.ts` + `first-journey-screens.tsx`; Overview tab first; one-time first-run
explanation + quiet persistent "Preview · Demo data" chip; identity chooser demoted to a secondary
"Explore the pilot as" switcher; fixture IDs removed from all product content; Android status-bar
header inset + tab-bar edge padding fixes). Verified: typecheck 0, **830 tests green (90+403+337,
19 new)**, render evidence `.rendercheck/out/firstjourney-{launch,persona-switcher,overview-tab}.html`,
contrast 25/25. `android.versionCode` = 2. **NO cloud build was run — the standing quota gate
requires the owner to SEE the renders and approve visually first; then at most ONE EAS build via
the existing reviewer-gated Actions flow; failure → report + diagnose, no retry without asking.**
The 2026-12-12 screenshot upload was inspected and is a stale Actions-page capture, not the app.
**Current branch:** `arena/93c462e8-catercube` (stay on the active branch named in Arena's system message; commit & push intended changes to `origin <active-branch>` at the end of every session per `AGENTS.md` and `D-010`; do not open/merge a PR unless requested).
**State:** Monorepo foundation + server-authenticated sandbox vertical slice. Session 3 made the primary client journey reachable end-to-end (client request → vendor → operations → field → supervisor → `CLOSED`, full audit trail). Session 4 added vendor-response tracking with an admin-only escalation queue, and made sandbox sign-in fail closed in production-looking deployments. **Session 5 polished the mobile sandbox identity chooser and fixed a session-hygiene defect.** **Session 6 added the first payment slice: a sandbox-only payment engine (deposit + refund state machine, server-side order/amount/currency binding, idempotent intent creation, duplicate/stale/out-of-order event handling) behind a provider port whose only implementation is a synthetic in-process double, exposed at `GET/POST /api/v1/bookings/[id]/payments`.** **No provider was selected, no credentials exist, no network call is made, and no money can move.** **Session 6b recorded the owner/board product direction as `D-020`** (nationwide India intent, English first, public access; Swiggy as UX inspiration only; intended caterer↔customer contract with one CaterCube checkout; ≥48-hour advance booking; refund if CaterCube fails to deliver a confirmed booking; auditable charge breakdown) and enforced the 48-hour floor in code. **Legal/tax/operational validation, refund amount/timing/exceptions, and coverage/capacity remain unresolved.** **Session 6c amended the payment flow (`D-021`): checkout now precedes capacity review, a paid order is `PENDING REVIEW` and never confirmed, and a customer is refunded if capacity is unavailable or CaterCube cannot fulfil. The sandbox was reviewed against that flow and updated, which surfaced and fixed a real defect where the refund was unreachable while an order was still pending review.** **Session 7 completed the `D-012` production-auth provider assessment (provisional recommendation: Supabase Auth + a DLT-registered Indian SMS provider; runner-up Firebase). `D-012` stays OPEN — nothing selected, activated or deployed; no Production auth change.** **Session 14 connected the mobile session to the server: `GET /api/v1/auth/me` verifies the bearer access token and resolves the subject through a server-side, explicitly non-production fixture directory; the app sends only the access token and keeps unknown/unmapped/suspended users on the pending-role screen. A pre-existing defect that made bearer authentication permanently impossible (`describeProvider` ignoring env-derived config) was found and fixed. Booking routes remain cookie-only.****Session 15 gave verified phones read access to their bookings: `GET /api/v1/bookings` authenticates through the shared resolver — bearer access token or the unchanged sandbox cookie, same `Principal`, same scoped projections — with the rule that a supplied bearer is authoritative and the cookie is never consulted (invalid/expired/revoked → 401, unmapped/suspended → 403 `UNASSIGNED`, verification-incapable deployment → 503). Write and payment routes remain cookie-only.****Session 16 put that data on the phone: when `/me` assigns a principal, `App.tsx` fetches the bookings through the shell and renders a small read-only list — honest loading/empty/unassigned/error states, the server's list exactly (no synthesis, no widening), fixture data labelled synthetic, only the access token ever sent.****Session 17 opened the write route: `POST /api/v1/bookings/[id]/actions` authenticates through the same bearer-authoritative seam with `authorizeAction()`, the transitions, the invariants and the audit records untouched — the audit actor is always the server-resolved principal and client-supplied identity claims are dropped.****Session 18 completed the booking routes: `POST /api/v1/bookings` (`create` + `preview_safety`) authenticates through the same seam — `clientId` comes only from the resolved principal, pricing/terms/48-hour floor/verification/acknowledgement/idempotency/audit are untouched, and preview persists nothing.****Session 19 migrated the payments READ: `GET /api/v1/bookings/[id]/payments` authenticates through the same seam — object scope stays in the untouched `booking:read` projection (404 masking preserved), denials expose no payment data, and the payment POST stays cookie-only.****Session 20 investigated `/api/v1/escalations` and kept it FAIL-CLOSED: admin-only cross-tenant aggregation with no legitimate bearer admin mapping — bearer *recognition* was added (failed bearers can never fall back to an admin cookie) but **no bearer access was granted**; authenticated bearer callers are denied by the untouched store admin gate.****Session 21 delivered the mobile write interaction: one guided affordance on the bookings screen sends an existing server command to the Session-17 route with the access token only, refreshes after every outcome, and speaks only in terms of the refreshed server status.****Session 22 migrated the payment POST after verifying simulation-only (synthetic provider only, the core refuses non-sandbox providers, zero network primitives) and fixed a pre-existing denial-ordering defect in `apply_event` (403 after mutation → project-before-mutate).****Session 23 investigated `/api/v1/vendors/[id]/verify` and kept it FAIL-CLOSED: a privileged vendor-verification write that is admin-only with no legitimate bearer admin mapping — bearer *recognition* was added (failed bearers can never fall back to an admin cookie) but **no bearer access was granted**; authenticated bearer callers are denied by the untouched store admin gate, and vendor state is byte-unchanged on every denial.****Session 24 investigated `/api/v1/sandbox/reset` and kept it FAIL-CLOSED (third application of the pattern): a destructive privileged operation verified sandbox-only (in-process fixture swap, no network/fs/env reach, no shared store exists); the route-owned admin gate moved verbatim into the core, and every denial leaves the full resettable state byte-unchanged, proven against deliberately drifted state.****Session 25 ran a mock-only end-to-end auth-contract audit (classification: security/readiness) across the mobile sign-in/session flow and every API route — zero confirmed authorization defects; two hygiene observations recorded; no implementation change beyond a new audit test; no real provider, OTP, secret, live charge or Production path activated; no deployment.****Session 26 verified the Supabase Auth + MSG91 integration path and India DLT requirements against current vendor docs BEFORE any credentials exist (owner-delegated MSG91 as the working Preview SMS choice, Gupshup deferred — `D-022`), pinned the secret store (MSG91 authkey + hook secret live only in the Supabase hook environment), and recorded the staff/admin working default (`D-023`: least privilege, no admin bearer identities mapped, admin roles owner-designated and server-assigned, ordinary staff never cross-tenant admin). No code change; no custom OTP logic; no real OTP send; no deployment; `D-012` OPEN.****Session 27 migrated the mobile sign-in flow to Supabase email OTP (`D-024`, owner decision): Supabase Auth remains the sole OTP generator/verifier, SecureStore/server-side mapping/fail-closed unmapped users/demo separation all preserved, mock-only tests cover request/verify/resend/errors/restore/unmapped, and the Preview email-delivery limits are verified with exact owner setup steps (built-in sender = team-only 2/h; custom SMTP + `{{ .Token }}` template for real recipients). No custom OTP logic; no real email; no deployment; `D-012` OPEN. — *Records note: this file missed its S27 update at S27 commit time (caught and fixed in S28); all other records carried S27 correctly.* **Session 28 built the private Android pilot release profile (`D-025`): dedicated `pilot-android` EAS internal-distribution profile (installable APK, demo-only flags, zero secrets) + explicit fail-closed `production` profile, 16 profile/behaviour tests proving the demo flow is local-only, gates green (811 tests), gitleaks unavailable (stated plainly) with a compensating redacted scan, **the APK production pending the owner's EAS run** (runbook in `docs/PILOT_RELEASE_PLAN.md` §5), physical-device verification pending.** India provider/fee/settlement/tax options were researched and recorded for the owner to decide (`docs/PAYMENT_PROVIDER_RESEARCH.md`, `D-019`); `D-005`/`D-006`/`D-007` remain **open**. All work remains synthetic sandbox data: no real users, no approved commercial terms.

**⚠ The owner's reference screenshot was NOT present in this workspace.** The right-edge floating
controls were judged to be Android/Chrome system overlays from source inspection (the app has no
`position:'absolute'`, `zIndex` or `elevation` anywhere). If they are actually app-owned, re-share the
screenshot. (2026-12-12: the uploaded `Screenshot_20261212-014737.jpg` was inspected and is a stale
GitHub-Actions page capture — still no app image; the round-4 fixes removed the app-side edge
contributors anyway. If the defect persists on the rebuild, a real device screenshot is needed.)

## Read first (mandatory)
1. `AGENTS.md`
2. `docs/PROJECT_BRAIN.md`, `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md`, `docs/SECURITY/THREAT_MODEL.md`, `docs/TESTING_AND_RELEASE.md`, and this handoff.
3. `docs/skills/README.md` plus `product-and-session-workflow.md`, `security-and-privacy.md`, and relevant UI skills before editing code.

## Exact workspace map & verified commands
- `packages/core` (`@catercube/core`): `src/types.ts`, `src/authz.ts` (deny-by-default authz + least-privilege projection; now projects `requestedAt` + `vendorResponseSla`), `src/booking.ts` (lifecycle/safety/equipment state machine), `src/safety.ts` (dietary-safety rule engine), `src/booking-request.ts` (`createBookingRequest`, `BOOKING_TERMS_VERSION`, now stamps `requestedAt`), **`src/sla.ts` (NEW: vendor-response SLA engine + escalation queue builder, clock-injected and pure)**, `src/pricing.ts`, `src/fixtures.ts`, **`src/payments.ts` (NEW: `SandboxPaymentProvider` port, `createSyntheticSandboxProvider`, `createDepositIntent`, `createRefundIntent`, `applySandboxPaymentEvent`, `authorizePaymentAction`, `PAYMENT_SIMULATION_NOTICE`)**, tests in `src/core.test.ts` + `src/booking-request.test.ts` + `src/sla.test.ts` + **`src/payments.test.ts` (NEW, 32)** — **77 total**.
- `apps/admin` (`@catercube/admin`): Next.js 16.5.0 console. Pages `src/app/page.tsx`, `src/components/NewBookingRequest.tsx` (5-step client request form), **`src/components/EscalationQueue.tsx` (NEW: admin escalation panel with loading/empty/error/retry)**, `src/app/globals.css` (SLA + escalation styles, status never colour-only). Server: `src/lib/session.ts`, **`src/lib/auth-strategy.ts` (NEW: D-012 boundary + `sandboxAuthRefusalReason`)**, `src/lib/store.ts`, API routes `/api/v1/session`, `/api/v1/bookings` (**S15 GET / S18 POST — bearer-or-cookie on both paths**), `/api/v1/bookings/[id]/payments` (**S19 GET + S22 POST — bearer-or-cookie on both**), `/api/v1/vendors/[id]/verify` (**S23: bearer-recognized, access-denied — fail-closed**), `/api/v1/sandbox/reset` (**S24: bearer-recognized, access-denied — fail-closed**), `/api/v1/escalations` (**S20: bearer-recognized, access-denied — fail-closed**), `/api/v1/bookings/[id]/actions` (**S17: bearer-or-cookie; action logic untouched**), `/api/v1/vendors/[id]/verify`, `/api/v1/sandbox/reset` (admin-only), `/api/v1/escalations` (admin-only), `/api/v1/bookings/[id]/payments`, `/api/v1/auth/otp` (provider-OTP, D-012-gated), **`/api/v1/auth/me` (NEW, Session 14: bearer-only "who am I?", server-resolved Principal from a gated non-production fixture directory)**. Libs: `src/lib/identity-provider.ts` (bearer verifier + ES256 JWKS config; `describeProvider` now derives config from env — see Session 14), **`src/lib/principal-directory.ts` (NEW, Session 14: fixture subject→Principal mapping, deployment gate, `/me` outcome logic — pure and unit-testable)**, **`src/lib/request-access.ts` (S15: the pure bearer-or-cookie decision core — bearer-authoritative, never falls through)**, `src/lib/request-principal.ts` (Next wrapper — wired into `GET /api/v1/bookings` and the actions POST), **`src/lib/booking-actions.ts` (S17: the pure write-decision core — refusals via the shared table, execution via the untouched `executeBookingCommand()`)**, **`src/lib/booking-commands.ts` (S17: `VALID_STATUSES` + `parseCommandPayload` moved verbatim from the route for testability)**, **`src/lib/booking-create.ts` (S18: the pure create/preview decision core — `clientId` from the resolved principal, `fieldErrors` contract preserved)**, **`src/lib/booking-create-commands.ts` (S18: `parseCreateBody` + bounds moved verbatim from the route)**, **`src/lib/payments-read.ts` (S19: the pure payments-read decision core — refusals via the shared table, the read via the untouched `listPaymentIntentsForPrincipal()`)**, **`src/lib/payments-commands.ts` (S22: `parsePaymentEvent` + `parseCommandPayload` + `EVENT_TYPES` moved verbatim from the route)**, **`src/lib/payments-write.ts` (S22: the pure payment-write decision core — refusals via the shared table, the write via the untouched `executePaymentCommand()`)**, **`src/lib/vendor-verify.ts` (S23: the pure vendor-verify decision core — refusals via the shared table, the verbatim status allowlist, the write via the untouched `updateVendorVerificationByAdmin()`)**, **`src/lib/sandbox-reset.ts` (S24: the pure sandbox-reset decision core — refusals via the shared table, the verbatim route-owned admin gate, the single unchanged `resetSandboxState()` call)**, **`src/lib/escalations-read.ts` (S20: the pure escalations-read decision core — refusals via the shared table, the read + admin gate via the untouched `listEscalationsForPrincipal()`)**. Tests: `src/lib/admin-security.test.ts` (16) + `src/lib/ui/static-guards.test.ts` (11) + `src/lib/payments-store.test.ts` (13) + `src/lib/identity-provider.test.ts` (57) + **`src/lib/principal-directory.test.ts` (NEW, 54)** + **`src/lib/request-access.test.ts` (S15: 31)** + **`src/lib/booking-actions.test.ts` (S17: 30)** + **`src/lib/booking-create.test.ts` (S18: 28)** + **`src/lib/payments-read.test.ts` (S19: 28)** + **`src/lib/payments-write.test.ts` (S22: 32)** + **`src/lib/vendor-verify.test.ts` (S23: 21)** + **`src/lib/sandbox-reset.test.ts` (S24: 20 — cookie compatibility, the destructive effect pinned (admin reset restores pristine after drift), failed bearer + valid admin cookie with drifted state byte-unchanged, every mapped bearer subject 403-denied with no reset, forged role claims ignored, fallback + elevation mutations, sandbox-only reach guards)** + **`src/email-signin-flow.test.ts` (S27, mobile: 16 — the mock-only end-to-end email OTP suite)** + **`src/pilot-release-profile.test.ts` (S28, mobile: 16 — the pilot release contract: profile isolation, fail-closed production, no provider/demo fallback with the SDK factory never invoked, demo-mode local-only guards)** + + **`src/lib/auth-contract-audit.test.ts` (S25: 23 — the machine-readable route inventory: fs-enumerated route set must equal the classified inventory; per-route credential wiring guards with positive controls; the consolidated bearer-authority matrix for every bearer class; the production-refusal matrix calling the real directory/secret/provider gates; payments sandbox-only and repo-hygiene guards)** + **`src/lib/escalations-read.test.ts` (S20: 20 — cookie compatibility, failed bearer + valid admin cookie with state untouched, every bearer subject 403-denied by the store gate, forged role claims ignored, fallback + elevation mutations, read-only guards)** — **419 total (the suite's verified count)**.
- `apps/mobile` (`@catercube/mobile`): Expo app. Sign-in flow (S13) wired to the Supabase adapter (S12) and SecureStore manager (S11). **`src/api-client.ts`: the authenticated API client — sends ONLY the access token, never the refresh token (source-guarded); closed outcome sets for `/api/v1/auth/me` (S14) and `GET /api/v1/bookings` (S16, `fetchBookings`/`interpretBookings`).** `session-shell.ts` exposes `resolvePrincipal()` + `fetchBookings()` + `submitBookingAction()` (all read the stored session themselves); `App.tsx` resolves on every entry into `signed_in` and, once assigned, renders `AssignedBookings` (loading/populated/empty/unassigned/session-ended/error-retry, fixture data labelled synthetic) — **S21: plus ONE guided write affordance** derived by `booking-action-flow.ts` from the server-resolved role and server-projected list, submitted through `submitBookingAction` (closed three-command payload union, access token only, closed outcome set with a distinct `ambiguous` kind), single-flight with refresh-after-every-outcome and no auto-retry. `SignedInPendingRole` covers every unassigned outcome. Demo identities remain sandbox-gated; there is **no provider→demo fallback**. Render evidence: `.rendercheck/render-bookings.mjs` (6 states, DOM accessibility assertions). Tests include **`src/api-client.test.ts` (49)**.
- Run all verification gates from repo root:
  - `npm audit --audit-level=high` (currently `found 0 vulnerabilities`)
  - `npm run typecheck` (currently 0 errors)
  - `npm test` (currently **811 passing: 90 core + 403 admin + 318 mobile**)
  - `npm run build`
  - Preview server: `CATERCUBE_SESSION_SECRET='local-preview-sandbox-secret-32bytes-minimum!!' CATERCUBE_ALLOW_SANDBOX_AUTH=true npm run start -w @catercube/admin` (binds `0.0.0.0:3000`). **`CATERCUBE_ALLOW_SANDBOX_AUTH=true` is required for `next start`** — without it (and without `VERCEL_ENV=preview`) sandbox sign-in returns `403 SANDBOX_AUTH_DISABLED`. That refusal is the intended D-012 behaviour, not a bug.
  - Sign in as a client over HTTP: `curl -c /tmp/cj -X POST localhost:3000/api/v1/session -H 'Content-Type: application/json' -d '{"principalId":"demo_client_1"}'`
  - Exercise `/api/v1/auth/me` locally (Session 14 recipe): build a real ES256 keypair + JWKS, mint a token for a fixture subject (`sb-user-client-1`), then start the server with `CATERCUBE_IDENTITY_PROVIDER=supabase CATERCUBE_SUPABASE_JWT_ISSUER=<issuer> CATERCUBE_SUPABASE_JWKS=<jwks> CATERCUBE_ALLOW_FIXTURE_DIRECTORY=true CATERCUBE_ALLOW_SANDBOX_AUTH=true` and `curl -H "Authorization: Bearer <token>" localhost:3000/api/v1/auth/me`. `CATERCUBE_ALLOW_FIXTURE_DIRECTORY=true` is required (else 503 `DIRECTORY_NOT_CONFIGURED`) and is refused on declared-production deployments. **Never set it on Production.**

## Decisions only the owner can make (blocking, in priority order)

**Session-level (immediate):** pick **Treatment A vs B** in the live preview and approve (or
reject) the V1 visual direction — no rebuild/build proceeds before that.

| # | Decision | Why it blocks | Cost / lead time |
| --- | --- | --- | --- |
| 1 | **Complete provider prerequisites** (`D-012`) — owner **already approved the path**; what is outstanding is the **account, DLT header/template, and legal/terms**, done directly with the providers | No real OTP can be sent or tested until these exist; the integration stays mock-only | Supabase Pro $25/mo; DLT ≈₹5,900; ≈₹0.20–0.30/OTP |
| 2 | **DLT registration owner** — Principal Entity, header, content templates | Domestic OTP SMS cannot be sent credibly without it; needs PAN + GST + authorised signatory | ~₹5,900; **days-to-weeks** |
| 3 | **Review SLA** (hours) for paid orders | No automatic review-timeout refund is implemented *by design* until this exists | — |
| 4 | **CA/legal sign-off** on collecting payment before capacity is confirmed (D-021) | Product intent is recorded, **not** legally reviewed | — |
| 5 | Authorize-vs-capture, refund amount/timing/exceptions, provider (`D-007`) | Payment flow cannot go live | — |
| 6 | Capacity/coverage model (`D-005`/`D-006`) | Cannot promise fulfilment nationwide | — |

**Sequencing note:** #2 has the longest lead time and can start **in parallel** with #1 — but only the
owner/business can do it (registration requires company documents). Starting it late will delay launch
after the provider is approved.

**Protect previews while waiting:** sandbox sign-in is permitted on Vercel **previews**
(`VERCEL_ENV === 'preview'`) because they are non-production, but previews are **publicly reachable**.
Until production auth lands, enable Vercel Deployment Protection on preview URLs so the fixture identity
chooser is not internet-open. This is a recorded gap, not a defect.

## Sessions 27 + 28 — email OTP migration, then the private Android pilot profile

**S27 (`D-024`):** mobile sign-in migrated to Supabase email OTP — `signin-flow.ts` email helpers
(the same normalised address reaches BOTH send and verify), adapter `signInWithOtp({ email })` /
`verifyOtp({ email, token, type: 'email' })`, `EmailEntry` screen, `email-signin-flow.test.ts` (16),
render evidence re-rendered. MSG91/SMS superseded; findings kept for a revert.

**S28 (`D-025`):** the private Android pilot profile —
- **`apps/mobile/eas.json` (NEW):** `pilot-android` = `distribution: internal` +
  `android.buildType: apk` (installable signed APK, never a store artifact) + `autoIncrement:
  false` (boolean — eas-cli 28.2.0 schema; the `"versionCode"` string was rejected in run
  `48688288641`; versionCode is bumped manually in `app.json` per build) + env `EXPO_PUBLIC_DEPLOYMENT=preview`, `EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED=true`,
  `EXPO_PUBLIC_SUPABASE_AUTH_ENABLED=false` — **no Supabase URL/key or secret-shaped value**;
  `production` = store bundle + production label + no demo flag (fail-closed default pinned).
- **`app.json`:** `android.versionCode: 1` (package `com.catercube.pilot`). No other default changed.
- **`src/pilot-release-profile.test.ts` (NEW, 16, registered):** profile isolation; fail-closed
  production behaviour; **no provider/demo fallback** (pilot env → `demo_only` with provider `null`
  and **shell `null`** — `resolvePrincipal`/`fetchBookings`/`submitBookingAction` do not exist; the
  SDK client factory is a recording stub with invocation count asserted zero even with leaked
  URL/key); **demo-mode local-only source guards** with positive controls. Secret checks report
  locations only, never values.
- **Docs:** `docs/PILOT_RELEASE_PLAN.md` (NEW — it did not exist; classification, profile spec,
  network-verification proof, verification ledger, owner EAS runbook §5, install/update
  instructions, honest pending list), `docs/PILOT_TESTER_GUIDE.md` (NEW),
  `docs/PILOT_FEEDBACK_FORM.md` (NEW). The five new skill PDFs were absent from
  `docs/product/originals/` — the task's stated fallback controls were applied verbatim.
- **Network verification ("stop and report" check — passed):** the demo flow uses only synthetic
  local state with **zero network calls** (bookings from fixtures, local mutations, local quote, no
  shell, factory never invoked). **ZAP/k6 not applicable** (no server in the artifact). **Sentry not
  added; Grafana not provisioned.**
- **Gitleaks: NOT run — unavailable (stated plainly):** binary host outside the allowed network set,
  no Go toolchain, npm namesake not the real tool (not installed). **Compensating redacted manual
  scan** over 148 tracked/untracked files: 5 candidates, all disproven as documented test/dev
  constants (values never printed). Owner should run real `gitleaks detect --redact` before
  distribution.
- **Gates:** audit 0 · typecheck 0 · **811 passing (90 + 403 + 318)** · build OK · render checks
  14+6 states · contrast passes · mode-check pins "production build + stale demo flag →
  `not_configured`".
- **Pending (honest):** the **APK itself awaits the owner's EAS build** — runbook: `eas-cli` →
  `eas login` (owner credentials, owner machine) → `eas init` → `eas build -p android --profile
  pilot-android` → approve **"Generate a new Android Keystore?"** with Yes (Expo-managed) →
  download, `sha256sum`, record version/versionCode/source SHA in PILOT_RELEASE_PLAN §5 →
  distribute to the ~10 testers. **Physical-device verification pending** (no device in this
  sandbox; never claimed). Why the agent cannot build: no JDK/Android SDK;
  `dl.google.com`/`services.gradle.org` are unreachable from the sandbox.

## Session 26 — SMS provider choice verified; staff/admin policy default recorded (no code change)

**Owner delegation:** MSG91 is the working initial Preview SMS provider; Gupshup deferred. Supabase
remains responsible for OTP generation and verification; MSG91 is delivery only. No custom OTP/token
logic. No provider secrets in mobile code, Git, or chat. No real OTP send or Production change.

### Verification results (current docs re-read BEFORE any account/credential exists)

- **Supabase path (unchanged and confirmed current):** phone-login native SMS providers are still
  Twilio/MessageBird/Vonage/TextLocal only; **MSG91 requires the Send SMS Hook** (Supabase's own
  material names MSG91 as the India example). Auth Hooks docs (Nov 20, 2026): Standard Webhooks
  signature with a `v1,whsec_…` secret; HTTP hook budget **5 s total, including up to 3 retries
  (2 s backoff) on 429/503**; 20 KB payload; the hook fires only with phone auth enabled **and**
  SMS autoconfirm OFF (a real deployment trap: autoconfirm-on means the hook never runs). The hook
  payload carries the OTP **Supabase generated** — we never mint one.
- **India DLT (MSG91 help, current June 2026):** Principal Entity ₹5,000 + GST per operator portal;
  6-alphabet header (company-name correlation may be challenged with proof); content template with
  `{#var#}` variables (1–2 max, never the last token, **brand name mandatory in the body**,
  ~2–4 business days); `PE_ID` + `DLT_TE_ID` + sender on every API call.
- **Deltas vs the 2026-12-04 assessment (both recorded in the setup sheet):** (1) the
  Transactional-vs-Service-Implicit conflict is **resolved — OTPs are Service Implicit** (MSG91's own
  FAQ; Transactional is banks-only); (2) **PE–TM chain binding is mandatory for OTP** (TRAI since
  Dec 2024) — the owner must add MSG91's Telemarketer (Walkover Web Solutions,
  TM ID `1302157225275643280`) and bind it, or delivery blocks.
- **Secret store (identified from the actual integration, not assumed):** the MSG91 **authkey** and
  `SEND_SMS_HOOK_SECRET` live **only in the Supabase Send SMS hook's environment** (Supabase Edge
  Function secrets, owner-configured via dashboard/`supabase secrets set`). The admin server reads no
  MSG91 credential (grep-verified — `identity-provider.ts` defines a deliberately-unimplemented
  `Msg91SmsSender` that refuses; no `MSG91_AUTH`/`AUTH_KEY` read anywhere). The mobile bundle receives
  only the **publishable (anon) key**, public by design (`supabase-client-factory.ts` documents that
  it never receives a secret). `service_role`/JWT-secret/DB password are read by nothing in the repo.
- **No custom OTP/token logic (verified):** `SupabaseOtpClient` only calls `/auth/v1/otp` +
  `/auth/v1/verify` and deliberately does not generate/store/compare codes; the Session-9 self-issued
  OTP code stays deleted; the only wired sender in tests is the mock.

### Staff/admin policy working default (`D-023`, recorded, already the implemented behaviour)

Least privilege; **no admin bearer identities mapped now** (the fixture directory maps no admin
subject — pinned by tests); **admin roles individually owner-designated and server-assigned** through
a future production-gated directory; **ordinary staff roles never gain cross-tenant admin access**
(supervisor/field-worker are assignment-scoped in `authorizeAction()`, verified in code; no staff role
passes any admin gate). No code change — this is the standing pattern the S20/S23/S24 slices and the
S25 audit enforce.

### What this session changed / did not change

Changed: `docs/DECISIONS.md` (+`D-022`, +`D-023`), `docs/PROVIDER_SETUP_SHEET.md` (PE–TM step added,
category answered, hook budget/retry/autoconfirm detail, secret-store confirmation, MSG91 marked
working choice), `docs/AUTH_PROVIDER_ASSESSMENT.md` (Session-26 addendum), progress/roadmap/brain/
threat-model/next-session prompt. **Not changed: any code, any test, any authorization policy, any
flag, any deployment.** `D-012` OPEN; `productionAuthReady` false; remaining cookie-only routes
`/api/v1/session` + `/api/v1/auth/otp`; owner actions unchanged (Supabase Mumbai project, DLT
entity → PE–TM binding → header → template, MSG91 account, hook deployment, DPDP reviews).

## Session 25 audit — mock-only end-to-end auth contract audit (classification: security/readiness)

Playbooks applied first and turned into acceptance checks: `security-and-privacy.md` (static recon →
coverage ledger → smallest deterministic local tests with synthetic principals → attempt to
disprove → findings classified confirmed/needs-validation/rejected), `TESTING_AND_RELEASE.md` (API
authorization tests for allowed and denied actors, sandbox-only, exact commands/results),
`product-and-session-workflow.md` (evidence kinds named honestly, handoff synchronized).

### Route matrix (verified by the new inventory test + the live local matrix)

| Route | Method(s) | Credential contract (unchanged) | Audit evidence |
| --- | --- | --- | --- |
| `/api/v1/session` | GET / POST / DELETE | **intentionally cookie-only**; no principal seam, no bearer recognition | source guard (imports `cookies(`, imports no seam); live: 200 identity, 200 sign-out |
| `/api/v1/auth/otp` | POST send / verify | **intentionally provider-boundary** (no cookie, no principal resolution); never mints codes | source guard (no `randomInt`/`Math.random`, no seam); live: 503 without a provider |
| `/api/v1/auth/me` | GET | **bearer-token-only user route**; cookies refused by design | source guard (imports `verifyCredential`, no cookie read); live: 200 with a valid bearer |
| `/api/v1/bookings` | GET + POST | **bearer-accepted user route** via the shared seam | live: valid bearer → 200 `mechanism=bearer_token`, scoped list; expired/bad-sig bearer **+ valid admin cookie** → 401 `INVALID_TOKEN`; wrong scheme → 401 `BEARER_REQUIRED`; suspended → 403 `UNASSIGNED`; `preview_safety` persists nothing |
| `/api/v1/bookings/[id]/actions` | POST | **bearer-accepted user route**; per-action `authorizeAction` untouched | live: assigned field worker via bearer → 200; cross-tenant client2 on client1's booking → 403 exact `authorizeAction` text |
| `/api/v1/bookings/[id]/payments` | GET + POST | **bearer-accepted user route**; object scope in the untouched projection | live: owning client → 200; out-of-scope/other-tenant → indistinguishable 404; expired bearer + admin cookie → 401 |
| `/api/v1/escalations` | GET | **fail-closed admin route** (bearer recognized, access denied) | live: vendor bearer **+ valid admin cookie** → 403 exact store text; suspended → 403 `UNASSIGNED` |
| `/api/v1/vendors/[id]/verify` | POST | **fail-closed admin route** | live: vendor bearer + valid admin cookie → 403 exact store text; vendor state unchanged after denial (client discovery still hides the unverified vendor) |
| `/api/v1/sandbox/reset` | POST | **fail-closed admin route** | live: client bearer + valid admin cookie → 403 exact text; admin-cookie reset → 200 and restores pristine fixtures |

Mobile sign-in/session flow: `api-client.ts` sends **only** `Authorization: Bearer` (no cookie, no
demo fallback — source-guarded); `secure-session.ts` stores provider-issued sessions in
SecureStore and clears credentials on any refresh failure; the live matrix above ran
**access-token-only requests** against every bearer-accepted route — exactly what the phone sends.

### Findings (classified per the security playbook)

- **Confirmed authorization defects: none.** Every standing property held at unit and live level:
  bearer authority with no cookie fall-through for every bearer class (expired, bad-signature,
  revoked, wrong-scheme, malformed) even with a valid admin cookie present; unassigned/suspended
  denied pre-parse; cross-tenant/object scope (indistinguishable 404s, exact `authorizeAction`
  denials); no bearer admin anywhere (no admin mapping in the directory — pinned); forged role
  claims ignored; production declarations refuse every fixture/mock path (unit matrix +
  **live**: a locally production-`VERCEL_ENV`-declared server refused sandbox sign-in 403
  `SANDBOX_AUTH_DISABLED`, closed the directory 503 `DIRECTORY_NOT_CONFIGURED` on bearer routes,
  and kept OTP 503 — env declared locally only, nothing deployed, no shared state touched).
- **Observation 1 (hygiene, no security impact — recorded, NOT fixed):**
  `apps/admin/src/app/api/v1/bookings/route.ts` carries dead imports (`cookies` from
  `next/headers`, `SESSION_COOKIE_NAME`, `verifySignedSessionToken`) with **no call sites** —
  leftovers from the pre-S15 cookie era. The route resolves credentials solely through the shared
  seam (proven by the audit guard, which asserts call sites, not mentions). Not a demonstrated
  behavioral defect, so per the audit mandate no code change was made; clean it up in the next
  slice that touches the file.
- **Rejected finding:** the audit initially reported `.env.example` untracked; **disproven** — it
  is tracked; the check had run `git ls-files` from a subdirectory (fixed to run at the repo root).
- **Audit-harness honesty:** three first-run failures were defects in the audit's own harness
  (a token helper not forwarding the signing secret, the revocation store not passed, a DER→raw
  parsing bug in the token minter), each of which initially mimicked a contract violation and was
  disproved against the existing suites before concluding anything about product code.

### No real path was activated (evidence)

`npm audit` 0; the audit suite proves the provider interface is `isSandboxOnly: true` with the
runtime refusal, the store holds no provider reference and reads no environment, the committed env
template carries placeholders only, no `.env`/key material is tracked in git; the OTP route never
mints codes and returned 503 live; **no Vercel/connector/deployment action was taken this session**
(the Vercel app is connected but untouched; the push auto-deploy caveat of D-016 remains an
owner-side fence); `productionAuthReady` stays **false**; `D-012` stays **OPEN**.

### Exact remaining D-012 prerequisites (unchanged, restated for the audit record)

1. Owner-approved identity-provider account + real project (Supabase assessed; `AUTH_PROVIDER_ASSESSMENT.md`) — external setup.
2. DLT registration (Principal Entity, header, templates) + SMS provider contract — external, longest lead time.
3. A server-side, **production-gated staff/admin directory with owner-approved role assignment** — the single prerequisite gating all three fail-closed admin routes.
4. Owner-side secret flow (`CATERCUBE_SESSION_SECRET`, provider keys) into the deployment — never via chat/git.
5. Owner decision on the deployment fences (D-016/D-017) before any preview/production work.
Nothing here can be done by the agent alone; each needs the owner's accounts, spend, or approval.

## What Session 24 built — sandbox reset investigated: fail-closed, no bearer access granted

- **Classification:** a **destructive privileged operation**. **The STOP-gate ran first:**
  sandbox-only is verified — `resetSandboxState()` is `globalThis.__catercubeSandboxState =
  createFreshState()` (fixture-built, in-process); `store.ts` contains no network primitive, no
  filesystem access and no environment read anywhere; no shared or Production backing store exists
  (the per-process fixture store is the system's only state, a recorded limitation). The reset was
  exercised **only against isolated local fixtures** — never against deployed Preview or Production
  state.
- **Authorization note (recorded, not changed):** this route's admin gate always lived in the route
  file (`role !== 'admin'` → 403) while the store helper is deliberately unguarded; the gate moved
  **verbatim** into the core and still runs before the destructive effect. No fixture admin, no
  token-claim admin, no elevated role. **Fail-closed** — the S20/S23 pattern, third application.
- **What changed:** the route POST is a thin wrapper over **`lib/sandbox-reset.ts`** (NEW): the
  shared resolver decides credential validity (invalid/expired/revoked/wrong-scheme → 401, cookie
  never read; unmapped/suspended → 403 `UNASSIGNED`; no header → the byte-identical cookie flow with
  `no-store` preserved), and authenticated bearer callers are denied by the verbatim admin gate.
  **Every denial leaves the full resettable state byte-unchanged** — proven against deliberately
  drifted state (a seeded sandbox deposit), so "unchanged" can only mean the reset did not run.
- **Prerequisite for safe bearer access (reported, not built):** a server-side, production-gated
  directory that legitimately maps staff/admin subjects — owner-approved role assignment, not token
  claims (D-012). The route already admits such a mapping with no further change.
- **Tests:** 20 new (cookie compatibility; the destructive effect pinned — admin reset restores
  pristine after drift; failed bearer + valid admin cookie → 401 with drifted state byte-unchanged;
  every mapped bearer subject → 403 exact text and no reset; forged `role: admin` claim → 403;
  fallback + elevation mutations that would destroy drifted state (caught); sandbox-only reach
  guards — no network/fs/env in the reset chain, exactly one reset call in the core, `no-store`
  preserved). **Suite is 755 (90 + 380 + 285).**
- **Live HTTP evidence** (isolated local server): bearer client2 seeds a deposit (drift); bearer
  client/vendorA → 403 exact text, expired → 401, suspended → 403 `UNASSIGNED`, wrong scheme → 401
  `BEARER_REQUIRED` — **the drift survived every denial**; then the admin cookie reset → 200
  `ok=true` and the seeded intent is gone (fixtures restored).

## What Session 23 built — vendor verify investigated: fail-closed, no bearer access granted

- **Classification:** a **privileged vendor-verification write** — the status gates which caterers
  may receive bookings (client discovery filters on `VERIFIED_PILOT_PARTNER`), so the write moves
  the trust boundary itself. Store gate: `updateVendorVerificationByAdmin()` → `role !== 'admin'`
  → 403 `Denied: only internal admin may modify vendor verification status.` (defence in depth,
  untouched). Audit semantics preserved exactly: no audit event exists — the evidence note IS the
  evidence record; the empty-note 422 invariant is unchanged.
- **Decision:** admin-only with no legitimate server-side bearer admin mapping (the fixture
  directory deliberately maps no admin subject). No fixture admin, no token-claim admin, no
  elevated staff role, nothing widened. **Fail-closed** — the Session-20 pattern, second
  application.
- **What changed:** the route POST is a thin wrapper over **`lib/vendor-verify.ts`** (NEW, with the
  verbatim status allowlist): the shared resolver decides credential validity (invalid/expired/
  revoked/wrong-scheme → 401, cookie never read; unmapped/suspended → 403 `UNASSIGNED` before body
  parsing; no header → the byte-identical cookie flow **including the route's no-cache-header
  posture**), and authenticated bearer callers are denied by the untouched store admin gate.
- **Prerequisite for safe bearer access (reported, not built):** a server-side, production-gated
  directory that legitimately maps staff/admin subjects — owner-approved role assignment, not token
  claims (D-012). The route already admits such a mapping with no further change.
- **Tests:** 21 new (cookie compatibility; failed bearer + valid admin cookie → 401 with the vendor
  catalog byte-unchanged; every mapped bearer subject → 403 store text; forged `role: admin` claim
  → 403; directory-maps-no-admin property; fallback + elevation mutations; source guards).
  **Suite is 735 (90 + 360 + 285).**
- **Live HTTP evidence:** admin cookie verify → 200 (coastal → `VERIFIED_PILOT_PARTNER`); no
  credential → 401; bearer client/vendorA/fieldWorker + valid admin cookie → 403 store text; suspended
  → 403 `UNASSIGNED`; expired/bad-sig → 401; wrong scheme → 401 `BEARER_REQUIRED`; then after a
  sandbox reset, the expired-bearer and vendor-bearer denials left coastal **invisible to client
  discovery** — no verification state change from any denial.

## What Session 22 built — bearer authentication for the payment POST (simulation-only, verified first)

- **Classification:** access to a sensitive payment write. **The STOP-gate ran before any change:**
  simulation-only is confirmed unambiguously — the only provider implementation is the in-process
  synthetic double (`createSyntheticSandboxProvider`, deterministic `sbx_…` reference, no I/O); the
  core **refuses any provider not branded `isSandboxOnly: true`**; grep across route → store → core
  finds zero network primitives; every outcome carries the simulation notice.
- **Files:** `apps/admin/src/lib/payments-commands.ts` (NEW — verbatim parsers), `apps/admin/src/lib/payments-write.ts`
  (NEW — pure write core), route POST rewritten as a thin wrapper (GET untouched),
  `apps/admin/src/lib/payments-write.test.ts` (NEW, 32 tests). **Suite is 714 (90 + 339 + 285).**
- **The rules:** identical to every bearer route — any `Authorization` header is authoritative
  (invalid/expired/revoked/wrong-scheme → 401, cookie never read; unmapped/suspended → 403
  `UNASSIGNED` before body parsing; no header → byte-identical cookie flow). Amount calculation,
  purpose-scoped idempotency (replay returns the original intent; one deposit per booking),
  `authorizePaymentAction()`, and the sandbox provider invariant are untouched.
- **Pre-existing defect fixed (denial ordering):** a cross-principal `apply_event` mutated the
  intent BEFORE the projection check — a 403 arrived after a real mutation (intent id is guessable:
  `pi_<booking>_DEPOSIT`; confirmed by experiment pre-fix). The store now projects before mutating;
  authorized callers see identical results; a regression test + live evidence pin the clean
  behaviour. **Recorded honestly, unchanged:** `apply_event`'s effective authorization is the
  booking-read projection — an owner decision on a dedicated payment-action role is flagged in the
  threat model.
- **Live HTTP evidence:** cookie vs bearer deposit identical; replay idempotent; forged amount on a
  fresh booking → 422 tamper rejection (unit); vendor/cross-principal → 403 exact texts;
  **cross-principal apply_event → 403 with the intent still `PENDING` and zero applied events**;
  suspended/expired/bad-sig + valid cookie → 401/403; admin cookie apply_event → `applied`,
  duplicate → `duplicate_ignored`; no bearer admin exists by design.

## What Session 21 built — the mobile write interaction (one guided affordance, server-authoritative)

- **Classification:** authenticated mobile write interaction — the first mobile write. All five UI
  playbooks + security applied; acceptance checks written into module headers before implementation.
- **Files:** `apps/mobile/src/api-client.ts` (`submitBookingAction`, `BookingActionOutcome` incl.
  `ambiguous`, additive `BookingListItem.vendorAllergyAckedAtIso`), `apps/mobile/src/booking-action-flow.ts`
  (NEW — `candidateBookingAction`, `writeFlowOutcome`, `actionButtonState`), `apps/mobile/src/session-shell.ts`
  (`submitBookingAction()` — session read fresh), `apps/mobile/src/signin-screens.tsx` (the affordance,
  banners, single-flight), `apps/mobile/App.tsx` (write → refetch → banner wiring), and
  `apps/mobile/src/booking-actions-mobile.test.ts` (NEW, 28 tests; `api-client.test.ts` updated for the
  additive field + the second closed outcome set). **Suite is 682 (90 + 307 + 285).**
- **The rules:** only the access token leaves the device; the payload union is closed to three
  existing server commands (ack, accept, field-confirm) with no identity/assignment/payment fields;
  a refused bearer is refused after exactly one request (no cookie, no demo fallback, no retry);
  a transport failure on a WRITE is `ambiguous` — the UI refreshes state and says the result may or
  may not have gone through; every banner is phrased around the refetched server status; single-
  flight disables every write affordance while a write or refresh is in flight (the acknowledgement
  still has no server-side duplicate guard); denials show the server's text verbatim; no copy
  claims confirmation, capacity or delivery.
- **Guidance:** vendor un-acked `REQUESTED` → ack; vendor acked `REQUESTED` → record accept; field
  worker in `OPERATIONS_ASSIGNED`/`PICKUP_COMPLETED`/`ARRIVED_AT_VENUE` → confirm; every other
  role/status → no affordance. Guidance can go stale — the server's own denial text is then shown.
- **Evidence:** 28 unit tests (hygiene, mapping, no-fallback, guidance matrix, flow copy, shell
  fresh-read, single-flight, source guards); 18/18 RN-web DOM render assertions (roles, labels,
  disabled/busy states, live regions, denial alerts, fixture labelling) — **native-device
  verification (TalkBack/VoiceOver, real touch ergonomics, on-device layout) is still outstanding**;
  live HTTP proof of the exact mobile loop (GET → ack → refetch → accept → refetch, `VENDOR_ACCEPTED`)
  on :3111.

## What Session 20 built — escalations investigated: fail-closed, no bearer access granted

- **Classification:** admin-only, **cross-tenant operational aggregation** — GET-only read, no body,
  no mutation, no audit records; the queue exposes the existence and timing of every party's
  bookings. Store gate: `listEscalationsForPrincipal()` → `role !== 'admin'` → 403
  `Denied: only internal operations admin may view the escalation queue.` (defence in depth,
  untouched).
- **Decision:** the route is admin-only and **no legitimate server-side bearer admin mapping
  exists** — the fixture directory deliberately maps no admin subject, and the mapped staff roles
  (supervisor, field worker) are not admin; elevating them would widen authorization. No fixture
  admin was added, no token role claim trusted, nothing widened. **Fail-closed.**
- **What changed:** the route GET is a thin wrapper over **`lib/escalations-read.ts`** (NEW): the
  shared resolver decides credential validity (invalid/expired/revoked/wrong-scheme → 401, cookie
  never read; unmapped/suspended → 403 `UNASSIGNED`; no header → byte-identical cookie flow), and
  authenticated bearer callers are denied by the untouched store gate. Optional
  `nowIso`/`checkedAtIso` clocks for deterministic tests (production keeps both real clocks).
- **Prerequisite for safe bearer access (reported, not built):** a server-side, production-gated
  directory that legitimately maps staff/admin subjects to the admin principal — owner-approved
  role assignment, not token claims (D-012) — plus an owner decision on which staff roles may read
  the cross-tenant queue. The route already admits such a mapping with no further change.
- **Tests:** 20 new (cookie compatibility incl. the exact 200 key set and `isApprovedPolicy: false`;
  failed bearer + valid admin cookie → 401 with booking state byte-unchanged; every mapped bearer
  subject → 403 store text; forged `role: admin` claim → 403; directory-maps-no-admin property;
  fallback + elevation mutations; read-only source guards). **Suite is 654 (90 + 307 + 257).**
- **Live HTTP evidence:** admin cookie → 200 `queue=1: DEMO-BK-102/BREACHED, approved=false`; no
  credential → 401; bearer client/vendorA/fieldWorker + valid admin cookie → 403 store text (no
  fallback); suspended → 403 `UNASSIGNED`; expired/bad-sig → 401; wrong scheme → 401
  `BEARER_REQUIRED`; `no-store` present.

## What Session 19 built — bearer authentication for GET /api/v1/bookings/[id]/payments (read-only)

- **Classification: authenticated access to sensitive payment data** — the strictest bar in the
  project: denials must expose no payment state at all. Security-and-privacy in full + the
  product/session playbook; the design/frontend/accessibility skills were judged **not applicable**
  (API boundary only, no screens, response shape unchanged).
- **Files:** `apps/admin/src/lib/payments-read.ts` (NEW — pure read core), the route GET rewritten
  as a thin wrapper (POST untouched, still cookie-only), `apps/admin/src/lib/payments-read.test.ts`
  (NEW, 28 tests). **Suite is 634 (90 + 287 + 257).**
- **The rules:** identical to every bearer route — any `Authorization` header is authoritative
  (invalid/expired/revoked → 401 `INVALID_TOKEN`, cookie never read; verification-incapable → 503);
  unknown/suspended subjects → 403 `UNASSIGNED` before any booking lookup; no header → the
  byte-identical cookie flow (`Authentication required.` 401, `Booking X not found.` 404 masking,
  unchanged `{ simulation, simulationNotice, intents }` 200 shape, `no-store`).
- **Scope is untouched:** object authorization stays in `listPaymentIntentsForPrincipal()` /
  `projectBookingForPrincipal()` / `booking:read` (owning client, owning vendor, assigned field
  worker, assigned supervisor; admin via cookie only — the fixture directory deliberately maps no
  admin subject, and a test pins that no token can elevate to admin). The read core performs no
  authorization of its own (source-guarded) and cannot reach a payment command (read-only by
  construction).
- **Fixture facts:** DEMO-BK-101 = demo_client_1/demo_vendor_spice (OPERATIONS_ASSIGNED, demo_fw_1
  assigned); DEMO-BK-102 = demo_client_2/demo_vendor_spice (REQUESTED) — the sandbox deposit seed
  target (owner-initiated `initiate_deposit`).
- **Mutation-checked:** cookie fallback on refusal → the expired-token payments read *leaks the
  seeded intent* (caught); trusting token identity claims (client-1 token resolved to client-2) →
  cross-principal read *succeeds* (caught).
- **Live HTTP evidence:** cookie POST initiate_deposit (untouched) → 200 seeds the intent; cookie
  vs bearer GET → identical 200 payloads; client1 on client2's seeded booking → 404 no data; vendorB
  cross-tenant → 404 both bookings; fw1 assigned → 200 / unassigned → 404; unmapped/suspended +
  valid cookie → 403 `UNASSIGNED`; expired/bad-sig + valid cookie → 401; no credential → 401;
  missing booking → 404; bearer POST deposit → 401 (`POST` stays cookie-only); `cache-control:
  no-store` present.

## What Session 18 built — bearer authentication for POST /api/v1/bookings (both paths)

- **Classification:** authenticated booking-write change (auth boundary + creation rules + safety
  validation + rate limiting). Security-and-privacy + product-and-session playbooks turned into
  acceptance checks; the design/frontend/accessibility skills were judged **not applicable** (API
  boundary only, no screens touched, no mobile create UI by instruction).
- **Files:** `apps/admin/src/lib/booking-create-commands.ts` (NEW — `parseCreateBody` + bounds moved
  verbatim), `apps/admin/src/lib/booking-create.ts` (NEW — pure create/preview decision core),
  `apps/admin/src/lib/booking-create.test.ts` (NEW, 28 tests), route slimmed to 112 lines.
  **Suite is 606 (90 + 259 + 257).**
- **The rules:** any `Authorization` header is authoritative (invalid/expired/revoked → 401, cookie
  never read; verification-incapable → 503); unmapped/suspended → 403 `UNASSIGNED` **before body
  parsing**; no header → the byte-identical cookie flow. The POST path keeps its own 401 text
  (`Authentication required.`) and its `fieldErrors` contract (`{ error, fieldErrors: { … } }` —
  the core initially spread them at the top level and a test caught the drift before shipping).
- **Server-side scope:** `clientId` is always the resolved principal's id; client-supplied
  `clientId`/`role`/`actorId`/`tenantId`/price fields are dropped. Pricing, terms acceptance, the
  ≥48-hour floor, vendor verification, safety acknowledgement, request-key idempotency (replay →
  200 `created: false`), the submission throttle and audit are untouched. `preview_safety` persists
  nothing (byte-identical store snapshot). An optional `nowIso` on the core lets tests fix the clock
  (production keeps the real-clock default; found when the wall clock moved under a date-dependent
  test).
- **Mutation-checked:** cookie fallback on refusal → the expired-token create *succeeds* (caught);
  an elevated resolver output → a non-client create *succeeds* (caught).
- **Live HTTP evidence:** cookie vs bearer create → 201 with the same contract and scope; body
  claims ignored (still `client=demo_client_1`); replay → 200 `created=false` same id; vendor → 403
  exact text; unmapped/suspended → 403 `UNASSIGNED`; expired/bad-sig + valid cookie → 401; oversize
  → 413; preview 200 / vendor 403 / unknown vendor 404; unverified vendor → 422; 48h floor → 422
  `fieldErrors.eventDateIso`; malformed/unknown-action/bad-schema → the exact 400s; no credential →
  401; wrong scheme → 401 `BEARER_REQUIRED`.

## What Session 17 built — bearer authentication for the booking-write route (action logic untouched)

- **Classification:** authenticated booking-write change (auth boundary + lifecycle + audit). The
  security-and-privacy + product-and-session playbooks were applied first and turned into explicit
  acceptance checks (deny-by-default authz; server-side schemas/allowlisted transitions; idempotency
  safeguards unchanged; audit integrity; bearer-authoritative; cookie compatibility; no token in
  logs; mocks only; API boundary only).
- **Files:** `apps/admin/src/lib/booking-commands.ts` (NEW — parser moved verbatim), `apps/admin/src/lib/booking-actions.ts`
  (NEW — pure write-decision core), `apps/admin/src/lib/booking-actions.test.ts` (NEW, 30 tests),
  route rewritten as a thin wrapper. **Suite is 578 (90 + 231 + 257).**
- **The rules:** any `Authorization` header is authoritative (invalid/expired/revoked → 401, cookie
  never read; verification-incapable deployment → 503); verified-but-unmapped/suspended → 403
  `UNASSIGNED` **before body parsing**; no header → the byte-identical cookie flow (same 401 body,
  same `{ booking }` response, now plus an informational `access` block). All non-authenticated
  refusals reuse the shared, tested `accessErrorResponse` table.
- **Nothing security-relevant moved:** `authorizeAction()`, `ALLOWED_TRANSITIONS`, the invariants
  (vendor must ack before accepting; ops/field assignment), the audit event, and the post-write
  projection all remain in `executeBookingCommand()`. The audit actor is always the resolved
  principal — proved for vendor and field actions across both mechanisms, and client-supplied
  `role`/`actorId`/`principalId`/`vendorId` body fields are dropped by the parser.
- **Idempotency semantics preserved:** duplicate `VENDOR_ACCEPTED` → 422 with no duplicate audit
  event. Re-acknowledgement remains permitted — pre-existing behavior, pinned by a test and recorded
  as a known gap (deduplicating is a semantics change needing a decision).
- **Mutation-checked:** cookie fallback on refusal → the expired-token write succeeds (caught by the
  401/store-untouched tests); an elevated resolver output → cross-tenant write succeeds with a
  forged audit actor (caught); a parser without the status allowlist → a bogus status reaches the
  lifecycle as 422 instead of 400 (caught). ESM exports are frozen, so mutations are applied at
  their real sites (resolver output, parser output) and fed through the real core.
- **Live HTTP evidence:** cookie vs bearer ack on the `REQUESTED` fixture booking (same actor,
  different `access.mechanism`); vendor B cross-tenant → 403; client → 403; unmapped/suspended →
  403 `UNASSIGNED`; expired/bad-sig + valid cookie → 401; accept → 200; duplicate accept → 422;
  admin assign (cookie) → 200; body claiming admin → 403; malformed JSON/unknown command → the exact
  400s; no credential → the byte-identical 401; wrong scheme → 401 `BEARER_REQUIRED`.

## What Session 16 built — the phone fetches its bookings (read-only, fixture-labelled)

- **Files:** `apps/mobile/src/api-client.ts` (`fetchBookings`/`interpretBookings`/`bookingsCopy`),
  `apps/mobile/src/session-shell.ts` (`fetchBookings()`), `apps/mobile/src/signin-screens.tsx`
  (`AssignedBookings` + booking card styles), `apps/mobile/App.tsx` (one new provider-mode branch),
  `.rendercheck/render-bookings.mjs` (render evidence), tests in `api-client.test.ts` (+20) and
  `signin-contrast.test.ts` (+3 pairs). **26 new tests; suite is 548 (90 + 201 + 257).**
- **The flow:** `/me` answers `assigned` → the shell fetches `GET /api/v1/bookings` with the stored
  session (read fresh — no token crosses the UI layer) → `AssignedBookings` renders the server's
  list. Unassigned callers never trigger the request. Sign-out/new sign-in resets everything.
- **The five-plus states, all honest:** loading (announced), populated (cards + **"Synthetic data —
  not real events"** when the directory label says fixture), empty ("No assigned events" +
  least-privilege explanation), unassigned ("Not yet enrolled", **no data rendered**), session ended,
  error + retry when retryable.
- **Strict interpretation:** server order preserved; a malformed item is dropped, never defaulted;
  extra server fields are not copied; a body without a bookings array is `unavailable` (never a
  fake-empty state); 403 → `unassigned` with no `bookings` field; 401 → `unauthorized` even if the
  body carries bookings.
- **Live evidence (the real client against the real route):** client → `[DEMO-BK-101]`,
  vendor A → `[DEMO-BK-101, DEMO-BK-102]`, vendor B → `[]`, unmapped/suspended → `unassigned`,
  bad-sig/expired → `unauthorized`; the session object carried `SHOULD-NEVER-BE-SENT` as the refresh
  token and whole-request assertions prove it never appears anywhere.
- **Accessibility evidence:** `.rendercheck/render-bookings.mjs` renders all six states and asserts
  on the DOM — heading role, per-booking `aria-label`s, `Sign out` / `Try again` labels, polite live
  region, no booking rows when unassigned, synthetic label wherever fixture data shows. New
  contrast pairs pinned. Native layout/gestures/safe areas remain untested (no emulator).

## What Session 15 built — bearer access to the smallest read-only booking route

- **Files:** `apps/admin/src/lib/request-access.ts` (NEW, pure decision core + the tested
  outcome→HTTP table), `apps/admin/src/lib/request-access.test.ts` (NEW, 31 tests), rewritten
  `apps/admin/src/lib/request-principal.ts` (thin Next wrapper), wired
  `apps/admin/src/app/api/v1/bookings/route.ts` (`GET` only), shared `revocationStore` moved into
  `identity-provider.ts` (fixes `/me`'s per-request store). **31 new tests; suite is 522 (90 + 201 +
  231).**
- **The rule, in one sentence: any `Authorization` header makes the request bearer-authoritative —
  the cookie is never consulted, on failure or otherwise.** Outcomes: `authenticated` (same
  `Principal` for both mechanisms), `unauthenticated` (no header, no cookie → each route keeps its
  own pre-existing 401 body), `refused` (401 `INVALID_TOKEN`/`BEARER_REQUIRED`), `unassigned` (403
  `UNASSIGNED` — verified but unknown/unmapped/suspended, **no scoped payload is built**),
  `unavailable` (503, the same three codes as `/me`).
- **Why the resolver was rewritten:** the old `resolveRequestPrincipal()` returned `null` on every
  failure, which forces any caller into exactly the forbidden cookie fallthrough. It had zero
  callers, so it was reshaped into the outcome union; the decision core is `next/*`-free and
  unit-testable (the route module itself still cannot be imported by `node --test`).
- **Authorization is unchanged:** the GET list uses the existing scoped projections
  (`listScopedBookingsForPrincipal`/`listVendorsForPrincipal`); the 200 payload gained only an
  informational `access: { mechanism, directory? }` block. `authorizeAction()` untouched.
- **Mutation-checked:** invalid-bearer→cookie fallback (4 tests fail), cookie read despite a header
  (3), unassigned silently enrolled (3), cookie outranking bearer (10), unassigned downgraded to a
  200 data-shaped response (2). All caught; tree restored.
- **Live HTTP evidence** (local server, mock data): client bearer → 200 `[DEMO-BK-101]`; vendor A →
  200 `[DEMO-BK-101, DEMO-BK-102]`; vendor B → 200 `[]` (cross-tenant data absent); role-claim
  elevation token → 200 `role=client`; cookie-only → 200 unchanged, `mechanism=sandbox_cookie`;
  vendor-B bearer + client cookie → vendor B's empty list (cookie identity ignored); invalid/expired
  bearer + valid cookie → 401 `INVALID_TOKEN` (no fallthrough); unmapped/suspended → 403
  `UNASSIGNED`; no credential → the pre-existing 401 body; **POST with a valid bearer → 401** (writes
  not migrated); gate-less server: bearer → 503 `DIRECTORY_NOT_CONFIGURED` while cookie → 200.
- **Latent defect fixed:** `/api/v1/auth/me` created a fresh `SessionRevocationStore()` per request —
  a revocation could never be observed across requests. One shared process-local store now backs
  `/me`, the resolver and the booking route. (Durable revocation remains D-012 production work.)

## What Session 14 built — mobile session → authenticated API → server-resolved Principal (fixtures only)

- **Files:** `apps/admin/src/lib/principal-directory.ts` (NEW), `apps/admin/src/app/api/v1/auth/me/route.ts`
  (NEW), `apps/mobile/src/api-client.ts` (NEW), plus `apps/mobile/src/api-client.test.ts` (29),
  `apps/admin/src/lib/principal-directory.test.ts` (54) and a `describeProvider` regression test in
  `identity-provider.test.ts`. Touches: `session-shell.ts`, `signin-screens.tsx`, `App.tsx`,
  `signin-flow.ts` (signed-in phase carries a `server` state), both `package.json` test scripts,
  `.env.example`. **84 new tests; suite is 491 (90 core + 170 admin + 231 mobile).**
- **The `/me` contract (implemented and live-verified):** `GET /api/v1/auth/me` is **bearer-only**.
  503 `IDENTITY_PROVIDER_NOT_CONFIGURED` / `IDENTITY_PROVIDER_INCOMPLETE` / `DIRECTORY_NOT_CONFIGURED`
  when the deployment cannot authenticate; 401 `BEARER_REQUIRED` (missing header, wrong scheme, or a
  cookie — a session cookie does NOT authenticate this route) or an all-looks-alike `INVALID_TOKEN`
  (expired / bad signature / revoked are indistinguishable in the body); 200 `unassigned`
  (`principal: null`, `reason: 'unknown_or_suspended'`) for a verified but unmapped or suspended
  subject; 200 `{ principal, mechanism: 'bearer_token', directory: { fixture: true, … } }` when
  mapped. `Cache-Control: no-store` on every response.
- **The directory is server-side, labelled, and gated.** Seven fixture subjects
  (`sb-user-client-1` … `sb-user-suspended-1`) map to real `DEMO_PRINCIPALS` identities; the suspended
  subject maps to a dedicated **disabled** record (suspension is a mapping state, not an unknown
  user). Served only behind `CATERCUBE_ALLOW_FIXTURE_DIRECTORY=true`; declared-production deployments
  (`VERCEL_ENV` / `EXPO_PUBLIC_DEPLOYMENT=production`) refuse it even with the flag; otherwise the
  precedence matches `sandboxAuthRefusalReason()` exactly. Every response carries the fixture label.
- **Token claims never grant anything.** A token with `role: 'admin'` + `user_metadata.role: 'admin'`
  for a client subject resolves to `role: 'client'` — tested in unit tests and over live HTTP. Roles,
  tenants and scope come from the directory; phone numbers and token metadata are never consulted.
- **The phone sends only the access token.** `bearerHeader()` reads `session.accessToken` and nothing
  else; requests carry no body and no token ever appears in a URL; source guards fail if
  `.refreshToken` is referenced or `console.*` is used in the client. Tests assert the full outgoing
  request (URL + headers, serialised) contains the access token and not the refresh token — with a
  positive control so the assertion cannot pass vacuously.
- **Unknown shape ⇒ unavailable, never an assignment.** `interpretWhoAmI()` maps responses onto a
  closed outcome set; `{ authenticated: true }` with no principal, a principal missing `name`/`role`,
  or unparseable JSON is `unavailable` (retryable). A 401 body containing a principal is still
  `unauthorized`. The UI copies come from `whoAmICopy()`, next to the client.
- **Wiring:** `SessionShellDeps.api` (optional `ApiClientOptions`) + `shell.resolvePrincipal()` which
  **reads the stored session itself** (callers cannot substitute a token) and returns `null` when no
  API is configured — the screen then stays on pending-role. `App.tsx` resolves on every entry into
  `signed_in` (including a restored session, so suspension/role changes take effect on next launch);
  the pending-role screen shows checking / not enrolled / session ended / could-not-check with retry
  for retryable failures.
- **Pre-existing defect found and fixed (do not re-break):** `describeProvider(env, config = {})`
  consulted only the injected config, which **no production call site passes** — so with a fully
  valid environment, `buildJwtConfig(env)` succeeded while `describeProvider(env)` refused, and bearer
  authentication was permanently impossible everywhere. Proven against a running `next start` server
  (every token → 503) before the fix. It now derives the config from `env` when none is injected;
  injected config still wins; incomplete env still refuses. Pinned by a regression test.
- **Mutation-checked:** disabling the suspended record, enrolling unknown subjects as a default
  client, removing the production gate, and leaking the 401 failure reason were each injected and
  caught by tests (4/1/1/1 failures); the tree was restored to green afterwards.
- **Live HTTP evidence (local server, mock data):** mapped client → 200 `role=client`; unmapped → 200
  `unassigned`; suspended → 200 `unassigned`; elevation attempt → 200 `role=client`; expired → 401
  `INVALID_TOKEN`; bad signature → 401 `INVALID_TOKEN`; no header / cookie-only / `Basic` → 401
  `BEARER_REQUIRED`.

## What Session 13 built — sign-in flow wired into the app (mocks only; nothing live)

- **Files:** `apps/mobile/src/signin-flow.ts` (pure state machine), `sandbox-gate.ts` (native sandbox
  gate), `session-shell.ts` (bind reducer → real manager/provider), `signin-runtime.ts` (the one place
  the environment is read), `signin-screens.tsx` (presentational), plus `App.tsx`. Tests:
  `signin-flow`, `sandbox-gate`, `session-shell`, `signin-runtime`, `signin-contrast`,
  `signin-wiring-guards` — 108 new, all mock-only.
- **Three modes, one ternary, no fallback chain:** `enabled` (provider), `demo_only` (sandbox gate),
  `not_configured` (`AuthUnavailable`). **A provider failure returns to the sign-in form, never to the
  demo chooser** — a guard test fails if those branches are merged.
- **A verified session gets `SignedInPendingRole`, not the app.** The session is real; the role is not
  known, because `Principal` is server-resolved and the app is not connected to the API. Do not
  "fix" this by showing the chooser or by reading a role from the token.
- **Storage failure ≠ sign-in.** A refused keychain write leaves the user on the phone step with an
  explanation and no session.
- **`SecureSessionManager` now accepts an injected clock** (`now?: () => number`). Its doc comment
  already promised this; it was missing. Runtime and shell share one clock.
- **Accessibility:** a real defect was found and fixed — the disabled primary button was ivory on
  light grey at 1.25:1 (invisible), now dark on grey at 12.9:1. `signin-contrast.test.ts` pins all 14
  sign-in text pairs and asserts the old pair fails.
- **Render evidence:** `.rendercheck/render-signin.mjs` renders 14 states of the real components with
  `react-native-web` + `react-dom/server` into `.rendercheck/out/` (gitignored). Needs
  `npm install --no-save react-native-web esbuild` first. **Not native evidence.**

## What Session 12 built — real Supabase Auth adapter for mobile (flag off; mocks only)

- **Files:** `apps/mobile/src/supabase-session-provider.ts` (adapter + fail-closed factory),
  `apps/mobile/src/supabase-client-factory.ts` (the only importer of `@supabase/supabase-js`),
  `apps/mobile/src/supabase-session-provider.test.ts` (47 tests). Dependency:
  `@supabase/supabase-js@^2.120.0` in `@catercube/mobile`.
- **No custom auth.** `signInWithOtp` / `verifyOtp` / `refreshSession` / `signOut` / `getUser` are the
  SDK's. No code generation, no hashing, no comparison, no minted or rotated tokens — source guards fail
  the suite if any of that appears.
- **`persistSession: false`** and friends: the SDK keeps no copy, because its default React Native storage
  is unencrypted. `SecureSessionManager` (Session 11) stays the only credential owner.
- **Cold-start seeding (do not remove).** A stateless SDK must be handed the stored pair before refreshing
  or revoking. `seedStoredSession()` does this; the `SessionProvider` port now takes the stored pair for
  exactly this reason. Without it every cold start would fail to refresh and be misreported as `revoked`.
- **Activation is fail-closed on three things:** `EXPO_PUBLIC_SUPABASE_AUTH_ENABLED === 'true'` (exact),
  valid https URL + publishable key, and a client factory. Otherwise `null` → sign-in screen, never a demo
  identity. **The flag is `false` in this repository.**
- **Never contacted a real project.** No credential, no OTP, no network call. `D-012` stays OPEN.

## What Session 11 built — mobile secure-session foundation (mocks only; nothing live)

- **File:** `apps/mobile/src/secure-session.ts` + 28 tests. **SecureStore is the only persistence**
  (`expo-secure-store@~58.0.3`, `WHEN_UNLOCKED`, namespaced keychain service). No AsyncStorage, no plain
  preferences, no token logging — each enforced by a source guard with a **positive control** so a guard
  reading nothing cannot pass.
- **It does not issue OTPs and does not mint or rotate tokens.** Refresh calls the provider and persists
  whatever pair it returns. Rotation and reuse detection remain Supabase's.
- **Fails closed on size:** a session above the keychain budget is **refused**, not truncated or moved to
  weaker storage. The overflow pattern (AES key in SecureStore + ciphertext elsewhere) is **not wired** —
  it puts ciphertext outside the keychain and needs its own review.
- **Every failure clears credentials:** rejected, revoked, offline, empty provider response, unstorable
  rotated session, corrupt entry.
- **Logout revokes then clears** (order matters, or a live refresh token is orphaned). Failed revoke still
  clears and is reported.
- **Account switch is subject-checked**; a token that cannot be identified is refused.
- **`resolveProviderConfig()` returns null** on missing values or a non-https URL, and no path reaches the
  demo identities.
- **Two of my own test guards were broken and were fixed** — a `//` comment stripper mangled a `https://`
  regex literal, and `/sessionStorage/i` matched `SessionStorageError`. Both were guards failing for the
  wrong reason; worth knowing before trusting a source guard.
- **`docs/PROVIDER_SETUP_SHEET.md`** is the no-secrets setup reference (variable names, placement, hook
  and DLT requirements, safe ordering). It lists only names — never values.

**Not built:** a live Supabase client in the app; the overflow store; any real run of refresh rotation.

## What Session 10 corrected — the integration now matches the preferred path (read before building)

**The mistake this session fixed:** Session 9 built a **parallel OTP implementation** — it minted codes
(`randomInt`), stored them, compared them, and used a 5-minute TTL, while Supabase issues codes with a
**60 s resend window and 1 h expiry** and verifies them itself. Our weaker rules were effectively the
real policy. Removed.

**Division of labour now enforced:**
- **Supabase** owns OTP issuance, verification, and refresh rotation with reuse detection. Do **not**
  reimplement any of these; there is no code that mints or compares a code.
- **MSG91** is reached only through the **Send SMS Hook**; `Msg91SmsSender` refuses until prerequisites
  exist.
- **Our server** verifies a provider-issued credential and maps it to a `Principal`. That is all.

**`mock` is not a product mode.** `CATERCUBE_IDENTITY_PROVIDER=mock` is refused in every environment,
even with `CATERCUBE_ALLOW_MOCK_AUTH=true`. Test doubles live only in tests.

**The next seam is `ProviderOtpClient`** (`createProviderOtpClient`). The route already delegates to it;
the client returns `null` until the deployment is genuinely configured, and the live Supabase request body
is **deliberately unwritten** — writing it is an architecture decision requiring the owner's
prerequisites, not something to add incidentally.

**Regression guard:** a test reads the route source (comments stripped) and fails if
`randomInt`/`pendingCodes`/`OTP_TTL_MS`/code comparison reappear. It was proven by re-injecting the
Session 9 pattern.

**Still unchanged, still correct:** `authorizeAction()` and the `HttpOnly` cookie policy. Both were
verified untouched this session.

## What Session 9 built — D-012 integration behind config, mocks only (do not rebuild)

**Owner direction:** board rejection **superseded**; proceed on Supabase + MSG91 **development/Preview
only**. Do not reopen provider selection unless a **verified** blocker appears. `D-012` is still OPEN;
Production auth is unchanged.

- **New files:** `apps/admin/src/lib/identity-provider.ts` (provider port), `request-principal.ts`
  (cookie **or** bearer → one `Principal`), `app/api/v1/auth/otp/route.ts` (request/verify).
- **Preserved exactly:** `authorizeAction()` and `session-cookie.ts`. A test asserts provider-derived
  and sandbox principals give **identical** `allowed` *and* `reason` across every action and fixture
  booking. **If a change needs `authz.ts` edited to support a provider, the change is wrong.**
- **Deny by default is enforced, not just documented:** no provider ⇒ **503**, no sandbox fallback;
  mock on a production-mode start ⇒ **503** unless `CATERCUBE_ALLOW_MOCK_AUTH=true`.
- **Live-proven** (real `next start`): 200 with no code echoed, 429 + `Retry-After: 60`, 400 invalid
  number, 401 wrong code.
- **Fixed a real bug:** `SessionRevocationStore.revoke()` swept using the *new* token's expiry, deleting
  still-valid revocations and silently un-revoking sessions. Now sweeps against *now*; tested.
- **Production-blocking gaps, recorded not hidden:** OTP limiter + pending codes are **process-local
  memory** (restart resets, not multi-instance safe); no durable revocation store; mobile has **no**
  `expo-secure-store` or network layer.
- **No secrets committed.** `.env.example` lists **names only** (issuer, audience, public JWKS, DLT
  template id). No real OTP was sent; `Msg91SmsSender` refuses by design.
- **Test counts:** core 90, admin **102**, mobile 19 — **211 total**.

## What Session 8 verified — Supabase + MSG91 candidate validation (do not redo)
- **Sources read and dated** in `docs/AUTH_PROVIDER_ASSESSMENT.md` (header table + §3). Evidence is
  tagged **[V]** vendor-verified, **[S]** secondary, **[A]** assumption. **Re-verify prices before
  signing** — they change.
- **Three corrections to the Session 7 draft** (do not repeat the old claims):
  1. MSG91/Gupshup are **not** native Supabase SMS providers — only Twilio/MessageBird/Vonage/TextLocal.
     MSG91 needs the **Send SMS Hook**, which Supabase's own docs name as the India example.
  2. `@supabase/ssr@0.12.7` defaults to **`httpOnly: false`, `maxAge: 400 days`** (verified from the
     published tarball). Never rely on library defaults for the session cookie.
  3. Firebase Auth **does** allow a permanent data location (e.g. `asia-south1`). "No region choice"
     was wrong.
- **Mobile is simpler than assumed:** phone OTP needs **no webview, redirect URI or PKCE**. Supabase
  supplies **single-use refresh + reuse detection + 10 s grace**; session limits are **Pro+ only**.
- **Revocation is not instant** — JWT lives to expiry (default 1 h). Access tokens 10–15 min; use the
  `session_id` claim for urgent revocation. **Document this; do not discover it in an incident.**
- **India:** Mumbai `ap-south-1` is selectable but **permanent**; region ≠ compliance; logs reported in
  the EU → **DPA review required**. DLT PE ₹5,900 incl. GST; template text must match **exactly**
  including Supabase's OTP wording; **-T vs -S still unresolved**.
- **New module `apps/admin/src/lib/session-cookie.ts`** owns the cookie policy; the route uses it.
  **5 tests** pin HttpOnly, ≤12h, protocol-driven Secure, clear-on-signout, and an allowlisted option
  shape. Injecting the Supabase defaults fails **2** of them (proven).
- **Live HTTP proof:** `HttpOnly; SameSite=lax; Max-Age=28800`; `Secure` added under
  `x-forwarded-proto: https`; sign-out `Max-Age=0`; production-looking server returns **403
  `SANDBOX_AUTH_DISABLED`** with no principals.
- **Test counts:** core 90, admin **59**, mobile 19 — **166 total**.
- **Not claimed:** no account, no credential, no OTP sent, no provider contacted, no Production change.

## What Session 7 verified (do not redo)
- **`D-012` assessed, still OPEN.** Full document: **`docs/AUTH_PROVIDER_ASSESSMENT.md`**. Provisional
  recommendation is **Supabase Auth + MSG91/Gupshup** (own DLT header, ≈₹0.16–0.25/OTP, no per-message
  fee for phone sign-in on Supabase), runner-up **Firebase** (better abuse controls, but $0.07≈₹6/SMS and
  a Google-controlled sender with no DLT). **A recommendation is not a selection** — do not treat it as
  approved.
- **The authorization boundary is already correct and must not be rewritten.** `authorizeAction` is
  deny-by-default by role *and* object; `Principal` is resolved server-side. Swapping the credential
  mechanism changes credential verification only. **A role claim in a token is never an authz decision.**
- **India's DLT requirement dominates provider choice.** TRAI DLT (Principal Entity ~₹5,900 + header +
  per-template approval, days-to-weeks) is needed for credible domestic OTP. Prefer a provider where
  **we** own the header. **Registration is an owner/business action** (needs PAN, GST, authorised
  signatory) — an agent cannot do it.
- **Recorded source conflicts** (do not resolve by assumption): OTP header category **-T vs -S**; DLT fee
  **one-time vs annual**; Firebase-in-India **without DLT** feasibility.
- **Secure-storage facts that must shape the implementation:** `expo-secure-store` **rejects >~2,048
  bytes**, so use an AES-256 key in SecureStore + ciphertext in AsyncStorage; **iOS Keychain survives app
  reinstall**, so uninstall is not logout; prefer `WHEN_UNLOCKED` over `AFTER_FIRST_UNLOCK`.
- **`D-012` closure criteria are now pinned by tests** (earlier sessions could only assert
  `productionAuthReady: false`): flipping it to `true` now fails **4** tests. Closure requires
  implementation + tests + **sandbox auth removed for Production** + **owner confirmation**.
- **Payment constraints re-verified by grep, not assumed:** no auto-refund, no review timer, no
  `REVIEW_SLA` constant. A guard test now fails if an unapproved review deadline is encoded.
- **Test counts**: core **90**, admin **54**, mobile 19 — **163 total**.
- **Not claimed**: no OTP sent, no token issued, no provider contacted, no Production auth change.

## What Session 6c verified (do not redo)
- **Payment sequencing (`D-021`)** supersedes the ordering in `D-020` A5: checkout **before** capacity
  review; paid ⇒ **`PENDING REVIEW`**, never confirmed; refund on failed review. **Do not "fix" this back
  to pay-after-review** — it is owner-confirmed intent. The *legal/tax validation* of it is still open.
- **`DEPOSIT_HELD_PENDING_REVIEW_SANDBOX`** is the state a captured deposit lands in.
  `describePaymentStatus` renders it as "Payment received (simulated) — booking NOT confirmed, capacity
  review pending". **Do not route a captured deposit into a "recorded/settled" state** — that was the
  defect fixed this session.
- **`isBookingConfirmedForCustomer`** is the only correct way to decide whether to tell a user a booking
  is confirmed. It requires a committed lifecycle status **AND** a non-pending payment. **Guard proven**:
  removing the pending-review exclusion fails the suite.
- **Refunds must work while pending review.** `createRefundIntent` accepts both
  `DEPOSIT_HELD_PENDING_REVIEW_SANDBOX` and `DEPOSIT_RECORDED_SANDBOX`. Requiring a "recorded" deposit
  made the confirmed remedy unreachable — a defect found by review, not by a failing test.
- **No settlement/payout model exists, deliberately.** `internalVendorNetPayoutPaise` is an internal
  illustrative figure (redacted from customer views), **not** a payout instruction. Do not build payouts
  before merchant-of-record is settled.
- **Live proof**: captured deposit with `bookingStatus: REQUESTED`; client refund 403; admin refund 200;
  `refund.processed` → `REFUNDED_SANDBOX`; all responses `simulation: true`.
- **Test counts**: core **88**, admin **51**, mobile 19 — **158 total**.
- **Not claimed**: capacity, availability, review SLA, capture strategy, refund timing, or any provider.

## What Session 6b verified (do not redo)
- **Owner/board direction is recorded as `D-020`**, split into (A) confirmed product intent,
  (B) facts still needing professional validation, (C) what is forbidden until review/approval,
  (D) the engineering consequence applied, (E) the availability rule. **Do not re-litigate these as
  open questions, and do not upgrade a B-item to settled.**
- **48-hour floor is now platform-enforced.** `MIN_ADVANCE_BOOKING_HOURS = 48` in
  `packages/core/src/booking-request.ts`; effective requirement is `max(48, vendor.leadTimeHours)`.
  Before this, the "48 hours" in docs was only whatever a caterer fixture happened to carry
  (`leadTimeHours: 48` / `72`), so a differently-configured caterer could have undercut it.
  New test: 12-hours-out refused for a 6-hour caterer, 49 hours accepted, 72-hour caterer still wins.
  **Guard proven to fail** when `Math.max(...)` is replaced by the vendor value alone.
- **Availability is still not implemented and must not be implied.** No calendar, no per-location
  inventory, no concurrent-event counter, no field-team throughput model. Bookings are `REQUESTED`;
  confirmation requires vendor acceptance **and** operations assignment. Any future availability
  surface must require verified caterer **and** CaterCube field-team capacity per location/date and
  fail closed to "not confirmed" — a boolean `available` flag is explicitly rejected in the records.
- **Collections ≠ settlement.** `payments.ts` models collection-side intents/events only. There is
  **no payout/settlement implementation**, deliberately, because merchant-of-record is unresolved.
- **Client-side floor parity + terms integrity**: `NewBookingRequest.tsx` validation and hint use
  `max(48, vendor.leadTimeHours)`, matching the server. `BOOKING_TERMS_TEXT` explicitly says a request
  is not a confirmed booking, requires caterer acceptance **and** field-team capacity confirmation, and
  that submitting does not reserve capacity; `BOOKING_TERMS_VERSION` bumped to
  `pilot-2026-12-draft-2` with a test that pins the wording and the bump.
- **Test counts**: core **79** (was 77), admin 46, mobile 19 — **144 total**.
- **Not claimed**: nationwide coverage, capacity, availability, pricing, refund terms, or any legal/tax
  position. No provider, credential, live checkout or Production change.

## What Session 6 verified (do not redo)
- **Payment engine invariants** (`packages/core/src/payments.ts`, 32 tests): amount always comes from
  `booking.quoteSnapshot.depositDuePaise`, never the caller; a claimed mismatch is rejected
  (`Amount mismatch` / `Currency mismatch`) rather than silently charged. Event order is
  **binding → duplicate → stale → terminal**, then mutation. Duplicate delivery →
  `duplicate_ignored`; older `occurredAtIso` → `stale_ignored`; a settled deposit is not reopened by a
  later `payment.failed`. A **failed refund** returns the booking to `DEPOSIT_RECORDED_SANDBOX`, never
  `REFUNDED_SANDBOX`. A booking with a recorded/pending-refund/refunded deposit cannot be charged a
  second deposit.
- **Guards proven to fail, then restored** — do not delete these tests as "redundant": removing the
  amount-binding check, the duplicate guard, the ownership authz, or the double-deposit guard each made
  the suite fail (1–2 failures each), and each break was reverted and re-run green.
- **Authorization**: `payment:initiate_deposit` is owner-only (client), `payment:refund` is admin-only,
  `payment:read` is scoped. Cross-tenant attempts return 403 on POST and **404 with no payload** on GET,
  so "not yours" and "does not exist" are indistinguishable to a prober.
- **HTTP route** `GET/POST /api/v1/bookings/[id]/payments`: 401 unauthenticated, 400 on four malformed
  body shapes (strict parser, no coercion), 404 for an unknown intent, `X-Robots-Tag: noindex` present,
  `Cache-Control: no-store`.
- **Live proof executed** against a real `next start` (server since stopped): deposit at the server
  amount, replayed create returning the same intent id, capture → `applied` +
  `DEPOSIT_RECORDED_SANDBOX`, replay → `duplicate_ignored`, older event → `stale_ignored`, admin refund
  intent, `refund.failed` leaving the deposit recorded.
- **Test counts**: **142 total (77 core + 46 admin + 19 mobile)**.
- **Not verified / not claimed**: no provider was contacted, no card data exists, no capture,
  settlement or payout happened. No UI was changed this session, so no pixel/device review applies;
  the Session 5 chooser's pixel/device review remains **unverified**.
- **Open**: `D-005`, `D-006`, `D-007` (see `docs/PAYMENT_PROVIDER_RESEARCH.md` — including the conflicts
  between sources on T+1 vs T+2, 1.95% vs 2%, and TDS 1% vs 0.1%), `D-012`.

## What Session 5 verified (do not redo)
- **Identity chooser**: `apps/mobile/src/identities.ts` holds all display logic; `App.tsx` renders it.
  Groups are ordered Host → Caterer → Field crew → Supervisor, and Admin is filtered out of mobile.
- **`signOut()` is the only teardown path** and clears principal + tab + banner + error + quote counter.
  A guard test fails if any of those resets are removed (verified by breaking it deliberately).
- **Contrast, computed on real tokens**: 18.43 / 8.92 / 7.91 / 6.37 / 17.25 — all AA. The identity id
  must NOT get `opacity: 0.75`; that composited to 4.16 when pressed and was removed.
- **Overlay guard**: the suite fails if `position:'absolute'` / `zIndex` / `elevation` appears in the app.
  This keeps the app from ever being the cause of obscured content.
- **Motion guard**: the suite fails if `Animated`/`LayoutAnimation` appears, forcing a reduce-motion
  decision rather than silently shipping ungoverned animation.
- **Test counts**: 94 total (42 core + 33 admin + **19 mobile**, was 1).
- **Not verified**: pixels, real safe areas, keyboard/focus traversal, TalkBack/VoiceOver, and any
  Vercel/SSO browser behaviour. There is no simulator, emulator, Chromium, or `react-native-web` here.
  Rendered evidence came from `react-dom/server` with a shim: it proves text and order, not layout.

## What Session 4 verified (do not redo)
- **Vendor-response SLA** (`packages/core/src/sla.ts`): 120 min window / 30 min due-soon lead / 240 min breach grace as sandbox values. Boundaries are tested at 89 / 90 / 91 min elapsed (30 min remaining is DUE_SOON, 31 is ON_TRACK), at the deadline (OVERDUE, 0 remaining), and at 360 min (BREACHED). `UNKNOWN` covers missing/invalid `requestedAt` **and** misconfigured policy, and always sets `requiresOperationsAttention: true`.
- **Queue ordering**: BREACHED → OVERDUE → UNKNOWN → DUE_SOON, then earliest deadline. `ON_TRACK` and decided bookings never enter it. `UNKNOWN` outranks `DUE_SOON` by design.
- **Escalations authorization, proven live**: `GET /api/v1/escalations` → 401 unauthenticated; 403 for client, vendor, field worker **and** supervisor; 200 for admin. `POST` → 405. The store check and the route check are both present deliberately.
- **Fail-closed auth**: `next start` in production mode without `CATERCUBE_ALLOW_SANDBOX_AUTH=true` refuses to mint a session (`403 SANDBOX_AUTH_DISABLED`), and an already-issued cookie stops authenticating. Verified by running the real production server.
- **Copy guardrails**: no refund/penalty/credit/guarantee language in generated SLA text or UI; a static guard test rejects promise-shaped phrasing but permits the required explicit denial ("No refund, penalty or service credit is applied automatically"). Blame language is rejected too. Do not "simplify" these assertions away.

## What Session 3 verified (do not redo)
- Creation contract: `POST /api/v1/bookings` with `action: "create" | "preview_safety"`. Required body fields and semantics are in `apps/admin/src/app/api/v1/bookings/route.ts` (`parseCreateBody`) and `packages/core/src/booking-request.ts`.
- Safety flag ids are stable strings of the form `CODE` or `CODE:discriminator` (e.g. `SELECTED_DISH_DECLARES_CLIENT_ALLERGEN:item_elaneer_payasam`, `PREVIOUSLY_DECLARED_ALLERGEN_OMITTED:Peanuts|Tree Nuts` — the discriminator is **sorted**). `ClientDeclaredAllergens` accumulation is sorted for exactly this reason; keep it that way or acknowledgement ids will drift.
- `demo_client_1` has seeded allergies **Peanuts, Tree Nuts**; `demo_client_2` has **Shellfish, Peanuts**. Any request that omits them correctly requires `PREVIOUSLY_DECLARED_ALLERGEN_OMITTED` acknowledgement. Factor that into new tests rather than deleting the assertion.
- Full loop on a client-created booking was executed over HTTP to `CLOSED` (11 audit events, 5 checkpoints).

## Immediate next actions (Session 15)

**Ask the owner these first (batched, one message) — they are now the gating questions:**
- **CA/legal review of the intended contract shape** (`D-020` A3): who is the seller / merchant of
  record, who invoices, GST on supply, e-commerce-operator TCS/TDS, escrow-payout chain, refund
  liability. **Nothing live moves before this.**
- **Refund policy** (`D-020` A5 / `D-021` A3): amount, timing/SLA, partial vs full, exceptions.
- **Review SLA** (`D-021` B): the maximum time an order may sit in `PENDING REVIEW` before CaterCube must
  confirm or refund. Nothing enforces a limit today.
- **Authorize-vs-capture** (`D-021` B): hold funds at checkout and capture after review passes, or
  capture immediately and refund on failure? Provider limits differ sharply (Razorpay auto-refunds
  uncaptured authorizations after **3 days**).
- **Coverage matrix + capacity model** (`D-005`): serviceable areas, verified caterer inventory per
  area, field-team throughput, maximum guests, concurrent-event limit.
- **Charge-breakdown contents** (`D-006`): exact line items, rates, taxes and terms.

**Do not** treat nationwide intent as readiness, and **do not** build an availability claim without
`D-005`. Unblocked engineering work that does **not** require the answers above:

0. **Also still open from earlier sessions** (batch with the above, do not re-ask if already answered):
   - `D-013`: approve the vendor response window (120 min) and what CaterCube may do when it is missed. Until answered, keep the values sandbox-only and `isApprovedPolicy: false`.
   - `D-012`: approve the provider (below). **Do not offer a hand-rolled bearer `/api/v1/auth/*` anymore** —
     Session 8 validated that Supabase supplies refresh rotation and reuse detection, which is exactly
     the part a hand-rolled token endpoint gets wrong.
1. **Next engineering steps (provider path approved; no owner decision needed).**
   - ~~Mobile live client~~ — **done**: `SessionProvider` implemented (S12) and wired into `App.tsx` (S13); `fetchWhoAmI` + `resolvePrincipal()` wired (S14). Still flag-off and mock-only.
   - ~~Mobile "who am I?"~~ — **done in Session 14**: `/api/v1/auth/me` + fixture directory + mobile client. **Booking routes are next (below).**
   - ~~Wire `resolveRequestPrincipal` into the booking routes~~ — **done: S15 GET bookings, S17 actions, S18 create/preview, S19 payments GET, S22 payments POST**. ~~Investigate `/api/v1/escalations`~~ — **done S20: fail-closed**. ~~Mobile write interaction~~ — **done S21**. ~~Investigate `/api/v1/vendors/[id]/verify`~~ — **done S23: fail-closed**. ~~Investigate `/api/v1/sandbox/reset`~~ — **done S24: fail-closed (sandbox-only verified; same prerequisite)**. ~~Mock-only end-to-end auth-contract audit~~ — **done S25: zero confirmed authorization defects; matrix in the Session-25 audit section above**. ~~Preview SMS provider~~ — **done S26, superseded S27 by email OTP**. ~~Private Android pilot APK~~ — **done S28: profile built & verified; the APK is **BUILT AND FINISHED** — EAS build `26b6ecf7-b944-4de6-83bb-4f1baa28cc45` (version 0.1.0, versionCode 1, source `24003f9…`, sha256 `a28de650…897a57840e`), produced by the authorized push-triggered CI path after the owner authorized it and approved each reviewer-gated run; root cause of the earlier cloud failures was `@catercube/core` missing `dist/` on the builder (fixed by `prepare: "tsc"`, `042cbf9`); **distribution gate: build ✅ Gitleaks ✅ checksum ✅ — physical-device smoke test PENDING before distribution**; the APK and its URL are never uploaded to artifacts or logs (public repository); retrieval via the Expo dashboard (browser); full record in `docs/PILOT_RELEASE_PLAN.md` §5**. **The D-012 route-migration programme is complete and audited.** **Bearer-recognized, access-denied (fail-closed, all awaiting the same staff/admin directory prerequisite):** `GET /api/v1/escalations`, `POST /api/v1/vendors/[id]/verify`, `POST /api/v1/sandbox/reset`. **Intentionally cookie-only by instruction (do not modify):** `/api/v1/session`, `/api/v1/auth/otp`.
   - ~~Mobile `fetchBookings`~~ — **done in Session 16**: `fetchBookings`/`interpretBookings` + the `AssignedBookings` screen. Next mobile step: booking **detail** screens and action affordances, which require bearer support on the write routes first.
   - **Implement the live `ProviderOtpClient` body** — the next safe provider-specific seam. It must call
     Supabase's `/auth/v1/otp` and `/auth/v1/verify`, and it must be tested against a **mock HTTP layer**,
     never a real endpoint. Do not invent a token exchange: return the provider session as-is.
   - **Durable send-throttle storage** — the OTP *send* limiter is our denial-of-wallet guard and is
     currently process-local memory (resets on restart, not multi-instance safe). This is the largest
     correctness gap.
   - **Decide the session-overflow strategy** — either accept the ~2,048-byte refusal or adopt
     AES-key-in-SecureStore + ciphertext elsewhere (needs review; ciphertext would leave the keychain).
   - **Design the production directory** — the Session 14 fixture directory is the shape, not the
     product: real mappings need persistence, an admin/ops path to enrol and suspend users, and an
     un-gated (non-fixture) source. That is D-012 work and blocks real accounts, not code.
   - **Do not** send a real OTP, create provider accounts, or enable Production auth. Those wait on the
     owner's prerequisites (row 1 above).
2. **If the owner has not answered `D-012`, continue unblocked Gate 3 work instead:**
   - ~~Payment provider sandbox adapter~~ — **done in Session 6** (`D-019`). Do not rebuild it.
   - **Payment UI**: there is currently **no UI** for the payment endpoint — it is API-only and proven by
     tests + live HTTP. A client-facing deposit button needs an honest "sandbox simulation, no money
     moves" state and must not look like a real checkout. Ask the owner before building it.
   - **Do not** implement a real provider adapter or a "signed webhook" endpoint until `D-007` is
     approved — signature verification cannot be written against a provider that has not been chosen.
   - Cancellation path using the existing `booking:cancel` authorization, with an explicit "policy not yet approved" notice instead of inventing refund rules.
   - Invoice/tax approach once `D-001`/`D-006` are answered.
3. **When `DATABASE_URL` is provisioned:** replace the `globalThis` sandbox state in `apps/admin/src/lib/store.ts` with a repository interface (the store boundary is already narrow: `createClientBookingRequest`, `previewBookingSafety`, `executeBookingCommand`, `listScoped*`, `updateVendorVerificationByAdmin`, `resetSandboxState`). Keep the in-memory implementation as the test double.

## Blocked on owner account action
- **Vercel — project exists, NOT deployed (verified 2026-12-04, Session 4b).**
  GitHub access now works; `create_project` succeeded. Project `catercube`
  (`prj_73GaE7Bi5kpvF9MbgJAGNEFiC1Hk`, team `team_FewPk7Botxz6kaJinA7fqOvC`) is linked to
  `ArchEmman/Catercube` (repoId `1482289924`) with:
  - **Production Branch `main`** — unchanged, never deployed;
  - **Root Directory = repository root** (`rootDirectory: null`) — `apps/admin` would fail (D-014);
  - install `npm ci --no-audit --no-fund`, build
    `npm run build -w @catercube/core && npm run build -w @catercube/admin`, output `apps/admin/.next`;
  - `gitProviderOptions.createDeployments = "disabled"` — ⚠ **this did NOT prevent a deployment**.
    A push immediately created one from `arena/93c462e8-catercube`; it was cancelled and deleted while
    still `INITIALIZING`, so it never served traffic (`aliasAssigned: false`,
    `catercube.vercel.app` → `HTTP 000`, project reports `hasDeployments: false`).
  - **Treat every `git push` to this repo as potentially deploying.** See D-016.
- **Owner action still required:** add `CATERCUBE_SESSION_SECRET` in Vercel (Preview scope, type
  Sensitive, freshly generated ≥32 chars). Never paste it in chat or commit it. Without it sign-in
  returns 500 by design (D-015).
- **Vercel state RE-VERIFIED 2026-12-06 via the Vercel connection (supersedes the paused-project note
  that stood here since Session 4b):** the project is **no longer paused** (`paused: false` — unpaused
  on the owner's account, not by the agent). The GitHub integration **creates a preview deployment on
  every push** (despite `gitProviderOptions.createDeployments: "disabled"`, exactly as recorded in
  D-016), and with the project unpaused those now build to **`READY`/`STAGED` with `target: null`
  (preview environment — each deployment's OIDC claims say `environment: preview`)**, aliased only to
  the branch alias `catercube-git-arena-93c462e8-catercube-surexend.vercel.app`. **SSO protection is
  enabled for all deployments except custom domains** (`ssoProtection.all_except_custom_domains`), so
  the preview URLs are not publicly reachable. **Production remains untouched:** the Production
  Branch is still `main` (never pushed to; no production-target deployment exists). The agent never
  called the Vercel deployment API — every deployment was auto-created by Vercel's GitHub integration
  from a push (D-016 behaviour: treat every push as potentially deploying). Note: the GitHub repo
  itself is **public** (`githubRepoVisibility: "public"`) — the pilot's confidentiality rests on not
  distributing the APK or build link, not on source privacy.
- **Preview blocker root cause FIXED (2026-12-04); classification still unproven.**
  `origin/main` was merged into the working branch with `--allow-unrelated-histories` (merge commit
  `f9bcb28`, no conflicts, docs only, `main` unchanged). `main` is now an ancestor, so the branch
  *does* descend from the Production Branch. The next single deployment attempt proves whether Vercel
  now treats it as a Preview — watch the `target` field and cancel if it says `production`.
- **Background (pre-fix): D-017. Do NOT retry `create_deployment` repeatedly.** `main` and the working
  branch have **unrelated histories** (`git merge-base` returns none), so Vercel labels every build
  from this branch `target: "production"`. Two attempts were cancelled and deleted within seconds;
  neither reached READY, nothing served, and `list_deployments` is empty. With
  `CATERCUBE_SESSION_SECRET` now set, a completed production-target build would run with *working*
  sandbox auth, so retrying is riskier than before. **Safe path: the owner creates the deployment from
  the Vercel dashboard and selects Preview explicitly** — that control is not exposed to the connector.
- ~~To deploy the preview:~~ one explicit `create_deployment` pinned to
  `ref: "arena/93c462e8-catercube"`, `repoId: 1482289924`, `target: null` (never `"production"`;
  `"preview"` is rejected by the API). Guard: confirm the deployment's target is preview before
  sharing. Full commands and guards: `docs/TESTING_AND_RELEASE.md`.

## Production-release blockers (must not be reported complete)
- **D-012 production authentication**: no identity provider, no real OTP, and no production
  directory. The bearer path now **exists** (access-token verification, `/api/v1/auth/me`, all
  three booking routes — list, actions, create/preview — and both payment routes, plus SecureStore
  sessions on the phone) but resolves subjects only through a **gated non-production fixture
  directory**. The three admin capabilities (escalations, vendor verify, sandbox reset) refuse every
  bearer caller fail-closed until a legitimate staff/admin directory mapping exists, and the
  session/OTP routes remain intentionally cookie-only. `productionAuthReady` is
  hard-coded `false`. Sandbox auth is temporary scaffolding, not a solution. Do not mark D-012
  complete because a plan or a fixture-mapped demo exists — verify the provider, real mappings,
  expiry/revocation/disabled-account/cross-tenant behaviour against real data, and removal of
  sandbox auth, then ask the owner to confirm the transition.
- **D-013**: response window and any consequence policy are unapproved sandbox values.
- **Persistence**: `globalThis` in-memory state; not safe for multiple instances or restarts.

## Current state — V1 delivery in progress (D-029, 2026-12-04)

- **Branch/worktree:** `arena/93c462e8-catercube` @ the V1-delivery commit (see `git log -1`);
  tree clean after commit. Local rounds 6–8 preserved (`5bbf5dc` builder, `bb77444` journey
  completion, `26da312` reconciliation). The owner-reported state (bb77444 / 362 mobile / 62
  smoke) was one round behind; actuals at reconciliation: **`26da312`, 369 mobile tests, 77 smoke
  checks** — verified, not assumed.
- **Version plan:** `docs/VERSION_PLAN.md` (created from the owner directive; V0 = the existing
  APK, excluded; V1 = 25% = the next private synthetic-showcase APK; V2–V4 scoped when started).
  Decision recorded as **D-029** in `docs/DECISIONS.md`. The directive authorizes the single
  planned V1 EAS build once acceptance passes (retry still asks first).
- **V1 acceptance (executed):** skills ledger `docs/SKILL_LEDGER_V1_DELIVERY.md`; monorepo suite
  **865/0** (core 92 + admin 403 + mobile 370); `npm run typecheck` **0 errors**; lint **not
  configured** in workspaces (`--if-present` no-op); real-bundle smoke **77/77**; contrast **9/9
  token pairs ≥ 4.5:1 (computed)**; 320 px raster inspected. Acceptance fixes this round:
  welcome entrance honors reduced motion (`AccessibilityInfo.isReduceMotionEnabled` +
  `reduceMotionChanged`; web `prefers-reduced-motion`), builder chips and reconciliation steppers
  raised to the 44 px touch-target floor. `versionName` → **0.2.0** (conventional package version;
milestone label "V1 — 25%" lives in the release notes, per the round-10 correction);
  `versionCode` stays **2** (banked, unused — the planned V1 build consumes it).
- **V2 STARTED (round 12, planning + first slice only; records corrected round 13):** worktree
  reconciled clean at `123b057` (= the V1 record; preserved, no branch switch). **V2 gate defined
  before implementation** in `docs/VERSION_PLAN.md` — cumulative 50% FRAMING against the six
  verbatim MVP lines (brief §9), deliverable→line mapping + V2-A…E acceptance criteria written
  first; no scope outside the six lines. **Round-13/14 corrections:** invented numeric weights removed
  (the 25%/50% figures are owner milestone labels, D-029); record/review dates (session clock,
  2026-12-04) are distinguished from GitHub/EAS platform timestamps (which read 2026-12-12/13) and
  the chronology conflict is left UNRESOLVED — prose dates are not proof of when anything ran; the
  run ID/build ID/SHA/APK digest are the verifiable facts (full note in `docs/VERSION_PLAN.md`).
  The `toggleCustomization` comment now matches its implementation (selection-only guard; the core
  engine is the authoritative validator). **Planning gate now CONFIRMED (owner):** the qualitative 50% gate is accepted and V1 counts as
  its cumulative base (D-029 addendum). **V2-B stays paused** until (a) the UX remediation PR is
  reviewed and integrated and (b) the V1 usability fixes are verified on-device; the agent must not
  edit app files concurrently with the UX branch and must not trigger a V2 or remediation APK
  build. **Round 23 - versionCode-4 BUILD DELIVERED (owner authorized).** Candidate `21eba77...` verified
  exact (run headSha == candidate == tip; vc 4 in tree); cancelled run `50398118284` resumed by
  rerun (no new commits); owner approved the gate; **EAS build `40de354f-52b4-45c9-887e-af076a1e0a59`
  FINISHED - versionName 0.2.0 / versionCode 4, APK sha256 `8644ef3f...e2a4`** (full record:
  PILOT_RELEASE_PLAN section 5 vc-4 table). No payment/upgrade prompt; not submitted, not
  released. Device checks (incl. vc 3 -> 4 upgrade path) untested until performed; V2-B paused;
  D-012 OPEN; productionAuthReady=false. **Round 22 - versionCode-4 BUILD CANDIDATE prepared
  (NOT built).** One commit on the integrated
  V1 tip: app.json versionCode 3 -> 4 (versionName 0.2.0 unchanged) + records; code trees
  byte-identical to the gated review head b9e3176. Candidate SHA reported to the owner for review;
  gates green at the candidate; push-triggered EAS cancelled per standing direction; build only on
  separate owner authorization of the exact SHA. V2-B paused; D-012 OPEN;
  productionAuthReady=false. **Round 21 - V1 INTEGRATION COMPLETE:** PR #3 merged into 93c at the owner-named head 72faace
  (verified exact; docs-only delta from the fully-gated b9e3176; code trees byte-identical) via
  merge commit `45669715e43bfa7943e2f058f7b82581d38e3e89`. Merge-push CI success (50396456068);
  merge-push EAS run 50396456118 CANCELLED per owner direction - NO APK. versionCode stays 3; the
  round-2 fixes are NOT in any APK until the owner authorizes a vc-4+ build from a reviewed
  candidate SHA. Held round-19 record rebased (8f6dd3a) and shipped with the integration record.
  V2-B paused; D-012 OPEN; productionAuthReady=false. **Round 19 POST-SCRIPT - CI now RED
  branch-wide (fixture time-bomb, zero code cause):** the
  hardcoded `eventDateIso: 2026-12-19T10:00Z` in apps/admin/src/lib/booking-create.test.ts aged
  under the 48h floor on 2026-12-17T10:00Z real time; every npm-test run since fails MUTATION 1/2
  with 422 !== 201 (CI run 50388071124 = the docs-only push; GitHub runs before that were green).
  Fix owner-side/UX-side (clock-relative date or injected nowIso); this session did NOT patch it
  (concurrent-edit discipline) and HELD its round-19 record commit unpushed. **Round 19 - PR #3
  reviewed read-only (all owner focus areas PASS).** Head `ba30f3e`, base
  `47668a0`, CLEAN, head checks success. Additive core model exactly per the round-18 review:
  custom allergy/dietary text NEVER canonicalized (own brief fields, engine test-pinned), custom-
  only allergy rejected (ack path = the only proceed route for any allergy booking), special
  requests length-only + separate record (same words OK as request, REJECTED as customization),
  pricing/safety/lexicon/vendor-ack files untouched, projections additive, vendor ack covers the
  brief, field visibility assigned-only. Gates (temp worktree): typecheck 0, core 102/102, mobile
  429/429, smoke 108/108; admin 401/2 sandbox-only = clock-drift on the two mutation-proof tests
  (hardcoded 2026-12-19 event vs sandbox clock 2026-12-18T21:02Z < 48h) - IDENTICAL at base
  47668a0, GitHub CI green on both heads: NOT a PR regression. Limitation recorded: allergen words
  in a special request do not raise safety flags (caterer-confirm framing instead). PR NOT merged;
  V2-B paused; no EAS. **Round 18 - custom dietary data: technical review delivered (read-only).** No UX follow-up PR
  exists yet on the remote. `docs/TECHNICAL_REVIEW_CUSTOM_DIETARY_DATA.md` records the verified
  seams (allergen lexicon + rejection paths, free-text-alone-insufficient rule, option allowlist,
  in-memory persistence, `projectBookingForPrincipal` scoping) and the safe ADDITIVE model:
  per-dish optional `note` (never parsed into the option allowlist; safety-scanned; quote-neutral)
  and unrecognized allergy/dietary reports stored OUTSIDE the canonical `allergens[]` with an
  additive critical ack-required flag reusing `acknowledgeVendorAllergyBrief`; visibility = author
  + assigned vendor/crew/supervisor + admin, null for everyone else. Review checklist in the same
  doc applies when the PR lands (this session reviews, does NOT merge). **Standing:** V2-B paused;
  no overlapping mobile UI edits by this session; no EAS; a new APK requires owner separate
  approval + versionCode > 3 + recorded reviewed candidate SHA (PILOT_RELEASE_PLAN section 7).
  **Round 17 - REMEDIATION BUILD DELIVERED:** PR #2 verified (head `9cb5ee0` exact, versionCode 3
  in tree, MERGEABLE/CLEAN, head checks success) and merged into 93c via the PR merge commit
  `da5df7a` (V2-A preserved; no app-source edits from this session); the integration push created
  the single authorized run `49950854978` (headSha verified = merged SHA); the owner approved the
  eas-pilot gate; **EAS build `898a6b48-a687-4fee-b6d0-7d8901ac89f2` FINISHED - versionName 0.2.0
  / versionCode 3, source `da5df7a`, APK sha256 `df5fab7f...1314`** (full record:
  PILOT_RELEASE_PLAN section 5 remediation table). Device checks (incl. the vc 2 -> 3 upgrade
  path and the four remediation fixes) remain untested until performed; V2-B paused.
  **Round 16:** PR #2 EXISTS (`arena/4457c257-catercube`, HEAD `0e998d1`, base = this branch,
"V1 usability remediation (D-030)", REVIEW ONLY). Inspected READ-ONLY; DIRTY diagnosis: 3
add/add-adjacent doc conflicts (`DECISIONS.md`, `PROGRESS.md`, `SESSION_HANDOFF.md` — our round-15
gate-confirmation records vs the PR's D-030/remediation records; merge base `c3928c3`; all
app-source files merge cleanly because the PR includes V2-A). **Integration order (when
authorized): resolve the three record conflicts by KEEPING BOTH sides' additive records (ours =
50%-gate confirmation + V2-B gating; theirs = D-030 + remediation), re-run gates, report the
post-integration SHA.** Behavior to preserve at integration: V2-A customization (tests + chips +
OrderedMenuCard), dispatch simulation semantics, reconciliation invariants + note gate,
reduced-motion tracker, disclosure sentence byte-preserved, core authorization (no core file in
the PR). The V2-B acceptance/regression checklist is PREPARED at
`docs/V2B_ACCEPTANCE_CHECKLIST.md` (not implemented; starts only after the independent UX audit +
owner on-device verification). Pre-integration SHA now `c3928c3` (our side) / `0e998d1` (PR head).
  **V2-A implemented:** menu-customization selection through the REAL core seam (builder option
  chips → `menuSelections[].customizations` → `booking.selectedCustomizations` → caterer
  `OrderedMenuCard`); engine-only validation proven by test. Gates: typecheck 0; monorepo 905/0
  (mobile 387); smoke 81/81; evidence `eventbuilder-customization.html` + 320 px raster. Skills
  ledger `docs/SKILL_LEDGER_V2A_MENU_CUSTOMIZATION.md`. **NO V2 EAS build requested** — awaiting
  owner authorization after scope/implementation gates; docs pushes' auto-triggered gated runs are
  cancelled unapproved. V1 device checks: untested until performed. Next slices: V2-B decision
  paths, V2-C stage checklists, V2-D sandbox payment view, V2-E ratings start.

## Known limitations / honest gaps
- **All three booking routes and both payment routes accept bearer credentials** (list, actions,
  create/preview, payments GET + POST — the POST strictly sandbox-simulation), and the phone has
  its **first write affordance** (S21). A phone still cannot read the cross-tenant queue, change
  vendor trust, or reset the sandbox with its access token — all three admin capabilities are
  fail-closed for bearers until a legitimate staff/admin directory mapping exists (see "Immediate
  next actions" for the exact list). There is still **no mobile payment or create UI** by design,
  and native-device verification of the write affordance is outstanding.
- **Re-acknowledgement has no duplicate guard** (pre-existing behavior: a second vendor
  acknowledge succeeds and appends a second audit event). Pinned by a test in Session 17;
  deduplicating it is a semantics change needing a decision.
- **The `/me` check runs on session entry only.** A suspension or role change mid-session is enforced on the next launch, not live; there is no background re-check, and access-token expiry while the app is open surfaces as `unauthorized` without an automatic refresh-then-retry on this path.
- **No headless browser in this sandbox** (`npx playwright install chromium` fails; only GitHub/npm/PyPI hosts are allowlisted). Visual/rendering verification is code-level plus static guards only. Do not claim screenshot review.
- No iOS Simulator / Android Emulator. Native gestures, VoiceOver/TalkBack, safe areas and offline behaviour remain untested.
- Sandbox state is in-memory: a server restart resets bookings (fixtures are re-seeded). Not a persistence bug to "fix" without a database.
- Safety lexicon covers 12 common allergens with Indian-menu aliases; it is explicitly **not exhaustive** and needs advisor review before production.
- No rates, GST, deposit, refund or cancellation policy is approved; all commercial text states this plainly.

## Open owner blockers (do not guess or hardcode as settled policy)
- **D-004 / D-005:** launch city/service radius in India, first languages, legal entity, launch vendor/fleet/staff/supervisor capacity, max guest count.
- **D-006:** commercial rates, GST/tax treatment, advance/balance schedule, vendor commission/payout timing, cancellation/refund policy.
- **D-007 / D-008:** India OTP/auth, payment gateway, maps, messaging, masked-calling, private media storage contracts; stage-photo consent/retention; **review of the client-facing allergy safety wording**.
- **D-012:** mobile API authentication approach (see above).
