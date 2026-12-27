# CaterCube visual direction note — current system + derivation history

**CURRENT (Session 37, 2026-12-14) — "deep harbour": one hue, wide value range, photography as the
second voice.** The palette and its measured rationale live in `docs/COLOR_STUDY_S37.md`; this note
records the visual system that uses it.

- **Surfaces alternate in value.** Paper `#FBFDFD` (raised sheets) → canvas `#EDF2F4` (app ground) →
  ink `#081014` (hero band, event stubs, totals). Depth is a luminance step, never a shadow.
- **One hue, two ends.** Brand petrol `#0B3A46` for actions and links; `#5FE3C8` is the same hue's
  bright end for the current stage, the completed rail and live dots on ink; `#0A6F5F` is its
  light-surface twin for small signal labels ("Next step"). Nothing else is coloured except real
  statuses (safe/warn/danger), always with words.
- **The spatial treatment (one per screen).** The host hero is the ordered dish photograph above a
  solid ink panel that laps it — the image gives material and depth, the panel guarantees legibility.
  Fallback is a plain ink tile (reduced transparency, unknown preference, missing asset). No
  gradients; no translucent type over imagery anywhere else in the app.
- **Type as illustration.** Newsreader 400/600 for display (42/44 at the top of the scale, tracking
  −1.0), IBM Plex Sans 400/600 for everything operational, tabular figures for money and counts.
  Both OFL 1.1, bundled locally.
- **Hairline sheets, not card grids.** Sections share one left edge with hairline separation; the one
  instruction on a screen ("Next step") is set as type with a signal label.
- **Motion and state.** 120/180/240 ms tokens; press feedback scale 0.98 + tone change on primary,
  secondary, chip and CTA; reduced-motion gating unchanged.

**Status: awaiting owner approval of the live preview. No merge, no APK/EAS, no V2-B.**

---

## Superseded history


**CURRENT (Session 36, 2026-12-14) — "alive but on-task": the ink-tile system.** Session 35 was
rejected as lifeless. The concept now comes from research into seven reference products
(`docs/UX_BRAND_RESEARCH_S36.md`): they share one surface rhythm, type that does the shouting, a
single chromatic voice, whitespace as material, and *interaction completeness* rather than more
widgets.

- **The signature: alternating surfaces.** The welcome opens on a full-bleed **ink band** (mark +
  42 px Newsreader headline), the host Overview is an ink hero tile (date, `80` guests at 44 px,
  venue, stage rail, live status) followed by a light sheet, and every event card in the
  caterer/crew/supervisor views opens with the same ink stub (guest figure, place, state). Ink is
  `#0b1114` with one raised step `#151d21`; elevation is a luminance step, never a shadow.
- **One hue, two ends.** Brand petrol `#0f4150` on light surfaces; `brandBright #7fe0cf` on ink
  (12.2:1) as punctuation — current stage, completed rail, live status dot. `brandBrightInk
  #0b4b45` is its light-surface twin for small labels (10.0:1). Status only ever appears on real
  states, and always with words.
- **Type as illustration.** Newsreader 400/600 for display/titles (tracking tightens with size:
  −1.0 at 42 px); IBM Plex Sans 400/600 for body, controls and every figure (tabular). New roles:
  `displayXL` 42/44, `titleL` 28/33, `numericHero` 44/46 (−1.6 tracking), `bodyLarge` 18/27,
  `labelSmall` 12/16.
- **Whitespace over boxes.** Nested card borders are gone from the Overview: menu, estimate and
  safety are hairline-separated sections sharing one left edge on a single white sheet. The
  "Next step" instruction is type, not another grey box. Radii: 8/12/16/22.
- **Interaction completeness.** Motion tokens 120/180/240 ms, eased; pressed feedback (scale 0.98 +
  tone change) on primary, secondary, chip and CTA controls; reduced-motion still gates every
  entrance animation; disabled and error states keep their written reasons.
- **Honesty untouched.** Every dark tile carries the same words as before — synthetic venue,
  demo caterer, pilot city, "sent to the caterer — awaiting response". No invented imagery.

