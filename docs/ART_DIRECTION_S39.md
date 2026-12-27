# Art-direction pass — Session 39 (2026-12-14)

Status: **for owner review. Nothing here is approved, and nothing was built, merged or shipped.**
Branch `arena/4457c257-catercube`, base commit for this pass `d678483`; the preview reports its own
commit, tree state and bundle hash (`docs/PREVIEW_PROVENANCE.md`).

## 0 · Evidence actually in the workspace

I searched this checkout for the owner's four CaterCube screenshots and the eight design references
(`find` for png/jpg/webp/pdf by modification time, plus a regex sweep for `Screenshot_2026`). **No
screenshot or reference image files exist here** — the repository holds the product brief, the two
earlier skill PDFs, the brand marks, four dish photographs, two synthetic vendor emblems and the new
backdrop this pass generated. So the mapping below is built from (a) the four V1 views I can render
myself, which are the same four the owner has been screenshotting, and (b) the eight references
recorded with their URLs in `docs/UX_BRAND_RESEARCH_S36.md`. If the supplied images say something
different, that is the one thing to correct before the next pass; I have not invented citations to
cover the gap.

## 1 · Eight references → what applies, what must not be copied

| Reference (recorded source) | Principle that applies to CaterCube | What must NOT be copied |
| --- | --- | --- |
| **Apple** — edge-to-edge product tiles, display type with negative tracking (`getdesign.md`) | Let one object own the top of the screen and bleed to the edge; display type tightens as it grows (Newsreader 42/44, tracking −1). | Product photography as identity, parchment/warm greys, the single drop shadow under product imagery, marketing-scale whitespace on a working screen. |
| **Linear** — one accent, elevation by luminance stacking, 100–200 ms response (`soul-design-md/designs/linear`) | One accent hue; depth as a value step (ink → paper → canvas); hairlines as texture; snappy press feedback. | Its dark-first UI (a field crew works in daylight), 4-px mono-type density, keyboard-first patterns, gradient glow behind the hero. |
| **Stripe** — ledger discipline, live validation, tabular figures (`mantlr`, `riseuplabs`) | Money and counts set in tabular figures; validation reveals errors at the point of the mistake; the send action is never a dead end. | Dashboard card grids, illustration-led empty states with mascots, multi-column marketing layout. |
| **Airbnb** — emotion before logic, progressive disclosure (`uxpin`) | The event itself carries feeling before the form does; filters/disclosure keep density down. | Photo-first search hero, wish-list hearts, map chrome, any imagery that could pass for a real vendor's room. |
| **Aesop** — 3–4 colour monochrome, two stroke widths, bold label / normal value rows (`nngroup`) | Label-over-value fact rows; one bold separator then hairlines; tight, fixed component heights. | Editorial serif at body size, huge margins that cost a field crew scroll, its brown/cream ground (banned here). |
| **MUJI** — emptiness as material, 0–2 px radii (`oh-my-design`) | Space does hierarchy; no decorative shadows; restrained corner radii on form controls. | Near-zero radii on every surface (hostile to touch affordances), pure white everywhere (no tonal range). |
| **Framer** — tactile, immediate feedback, gesture-familiar controls (`designrush`) | Press states on every control; motion 120–240 ms explaining a change, honouring reduced motion. | Springy/bouncy physics, animated hero reveals, motion as decoration. |
| **Premium-UI study** — six control states, designed empty/error states, skeletons, tabular numbers (`mantlr`) | Every control has default/pressed/focus/disabled/loading/error; errors are adjacent and actionable; numbers align. | Dark-mode “premium” styling as a personality, glass-on-everything, neon accents. |

Two families recur in the references and are both rejected as *style* while their *method* is kept:
the warm editorial ground (Aesop/Apple parchment) and the dark glass console (Linear/Framer). The
house rule bans warm grounds; the field-crew roles rule out a dark-first console.

## 2 · The four screens

| Screen | Where am I | What matters | What can I do | How do I get back |
| --- | --- | --- | --- | --- |
| **Host overview** | event, headcount, venue, caterer | progress + the single next step, then money and safety | read, plan a new event | tabs (`Overview / Caterers / Requests`) |
| **Planner** | act + step (“Now on step 4 of 8”, “Steps 3–5”) | what is still missing | exact guest count ±1/±10, dishes, safety, send | `Close` in the header, always visible |
| **Vendor / caterer requests** | inbox for one vendor | the acknowledgement that unblocks the event | acknowledge the allergy brief | role switch + tabs |
| **Field service (crew + supervisor)** | today's job and equipment | counts to return, discrepancy | record return, sign off | role switch |

## 3 · Palette comparison — measured, on the same four screens

All three candidates were rendered on the identical four screens with the identical components
(`docs/ux-audit/palette-compare/{harbour,tide,paper}-{overview,planner,vendor,field}-320.png`), by
switching `CATERCUBE_PALETTE` in `tokens.ts`. Numbers are `palette-audit.mjs` output
(`docs/ux-audit/palette-compare/measured-*.json`), computed with the WCAG 2.2 formula.

