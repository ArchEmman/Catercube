# UX finishing pass — S44 plan

Owner feedback round 2 (S44). Seven items, each with the owner's words, the research behind the
answer, what this session changed, and — the part the owner asked for explicitly — **followable
instructions for the session that has to finish or review each item**. Anything not yet exercised
is listed as Not tested; nothing here is a claim of native-device or screen-reader behaviour.

Hard gates that apply to every item (unchanged from S43):

- warm cream / near-black / burnt-orange language; no all-orange reskin, no purple, no template;
- V1 scope only: synthetic, local, simulated — no real accounts, bookings, payments, vendor
  approval, fulfilment, live dispatch, live location, price offer or allergen-free promise;
- icons are hand-built Views in `apps/mobile/src/icon.tsx` (no new dependency, no emoji, no
  installed SVG/icon font), **never presented inside a box, plate or chip**;
- 44 dp minimum touch targets, composited contrast measured before it is claimed, state never
  carried by colour alone, 320 / 360 / 390 dp plus larger text inspected on the **live preview**
  (the static rasteriser draws glyphs as bars and must not be used to judge icons);
- reuse shared components; no screenshot-local styling; evidence at a clean commit only.

---

## 1. The dark tracking summary is dead space around a boxed mark

**Owner (screenshot 1):** the space around the hero mark is empty, and the mark sat in a box.
Both are unacceptable.

**Research.** A mark in a bordered plate reads as an avatar or a badge — it frames a logo that is
not a logo, and it leaves the rest of a full-width band empty. Two patterns fix that without
inventing content: (a) place the mark on the surface itself and let it lead a composed header;
(b) give the band a second, quieter voice — a scatter of the same line-art family — so the eye has
somewhere to travel. Material's guidance on elevation-free surfaces and Carbon's iconography
guidance both point the same way: an icon is a glyph, not a container. WCAG 1.1.1 lets purely
decorative marks be ignored by assistive tech, which is what makes a scatter acceptable — it is
never information.

**What changed in S44.** `apps/mobile/src/first-journey-screens.tsx`, the `useMist` header:
the 50 dp bordered plate is gone. The band is now a composed header: the cloche at 34 dp on the
ink field, a faint scatter (plate, cutlery, pot) to its right at ~0.42 opacity, and beneath it four
labelled facts (calendar + date, people + count, pin + venue, pot + caterer). All decorative
glyphs are `accessibilityElementsHidden`; the dates and names are text.

**Session instructions (finish/review).**
1. `cd apps/mobile && npx tsc --noEmit && npm test` — expect silence and 469 pass.
2. `cd .rendercheck && node build-live.mjs` then restart `node serve-live.mjs`, open the preview at
   `/` and select the host identity + an event, so the dark summary is on screen.
3. Inspect at 320, 360 and 390 dp, and once with browser text at 150 %: the mark must not touch the
   top edge, the scatter must never overlap a word, and the four facts must wrap without clipping.
4. Contrast: date/count/venue/caterer already pass as 18.02 / 10.66 on the ink composite.
**Accept if:** no bordered container around any glyph; the band has no empty half; nothing overlaps
at 320 dp or 150 % text. **Fail if:** any glyph sits in a plate, or the scatter reduces legibility.

## 2. Facts need icons — and the app-wide icon set is not good enough

**Owner (screenshot 2):** date, guests, venue and caterer each need an icon; the boxed way of
displaying icons is poor everywhere; the existing set (especially the last stage mark) is weak.

**Research.** The brief's iconography note is the constraint: one coordinated family, drawn from
the same geometry, one stroke weight, no mixed metaphors, no dependency. The previous `icon.tsx`
was a set of boxes with glyphs inside — that is why it read as heavy and why every usage inherited
a box. A flow-drawn set (open polylines, arcs approximated by short runs, no enclosing squares)
reads lighter at 14–18 dp and matches the ticket/receipt language of the rest of the app.
Semantic check for the last stage (`route`): Carbon's progress-indicator model distinguishes
complete / current / incomplete by **label + icon + status text**, never colour alone; the app now
does the same in the rail (`Done` / `Now` / `Upcoming` words plus stroke weight).