**Still not approved by the owner; no merge, no APK, no EAS, no V2-B.**

---

## Superseded history


**CURRENT (Session 35, 2026-12-14) — "coordinated service", one cool system.** This is the
candidate awaiting owner approval; everything below it is history. The Session-34 neutral build
was **not** approved, and the brief's house rules removed the last warm/editorial traces.

- **Palette (single source of truth `apps/mobile/src/tokens.ts`, "v5").** Cool neutrals and one
  brand hue: `canvas #eef1f3`, `surface #ffffff`, `subtle #e6eaee`, `brandSubtle #e2ecef`,
  `border #d8dee4`, `borderStrong #6f7883`, `ink #12161a`, `secondary #4a545e`,
  `brand #0f4150` (pressed `#0b323d`, on-brand white), chrome `#0c0f12`. Status hues appear
  only on real states: `safe #1f6b45` / `safeBg #e3efe7`, `warn #7a4a00` / `warnBg #f6ecdc`,
  `danger #9b2c1f` / `dangerBg #fbeceb`. No warm ground (beige/cream/sand/amber/terracotta/
  orange-brown) exists in the system, and no gradient, glow, blob or ornamental shadow.
- **Type.** Display/title/section = **Newsreader** 400/600; body/caption/label/control/numeric =
  **IBM Plex Sans** 400/600, tabular figures for money and counts. Both OFL 1.1, bundled as
  `.ttf` under `apps/mobile/assets/fonts/` and loaded by `src/font-loader.ts` (no network fonts,
  no `@expo-google-fonts` runtime fetch). Fraunces — the previous display face — is banned by the
  brief and is gone from the code. Nine named roles only; no ad-hoc font sizes in screens.
- **Composition rules.** (1) One **status line** per card, written as dot + words — capsules with
  icons are gone. (2) Progress is a **vertical rail**: 18 dp markers (check = complete, filled
  brand + core = current, open ring = pending), hairline connectors that take the brand hue only
  behind completed stages, and `— now` in the current label so state never rests on colour.
  (3) Facts are **label-over-value rows**; sentences live in the two "what this can't do"/terms
  blocks, where honest contract copy belongs. (4) Money rows hand the label the leftover width and
  never shrink the figure. (5) Controls are ≥44 dp (primary 52 dp, guest field 56 dp); the
  guest-count control is type-exact with ±1 and ±10, clamped to declared bounds, so 100 guests
  never needs 100 taps. (6) No uppercase eyebrows, no `·`/`•` meta rows, no decorative numbering
  (the only numerals are the four-step journey and the eight planner steps, both real sequences),
  no decorative rules or coloured side borders.
- **Where the system is applied.** Welcome, app bar + persona switch, host Overview, Requests and
  the event timeline, planner steps 1–8 (caterer/dish/guests/venue/dietary/safety/quote/terms),
  caterer Requests (brief-before-ack), My Kitchen, crew and supervisor job cards, equipment
  return and discrepancy sign-off. Status colours remain limited to pending/complete/warn/danger
  states; every one of them also carries words.
- **Verification.** Contrast computed for all 34 pairs (`.rendercheck/contrast.mjs`, 0 failures;
  body ≥ 4.5:1, control borders ≥ 3:1); 320/360/390 renders plus 853-px-wide PNGs in
  `docs/ux-audit/after/`; smoke 131/131 on the real bundle; unit tests 450/450. Native fonts,
  TalkBack, text scaling, gestures and device rendering are **not** verified.

---

## Superseded history


**SUPERSEDED (Session 34, 2026-12-14):** the owner reset the approach after rejecting
the Session-33 preview. The current candidate system is **neutral surfaces + ONE deep
green brand hue + status colours only on statuses**, specified in
`docs/UX_SCREEN_AUDIT.md` (screen-by-screen) with tokens in `apps/mobile/src/tokens.ts`.
This note remains as the palette-derivation history for both earlier treatments.

**Thesis: “CaterCube — hospitality with operational confidence.”**
Warm enough to belong to food and events; structured enough to trust with safety, money and
supervised service. Status: **PROPOSED — awaiting owner approval.**