| | **A · Tide** | **B · Deep harbour** (ships today) | **C · Ink & paper** |
| --- | --- | --- | --- |
| Harmony | cool grey-blue, low chroma | cool blue-green, one step deeper | near-neutral grey, ink panels carry identity |
| Tonal range (L*, 6 grounds) | 96 | 96 | 96 |
| Canvas chroma (C*) | 1 | **2** | 1 |
| Brand chroma | 17 | 16 | 16 |
| Signal chroma on ink / on light | 33 / 21 | **43 / 30** | 43 / 30 |
| Body on canvas | 6.63 | 6.78 | **7.11** |
| Muted caption on ink | 7.63 | **8.51** | 7.48 |
| Signal on paper | 9.52¹ | 5.96 | 6.08 |
| Control border on surface (≥3) | 4.41 | **4.54** | 4.41 |
| Failures | 0 | 0 | 0 |
| Reading | calm but grey-on-grey; the signal end is weakest (21 C* on light) — the “lifeless” finding survives | widest separation between ground and signal, strongest muted captions on ink | the most neutral ground; least hue identity, ink slabs dominate |

¹ Tide's signal-on-paper is high only because its light signal is nearly black-green (`#0B4B45`),
which is not a signal at all on a light surface — a numeric pass that reads worse in use.

**Verdict for review:** B remains the strongest *harmony*; C has the most honest ground/ink
separation for a field crew reading in daylight but loses hue identity. A is retained as evidence,
not as a candidate. **Semantic colours are identical in all three** — safe `#146B3A`, warn `#8A5300`,
danger `#9E2B20` — because a status must not change meaning with the brand. Positive and critical
colours appear only on real states, and the four-colour “director's suggestion” is still refused: with
one focal action per screen, four accents cannot all be focal.

## 4 · Colour-blind and greyscale interpretation — tested, with a finding

`cvd-check.mjs` simulates deuteranopia and protanopia (Chrome DevTools matrices) and full greyscale
over all twelve comparison renders (`docs/ux-audit/cvd/`), and measures token pairs in luminance:

| Pair | Luminance ratio | Consequence |
| --- | --- | --- |
| current vs completed stage marker | 2.02 | survives greyscale, but is reinforced by shape and the words Done/Now/Next |
| warn vs danger **surface tints** | 1.04 | **effectively identical in greyscale** — so a tint may never be the signal: both always carry an icon and words |
| safe vs warn surfaces | 1.05 | same conclusion |
| ink vs canvas | 17.00 | grounds separate safely |

That is why status is drawn as icon + colour + word everywhere, and why the journey rail carries
Done/Now/Next rather than relying on teal vs petrol.

## 5 · Spatial depth — two compositions, prototyped

Both use the same data in the same order; only the material changes.

1. **`plate`** (default, shipping): full-bleed ink band, no imagery, inset paper sheet. Depth is a
   value step.
2. **`field`** (new, opt-in): an **illustrative AI-generated empty banquet room** under a *solid*
   scrim (alpha 0.86), with a **glass sheet** lapping its lower edge. The glass is deliberately
   narrow in role: the sheet is 96 % opaque paper, so the only translucent band is the joint where no
   text sits. Words never sit on raw photograph pixels.

Measured over the actual asset (`backdrop-contrast.mjs`, compositing the real JPEG with the real
scrim, worst case across every pixel the copy covers):

| Text on the field | Worst-case ratio | Required |
| --- | --- | --- |
| body `#F2F7F8` | 12.2 | 4.5 |
| muted credit `#9DB0B6` | 5.85 | 4.5 |
| signal `#5FE3C8` | 8.35 | 4.5 |

The scrim was raised from 0.74 → 0.86 **because** the first measurement failed the muted credit at
3.75. The backdrop is credited on the surface: *“Illustrative AI-generated interior · not the venue”*.

**Opaque fallback** is a first-class path, not an error: reduced transparency, an unanswerable
preference, or a missing asset all render the same layout with the solid ink band
(`after-v39-overview-field-fallback-320.png`).

**Honest limit:** the evidence rasteriser cannot composite a photographic backdrop (it paints a
placeholder), so the *photographic* variant is not visually evidenced here — only its fallback,
its measured contrast, and the composited scrim plate (`docs/ux-audit/cvd/backdrop-scrim-composited.png`).
It is unverified in a real browser by me. No dish thumbnail appears on the overview; the backdrop
shows an empty room, not food, not a vendor, not a fulfilment record.

## 6 · Journey and hierarchy rework, and the contradiction in the screenshot

**The contradiction is real and is fixed.** The Session-38 planner counted each field independently,
so a fresh planner — guest count pre-filled at 80, and two safety steps that need no input — reported
**“3 of 8 steps done” next to “Now on step 1 of 8”**. States are now **positional**: a step is done
only when every step before it is done, so the count cannot outrun the sequence
(`planStepStates`, with a regression test asserting `done === currentStep − 1` for every draft).
Nothing typed earlier is lost; it simply counts once the prefix reaches it.

Hierarchy on the overview, in reading order: the event (headcount first), the one instruction, money
and safety on one sheet, the menu as reference. The planner now has three named acts with their
spans (“Steps 3–5. How many guests, the room, and what they cannot eat.”) and a “This is where you
are” marker on the active act, plus the progress block and derived step markers.

## 7 · What is not done, and what I did not test

- No real browser session: interactions are verified by the live-bundle smoke suite (132 assertions
  against the built bundle) and unit tests, not by clicking through a rendered page.
- No device, no TalkBack, no OS font-scaling, no tablet/desktop captures this pass.
- The photographic `field` composition is rendered from real components but not visually verified.
- The eight references are mapped from the repository's recorded research, not from the owner's
  images, which are not in this workspace.
- Palette A and C are rendered and measured but not wired into any shipped default.