**What changed in S44.** `apps/mobile/src/icon.tsx` rewritten: 20 names (`check, chevron, plus,
minus, ring, dot, bang, calendar, store, doc, list, pot, box, people, pin, send, route, cloche,
shield, plate, cutlery`), every glyph an open flow drawing, no `position: absolute`, no container,
all `aria-hidden` (the words beside them name the fact). The rail and the tab bar no longer wrap
glyphs: `motif.tsx` renders the stage glyph naked with weight by state, `App.tsx` renders the tab
glyph naked and keeps the 2 dp rule, the brand colour and the bold label as the active signal.
The tracking summary and the event cards now carry calendar/people/pin/pot facts.

**Session instructions.**
1. Open the preview's `/gallery` route: every glyph is listed with its name at 20 and 32 dp. Judge
   the set there first — the static renders cannot show it.
2. Walk Overview → Caterers → Requests → Plan; confirm no glyph is inside a box, plate or chip, and
   that each fact glyph sits on the same baseline as its text.
3. Check the rail at 320 dp: four glyphs, connector rules, `Done`/`Now`/`Upcoming` words, no plate.
4. Contrast for glyphs used as controls must be ≥ 3:1 (WCAG 1.4.11); text beside glyphs keeps 4.5:1.
**Accept if:** all seven facts are icon+word, no container anywhere, rail readable without colour.
**Fail if:** any box/plate returns, or a glyph is decorative-only where it carries meaning.

## 3. Dish rows: the selected state and the item layout; pictures or not?

**Owner (screenshot 3):** the item layout and the selected state look poor; the earlier "no
pictures" decision is questioned — "or what do you think?"

**The decision, argued.** Two different questions were being answered as one.
*Should the app use photography?* Yes, on the menu step, and only as **illustrative** imagery. A
host choosing food is choosing appetite; a name-and-price list does not do that work. The risk is
fabrication: a photo of *this* kitchen's dish would be a claim the pilot cannot support. The
existing `dish-images.ts` are illustrative assets, not vendor records, so the rule is: show them,
and say so in words at the top of the step. *Should the Overview carry food photography?* No — the
owner rule stands: Overview is status, money and next step, and photos there would compete with the
one thing it exists to say.
*Structural decision:* photographs never touch the selection state. Selection is carried by the
card's surface, the ring, the check and the word "Selected"; imagery is optional decoration beside
the name (and absent for dishes without an asset — the row must still work).

**What changed in S44.** `event-builder-screens.tsx`: each dish is a card. Unselected cards have no
outline (no wall of identical boxes, no divider fence); the chosen dish flips to the ink field with
cream text, a filled brand ring holding a dark check (9.30:1) and an uppercase **Selected** word in
brand-bright (9.30:1). The thumbnail is 56 dp, bordered, and its label already says
"— illustrative photo". Row minimum height is 72 dp; the ring is a 26 dp visual inside a 72 dp
target. The customization block for a chosen dish still sits below the card on paper, so its chips
and free-text field keep their measured contrast.

**Session instructions.**
1. Preview → Plan an event → step 2. Select 3 dishes; confirm each chosen card is ink, the ring is
   filled, the word is present, and the unselected rows keep a clean paper surface.
2. Keyboard/screen-reader path is `accessibilityRole="checkbox"` + `checked`; verify the state is
   announced (Not tested on a real reader — mark it).
3. Check that a dish without an asset keeps the same layout (no ragged left edge).
4. Confirm the step's caption states the photos are illustrative; if the caption is missing, add it
   before claiming the decision is implemented.
**Accept if:** selected and unselected states differ in surface, weight, glyph and word; imagery is
labelled as illustrative; Overview has no food photography. **Fail if:** selection is only a tint.

> Follow-up for the next session: add the explicit "Photos are illustrative" caption beside the
> step-2 intro (the accessible labels carry it today; the visible line does not).

## 4. The guest-count block is lifeless

**Owner (screenshot 4):** "lifeless" — research it and make it feel inviting.

**Research.** The block was a boxed numeric field with four small controls around it: a form. People
choose a number for a table, not a parameter, so the invite is carried by hierarchy and language
rather than by decoration: a small label ("A table for"), the number as the largest thing on the
card, the unit in words beneath a brand rule that marks it as editable, two round ±1 controls that
balance the number, and the ten-at-a-time shortcuts as words ("− 10", "+ 10") rather than glyphs.
This also removes the ticket-window box the owner disliked everywhere else.

**What changed in S44.** `guest-count-control.tsx` rebuilt: 46 dp tabular count, transparent field
on a 84 × 2 dp brand rule, 52 dp round ±1 buttons at the brand hairline, 44 dp −10/+10 pills,
caption "30–250 guests accepted. Type an exact count, or move ten at a time." All behaviour is
unchanged: exact entry, commit on blur/return, clamping to the caller's bounds, ±1 disabled at the
bounds. The receipt's ticket box around it is gone.