**Superseded by Session 33 (same thesis, one system):** the owner rejected the A/B
Editorial/Journal toggle and required a single substantial system with deep green / warm
ivory / restrained turmeric and food-led imagery, applied across every V1 screen. The
implemented single system is described in `SESSION_HANDOFF.md` Session-33 and lives in
`apps/mobile/src/tokens.ts` (green `#17432e`, ivory `#f8f2e3`, turmeric `#8a5200`/`#e8a33d`,
Fraunces + IBM Plex Sans, `brandSoft` role surfaces, pressed `#0f2f20`). The two-treatment
tables below are kept as the audit history of how the palette was derived; they are NOT the
current candidate. The approved cube logo remains preserved with its clear space.

## Shared locks (identical in A and B)

- **Logo/icon:** provided files, geometry unchanged, used at current clear space.
- **Brand anchor:** near-black `#0d0d0b` and warm ivory `#f4f1ea` (owner-supplied mark colors)
  remain the brand surface pair; primary CTA stays near-black with ivory text.
- **Semantic status tokens unchanged:** safe `#14532d`/`#dcfce7` (8.3:1), warn `#92400e`/
  `#fef3c7` (6.4:1), danger `#991b1b`/`#fee2e2` (6.8:1) — safety colors are not art direction.
- **Behavior, copy, disclosures, demo markers:** byte-identical; treatments change presentation
  tokens only (plus one presentation-only stage-progress element).
- **No gradients, no glow, no pill/card forests, no random badges, no decorative animation,
  no emoji labels** (anti-template redlines from `visual-review-and-anti-slop.md`).
- **Touch targets ≥ 44×44; WCAG AA text contrast computed on the actual tokens** (values below).
- **Type is locally bundled and OFL-licensed** (npm-bundled font files, no runtime CDN, no
  telemetry) — license recorded in the skill ledger.

## Treatment A — Hospitality Editorial (recommended)

Warm, composed, food/event-led; expressive title typography; quiet utility surfaces.

| Layer | Token draft | Contrast evidence |
| --- | --- | --- |
| Display face | **Fraunces** (variable, OFL) — soft, warm serif with editorial character | — |
| Body/UI face | **Inter** (OFL) — quiet, legible utility | — |
| Canvas / surface | `#faf9f6` / `#ffffff` (unchanged base) | text `#141413` on canvas 15.4:1 |
| Subtle / brand | `#f4f1ea` / `#0d0d0b` (unchanged) | on-brand `#f4f1ea` 17.6:1 |
| Secondary text | `#4a4a44` (unchanged) | 8.47:1 on canvas |
| Action accent (restrained) | **clay `#8f4b2e`** — stage markers, active-tab underline, focus ring, link text on light surfaces only | 6.21:1 on canvas, 5.79:1 on subtle; ivory-on-clay 5.79:1 |
| Rules | `#dfd9cd` hairline (unchanged) + clay 2 px accent rule on the active section header | — |
| Radius / spacing / touch | 8/10/14 + 6/10/16/22 + 44 (unchanged rhythm) | — |

**Hierarchy by task:** serif display for the moments that carry hospitality (welcome headline,
event date, screen titles, estimate figure); sans for everything operational. Section labels set
small and quiet with a clay rule — never all-caps badge strips.
**Memorable moment:** the event journey told as an **editorial stage strip** (Plan → Review &
safety → Simulated send → Track) on the welcome screen and as a slim stage ribbon on the
workspace card — food/event storytelling through type and rule, not imagery.
**Imagery:** none approved in-repo; treatment is deliberately complete without photography. If
the owner later approves food/event material, it slots into the welcome + event-card header only.

## Treatment B — Modern Service Journal

A little more operational structure; stage progress emphasised; ruled, journal-like surfaces.

