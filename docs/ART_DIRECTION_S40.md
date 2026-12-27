# Art direction — Session 40 (2026-12-14)

Status: **for owner review. Not approved. No merge, no APK/EAS, no V2-B, nothing built for release.**
Branch `arena/4457c257-catercube`. Before this pass: `09712d6`. See §6 for the exact bundle identity.

## 0 · About the supplied screenshots

I searched this checkout and the home directory again for image files newer than the last pass
(`find` by mtime on png/jpg/webp/pdf). **There are no screenshot or reference image files in this
workspace** — the repository holds the product brief, two earlier skill PDFs, the brand marks, four
dish photographs, two synthetic vendor emblems and the AI-generated backdrop from Session 39.

Everything below is therefore mapped from (a) the four screens I can render myself — the same intro,
overview, planner and service-tracking screens the owner has been screenshotting — and (b) the eight
references recorded with their URLs in `docs/UX_BRAND_RESEARCH_S36.md`. If the attached images show
something the map does not, that is the one correction to make before the next pass. I have not
invented citations to fill the gap.

## 1 · Reference map — contribution, and what not to copy

| Reference | What it contributes to CaterCube | What must not be copied |
| --- | --- | --- |
| **Apple** — edge-to-edge tiles, tight display type (`getdesign.md`) | The event plate bleeds to the screen edge and the headcount is set at 54 px with −1.6 tracking; one object owns the top. | Product photography as identity, parchment grounds, the single product shadow, marketing whitespace on a working screen. |
| **Linear** — one accent, luminance stacking, 100–200 ms response | Depth is a value step (chalk → paper → canvas); hairlines as texture; press states everywhere. | Dark-first console, mono-type density, keyboard-first patterns, glow behind the hero. |
| **Stripe** — ledger discipline, inline validation, tabular figures | Money rows align; the estimate is a ledger, not a card; a send attempt reveals errors at the field. | Dashboard card grids, mascot empty states, multi-column marketing layout. |
| **Airbnb** — emotion before logic, progressive disclosure | The event reads before the form does; the planner is grouped into acts instead of one undifferentiated document. | Photo-first hero, wish-list hearts, any imagery that could be taken for a real venue or vendor. |
| **Aesop** — 3–4 colour monochrome, label-over-value, two stroke weights | Fact rows are label-over-value; one heavier rule opens an act, hairlines divide the rest. | Serif at body size, brown/cream ground (banned), margins that cost a field crew scroll. |
| **MUJI** — emptiness as material, minimal radii | Space and a 1 dp rule do the separating; no ornamental shadow anywhere. | Zero radii on touch targets; all-white ground with no tonal range. |
| **Framer** — tactile, immediate feedback | Every control has a pressed state; motion is 120–240 ms and explains a change. | Spring physics, animated hero reveals, motion as decoration. |
| **Premium-UI study** — six control states (`mantlr`) | Acceptance controls now carry checked/unchecked/disabled/error states explicitly, and the tick can never be the only signal. | Dark "premium" styling as a personality; glass on everything. |

The two style families the references keep pointing at — warm editorial paper and the dark glass
console — are both refused as style. Their *methods* (edge-to-edge ownership, luminance stacking,
ledger discipline, emptiness) are what carry over.

## 2 · Three researched directions, with ramps and role assignment

Each direction is a complete ramp, not a single accent. Rendered on the identical four screens with
the identical components by switching `CATERCUBE_PALETTE`
(`docs/ux-audit/palette-compare/{chalk,graphite,indigo}-{intro,overview,planner,service}-320.png`).
Numbers from `.rendercheck/palette-audit.mjs` (`docs/ux-audit/palette-compare/measured-*.json`).

| | **D · Chalk & navy** | **E · Bone & graphite** | **F · Slate & indigo** |
| --- | --- | --- | --- |
| Ground ramp | chalk `#F2F5F8` → paper `#FCFDFE` → line `#D3DCE4` → navy `#16324F` | bone `#F4F5F4` → paper `#FDFDFC` → line `#D6D8D7` → graphite `#22262A` | slate `#EEF0F6` → paper `#FBFCFE` → line `#D2D6E2` → indigo `#2A3670` |
| Ink / raised | `#0B1620` / `#152535` | `#121517` / `#202529` | `#0D1122` / `#1B2140` |
| Brand chroma (C*) | 21 | **3** | **38** |
| Signal chroma (on ink / on light) | 24 / 30 | 1 / 4 | 25 / 52 |
| L* range (6 grounds) | 93 | 93 | **95** |
| Body on canvas | 7.21 | **7.46** | 6.97 |
| White on brand (primary action) | 13.10 | **15.23** | 11.29 |
| Muted caption on ink | 8.19 | 7.55 | 8.06 |
| Signal on paper | 7.21 | 10.32¹ | 7.71 |
| Control border on surface (≥3) | 4.73 | 4.92 | 4.74 |
| Failures | **0** | **0** | **0** |