**Session instructions.**
1. Preview → the estimate block and Plan step 3. Type 250, 300, 12, and letters; confirm clamping
   to 30–250 and that the field never shows a stale number after blur.
2. Tap ±1 at both bounds: buttons disable at 40 % opacity, no value change.
3. At 320 dp confirm the row does not collide with the ±1 buttons; at 150 % text confirm the unit
   and caption still read.
4. Contrast: count 18.02 on paper, ± glyphs 5.72 on paper, captions 10.66.
**Accept if:** the composition invites (lead, number, rule, unit) and every behaviour above holds.
**Fail if:** the count is back in a boxed field, or a shortcut changes the price path.

## 5. Notifications should present Apple-style, with swipe to dismiss

**Owner (screenshot 5):** make banners Apple-style and swipe-to-dismiss.

**Research.** A notification banner is a floating layer: rounded card, soft shadow, icon disc, bold
line, detail beneath, arriving with a short slide. Two accessibility rules shape the rest: WCAG
2.2.1 — anything that disappears on a timer must be adjustable, so the card also carries a 44 dp
close button and dismisses on tap; and WCAG 4.1.3 — status messages must be announced without
moving focus, so errors use `role="alert"`/assertive and successes a polite live region. The swipe
is an accelerant, never the only route. Errors do not auto-dismiss.

**What changed in S44.** New `apps/mobile/src/notice-banner.tsx`: floating paper card, tone disc,
bold title, detail, 44 dp close (a rotated plus, so no new glyph), swipe-up dismissal via
`PanResponder` (34 dp or a fast flick), 220 ms slide using Animated translate only (opacity is never
animated, so a renderer without animation still shows the card), 7 s auto-retire for success, none
for errors. `App.tsx` now renders both the success and error banners through it with the titles
"Saved on this device" and "Action not completed"; the old inline strips and their styles are gone.
The evidence shim gained a `PanResponder` stub so rendered trees are unchanged.

**Session instructions.**
1. In the preview, trigger a confirmation (save a request) and an error (submit an invalid step):
   confirm both float above the content, that the close button dismisses, and that the success card
   retires after ~7 s while the error stays.
2. Drag a banner up with a mouse (the web surface maps pointer drag to the responder): past ~34 dp
   it must dismiss. Mark the touch path Not tested.
3. Confirm the card never covers the tab bar and that the scroll area's gutters still align.
**Accept if:** both tones present, both dismiss routes work, nothing is colour-only.
**Fail if:** a banner can only be dismissed by gesture, or an error disappears on a timer.

## 6. The estimate must be a literal receipt, with burnt-orange ornate ends

**Owner (screenshots 6 + 7):** "receipt" meant a real receipt, not a broken perforation; the
golden-ticket look in burnt orange was dropped; the ornate filigree around the ends of the block was
dropped without a replacement.

**Research.** A receipt is recognisable by **structure**, not by an edge treatment: head (kicker +
title + byline), a rule, a ledger with dotted leaders, a double rule above the total, small print
beneath, and a torn foot. A menu/ticket frame adds the second half of the owner's reference: one
fine burnt-orange hairline frame inset from the slip edge, with an ornate flourish at the head and
foot — curls, dots and a diamond drawn from short bars and rotated squares at 3–12 dp. Small, in
the brand colour at 55 % composited on paper (≈ 3.1:1), purely decorative and aria-hidden. No fill,
no barcode, no receipt number: the block must not read as a payable document.

**What changed in S44.** `apps/mobile/src/estimate-receipt.tsx` rewritten: warm paper slip, inset
brand hairline frame, `Flourish` head and foot, kicker "CaterCube · event kitchen", uppercase
"Estimate", dotted-rule Guests section holding the new guest control, dotted-leader ledger rows,
double rule, uppercase total, caveat, and a serrated canvas-coloured torn foot. Every input still
comes from the caller — lines, total label, total, caveat, bounds and the change handler — so the
preserved behaviour is unchanged (30–250, exact entry, ±1/±10, `Configurable tax estimate`, 60
guests ⇒ ₹84 370, 80 ⇒ ₹73 514).

