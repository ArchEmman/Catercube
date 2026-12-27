# Colour-harmony study — Session 37 (2026-12-14)

Scope: pick the palette for the V1 redesign **before** touching screens, and prove it on the same
representative surfaces rather than describing it. Every ratio below was computed with the WCAG 2.2
relative-luminance formula (`.rendercheck/contrast.mjs` and `src/signin-contrast.test.ts` assert the
chosen column; the numbers in this table are the script's output, not estimates).

House rules that constrain the search (owner, unchanged): no warm grounds or warm accents (beige,
cream, sand, amber, terracotta, orange-brown), no gradients, no colour-only meaning, status colours
only for real statuses, one focal idea per screen rather than tinting every element.

## The three candidates

| | **A — "Tide"** (shipped in Session 36) | **B — "Deep harbour"** (chosen) | **C — "Ink & paper"** |
| --- | --- | --- | --- |
| Dominant hue | cool grey-blue, low chroma | cool blue-green, one step deeper | near-neutral grey |
| Tonal range | canvas `#EEF1F3` → ink `#0B1114` | canvas `#EDF2F4` → **paper `#FBFDFD`** → ink **`#081014`** | canvas `#F3F5F6` → ink `#0A1418` |
| Brand | petrol `#0F4150` | petrol **`#0B3A46`** (pressed `#072A34`) | petrol `#0B3A46` |
| Signal (focal punctuation) | aqua `#7FE0CF` on ink only | aqua **`#5FE3C8`** on ink, **`#0A6F5F`** on light | aqua `#0A6F5F` on light |
| Secondary role | none (grey) | **material photography** + ink tiles | ink panels dominate |
| Status | green/amber/red, state-only | unchanged, state-only | unchanged |
| Verdict | rejected: lowest chroma contrast, grey-on-grey hierarchy — the "lifeless" finding | **chosen**: widest value range, two usable signal ends, photography as the second voice | rejected: too close to A in the surfaces people actually work in, and pushes every screen dark for a daylight field crew |

Why B and not "add colours": the owner asked for life without a rainbow. B widens **value and
saturation range inside one hue family** (paper → canvas → ink, and a signal end that is 12:1 on
ink and 6:1 on paper), and lets the *food photography* carry chroma where it is meaningful. The
palette itself adds exactly one new chromatic role (the signal end of the existing brand ramp); the
second "colour" on screen is a photograph of the dish the host actually ordered, not a tint.

## Measured contrast (chosen palette B)

| Pair | Ratio | Use |
| --- | --- | --- |
| ink `#0A1418` on canvas `#EDF2F4` | **16.52** | body + headings on the app ground |
| ink on paper `#FBFDFD` | **18.27** | body on the raised paper surface |
| ink on brand tint `#DDEBEE` | **15.27** | selected row text |
| secondary `#4A555C` on canvas / paper / surface / subtle `#E4EBEE` | **6.78 / 7.49 / 7.65 / 6.34** | captions, labels, fact values |
| white on brand `#0B3A46` / pressed `#072A34` | **12.30 / 15.11** | primary button label |
| brand on canvas / paper / subtle | **10.90 / 12.04 / 10.20** | brand text links, active tab |
| inkText `#F2F7F8` on ink `#081014` | **17.76** | hero text |
| inkMuted `#9DB0B6` on ink / inkRaised `#102028` | **8.51 / 7.40** | hero captions, date line |
| brandBright `#5FE3C8` on ink / inkRaised | **12.16 / 10.57** | current stage, completed rail, live dot |
| brandBrightInk `#0A6F5F` on surface / canvas / paper | **6.08 / 5.39 / 5.96** | "Next step" label, signal text on light |
| safe `#146B3A` on `#E3EFE7` / canvas | **5.56 / 5.83** | confirmed acknowledgement |
| warn `#8A5300` on `#FBF0DE` / canvas | **5.61 / 5.61** | pending acknowledgement, safety attention |
| danger `#9E2B20` on `#FBE9E7` / surface | **6.35 / 7.45** | errors |
| borderStrong `#6B7880` on surface / canvas | **4.54 / 4.02** | interactive control borders (≥3:1 required) |
| focusRing `#0B5F6B` on surface / paper | **7.33 / 7.18** | focus indicator (≥3:1 required) |

Two deliberate refusals recorded with numbers:

- **White on the aqua signal `#12B39A` is 2.64:1** — so the signal end is never a button fill with
  white text. Where a signal fill is wanted, ink text on it measures **7.25:1**; primary actions
  stay brand-filled (12.30:1).
- **A four-colour accent scheme** (the "director's suggestion") was not implemented: with one
  focal action per screen, three accent hues cannot all be focal, and they would compete with the
  status palette, which must stay unambiguous for a safety-critical surface.

## Applying the palette to the same representative screens

| Screen | Dominant | Focal | Status | Material |
| --- | --- | --- | --- | --- |
| Welcome | ink band → paper body | brand CTA | none | brand mark on ink |
| Host Overview | ink hero → paper sheet | "Next step" label (signal ink) + brand rail markers | safe/warn on the safety block only | dish photograph behind the hero (solid scrim, opaque fallback) |
| Planner | paper form on canvas | the current step's primary control (brand) | field errors (danger), safety attention (warn) | dish photographs only in the dish step |
| Caterer Requests | paper cards with ink stub | "Acknowledge allergy brief" (brand) | pending ack (warn), accepted (safe) | vendor monogram mark |
| Crew / supervisor | paper cards with ink stub | the one record/sign-off action | discrepancy (warn), closeout (safe) | none |

## Limitations

Measured pairs are computed from token values, not sampled from a screenshot. They prove text and
control contrast, not perceived quality on an OLED phone in a bright kitchen, and they say nothing
about the photographs' own contrast — which is why every photograph sits behind a solid scrim with
an opaque ink fallback (`reduceTransparency`, low-power, or missing asset).