¹ Graphite's "signal" is a near-black at 3 C*, i.e. it is a value, not a colour. It passes contrast
by disappearing as a signal, which is the honest reading of that column.

**Role assignment (identical structure in all three):**

| Role | Where it appears | Rule |
| --- | --- | --- |
| Ground (canvas) | the app behind everything | never carries text at body size without a raised surface |
| Raised (paper) | event plate, money + safety sheet, planner act surface | the brightest thing on screen; one or two per screen, never more |
| Ink | status ribbon, totals rule, chrome | a value step, not a slab: used in strips and rules |
| Brand | one action per screen, active tab, current step | never decorates a heading or an icon |
| Signal | current step, "you are here", completed marker fill | only where a state must be read at a glance |
| Semantic | green = confirmed, cherry red = conflict/error, amber = needs a human | state only, always with a glyph and a word |

The semantic trio is **fixed across every direction** — cherry red is now `#A4142C` (danger),
green stays `#146B3A` (safe). Nothing decorative is ever green or red.

## 3 · The motif

A single composed ornament (`apps/mobile/src/motif.tsx`): a **setting frieze** — plate dot, cutlery
rule, glass dot — repeated in strict rhythm along a surface edge, plus one **motif rule** (a single
place-setting centred between hairlines) used as a divider. Rules of use, enforced by the component's
own comments: one frieze per screen, always horizontal, always at an edge, never behind text, never in
a status colour. It appears on the intro band and across the event header. It is not a scatter of
icons and it is hidden from assistive technology, because it carries identity, not information.

## 4 · Composition

**Frieze (new default).** The dark slab is gone. The event sits on the brightest surface on the
screen, bleeding to both edges, opened by the motif and closed by a hairline; below it the progress
rail and the instruction sit on the canvas; then one paper sheet for money and safety; then the menu
quieter still, on the canvas. Depth comes from four value steps plus the motif, not from a slab.

Two previous compositions remain behind the same switch for comparison:
`CATERCUBE_COMPOSITION=field` (illustrative backdrop under a 0.86 solid scrim, glass sheet at the
joint, credited on the surface, with an opaque fallback via `CATERCUBE_NO_BACKDROP=1`) and
`=plate` (the Session-38 ink band). No dish thumbnail appears on the overview; the backdrop shows an
empty room, not food, not a vendor, and never implies a real venue or a fulfilment record.

## 5 · Controls reworked

- **Completed marker**: one consistent mark everywhere a step is shown — a solid brand disc with a
  white tick, plus the word **Done** beside the title. No isolated floating tick.
- **Current / upcoming**: current is a brand ring with the words *You are here*; upcoming is a
  hairline ring with its number and no word. Distinguished by shape and text before colour, which
  matters because the semantic tints are 1.04 apart in luminance (Session 39 §4).
- **Acceptance controls** (`ConsentRow`): a fixed 22 dp box that never resizes, a row border that
  never changes width, the label aligned to the box's first line, and the state written out —
  *Accepted* / *Not accepted yet*. Used for the safety acknowledgement and the pilot terms.
- Everything else is unchanged: exact guest count with ±1/±10, actionable validation, the enabled send
  that reveals errors, truthful demo wording.

## 6 · Evidence and what was actually tested

- `docs/ux-audit/after-v40/` — nine 320 px screens + the four brief screens at 390 px.
  Before = `docs/ux-audit/after-v39/` (and `after-v38/` for the Session-38 baseline).
- `docs/ux-audit/palette-compare/` — twelve renders (three directions × intro/overview/planner/service).
- Gates run this pass: `tsc --noEmit` clean · mobile **469/469** · live-bundle smoke **132/132** ·
  `contrast.mjs` 51 pairs / 0 fails · per-direction `palette-audit.mjs` 0 failures ×3.
- **Not tested:** no browser click-through, no device, no TalkBack, no OS font scaling, no tablet
  capture. The raster harness cannot composite a photographic backdrop (it paints a placeholder), so
  the `field` composition remains visually unverified; its fallback and its measured contrast are.
  The motif is drawn with Views only and was verified in the raster renders at 320 and 390.
