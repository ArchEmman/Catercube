# Brand research → CaterCube translation (Session 36, 2026-12-14)

Owner brief: the approved-looking-but-flat result is still lifeless. Research how Apple, Linear,
Muji, Airbnb, Aesop, Stripe and Framer make restrained interfaces feel alive, find the common
concept, and rebuild the V1 UI around it without breaking a single product rule (truthfulness,
safety, synthetic data, demo boundaries).

Sources below were read during this session; nothing here is inferred from memory alone.

## The common concept (what they actually share)

1. **One surface rhythm, not decoration.** Every one of these products alternates a small number of
   surfaces — light, slightly darker light, and one dark — and gets its sense of depth from that
   alternation. Linear calls the dark-mode version *luminance stacking*: a raised panel is a
   slightly lighter surface, not a drop shadow. Apple alternates full-bleed light and near-black
   product tiles on a single page. Neither uses gradients, glow, blobs or stock ornament.
2. **Type does the shouting.** Big type is the illustration. Apple tightens tracking as size grows
   (−0.12 → −0.37 px at display sizes); Linear tightens proportionally (−1.58 px at 72 px) and
   compresses display line-height to ~1.0. Nothing is decorated; the number *is* the graphic.
3. **One chromatic voice.** Linear: near-black canvas + a single indigo that appears only on
   actions and state. Muji: white/off-white + one maroon used almost only for the mark.
   Aesop: monochrome plus product photography. Colour is meaning, never atmosphere.
4. **Whitespace is the material** (Kenya Hara / Muji's *emptiness*): wide margins, generous
   padding, hairline separators, square or barely-rounded corners, cards that are "nearly invisible
   frames".
5. **Density lives in behaviour, not pixels.** Linear's premium feel is *interaction completeness*:
   default / pressed / focused / disabled / loading for every control, 120–180 ms designed easing,
   motion that resolves where the eye already is. Adding more elements to a flat UI makes it feel
   less premium, not more.
6. **Emotion first, then narrowing** (Airbnb): lead with the thing that makes you want it, then
   progressively disclose filters and detail. Stripe does the same for forms: validate quietly,
   explain errors with the fix, never trap the user behind a dead button.
7. **Grid discipline** (Aesop): consistent paddings, two stroke weights only, label/value rows
   sharing one left edge and one baseline.

## Translation into CaterCube's own domain (event catering + coordinated service)

| Brand | What it does (observed) | What CaterCube took | What it refused, and why |
| --- | --- | --- | --- |
| **Apple** | Full-bleed product "tiles" alternating light / near-black, one headline per tile, huge whitespace, negative tracking at display sizes, exactly one drop shadow in the whole system. | The **ink tile**: welcome opens on a dark band with the mark and a 42 px Newsreader headline; the host Overview is a dark band (date, `80` guests at 44 px, venue, stage rail, status) followed by a light sheet. Tracking is tightened on display/numeric roles. | Photographic product hero (we have no licensed event photography and must not invent vendor imagery), and Apple's volume of near-empty tiles — our users are completing a job, not browsing a shop. |
| **Linear** | Near-black canvas, one accent, elevation by luminance, 100–200 ms eased motion, colour reserved for state, tabular numerals, empty states written like product copy. | Brand hue at two ends (`brand` on light, `brandBright` on ink), one accent = progress and state only; the stage rail lights only behind completed stages; press states now scale 0.98 with a 120 ms token; every money/count role uses tabular figures. | Dark-first product UI (our field crews work in bright kitchens and vans), custom weight 510 (we have two weights, 400/600, in a variable-less bundled font), and Linear's keyboard-first density — a phone has no keyboard. |
| **Muji** | Emptiness as the material; near-white canvas; hairline `#ddd` separation; 0–2 px radii; product cards that are "nearly invisible frames"; one maroon, never as a button. | The quiet sheet: nested card borders removed in favour of **hairline-separated sections** sharing one left edge; generous outer padding; the "Next step" instruction set as type rather than inside another grey box. | Muji's 0 px corners (a phone app needs forgiving targets) and its near-total colourlessness — a catering job has real states that must read at a glance. |
| **Aesop** | Monochrome palette, three-column grid, two stroke weights, bold labels + normal values, fixed heights, symmetric imagery, everything aligned to one grid line. | The **label-over-value fact rows** used everywhere (allergens, dietary, host notes, caterer acknowledgement, cost lines); two stroke weights only (hairline `border`, 1 dp `borderStrong`); fixed control heights (44 / 52 / 56 dp). | Aesop's editorial-photography art direction and its luxury pacing — a caterer decides in seconds, not over a scroll. |
| **Airbnb** | Emotion before filters; a photo-led opening; most-used controls always visible, the rest behind one disclosure; applied choices always visible; live result counts. | The event opens as a *poster* (date, guest figure, venue) before any form; the planner keeps one question per step with its chosen answer visible in the row; the guest control keeps exact typing + ±1/±10 rather than a 100-tap stepper. | Photography-led listing cards and pill filter bars (house rules: no invented imagery, no meta-badge rows). |
| **Stripe** | Progressive disclosure of a complex flow; quiet inline validation; errors that state cause *and* fix; one accent; table/ledger alignment with tabular figures. | The estimate is a **ledger**: label takes the leftover width, figures never shrink or truncate, tax row labelled "Configurable tax estimate", total set large; the send path keeps the visible error summary that names each fix. | Stripe's gradient mesh / blurred colour fields (explicitly banned) and its web-density tables. |
| **Framer** | Immediate, tactile feedback on every gesture; short springs; state changes resolve in place; nothing bounces for its own sake. | Press feedback on primary, secondary, chip and CTA controls (scale 0.98 + tone change); motion tokens 120/180/240 ms with the existing reduced-motion gate; the reminder that feedback belongs in the frame the user is looking at. | Spring physics on a data-entry flow (slower, and can read as unserious on a safety screen). |

## What was deliberately NOT done

- No new imagery, vendors, reviews, certifications, prices or completed work.
- No gradient, glow, glass, blob, ornamental shadow, uppercase eyebrow, `·`/`•` badge row,
  decorative numbering or coloured side border.
- No change to booking, auth, safety, acknowledgement or demo behaviour; no new feature.
- No dark-mode-only trickery: the ink tile is a *local* surface, the app canvas stays light because
  crews read it outdoors and in kitchens.

## Limits of this research

These are public marketing/product surfaces, read as *concepts* — no asset, layout or copy was
copied. Nothing here proves the implementation "looks like Apple"; it names the mechanisms
(surface alternation, scale contrast, one accent, hairline grids, interaction completeness) that
were applied, and the after-set in `docs/ux-audit/after/` is the honest test of whether it worked.
