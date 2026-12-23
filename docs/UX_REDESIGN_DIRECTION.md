# CaterCube visual direction note — two treatments for owner approval

**Thesis (both treatments): “CaterCube — hospitality with operational confidence.”**
Warm enough to belong to food and events; structured enough to trust with safety, money and
supervised service. Status: **PROPOSED — awaiting owner approval.** Nothing here is locked; the
approved cube logo and near-black/ivory mark are preserved in both treatments.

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

## Implementation & verification status (2026-12-23)

Both treatments are implemented as one token/font swap (no behavior fork) behind the preview
`Direction:` control on the welcome screen and workspace header. What the owner can do in the
live preview: switch Editorial ⇄ Journal (welcome re-greets in the chosen treatment), click
through host / caterer / field-crew / supervisor flows on synthetic data, and return to the same
persona+tab after reload.

Gates at implementation: full typecheck 0; **955/955** tests (new pins: journey strip
presentational + `journeyStageIndex` derivation; treatment-B and accent contrast pairs — all
≥4.5:1); live smoke **116/116**; rendercheck (renders, contrast 25/25, mode-check) green;
320 px rasters reviewed (`.rendercheck/out/audit-v1-{welcome,overview,persona}-320.png`).

Fidelity limits (stated, not hidden): the preview is an esbuild + react-native-web bundle of the
same App sources — not Metro, not a native build; static rasters prove structure/copy/colour at
phone width only; native body typography is system-font until the post-approval native pass;
TalkBack, larger text, gestures, safe areas and every device-checklist item stay PENDING (no APK
authorized this session). One web a11y gap was found and fixed: react-native-web ≥0.18 no longer
derives `aria-checked`/`aria-selected` from `accessibilityState`, so screens now emit both
channels (native semantics untouched).

## Open owner decisions

1. Approve treatment **A** or **B** (or direct changes).
2. Approve the OFL type pairing(s) for the product (Fraunces+Inter / Archivo+IBM Plex Sans).
3. Whether to commission/approve any food-event imagery later (not required by either treatment).
4. After approval: full native per-component type pass + any build preparation (separate
   authorization; versionCode > 4 would be required for any APK).
