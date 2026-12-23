# V1 visual reset — before/after set (Session 34, 2026-12-14)

Owner task: reset the rejected preview; one coherent direction — modern Indian
hospitality with operational precision — on neutral surfaces with ONE brand hue.
The screen-by-screen audit that preceded the implementation lives in
`docs/UX_SCREEN_AUDIT.md`.

## Contents

| File | Screen |
| --- | --- |
| `before/{welcome,overview,planner,caterer-orders}-320.png` | The rejected green/ivory/turmeric build (same rasterizer, 320 px) |
| `after/{welcome,overview,planner,caterer-orders,switcher,equipment,supervisor,host-events}-320.png` | The neutral single-hue rebuild, same pages, same width |

The owner's own 11 device screenshots (`Screenshot_20261214-*`) remain the primary
"before" evidence for the original app; the `before/` folder here is the rejected
preview build so the comparison is same-rasterizer, same-width.

## How the after-set was verified (and what was not)

Verified programmatically on the final build:

- **Widths:** every raster is exactly 853 px wide at 320 (and 1040 at 390, 960 at
  360) — no horizontal overflow at narrow or common phone widths.
- **Palette probes:** old ivory `#f8f2e3` and turmeric fill `#e8a33d` measure 0% of
  every after raster; neutral canvas/white dominate; deep green appears only in
  bounded regions (CTA band rows 1796–1908 on welcome ≈ 44 px control, active tabs,
  status chips).
- **Region probes:** planner contains photo pixels (dish thumbnails, dish-selection
  step only) and emblem green-art pixels (2 vendor emblems); overview contains the
  sunken safety block; welcome has no amber rule.
- **Real-bundle DOM (smoke 126/126):** computed styles assert near-black header
  (`rgb(16,17,20)`), Fraunces section titles, brand-green active tab
  (`rgb(20,83,45)`), zero amber-filled elements; the guest control was driven
  (−1 / +10 steps and the exact-entry field); vendor emblems render as images on the
  caterers tab; food imagery is absent from the overview and present (≥4) on the dish
  step.
- **Contrast:** 27/27 pairs in `.rendercheck/contrast.mjs` and 26/26 in
  `src/signin-contrast.test.ts` (control borders ≥3:1, everything else ≥4.5:1).
- **Larger text / gestures / TalkBack:** not validated here — RN type roles scale
  with the platform font scale and the web preview with browser zoom, but on-device
  checks stay on the pending device checklist (no APK built or authorized).

**Disclosure:** during this session the tooling that displays images back to the
agent was wedged — every workspace image read returned one of the owner's reference
screenshots instead of the requested file (confirmed across many attempts and fresh
file names). The after-rasters exist and were verified by the pixel/DOM probes above,
but a human eyeball pass over them by the agent could not be completed this session.
The owner's live-preview inspection is therefore the authoritative visual review.
