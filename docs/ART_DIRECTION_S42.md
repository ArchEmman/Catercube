# CaterCube — art direction, session 42: **marigold & espresso**

Status: **proposed, awaiting owner review.** No merge, no APK/EAS build, no V2-B.
Branch `arena/4457c257-catercube`. The session-41 purple treatment is frozen: this pass starts over.

---

## 1. The reset, and what the pack actually shows

Session 41 answered "no identity" with violet. That was still an answer about *colour*; the owner's
reset asked for the whole composition to be re-thought, and for the repeated ornament to go. Both
are accepted.

The pack was re-fetched and decrypted for this session (`reference-pack.aesgcm` from
`arena/e4382f25-catercube`, 31 148 005 B, 121 images — ten more than session 41). The new files are
the owner's **reset-review captures** (`Screenshot_20261227-153548 … 154113`): the purple build, and
in `…154113` a **red arrow pointing at the selected "No Pork" chip**. That arrow is feedback, not UI:
it marks the tiny inline tick inside a selected chip. It is the reason chips no longer carry ticks.

What the twelve key reference images contributed — read from the images, not from the manifest:

| Reference | Contribution |
| --- | --- |
| `Screenshot_20261226-231332` | Five-step warm ladder (marigold → rust → near-black) over a warm-black dashboard with an ember key light. **The palette's source.** |
| `Screenshot_20261226-230647` | Bronze glass cards floating over a warm dark ground; white type, small caps, one floating chip. **The glass rule: one surface, quiet ground.** |
| `Screenshot_20261226-231328` | Blush → berry ladder: proof that a single hue can carry a whole value range without a second colour. |
| `Screenshot_20261226-231324` | Cream / sage / teal: a ladder whose light end stays warm. |
| `Screenshot_20261226-231320`, `…231336` | Indigo and electric-blue ladders — the two families used last session and now retired. |
| `25b9093908b0f64482378da79c8bf428.png` | Spatial glass dashboard: depth from layering, not from outlines. |
| `Screenshot_20261226-230525` | One glass card + one large pill CTA on a dark void. |
| `Screenshot_20261226-223905 … 224023` | **The V1 baseline.** What the app does today: 80 guests, Hall B, four-stage ribbon, dish rows, allergy card, "Plan an event". Behaviour to preserve, not a look to copy. |
| `Screenshot_20261227-012819`, `…031215`, `…031226` | Earlier review captures of the v7/v8 preview. |

## 2. The palette: marigold & espresso

```
  cream        paper        cloth        BURNT MARIGOLD      espresso
  #faf3ea      #fffdf9      #f7e3d1      #b23f14             #1b1310
  (ground)     (raised)     (tint/line)  (brand: max chroma) (deep field)
```

Signal is the same warm family walked up or down: **amber glow `#f6a85c` on espresso (9.30:1)**,
**deep rust `#8f320d` on paper (7.86:1)**. Green `#146b3a` and cherry `#a4142c` keep their semantic
jobs and never decorate.

Why this ladder and not another: the reference set offers three warm families and no cool one that
isn't already retired. Marigold→rust→espresso is the only one that gives (a) a cream ground warm
enough to read as hospitality rather than as paper, (b) a brand dark enough to pass 4.5:1 on that
ground without help (5.28:1), and (c) a deep field that is a *warm* black — so the app's night side
belongs to the same family as its day side. Purple was the opposite: expressive but unrelated to
food, and by the owner's verdict, wrong.

### Measured pairs (`.rendercheck/contrast-ember.mjs`, 19 pairs, 0 fails)

| Pair | Ratio | Need |
| --- | --- | --- |
| body on canvas `#1b1310` / `#faf3ea` | **16.63** | 4.5 |
| secondary on canvas | **9.84** | 4.5 |
| body on act band `#1b1310` / `#f7e3d1` | **14.70** | 4.5 |
| secondary on act band | **8.70** | 4.5 |
| brand link on canvas `#b23f14` | **5.28** | 4.5 |
| white on brand (primary CTA) | **5.81** | 4.5 |
| headline on deep field `#fdf4e9` / `#1b1310` | **16.82** | 4.5 |
| date on deep field `#cdb9a6` | **9.66** | 4.5 |
| brass ornament on deep field `#f6a85c` | **9.30** | 3 |
| body on glass panel composite `#ebe0d1` | **14.05** | 4.5 |
| secondary on glass panel | **8.31** | 4.5 |
| safe on safe tint | 5.56 | 4.5 |
| danger on danger tint | 6.53 | 4.5 |

The script reads the `ember` block out of `tokens.ts`, so these numbers cannot drift from what ships.

## 3. The state system — one language, three shapes, three words

The reset listed three offenders: the repeated `• | • | •` frieze, the bare check glyphs in the
timeline, and the tiny checks inside selected diet chips. All three are gone.

**What replaced them** (`motif.tsx` → `StageMark` + `StateWord`):

| State | Shape | Word | Weight |
| --- | --- | --- | --- |
| completed | filled **square** | "Done" | label at normal weight, muted |
| current | filled **disc inside a halo ring** | "Now" | label bold, brand colour |
| upcoming | hollow **ring** | *(no word)* | label muted, no emphasis |