| Layer | Token draft | Contrast evidence |
| --- | --- | --- |
| Display face | **Archivo** (OFL) — tight, modern grotesque | — |
| Body/UI face | **IBM Plex Sans** (OFL) — operational, tabular-friendly figures | — |
| Canvas / surface | `#f7f6f2` cool-paper canvas / `#ffffff` | text `#141413` on canvas 15.0:1 |
| Subtle / brand | `#efeee9` / `#0d0d0b` | on-brand unchanged 17.6:1 |
| Secondary text | `#4a4a44` (unchanged) | 8.47:1 on canvas |
| Action accent (restrained) | **service blue `#1e4e8c`** — stage rail, active tab bar, focus ring, status-adjacent links on light surfaces only | 7.90:1 on canvas, 7.38:1 on subtle; ivory-on-blue 7.38:1 |
| Rules | slightly stronger `#d6d1c4` journal rules (non-text, structural) | — |
| Radius / spacing / touch | 8/10/14 + 6/10/16/22 + 44 (unchanged rhythm) | — |

**Hierarchy by task:** grotesque display tightened for scan-ability; **stage progress is the
spine** — a numbered service rail (01–04) appears on welcome, workspace and the planner header;
figures (estimate, guest count) set in tabular numerals.
**Memorable moment:** the **stage rail** — the operational story of the event is always one glance
away, like a service run-sheet.
**Imagery:** none; structure and rules carry the identity (same imagery stance as A).

## How the owner switches directions (preview mechanics)

Both treatments live in **one** Expo web preview. `tokens.ts` reads the active treatment at module
load (web: `?direction=` / stored choice; native default = A until approval). Switching =
instant page reload into the other treatment — no duplicated components, no behavior change,
no state machine touched. The toggle is a clearly-labelled **review control, web demo only**.

## Deliberately rejected (with reason)

- Gradients / glow / blurred washes — anti-template redline, owner-forbidden.
- Generic card grids for the journey — journey uses rules/stage strip (A) or rail (B) instead.
- Random badges, emoji, all-caps label strips — redline.
- Decorative/looping animation — motion only where it confirms action; welcome motion stays as
  built (reduced-motion aware) and is not extended.
- Copying any Swiggy visual language — explicitly prohibited (D-020 A2).
- Invented photography — no approved assets; would fabricate brand material.

## Implementation & verification status (2026-12-23, Session 33)

The **single** Session-33 system is implemented across welcome, host (My Events, event
overview, persona switcher, planner), caterer (Orders), field crew and supervisor screens:
palette + Fraunces/Plex type roles in `tokens.ts` (DirectionToggle removed), App shell
(green header, serif titles, brand labels, turmeric next-step rules, green active tabs),
food thumbnails on menu rows and planner dish rows (4 generated dish photos, honest
generic food styling, no stock-model claims), welcome accent rule + serif journey
numerals, single-palette contrast suite rewritten.

Gates after the redesign: typecheck **0**; tests **954/954** (contrast suite: 31 pairs,
all ≥4.5:1, defect pin 1.24 < 3 held); live smoke **115/115** (incl. food-imagery check);
rendercheck contrast **28/28**; all render scripts exit 0; `npm audit --audit-level=high`
0 vulnerabilities; rasters at 320 px (all 853 px wide — no horizontal overflow) personally
inspected for welcome, overview, dishes, My Events, switcher, caterer Orders, crew and
supervisor views; 390 px welcome/host re-checked; equipment-return counters verified
programmatically (image-delivery pipeline was partially wedged that session).

Fidelity limits (stated, not hidden): the preview is an esbuild + react-native-web bundle
of the same App sources — not Metro, not a native build; static rasters prove
structure/copy/colour at phone width only; native body typography is system-font until
the post-approval native pass; TalkBack, larger text, gestures, safe areas and every
device-checklist item stay PENDING (no APK authorized). The web a11y fix from Session 32
(explicit `aria-checked`/`aria-selected` alongside `accessibilityState`) is retained.

## Open owner decisions

1. Approve **this single direction** (or direct changes) by inspecting the live preview.
2. Approve the OFL type pairing **Fraunces + IBM Plex Sans** for the product.
3. Ratify the food-imagery approach (generated dish photos in the sandbox demo, clearly
   synthetic-fixture content; swap for commissioned photography later if desired).
4. After approval: full native per-component type pass + any build preparation (separate
   authorization; versionCode > 4 would be required for any APK).
