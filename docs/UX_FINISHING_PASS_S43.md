# V1 finishing pass — session 43

Status: **proposed, awaiting owner visual review.** No build, no merge, no V1 scope change.
App branch `arena/4457c257-catercube` (base `c3928c3`), work order from
`docs/UX_FINISHING_BRIEF.md` on `arena/e4382f25-catercube` @ `2e9d951a878371a0b7171acc9b0528417485d76c`.

The warm cream / near-black / burnt-orange language is kept and refined. No purple, no all-orange
reskin, no new palette: `ember` (`#b23f14` brand, `#1b1310` field, `#faf3ea` canvas) is unchanged and
so are the semantic green/cherry/amber roles.

---

## 0. Reconnaissance, before any edit

| Item | Value |
| --- | --- |
| Branch / HEAD | `arena/4457c257-catercube` / `1fed418` ("S42 … marigold & espresso"), worktree clean |
| App source touched | `apps/mobile/App.tsx`, `src/{motif,icon,first-journey-screens,event-builder-screens,guest-count-control}.tsx`, new `src/estimate-receipt.tsx` |
| Tokens | `apps/mobile/src/tokens.ts` — `ember` palette active, `SEMANTIC` shared (safe `#146b3a`, warn `#8a5300`, danger `#a4142c`) |
| Icon family | `src/icon.tsx` — one View-drawn family (no font/SVG dependency). Already had `check, chevron, plus, minus, ring, dot, bang, calendar, store, doc, list, pot, box`. **Added** `people, pin, send, route, cloche, shield` in the same stroke grid. No dependency installed. |
| Fixtures | `@catercube/core` `DEMO_VENDORS` — exactly two synthetic fixtures (Dakshin Heart Kitchens, Konkan Leaf & Heritage Caterers). Both render; nothing added. |
| Navigation | `src/navigation.ts` — host: Overview, Caterers, Requests (unchanged); vendor/crew/admin sets untouched. |
| Shared components | `StageMark`/`StateWord` (motif), `EventTimeline`, `GuestCountControl`, `EventOverviewCard`, tab bar in `App.tsx`. |

Reference pack re-fetched and decrypted for this session: **129 images**, 31,862,719 B, including the
eight newest finishing captures. They were inspected as images (not filenames) before coding.

## 1. The eight areas

### A. Tracking summary + dark surface — done
`inkStub` is now two aligned fact rows: a `people` icon before the headcount and a `pin` icon before
the venue, both decorative (the words name the content) and hidden from screen readers. The venue
wraps instead of clipping (`flexShrink`), padding is `md/sm` with a hairline above the rail, and the
four-stage rail sits in the same block. No high-contrast card inside the field, no orange display
text. The vertical operations timeline below is unchanged in structure; its markers now use the
shared state language (`StageMark` + words) so the two trackers agree.

### B. Fixture cards — done
Each fixture card leads with `Demo fixture` (sentence case), then the name, cuisines, and two aligned
facts (`Serves 30–250 guests`, `48 h lead time`), then `Simulated approval state` with the shield
glyph. Under the list, one disclosure: **“Synthetic demo fixture · no real verification, rating,
booking or fulfillment.”** No rating, review, hygiene, licence, badge, availability, booking count or
photo was added. Both fixtures are the existing ones.

### C. Estimate as a receipt — done, with the prototype comparison
`src/estimate-receipt.tsx` renders the same numbers the sandbox always produced (menu subtotal,
pickup/logistics, serving team, plates, configurable tax estimate, total) with the same caveat, and
the same `GuestCountControl` (exact entry, ±1, ±10, clamping 30–250). Composition: perforation dashes
on the top edge only, a brand-outlined ticket panel around the control with the count as the largest
element at `paper` on `paper` (no orange fill behind labels), a two-column label/amount grid with
tabular figures, one heavier rule at the total, caveat beneath.

**Prototype compared, not assumed:** `docs/ux-audit/finishing-s43/receipt-variant-a-edge-vs-b-band-320.png`
— variant A (sparse dashes) against variant B (solid 10 dp brand band). B read as a ticket stub,
competed with the "Estimate a quote" heading and pushed the composition toward a payable document;
it was deleted from the source. No payment, checkout, receipt number, due date or GST claim exists.

### D. Navigation — done
Same three host destinations. Icons keep one family and one optical size (20 dp) inside a 34×24
plate; the active tab gets the slim 28×2 indicator, a `brandSubtle` plate behind the glyph, brand
icon and a 700-weight brand label; idle tabs use `textSecondary` at normal weight. No filled orange
rectangle behind the tab. `role="tab"` + `selected` state and 54 dp item height are unchanged.

### E. Hero mark — done
The stacked-rules "sunrise" is gone. The hero now carries a **cloche (serving dome)** mark at 44 dp
inside a 72 dp brass-ringed plate (`Icon name="cloche"`, 1.6 stroke); the overview field carries the
same mark at 30 dp in a 50 dp plate. Both are non-interactive and hidden from assistive technology.
The supplied CaterCube cube/logo PNG is untouched (still on its brass plate).

### F. Planner active step + descriptive progress — done
The rounded leading stripe, the tinted band and the numbered disc are gone. An act is now a quiet
heading: `Act 1` (sequence text) with the done count on the right, the act title, its range, and, when
live, a 2 dp brand rule across the top edge plus "You are here". A step header is `Step 1` +
`You are here` + title — no badge, no tick.

