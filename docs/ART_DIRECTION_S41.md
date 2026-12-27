# CaterCube — art direction, session 41: **ultramarine & lilac**

Status: **proposed, awaiting owner review.** No merge, no APK/EAS build, no V2-B.
Branch `arena/4457c257-catercube`. This document replaces the Session 40 direction
(chalk / graphite / indigo frieze), which the owner rejected as worse than what it replaced.

---

## 1. What went wrong, stated plainly

Sessions 39 and 40 tried to fix "black slab plus white cards" by making the *slab* prettier:
first a photographic band, then a frieze, then near-neutral palettes. All three kept the same
underlying failure — **the product had no colour identity**, so every "identity" had to be carried
by ornament or by a photograph. Near-neutrals cannot warm an app; a frieze cannot substitute for a
palette; and a dark slab stays a dark slab whatever pattern sits on it.

The owner's verdict on both the near-neutral palette options and the S-40 treatment is recorded and
accepted. **This pass starts from colour, not from ornament.**

## 2. The decision, and where it came from

### 2.1 What the reference sheets actually showed

The pack (`/tmp/catercube-ux-reference-pack`, 111 images, unsealed from
`.ux-reference-vault/reference-pack.aesgcm` on `arena/e4382f25-catercube`) is not a mood board of
"nice app screens". Twelve images are the working set; the six that decided the palette were the
**swatch ramps**:

| Reference | What it contributes |
| --- | --- |
| `231320` | periwinkle → indigo: five steps, one hue, chroma peaking in the middle-deep. |
| `231324` | cream / sage / teal: a ramp that stays *warm* at the light end. |
| `231328` | blush → berry: saturation used as the value ladder, not as a second colour. |
| `231332` | orange / ember over a near-black dashboard: warm signal against deep ground. |
| `231336` | electric blue → teal with a dark ambient key light. |
| `25b90939` | spatial glass dashboard: **one** translucent panel over ambient depth, thin rules, no card wall. |
| `230525` | white helmet on a dark void, a single glass card and one large pill CTA — the composition, not the colour. |
| `230647` | dark amber/bronze chips that still read as glass because the ground behind them is quiet. |

Read together, the owner's appetite is unambiguous: **a saturated value ladder per hue family, one
deep ground, one translucent surface, type carried by contrast rather than by boxes.** The one thing
absent from every reference is a neutral-only palette.

### 2.2 The ramp

Five steps, one hue family, saturation peaking once:

```
  mist        paper       lilac       ULTRAVIOLET      ink
  #f3f1fe     #fbfaff     #e4deff     #3a2ed0          #141033
  ground      raised      tint / line brand (max chroma) deep field
```

Closely related steps, used as *signal*, never as a second identity:

```
  #5b3fd9  deep violet   - links and "now" on light surfaces   (6.40:1 on paper)
  #a78bff  electric lilac - the ornament and the signal on ink  (6.76:1 on ink)
```

Why this hue rather than another: violet at maximum chroma is the only family in the pack that holds
a *clean* light end (mist/paper stay neutral-lavender, not muddy) and a deep end dark enough to be a
"night" chrome without going black. It also leaves green and cherry **unoccupied** — which matters,
because they are semantic.

### 2.3 Colour roles — the discipline

| Role | Token | Colour | Used for |
| --- | --- | --- | --- |
| Brand | `brand` | `#3a2ed0` | primary CTA, active tab, current step, focus ring, links |
| Signal (on light) | `brandBrightInk` | `#5b3fd9` | "now" labels, inline emphasis |
| Signal (on deep) | `brandBright` | `#a78bff` | the ornament, the current marker on ink |
| Tint | `brandSubtle` | `#e4deff` | act bands, selected rows, step markers |
| Deep field | `ink` | `#141033` | chrome, the event field |
| Semantic | `safe` / `warn` / `danger` | `#146b3a` / `#8a5300` / `#a4142c` | real states only — **never** decoration |

Green and cherry appear on exactly two kinds of surface: a safety/allergy state and a destructive or
cautionary state. They are never used to make a screen look lively.

## 3. Composition — what changed on each surface

**Overview (`first-journey-screens.tsx`).** The header is now a *field*: a deep ultramarine ink band
with the lilac setting frieze at its top edge, the date, the headcount at display size in near-white,
the venue and caterer beneath. **Inside** that band sits a single glass panel holding progress, the
stage ribbon and the status line. The band paints nothing white: the sheet below is canvas and paper,
so the screen no longer reads as "dark rectangle + stack of white cards" — the deep band is the
event, the glass is what you can see through, and the light surfaces below are the work remaining.

**Planner (`event-builder-screens.tsx`).** The planner's "long document" problem was structural, not
typographic: three acts ran as flat text with hairline rules, so eight steps read as one column. Each
act is now a **tinted band**: `brandSubtle` ground, a 3 dp brand rule on the leading edge, a numbered
disc, the act name, its step range and support line, and the done count on its own foot line. The
live act lifts to `#efeaff` with a solid brand disc, and the words "this is where you are" carry the
state as text. Six bands scan as six stages.

**Intro.** The deep field with the lilac frieze at the bottom edge; the headline stays the
truthful "A working preview of CaterCube".

**Tracking.** Untouched in structure — the four lifecycle sections already read as staged. Noted
below under gaps: the harness page that renders them uses uppercase section headings, which are
harness chrome, not product copy.

**Consent.** Unchanged from the previous pass and still correct: a real `accessibilityRole="checkbox"`
row with a bordered box that fills and takes a tick, label text aligned to the box, and the state
also announced in words. No floating checkmark.

