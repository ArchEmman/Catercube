# V1 redesign — before/after set (Session 35, 2026-12-14)

Owner task: redesign and finish the V1 UI, judged by one rule — a first-time viewer can tell in
three seconds which role they are in, what matters on this screen, and what to do next; each role
completes its V1 job without confusion; the product reads as designed for event catering and
coordinated service, not an AI template.

The screen-by-screen audit that preceded the code is `docs/UX_SCREEN_AUDIT_V2.md` (supersedes
`docs/UX_SCREEN_AUDIT.md`). The system it produced is described in `docs/UX_REDESIGN_DIRECTION.md`
(current section).

## Contents

| File | Screen |
| --- | --- |
| `before/{welcome,overview,planner,caterer-orders}-320.png` | The **Session-33** green/ivory/turmeric build (rejected) |
| `rejected-s34/*-320.png` | The **Session-34** neutral build (also not approved) — kept so the chain of evidence is auditable |
| `after/{welcome,overview,planner,caterer-orders,switcher,equipment,supervisor,host-events}-320.png` | The **Session-37** "deep harbour" system (photo-backed hero, ink stubs, paper sheets), same pages, same width |

| `after-v38/{welcome,overview,planner,planner-errors,caterer-orders,switcher,equipment,supervisor,host-events}-320.png` | **Session 38** — the composition rebuilt: edge-to-edge ink plate, one paper sheet for money and safety, the menu quiet on canvas, planner acts with derived step states. **This is the set the `after/` row above is compared against**: for this pass `after/` is the BEFORE. |
| `after-v38/{overview,planner}-390.png` | The same two screens at 390 px, to check the band, sheet and act rules at a second width. |
The owner's own 11 device screenshots (`Screenshot_20261214-*`) remain the primary "before"
evidence for the original app; these folders are same-rasterizer, same-width comparisons of the
three candidate builds.

## How the after-set was verified — and what it does not prove

Verified programmatically on the final build:

- **Widths:** every raster is 853 px wide at 320 dp (960 at 360, 1040 at 390) with no horizontal
  overflow; the widest content edge measured sits inside the 853 px viewport.
- **Palette:** the warm grounds and accents of the rejected builds (ivory `#f8f2e3`, turmeric
  `#e8a33d`, amber `#8a5200`) measure 0% of every after raster; canvas `#eef1f3` and surface
  `#ffffff` dominate; brand `#0f4150` appears only in bounded regions (primary controls, active
  tab, current-stage marker, rail behind completed stages).
- **Structure probes:** no capsule-style status badge remains in the booking cards (status is a
  dot + words line, or the rail's current row); the planner's money rows keep `₹` figures whole
  beside wrapped labels; the guest control shows a 56 dp typeable field with −10/−1/+1/+10.
- **Ink tiles and the spatial hero (Session 37):** the Overview carries exactly one photograph — the
  ordered dish, above a solid ink panel that laps it by 20 dp — credited in words as an illustrative
  dish photograph of the synthetic demo menu. Text on ink measures 17.76:1 (hero) and 8.51:1
  (caption); the bright brand end measures 12.16:1 on ink and 6.08:1 on light. `contrast.mjs` asserts
  51 pairs (0 failures) and `signin-contrast.test.ts` covers the paper and signal pairs.
- **Real-bundle DOM (smoke 131/131):** the journey runs end to end in the built bundle — host →
  caterer → crew → supervisor — including the safety brief before acknowledgement, the simulated
  dispatch, the equipment return with its required discrepancy note, the supervisor closeout and
  the banner that records it. Copy pins for the sandbox/preview honesty strings are asserted.
- **Contrast:** 34 pairs computed from the shipping tokens (0 failures; body ≥ 4.5:1, control
  borders ≥ 3:1) and 33 assertions in `src/signin-contrast.test.ts`.

**Not proven here:** the raster harness draws with DejaVu metrics (≈2.665× at 320 dp) and does not
expand box-model `padding` shorthand, so these PNGs are evidence for **layout order, overflow and
colour**, not for typeface fidelity — Newsreader renders as a generic sans in them. Native font
loading, TalkBack/VoiceOver, OS text scaling, gesture handling, safe-area insets and real-device
performance remain **unverified**; no APK was built or installed, no EAS run, no merge.