The eight dots are replaced by a **connected rail**: eight state marks joined by 1.5 dp links (li…)
grouped 2 + 3 + 3 at the act boundaries, with the sentence **“Step 1 of 8 · The kitchen”** beneath it
and the existing `0 of 8 steps done` above. States stay square / haloed disc / hollow ring with
Done / Now / no word. The rail is informational: no step is a press target.

### G. Page-level motif — hypothesised, rendered, **rejected**
One sparse row of outlined marks (`cloche`, `pot`, `box`) at low opacity, aria-hidden, muted under
reduced transparency, on the Caterers screen only. Rendered with and without:
`docs/ux-audit/finishing-s43/motif-hypothesis-on-vs-off-320.png`. It sat in the reader's path above
the heading, added marks that compete with the section title, and — decisively — its intended 0.07
opacity cannot be verified in this rasteriser, which drops opacity on these elements, so the shipped
appearance would be an unverified guess. **The component and its wiring were removed from production
code**; only the comparison image remains as evidence. No motif ships.

## 2. Objective checks

**Contrast** — `.rendercheck/contrast-finishing.mjs` reads the `ember` block from `tokens.ts`:
**28 pairs measured, 0 failing.** Highlights: receipt body 18.02, receipt secondary 10.66, ticket
border 5.72 (≥3), count value 18.02, ±1 glyph 5.72, step "now" 5.28, rail label now on the field
9.30, rail upcoming 9.66, nav active label 5.81, nav active icon on tint 4.67, focus ring 7.86,
safe 5.56, danger 6.53, warn 5.61. Decorative items (perforation, hairlines) are listed and not
asserted.

**Layout** — the real App shell was server-rendered and rasterised at **320 / 360 / 390 dp** for all
four screens: `docs/ux-audit/finishing-s43/fin-{overview,caterers,requests,planner}-{320,360,390}.png`.
Line wraps hold (venue wraps inside the dark summary; the disclosure holds three lines at 320;
amounts stay right-aligned with their labels). No horizontal overflow beyond the frame.

**Touch targets** — source-verified: tab item ≥54 dp, ±1 and ±10 buttons 58 dp tall / 44 dp min
width, count field 58 dp, all ≥ 44 dp. Pressed and disabled states exist (disabled at the 30/250
bounds; ±10 clamps). Not device-tested.

**Copy and state truth** — `132/132` smoke checks on the built bundle, including the journey,
fixture honesty, `REQUESTED — simulated only`, "no fixture ids", and the stage label now
`Journey: Plan done, Safety done, Send done, Track now`. `469` unit tests pass.

## 3. Gates (exact)

| Gate | Command | Result |
| --- | --- | --- |
| Types | `npx tsc --noEmit` (apps/mobile) | clean |
| Unit | `npm test` (apps/mobile) | **469 pass, 0 fail** |
| Smoke | `node smoke-live.mjs` | **132/132** |
| Contrast (pass) | `node contrast-finishing.mjs` | 28 pairs, **0 fail** |
| Contrast (palette) | `node contrast-ember.mjs` | 19 pairs, 0 fail |
| Build | `node build-live.mjs` | clean tree, see §5 for SHA |

Two smoke guardrails needed retargeting because the pass changed the copy and the rail's accessible
label: the journey check now matches `Journey: Plan done, …, Track now`, and the fixture check now
requires `Simulated approval state` + `no real verification, rating, booking or fulfillment` while
still rejecting any "verified partner"/rating language. One unit test moved its stage-rail
assertions to `motif.tsx`, where the shared rail now lives; its intent (non-colour cue + full
screen-reader sentence + one icon per stage) is preserved and extended.

## 4. Pass / Fail / Not tested

**Pass** — A tracking summary (people + pin icons, wrapping venue, rail on the dark field);
B fixture cards with simulated-approval wording and the disclosure, no fabricated trust signals;
C receipt composition with exact entry and ±1/±10 preserved and the edge-vs-band comparison recorded;
D nav with one icon family and a non-colour active treatment; E cloche hero mark replacing the
sunrise, logo untouched; F act/step treatment and the descriptive progress rail; G motif tested and
rejected with evidence. No new dependencies. Safety brief, acknowledgements, authorization and
synthetic wording untouched.

**Fail** — none known. If anything below is judged insufficient, it is a "not tested", not a pass.

**Not tested** — native iOS/Android rendering, safe areas, gestures, physical touch targets, dynamic
type/font-scaling on device, TalkBack/VoiceOver announcement order (the accessible names exist in the
DOM; no screen reader was run), reduced-transparency on a real platform (the code path exists but the
browser harness always reports transparency allowed), dark-mode OS surfaces, and the icon glyphs as
drawn — the static rasteriser drops `position:absolute` and `opacity`, so icons and the rejected motif
appear as blocks in the evidence PNGs while the browser shows the real glyphs. Verify icons in the
live preview.

## 5. Preview and identity

- Live preview: the Arena preview on port 8080, served from `.rendercheck/out/` after a clean build.
- Source SHA and bundle hash: recorded in `.rendercheck/out/build.json` and in the handover message
  for this pass (commit `workingTree: clean`).
- Evidence: `docs/ux-audit/finishing-s43/` (13 PNGs: four screens × three widths + two comparisons).

No build, no merge, no scope change. Owner visual approval is the next gate.
