# UX finishing pass — S44 report

Owner feedback round 2, implemented at commit **`b6e3a43`** on `arena/4457c257-catercube`.
Per-item plan and followable session instructions: [`UX_FINISHING_PASS_S44_PLAN.md`](./UX_FINISHING_PASS_S44_PLAN.md).

Build identity of the preview serving on :8080:

- commit `b6e3a43` (`workingTree: clean`), build stamp `20261228114408`
- `live.js` 3 561 646 B, sha256 `60b1accdafe05bfd1785a46f496a5d46b9d7b4bb2e63e64c8f2388e4aabb68a4`
- routes `/` and `/gallery` both 200

## What changed

**Icon family (all seven items depend on it).** `apps/mobile/src/icon.tsx` rewritten as one
flow-drawn set — 20 glyphs, no enclosing boxes, no `position: absolute`, no dependency, no emoji.
Every call site stopped wrapping glyphs: the tab bar, the stage rail and the dark tracking summary
now place the glyph itself on the surface. The rail still carries `Done` / `Now` / `Upcoming` words
and a weight change, so its state is never colour-only.

**1 — Dark tracking summary.** The 50 dp bordered plate is gone. The band is a composed header:
the cloche at 34 dp, a faint scatter of plate/cutlery/pot to its right, then four labelled facts
with their own glyphs — calendar + date, people + guests, pin + venue, pot + caterer. The empty
half of the strip is now a designed band rather than dead space.

**2 — Facts and the icon set.** Date, guests, venue and caterer all carry icons in both the summary
and the event card in Requests. No icon in the app is presented in a box, plate or chip; the stylised
vendor emblem stays (it is a synthetic logo image, not an icon).

**3 — Dish rows and the photo decision.** Written decision in the plan doc §3: illustrative
photography **yes** on the planner's menu step, **no** on Overview (owner rule stands). Each dish is
now a card — unselected cards are quiet with a hairline divider, the chosen dish flips to the ink
field with cream text, a filled brand ring holding a dark check (9.30:1) and an uppercase
**Selected** word (9.30:1). The options and free-text request sit on a paper inset inside the chosen
card, so contrast survives the dark surface. The step says in words: "Photos are illustrative only
— not the caterer's own dishes."

**4 — Guest count.** Rebuilt as an invitation rather than a form: "A table for", a 46 dp tabular
count on an 84 × 2 dp brand rule, "guests" beneath, 52 dp round ±1 buttons either side, and the
ten-at-a-time shortcuts as words (`− 10`, `+ 10`). All behaviour preserved — exact entry, commit on
blur/return, clamping to 30–250, ±1 disabled at the bounds.

**5 — Notifications.** New `notice-banner.tsx`: floating card with a soft shadow, icon disc, bold
title and detail; 220 ms slide (translation only — legibility never depends on the animation);
swipe **up** past 34 dp or a fast flick dismisses it; a 44 dp close button always works; successes
retire after 7 s, errors never do. Errors are `role="alert"`/assertive, successes a polite live
region. Both existing banners now route through it.

**6 — The estimate as a literal receipt.** `estimate-receipt.tsx` rebuilt: warm paper slip, inset
burnt-orange hairline frame, an ornate flourish at the head and foot (curls, dots, diamond), a
kicker, uppercase title, byline, dotted-rule Guests section, a ledger with dotted leaders, a double
rule, an uppercase total and the caveat as small print, over a serrated canvas-coloured torn foot.
Long item labels stack — description on one line, amount led to on the next — so no engine can push
an amount off the slip. Pricing is untouched: 30–250, exact entry, ±1/±10, `Configurable tax
estimate`, 60 guests ⇒ ₹84 370, 80 ⇒ ₹73 514.

**7 — Scatter motif, second and serious attempt.** `ScatterBand` closes every tab's scroll content:
seven kitchen marks from the same glyph family at deliberately uneven sizes, 0.34–0.52 opacity,
flanked by short brand hairlines, hidden from assistive tech. It never sits behind text — that was
the failure of the first attempt — and the hero carries its own small scatter.

## Gates

| Gate | Command | Result |
| --- | --- | --- |
| Typecheck (all workspaces) | `npm run typecheck` | pass, silent |
| Tests (repo) | `npm test` | 105 / 403 / 469 pass, 0 fail |
| Lint | `npm run lint` | pass |
| Live build | `node build-live.mjs` | `commit b6e3a43 (clean)`, stamp `20261228114408` |
| Interaction smoke | `node smoke-live.mjs` | **132 / 132** |
| Contrast (composited) | `node contrast-finishing.mjs` | **38 pairs, 0 fail** |
| Preview | `node serve-live.mjs` | `/` 200, `/gallery` 200, served `live.js` sha matches the build |

New contrast pairs added this pass: dish name/meta/`Selected` on ink, the check glyph on the brand
ring (9.30), the unselected ring boundary, banner title/message/close, and the banner's safe/danger
disc glyphs. The receipt ornament and torn foot are recorded as decorative, not asserted.

## Pass / Fail / Not tested

| # | Item | Result | Why |
| --- | --- | --- | --- |
| 1 | Dark summary, no box | **Pass (layout) / Not tested (glyph fidelity)** | Plate removed, band composed, four facts; rendered 320/360/390. The static rasteriser draws glyphs as bars, so icon *drawing* can only be judged in the live preview. |
| 2 | Facts + icon set, no plates | **Pass (layout) / Not tested (fidelity)** | No container around any glyph anywhere; `/gallery` lists the full set. |
| 3 | Dish cards + photo decision | **Pass** | Selected/unselected differ by surface, weight, glyph and word; paper inset keeps contrast; caption present. |
| 4 | Guest count | **Pass (composition) / Not tested (typing on device)** | All bounds logic unchanged and unit-tested; visual composition rendered. |
| 5 | Apple-style banner | **Pass (render) / Not tested (swipe on hardware)** | Slide, timer, close and roles implemented; a mouse drag maps to the responder on the web surface, a finger does not exist here. |
| 6 | Literal receipt + ornament | **Pass** | Slip structure, head/foot flourish, stacked long items, double rule, torn foot; nothing clipped at 320. |
| 7 | Scatter motif | **Pass (layout) / Not tested (live feel)** | Band renders on every tab, aria-hidden, never behind text. |

**Not tested, stated plainly:** native device / APK, screen reader output, reduced-transparency
settings, physical touch targets, swipe gestures on hardware, tablet layout, and the appearance of
the new icons and banner motion inside a real browser (this sandbox has no browser; the preview is
served but was verified by HTTP, bundle hash and the render harness, not by pixels).

**Evidence:** `docs/ux-audit/finishing-s44/` — 12 width renders plus `s44-dishes-320.png`.

**Still open (deliberately, for the next turn):** the owner's review of the seven items in the live
preview; no build, APK, EAS run, merge or V2-B work has been started, and none will be without
explicit approval.