One implementation is shared by the four-stage ribbon, the request timeline, the planner's eight-step
rail and every step header. Nothing in the product draws a checkmark except the consent box, where a
tick is *information*, not punctuation.

- **Frieze deleted.** `SettingFrieze` and `MotifRule` are removed from `motif.tsx`; the repeated
  dot-and-rule strip no longer exists anywhere. It read as loading chrome because it repeated.
- **Timeline** now shows the state mark and the word "Done"/"Now" under its label; no glyphs.
- **Diet chips** carry selection through fill, border and weight only.
- **Planner rail** is eight state marks in three act groups (2 + 3 + 3, with a gap at each boundary),
  replacing the bar fragments.
- **Consent** is untouched and still a real `accessibilityRole="checkbox"` with a fixed 22 dp box,
  the label aligned to the box's first line, and the state in words.

## 4. The illustration — one composed drawing, at an edge

`TableVignette` is a cloche: a knob, a dome that widens quickly and then holds a flat shoulder, a
plate rule, and a foot. It is drawn from **stacked brass rules** rather than arcs, because arcs and
radii are dropped by some renderers — the drawing must survive the app, a browser and the evidence
harness identically. One drawing per screen, at a surface edge, never behind text:

- welcome band: foot of the tall espresso hero;
- event overview: top edge of the deep field.

`BrassRule` (a long rule and a short one) is the only divider.

## 5. The black logo tile, reconciled without touching the mark

The supplied mark is a near-black tile with a white cube. On an espresso field it would vanish, so it
now sits on a **brass plate**: a 66 dp warm plate, `#2a1d17`, with a 1 px brass ring at 55 % — a
mount, not an edit. The PNG is untouched; the ring is drawn around it.

## 6. Composition and the planner journey

- **Overview**: a full-bleed espresso field carries the cloche, the date, the headcount at display
  size and the venue/caterer; **inside the field** sits one warm glass panel holding progress, the
  ribbon and the status line. Below the field the canvas is cream and the working surfaces are paper.
  There is no dish thumbnail on this screen and no invented venue or vendor evidence.
- **Planner**: acts are tinted bands (`#f7e3d1`) with a brass leading edge, a numeral, the act name,
  its step range and a done count; the live act lifts to `#fcefe1` with a solid brand numeral. The
  eight-step rail sits in the header as state marks, so the whole journey is legible before you
  scroll. Interaction is unchanged — every step stays on one screen, because gating them would change
  V1 behaviour.

## 7. Glass, measured, with an opaque fallback

One translucent surface: `rgba(253, 242, 226, 0.92)` over espresso, which composites to **`#ebe0d1`** —
the colour every word on it was measured against (14.05:1 primary, 8.31:1 secondary). When the
platform reports reduced transparency, or cannot answer the query (`useAllowBackdrop`), the panel
paints `#ebe0d1` instead of the alpha colour. First-class path, not an error state.

## 8. Preserved (unchanged behaviour)

80 guests with ±1 / ±10 and a typeable value; `Hall B, Indiranagar Club Courtyard (Synthetic Venue)`;
`Catered by Dakshin Heart Kitchens (Synthetic Fixture)`; the eight planner steps in order; allergy
and dietary safety, "Allergens on site", host notes, caterer-confirmed line, "field team has not read
the brief yet"; the four-stage ribbon with `journeyStageIndex = 3`; "On the table"; "Send request to
caterer"; the estimate; pilot limits and privacy; all three host tabs; the role switcher; the
synthetic wording (`Synthetic demo record: sample menu, not a real kitchen`, `Sandbox only — no live
sign-in`, `REQUESTED — simulated only`, `nobody was contacted`).

## 9. Gates

| Gate | Result |
| --- | --- |
| `tsc --noEmit` | clean |
| `npm test` | 469 pass, 0 fail |
| `smoke-live.mjs` (built bundle) | 132/132 |
| `contrast.mjs` (legacy pins) | 51 checks, 0 fails |
| `contrast-ember.mjs` | 19 pairs, 0 fails (glass `#ebe0d1`) |

The smoke guardrails' palette literals were retargeted from the purple build to this one
(chrome `#1b1310`, brand `#b23f14`) with the comment in the file saying they move with the palette.

## 10. Evidence and honest gaps

`docs/ux-audit/before-after-s42/` holds **same-screen, same-width** pairs — `launch`, `overview`,
`planner`, `timeline` at 320 and 390 dp — the before side taken from the session-41 captures at the
identical width, plus every after capture on its own.

Gaps, stated plainly:

- The static rasteriser implements only part of CSS: it **drops `border-radius` and `justify-content`**
  and does not draw SVG icons or `Image` sources. That is why the illustrations in evidence are built
  from rules and why this session replaced round markers with square/hollow shapes whose meaning does
  not depend on a radius. In the real app the "current" mark is a ringed disc; in evidence it is a
  squared target. The intent is identical; the pixels differ.
- No browser click-through, no device, no TalkBack/VoiceOver, no font scaling, no tablet width. The
  smoke run walks the DOM, not a screen reader.
- Glass over photography remains unverified; the panel is only ever placed over a solid field.
- The opaque-glass branch is source-verified, not rendered (the harness always reports transparency
  allowed).
- `eventbuilder-timeline.html` is a harness page that stacks four lifecycle sections under uppercase
  state headings — harness chrome, not product copy.
