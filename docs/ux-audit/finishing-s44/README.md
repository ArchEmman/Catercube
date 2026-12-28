# Frozen V1 screens — S44 evidence set

These are the frozen screens for **V1 design freeze revision 1** (app commit `5393163`). They are
renders of the real components with the project's own tokens — no mockups, no generated images.
The spec of record is [`docs/V1_DESIGN_FREEZE.md`](../../V1_DESIGN_FREEZE.md).

| File | Screen | Width |
| --- | --- | --- |
| `s44-overview-320/360/390.png` | Host Overview — dark summary with four icon+word facts, stage rail, next step, event record, safety brief, menu, CTA, limits, scatter band, tab bar | 320 / 360 / 390 dp |
| `s44-caterers-320/360/390.png` | Caterers — two synthetic fixtures with disclosures, then the literal estimate receipt (flourish, guest control, ledger, torn foot) | 320 / 360 / 390 dp |
| `s44-requests-320/360/390.png` | Requests — dark tracking card (date/guests/venue/caterer + rail), live timeline, safety brief | 320 / 360 / 390 dp |
| `s44-planner-320/360/390.png` | Planner — progress (`0 of 8 steps done`, connected 8-step rail, `Step 1 of 8 · The kitchen`), acts and step headers | 320 / 360 / 390 dp |
| `s44-dishes-320.png` | Planner menu step with two dishes chosen — ink selected cards, paper option inset, `Selected` word, illustrative-photo caption | 320 dp |

## What these renders prove — and what they do not

Prove: structure, DOM/copy order, spacing, wrapping and computed colours at the stated widths.

Do not prove: icon drawing fidelity (the static rasteriser draws glyphs as bars), native
iOS/Android layout, screen-reader output, reduced transparency, physical touch targets, swipe
gestures or tablet layout. Icons and motion are judged in the live preview (`:8080`); everything
native remains **not tested** and is stated as such in the freeze document.

## Regenerating

```
cd .rendercheck
node render-finishing.mjs
for w in 320 360 390; do for s in overview caterers requests planner; do
  node rasterize.mjs out/fin-$s.html ../docs/ux-audit/finishing-s44/s44-$s-$w.png $w 2
done; done
node render-dish.mjs && node rasterize.mjs out/s44-dish.html ../docs/ux-audit/finishing-s44/s44-dishes-320.png 320 2
```

Regenerate only as part of an approved change; a new revision also requires
`node .rendercheck/freeze-manifest.mjs`.