## 4. The ornament, deliberately restrained

`motif.tsx` keeps the S-40 vocabulary — plate dot, cutlery rule, glass dot, one `PlaceSetting` unit —
but changes what it is drawn *in*: on the deep field it is `#a78bff`; on light surfaces it stays the
hairline `border` tone. It appears **once per screen, at a surface edge**, and once as a divider
inside the glass panel. It is not repeated behind text, it is not a texture, and it is never green or
cherry. The earlier attempt at rings collapsed in the rasteriser (broken blocks at 6–14 dp), so the
unit remains filled dots plus 1 dp rules; the ring survives only in the vendored emblem, drawn as an
image.

## 5. Glass, measured rather than assumed

One translucent surface exists in the product: `rgba(237,233,255,0.90)` over the deep field. It is
composited and then measured — `#d7d3eb` — because a translucent surface must be judged by what a
reader actually sees through it:

| Pair | Ratio | Need |
| --- | --- | --- |
| body on glass panel (`#141033` on `#d7d3eb`) | **12.51** | 4.5 |
| secondary on glass panel (`#4a4560` on `#d7d3eb`) | **6.23** | 4.5 |
| date on deep field (`#b9b3d6` on `#141033`) | **9.10** | 4.5 |
| headline on deep field (`#f4f2ff` on `#141033`) | **16.49** | 4.5 |
| lilac ornament on deep field (`#a78bff` on `#141033`) | **6.76** | 3 |
| brand link on canvas (`#3a2ed0` on `#f3f1fe`) | **7.59** | 4.5 |
| white on brand, primary CTA | **8.46** | 4.5 |
| body on act band (`#141033` on `#e4deff`) | **14.06** | 4.5 |
| secondary on act band (`#4a4560` on `#e4deff`) | **7.01** | 4.5 |
| signal on light (`#5b3fd9` on `#fbfaff`) | **6.40** | 4.5 |
| hairline border on paper | 1.35 | 1.3 (non-text) |
| strong border on paper (`#6f6a8f`) | 4.89 | 3 |
| safe text on safe tint | 5.56 | 4.5 |
| danger text on danger tint | 6.53 | 4.5 |

Harness: `.rendercheck/contrast-ultra.mjs` reads the `ultra` block out of `tokens.ts`, so the numbers
cannot drift from the shipped palette. 19 pairs, 0 fails.

**Opaque fallback.** `useAllowBackdrop()` already returns `false` when the platform reports reduced
transparency *or* cannot answer the query. The glass panel then paints its measured composite
`#d7d3eb` instead of the alpha colour — a first-class path, not an error state. Photo/imagery
surfaces keep the S-39 gate.

## 6. What was preserved (unchanged behaviour)

Event name, venue and caterer (`Hall B, Indiranagar Club Courtyard (Synthetic Venue)`, `Catered by
Dakshin Heart Kitchens (Synthetic Fixture)`), **80 guests** with ±1 and ±10 stepping plus a typeable
value, the eight planner steps in their original order, allergy and dietary safety content with
"Allergens on site", host notes and the caterer-confirmed line, the four-stage ribbon with
`journeyStageIndex = 3`, "On the table", "Send request to caterer", the estimate, the pilot-limits
and privacy card, all three host tabs, the role switcher, and every synthetic-demo string including
`Synthetic demo record: sample menu, not a real kitchen` and `Sandbox only — no live sign-in`.

There is still **no dish thumbnail on the event overview**, and no illustrative image anywhere that
could be read as vendor or venue evidence.

## 7. Gates run

| Gate | Result |
| --- | --- |
| `tsc --noEmit` | clean |
| `npm test` (node test runner) | 469 pass, 0 fail |
| `smoke-live.mjs` on the built bundle | 132/132 |
| `contrast.mjs` (legacy pinned pairs) | 51 checks, 0 fails |
| `contrast-ultra.mjs` (this palette, incl. glass) | 19 pairs, 0 fails |
| `build-live.mjs` | see the build stamp quoted in the report |

Three smoke guardrails hard-coded the *previous* palette (`rgb(10,16,20)` chrome, `rgb(11,58,70)`
brand) and the old progress copy. They were retargeted to the ultra palette — chrome `#141033`,
brand `#3a2ed0` — and the overview check now asserts the event name, the headcount and the
`of 4 … done` progress in one regex. The guard keeps its purpose (one brand hue, one chrome) without
carrying a stale literal; the comment in the file says the literals move with the palette.

## 8. Test gaps — stated, not glossed

- No browser click-through, no device, no TalkBack or VoiceOver run, no font-scaling run, no tablet
  width. All evidence is the static rasteriser at 320 and 390 dp.
- The rasteriser cannot draw `react-native-svg` icons or `Image` sources: tab icons and vendor
  emblems render as empty boxes/placeholder rectangles. Glass overlays over photography therefore
  remain **unverified visually**; the panel is only ever used over a solid deep field, which the
  rasteriser *can* draw, and that is what the numbers above measure.
- The opaque-glass branch is source-verified, not rendered: the harness always reports transparency
  as allowed.
- `eventbuilder-timeline.html` is a harness evidence page that stacks four lifecycle sections under
  uppercase state headings. That uppercase is harness chrome, not product copy; the product card
  beneath it reads "Sent to the caterer — awaiting response — now".

## 9. Evidence files

`docs/ux-audit/after-v41/` — 320 and 390 dp captures of launch, overview, planner (draft) and the
tracking timeline.