**Session instructions.**
1. Preview → Estimate (browse tab) at 320, 360, 390 dp: the flourish must sit inside the frame, the
   leaders must reach the amounts without colliding, the total must not wrap.
2. Long label test: the longest row ("Plates and chafing equipment") must let the leader shrink, not
   the amount.
3. At 150 % text the ornamental head must not overlap the kicker.
4. Confirm no receipt number, no "paid", no due date, and that the caveat is printed.
**Accept if:** it reads as a slip at a glance, both ends carry the ornament, and behaviour is
identical. **Fail if:** an ornament competes with the title, or any pricing string changes.

## 7. The scattered catering motif — a real attempt, at last

**Owner:** catering icons scattered across the app instead of plain backgrounds; the earlier
decision against it had no visible replacement.

**Research.** The S43 attempt failed for a mechanical reason and a design reason: it was a
watermark behind text, rendered at 7 % opacity, unreadable in evidence *and* bad in principle —
decoration behind words costs legibility. The replacement follows three rules: (1) the motif never
sits behind text — it is its own closing band; (2) it is drawn from the app's own glyph family, with
deliberately uneven sizes so it reads as a scatter rather than a toolbar; (3) it is decorative and
`aria-hidden`, so it adds rhythm, not information. Short brand hairlines flank it to tie the band to
the rules used elsewhere.

**What changed in S44.** `motif.tsx` gains `ScatterBand({ tone })`, and `App.tsx` renders it once at
the foot of each tab's scroll content (all roles), plus the hero scatter at the top of the dark
summary. Opacity varies 0.34–0.52 per mark; nothing is interactive, nothing is tappable.

**Session instructions.**
1. Preview every tab at 320 dp: one band at the foot, no band behind text, no band inside a card.
2. Confirm the band is absent from the accessibility tree (it is `aria-hidden` via
   `importantForAccessibility="no-hide-descendants"`; the web surface maps it).
3. If the owner wants more presence, the next lever is a second band under the section headers —
   **prototype it and inspect before shipping**, do not raise opacity behind words.
**Accept if:** the app no longer feels plain between sections, and no word sits on decoration.
**Fail if:** the motif returns as a watermark behind content.

---

## Verification sequence (same for every session)

```
cd apps/mobile && npx tsc --noEmit && npm test         # 469 pass expected
cd ../../.rendercheck && node build-live.mjs           # must report workingTree: clean
node smoke-live.mjs                                    # 132 checks expected
node contrast-finishing.mjs                            # 28 pairs, 0 fail expected
node serve-live.mjs                                    # preview on 0.0.0.0:8080
```

Then inspect the live preview (not the rasterised PNGs) at 320 / 360 / 390 dp and 150 % text, and
record Pass / Fail / **Not tested** — native device, screen reader, reduced transparency, physical
touch targets, swipe gestures on hardware and tablet are all still untested and must stay stated.

## Status at the end of S44's implementation turn

Layout evidence: `docs/ux-audit/finishing-s44/` — 12 renders (overview, caterers, requests, planner
× 320/360/390) plus `s44-dishes-320.png` (the planner's menu step with two dishes chosen). These
were produced by the static rasteriser, which **draws glyphs as bars and ignores several flex
properties** — so they prove structure, copy, spacing and colour, and prove *nothing* about icon
fidelity or motion. Icons, the banner's arrival and the swipe can only be judged in the live
preview at :8080.

| Item | Implemented | Evidence this turn |
| --- | --- | --- |
| 1 dark summary, no box | yes | composition rendered at 320/360/390; glyph fidelity Not verified |
| 2 icons + four facts, no plates | yes (new set, naked glyphs in rail/nav/summary) | layout rendered; fidelity Not verified |
| 3 dish cards + photo decision + visible caption | yes | `s44-dishes-320.png` shows chosen cards, paper inset, caption |
| 4 guest-count block | yes (lead, 46 dp count, rule, round ±1, worded ±10) | rendered; typing behaviour Not tested on device |
| 5 Apple-style banner | yes (floating card, slide, swipe-up, 44 dp close, success timer) | rendered through the shim; swipe Not tested |
| 6 literal receipt + ornament + torn foot | yes | rendered at three widths; ledger overflow fixed by stacking long labels |
| 7 scatter motif (band + hero scatter) | yes | rendered at three widths; nothing sits behind text |

Not tested and must stay stated: native device/APK, screen reader, reduced transparency, physical
touch targets, swipe gestures on hardware, tablet, and the live-bundle appearance of the new icons.
