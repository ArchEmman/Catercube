# V1 screen-by-screen design audit — reset for the neutral single-hue system

**Date:** 2026-12-14 · **Status:** audit produced BEFORE implementation, per owner direction.
**Reference set:** the 11 owner-supplied screenshots (`Screenshot_20261214-204748…205317`):
images 1–3 are the **rejected preview** (green header, turmeric rules, beige washes, food
thumbs on the overview); images 4–11 are the **original app** (near-black chrome, ivory
canvas, green status chips) that demonstrate the lessons the owner wants kept.

**Art direction (one system):** modern Indian hospitality with operational precision.
Neutral canvas/surfaces/text/borders, **one** primary brand hue (deep green) reserved for
primary actions and active navigation, restrained status colors (green/amber/red) used
**only** for real statuses and warnings. Decorative green/amber/beige accents removed.
Logo and approved near-black chrome preserved. Contrast measured on final tokens;
meaning never color-alone (text + glyph always present).

## Legend

Ref = reference image (1–11). Borrow / Don't = from that reference. Defect = current
CaterCube. Fix = this redesign's proposal.

---

## 1 · Welcome (pilot entry) — Ref 4 (original), Ref 1 (rejected)

- **Ref shows:** plain centered logo + sans headline + black CTA on flat ivory; no hierarchy, no progress. Rejected version added a decorative turmeric rule and green wash.
- **Borrow:** logo-first composition, honest pilot small print, single CTA.
- **Don't copy:** decorative accent rule; flat undifferentiated text stack.
- **Defect:** no display typography, no journey context, bland (owner's original complaint).
- **Fix:** neutral canvas; Fraunces display headline; Plex body; the journey strip becomes a real progress tracker (check / active / pending) under the headline; one primary green CTA; copy pins untouched.

## 2 · Host — Overview (event home) — Ref 5 (original), Ref 1 (rejected)

- **Ref shows:** clear event summary pattern (date hero, guests·venue·caterer line, status chip, menu list, quote, safety brief) and a working timeline with completed checks / current dot / pending rings. Rejected version: food thumbs on every menu row, turmeric next-step rule, green everything, still a wall of equal-weight text.
- **Borrow:** event summary anatomy; timeline state language; status chip on a real status; menu as a clean text list with allergens.
- **Don't copy:** food photos on the overview; decorative left-rules; report-text wall where every block has equal weight.
- **Defect:** no hierarchy (quote, safety, equipment all scream equally); menu/quote/safety/brief stack as identical blocks; next action not obvious.
- **Fix:** re-composed as hero (date/place/status) → progress tracker → Menu (text list) → Quote collapsed to one numeric line + caption → Safety section (clear, careful, ack states as text chips) → **one** primary action (plan / review / track). Equipment detail demoted to a supporting line. Neutral borders; brand green only on the primary action and active tab.

## 3 · Host — Caters (browse + quote estimator) — Ref 6, Ref 5

- **Ref shows:** vendor row selection with sand fill + checkmark (good selection semantics); transparent quote line items with a total; guest stepper.
- **Borrow:** selection = fill + check (selection, not progress); quote line-item transparency; vendor serves-range + cuisines line.
- **Don't copy:** vendor rows as plain text with no identity; identical outlined cards for everything; ±10-only stepper (100 guests = 10 taps).
- **Defect:** vendor list has no presentation/identity; estimator stepper is ±10 only; card-in-card nesting.
- **Fix:** vendor rows get a **synthetic demo identity emblem** (illustrated tile, clearly not a photo, fixture copy keeps "(Synthetic Fixture)"), name, cuisines·range, verification chip with check glyph (exact fixture copy); guest control rebuilt (tap → numeric entry, −1/+1, secondary −10/+10, vendor bounds preserved); quote amounts in numeric style; rows use dividers, not a card per line.

## 4 · Host — My Events (tracking) — Ref 5, Ref 1

- **Ref shows:** per-event card with status pill and full timeline; completed/current/pending readable; safety brief with ack states.
- **Borrow:** card anatomy; ack lines (Vendor Ack / Field Read) as honest states.
- **Don't copy:** black status pills for non-status decoration; green pill + green ribbon + green rules all at once (rejected).
- **Defect:** timeline markers are color-squares (meaning leans on color); equal-weight blocks.
- **Fix:** unified tracker (check / active dot / pending ring, names visible, aria state per stage); status chip only for real status; one primary action per card; neutrals elsewhere.

## 5 · Host — Planner (focused planning flow) — Ref 6, Ref 2

- **Ref shows:** step-by-step build with numbered sections; selected caterer = fill + check; dish rows with price + allergens + options; black Continue; safety review and quote as later steps.
- **Borrow:** step structure; selection check; dish price/allergen/options lines; the honest "stays on this device" framing.
- **Don't copy:** every dish a separate identical outlined card; ±10-only guest control; rejected build's green header + thumbs-everywhere + serif-everywhere without a system.
- **Defect:** dish rows are card-per-item (visual monotony); guest count can't be typed (bounds: vendor.minGuests–maxGuests, quote derives from guestCount — must be preserved); no numeric-entry affordance.
- **Fix:** dish step = grouped list with dividers (thumbs kept **here only** — choosing food is where imagery earns space); guest control = tap the count → numeric entry (inputMode numeric) + −1/+1 + secondary −10/+10, clamped to vendor bounds, quote untouched; safety review (step 6) framed as a careful review (status-neutral, warning-toned only if needed), never brand-green; quote step uses numeric styles; one primary action per step (Continue/Send).

## 6 · Caterer — Orders (request inbox) — Ref 7, Ref 3

- **Ref shows:** request cards with event summary, status chip, **safety brief above the actions** with Vendor Ack state, green banner on state change.
- **Borrow:** brief-before-acknowledgement ordering; summary-first card; banner only for the real result.
- **Don't copy:** green banner + green pills + black chrome fighting each other (both generations do a version of this).
- **Defect:** ack actions compete with decoration; profile absent from the inbox.
- **Fix:** card = event summary hero → tracker → safety brief (prominent, exact wording) → **one** primary action (accept / acknowledge) + secondary decline/close; neutrals with brand green only on the primary; status chips only for status.

## 7 · Caterer — My Kitchen (profile) — Ref 8, Ref 7

- **Ref shows:** the tab promises "menu items, allergen declarations, and verification status" but the screen was a privacy box alone; no identity, no presence.
- **Borrow:** honest privacy/integration box (keep, demote to supporting surface); the promise in the subtitle is the spec.
- **Don't copy:** blank profile; fabricating photos, ratings, or verification proof.
- **Defect:** not a presentable profile; no vendor identity anywhere for the caterer's own view.
- **Fix:** profile header with the **synthetic demo emblem**, display name, cuisines · serve range, verification chip (exact fixture string, check glyph, no invented badges), then declared menu with allergens (existing fixture data), then the privacy box as a sunken supporting block. No new data, no fake proof.

## 8 · Caterer — Payouts — Ref 9

- **Ref shows:** honest empty sandbox state + privacy box.
- **Borrow:** honesty; keep as a calm empty state.
- **Defect:** looks unfinished (no structure).
- **Fix:** proper empty/pending state composition (title, explanation, no fake numbers), supporting privacy block.

## 9 · Field crew — Assigned jobs (pickup / arrival / serving) — Ref 5, Ref 11

- **Ref shows:** event summary + stage guidance; equipment logging with steppers.
- **Borrow:** stage guidance copy; equipment counts with explicit sent/returned/damaged values.
- **Don't copy:** label and value split across rows (Ref 11: "returned … damaged" wraps away from its value at 320 px); every action the same weight.
- **Defect:** task list lacks completed/current/upcoming structure; primary vs secondary actions indistinguishable; count labels split from values.
- **Fix:** assigned-event summary (hero + tracker) → task list where completed tasks show a check, the current task has the single primary action, upcoming tasks are visibly pending; count groups are non-splitting units (label+controls in one shrink-proof row, value in numeric style).

## 10 · Supervisor — discrepancy review & closeout — Ref 11, Ref 5

- **Ref shows:** returned/damaged counters, discrepancy note prompt, gated log action, then supervisor review + sign-off.
- **Borrow:** the gating rule (button disabled until discrepancy described) — it is product behavior; sent/returned/damaged line format.
- **Don't copy:** split label rows; uniform outlined boxes with no hierarchy.
- **Defect:** review and closeout read as more of the same form; sign-off not distinct from logging.
- **Fix:** review = summary lines (numeric) + crew note + **one** primary "Acknowledge & sign off"; logging remains its own primary on the crew side; danger/warn colors only if a real discrepancy exists (text + glyph, never color alone).

## 11 · Progress tracker (global component) — Ref 5, Ref 1

- **Ref shows:** completed = check, current = filled dot + bold + "— now", pending = ring; stage names always visible. Rejected build: colored squares leaning on color.
- **Borrow:** exactly this state language (it already satisfies the owner's spec).
- **Don't copy:** square color markers; checkmarks on non-progress selectable chips.
- **Defect:** ribbon uses color squares; inconsistent with the vertical timeline.
- **Fix:** one tracker vocabulary everywhere (welcome strip, card ribbon, vertical timeline): completed = check glyph (status-safe green + the word state in aria), current = filled brand dot + bold label + "now", pending = neutral ring; names visible; `accessibilityLabel` states "completed / current / upcoming".

## 12 · Persona switcher & shell — Ref 10, Ref 4

- **Ref shows:** grouped persona rows with role subtitles and chevrons; near-black header with cube logo; tab bar with clear active state.
- **Borrow:** group structure; header/logo composition (approved identity); clear active tab.
- **Don't copy:** black pill active tab vs green pill fighting (pick one: brand green, single system); beige role bar (decorative beige → neutral sunken).
- **Defect:** decorative tinted bars; inconsistent pressed states; ad-hoc glyphs (›, ✓) at mixed weights.
- **Fix:** neutral shell (near-black header, ivory→neutral canvas, white surfaces), one View-drawn icon family (check / chevron / plus / minus / ring / dot at one stroke weight), pressed = neutral overlay, disabled = neutral fade, error = danger text/border; active tab = brand green (the one hue's navigation moment).

## Typography system (specified, not "a serif")

| Role | Face | Size/Line | Weight | Use |
| --- | --- | --- | --- | --- |
| display | Fraunces | 28/34 | 600 | welcome headline |
| screenTitle | Fraunces | 20/26 | 600 | event date hero, profile names |
| sectionTitle | Fraunces | 17/22 | 600 | section headers (Menu, Quote, Safety…) |
| body | IBM Plex Sans | 15/21 | 400 | primary copy |
| supporting | IBM Plex Sans | 13/18 | 400 | captions, meta, disclaimers |
| control | IBM Plex Sans | 15/20 | 600 | buttons, tabs, stepper labels |
| numeric | IBM Plex Sans | 15/20 | 600, tabular | counts, money, sent/returned/damaged |

Both faces are OFL, locally bundled (no CDN). Dense operational copy stays Plex and
scales with system font size; display faces never carry paragraphs.

## Semantic tokens (measured — values in `src/tokens.ts`)

- **Neutral:** canvas `#f7f7f8`, surface `#ffffff`, sunken `#f0f0f2`, border `#e3e3e6`, borderStrong `#c9c9ce`, ink `#17181c`, inkSecondary `#565a63`.
- **One brand hue:** brand `#14532d` (primary buttons, active tab, focus, current-stage dot), pressed `#0f3d24`, onBrand `#ffffff`.
- **Status only:** safe `#155e33` on `#e9f4ec`; warn `#8a5200` on `#fdf3e1`; danger `#9b2c1f` on `#fbeceb`.
- Chrome (header/tab bar) stays near-black per the approved logo identity — it is neutral, not a second hue.
- Removed vs rejected build: turmeric decorative rules, green role-bar tints, beige card washes, green banners for non-status, food thumbs on the overview.

## Imagery policy

- **Overview:** no food photos (removed).
- **Dish-selection step:** dish photos kept — that is where food imagery earns its space.
- **Vendor presentation:** illustrated **synthetic demo emblems** for fixture vendors (clearly illustration, no photo, no baked text, fixture "(Synthetic Fixture)" copy unchanged). Used on planner vendor rows, Caters browse rows, My Kitchen profile header. No approved real vendor assets exist — none are invented.
- Cube logo untouched, clear space preserved.
