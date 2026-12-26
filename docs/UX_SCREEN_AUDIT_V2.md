# CaterCube V1 — screen & flow audit (Session 35 redesign)

Status: **diagnosis + plan written before any screen code**, as required. Supersedes
`docs/UX_SCREEN_AUDIT.md` (Session 34, which produced the now-rejected green preview).

## 0. Definition of quality (one line)

> **A first-time viewer can say, in three seconds, which role they are in, what matters on this
> screen, and what to do next — and every role can finish its real V1 job without guessing.**

## 1. What was actually inspected

- **Code (the authority):** `apps/mobile/App.tsx` (shell, header, tab bar, all role surfaces),
  `src/first-journey-screens.tsx` (welcome, journey strip, stage ribbon, overview card),
  `src/event-builder-screens.tsx` (planner 8 steps, equipment return, supervisor closeout,
  timeline), `src/signin-screens.tsx` (provider sign-in), `src/navigation.ts` (destinations),
  `src/first-journey.ts` (overview model, status vocabulary), `src/tokens.ts`, `src/icon.tsx`,
  `packages/core/src/{fixtures,booking-request,booking-transitions}.ts` (truth, bounds, gates).
- **State:** `bookings` fixtures and transitions that decide what each role may do, guest bounds
  (vendor 25–250 / estimator 30–250), allergy-brief gates, simulated-dispatch rule.
- **Screenshots:** **11 owner screenshots** exist in `/tmp/arena-coding-uploads`
  (`Screenshot_20261214-2047…2053`). The brief references 20; only these 11 are present in this
  workspace, so the audit is grounded in those 11 plus the current build's own rendered surfaces.
  They show the V1 app as it actually runs on device (host overview and planner, caterer inbox,
  crew job, equipment return) plus the rejected preview. **No external benchmarking was performed**
  for this round; no third-party screenshots, brands or telemetry were used.

## 2. Screen-by-screen audit

Legend — *Reference pattern*: the strongest useful idea visible in the supplied screenshots.
*Not copied*: what we deliberately refuse. *Defect*: the current hierarchy/usability problem.
*Change*: what this rebuild does.

### Host

| # | Screen / job | Reference pattern that earns its place | Not copied | Current defect | Proposed change |
|---|---|---|---|---|---|
| 1 | **Welcome / first run** — understand the demo boundary, enter | One honest paragraph, one primary action, logo-led | Marketing hero, rotating logo loop, decorative rules | Resting idle motion with no job; journey strip reads as a numbered list of abstract stages; body paragraph is 5 lines of undifferentiated text | Serif display headline, three short lines of truth, the four *real* plan stages (numbers kept — they are a sequence), one 52 dp primary action, small print below |
| 2 | **Persona switcher** — choose a role | Grouped list with a one-line "what this role does" | Uppercase group eyebrows, chevron decoration | Three uppercase eyebrow labels + long persona list; the role the app starts in is buried | Groups named in sentence case with the task line first; current persona marked "Active"; demo boundary stated once |
| 3 | **Overview** — understand the event and the next step | Status chip on the event itself; stage progress attached to the event, not a settings page | Food thumbnails on an operational summary; every fact as an outlined card; `·` metadata rows | Hero, status, ribbon, next-step, menu, quote and safety are six equal-weight blocks; quote is a sentence with `·`; safety is a low-contrast tinted block with no warning register; equipment line is glued to the rate notice | One hero sheet: date (display), guests + venue as a real detail row, caterer, status chip with icon, tracker. Then **What happens next** callout with the single next action, then Menu (divided list), Quote (one big number + one notice sentence + a details row), Safety as a *raised, bordered* attention block with a warning icon when a check is pending, and a collapsed "Pilot limits" note at the end |
| 4 | **Caterers** — compare caterers, estimate | Vendor identity + declared constraints + honest verification state; transparent quote lines | "Verified pilot partner" badge on synthetic fixtures; `·` separated cuisine/guest metadata | Title claims "Verified Pilot Caterers"; the chip prints the raw enum `VERIFIED_PILOT_PARTNER`; the estimator is a wall of label lines; no route from browsing to planning except a footnote | Truthful heading ("Pilot caterers in this demo"); verification shown as **"Demo approval (synthetic)"** with the fixture's own evidence note; estimator as a titled numeric table with a clearly boxed total; one primary action into planning |
| 5 | **Requests** (was "My Events") — track a request | Per-event card with the timeline on the event; safety brief visible before actions | Uniform card grid; `·` joined counters; "Vendor Ack: … · Field Read: …" | Every card is the same weight and the safety brief sits mid-card as a tinted box with a two-item `·` row; the *next* action is a paragraph | Card = event identity → status chip → tracker → **one** next-step action; safety brief becomes a bordered block with a heading, plain rows and an explicit ack state per party; counters become a two-row detail list |
| 6 | **Planner** (8 steps) — build the request | Real step sequence with titles; selected vendor visible; per-dish allergen copy; explicit validation summary above the CTA | Numbered decoration outside a real sequence; nested card-per-dish; a muted "disabled-looking" send button | Steps are formatted as `1 · Choose the caterer` inside separate cards; the guest stepper is tiny; the send button reads as disabled because it is styled like a secondary control; dish rows are outlined boxes | Step header = number + title + one-line support (a real sequence, kept); vendor rows = emblem + name + constraints + selection check; dish rows = divided list with allergen caption; the guest control keeps type-to-enter ±1/±10; **send is a full-width 52 dp brand button, never disabled by validation** — pressing it runs validation and reveals a numbered error block that scrolls into view |
| 7 | **Pilot limits** (was the "Safety & Support" tab) | — | A whole tab that is a notice | A destination that is not a job; it competes with three real ones at 320 px | Removed from the tab bar; the same honest content becomes a collapsed "Pilot limits & privacy" disclosure at the foot of Overview and in the switcher |

### Partner caterer

| # | Screen / job | Reference pattern | Not copied | Current defect | Proposed change |
|---|---|---|---|---|---|
| 8 | **Requests inbox** — read the brief, acknowledge, accept/decline | Brief *before* acknowledgement; ordered menu; "request ≠ agreement" wording | Green banner + green chip + black chrome all shouting at once | Title + venue + status + tracker + brief + menu + special requests all sit at the same visual weight; the primary action is three screens down in a long card | Hero row (guests + city) with status chip → tracker → **Allergy & dietary brief** as the visually strongest block (bordered, warning icon, per-party ack state) → ordered menu → special requests → one primary action directly under the brief for the acknowledgement step, then Accept |
| 9 | **My Kitchen** — presentable profile | Menu + allergen declarations + verification status on one page | Invented ratings, photos, certifications | Prints the raw enum `VERIFIED_PILOT_PARTNER`; identity block is thin; the privacy wall dominates | Profile header (emblem, name, cuisines, guest range, lead time) → honest "Demo approval (synthetic)" row with evidence note → declared menu as a divided list with per-dish allergens → limits note |
| 10 | **Payouts** — honest placeholder | — | Fake payout table | Reads as an empty card | Kept as an explicit "not enabled in this pilot" statement with what would be required |

### Field crew

| # | Screen / job | Reference pattern | Not copied | Current defect | Proposed change |
|---|---|---|---|---|---|
| 11 | **Assigned jobs** — pickup → arrival → serving | Per-stage action with the stage name; equipment counts | Uniform cards; unlabelled counters | The event facts and the tracker and the safety brief and the action all compete; stage actions are styled like secondary chips | Job sheet: event line (guests, venue, time) → tracker → safety brief read-confirmation → **one** stage action per state, full width, with the next stage named in the supporting line |
| 12 | **Equipment** — return counts | Sentinel counts with a discrepancy rule | Raw number inputs with no grouping | Missing/damaged/dispatched counts are three ungrouped fields; the record button is muted | Count groups as labelled rows with − / value / + steppers (44 dp), a live "dispatched vs returned" summary, discrepancy note only when needed, primary record action |
| 13 | **Incident & SOP** | — | Fake incident log | Placeholder card | Kept honest, restyled, no dead controls |

### Supervisor

| # | Screen / job | Reference pattern | Not copied | Current defect | Proposed change |
|---|---|---|---|---|---|
| 14 | **Discrepancy review + closeout** | Numbers that must balance, shown as a comparison; explicit sign-off | A generic form | Discrepancy, note and sign-off are stacked with the same weight; closeout is indistinguishable from "record return" | Return summary as a comparison table (dispatched / returned / missing / damaged), a required note when they differ, then a distinct "Sign off closeout" primary with the review sentence above it |

### Cross-cutting

| Surface | Defect | Change |
|---|---|---|
| Header | Brand + a `·`-joined descriptor + bordered "Switch role"; **it never says which persona/role you are** | Header = role as the title ("Event host"), persona as the caption, cube mark, and a plain "Switch" ghost action; near-black chrome retained |
| Tab bar | Text-only, 4 host destinations incl. a notice; active tab = filled block | Icon + label, 3 destinations per role (5 max), active = brand icon/label + 2 dp top marker; 44 dp+ targets |
| Preview marker | Chip row that reads as a metadata badge | One caption line in the header block: "Preview build — demo data, nothing is sent anywhere" |
| Type | 12–14 px body, serif only in three places, all weights unmanaged | Two families with named roles; 16 px body / 24 px line height; 14 px captions; tabular numerals for money and counts |
| Surfaces | Nearly every block is an identical bordered card | Sheets only for a job or an interactive group; sections separated by space and headings; hairlines only inside lists |

## 3. Truthfulness findings (must fix before approval)

1. **"Verified pilot partners" / `VERIFIED_PILOT_PARTNER`** — the catalogue record is a **synthetic
   fixture** whose own evidence note says the inspection and FSSAI documents are *placeholders
   verified in a sandbox*. Printing the enum as a badge reads as a real verification claim. The
   stored value still gates booking logic (unchanged), but every surface now labels it
   **"Demo approval — synthetic fixture"** and repeats the fixture's own note. The word "verified"
   is no longer used as a product claim about a real kitchen.
2. **Send CTA** — behaviour is already correct (`disabled={submitting}` only): pressing with an
   incomplete plan runs validation and shows a summary. The *affordance* was wrong: it looked
   disabled. Now it is a full-width primary in the brand hue in every state except an in-flight
   send, and a failed press scrolls the error summary into view.
3. **`·` metadata rows** ("Active as … · Partner caterer", "Vendor Ack: … · Field Read: …",
   "Preview · Demo data") — replaced with sentences or label/value rows.
4. Demo boundary wording is preserved verbatim in substance: no real sign-in, nothing is sent,
   simulated actions, synthetic fixtures — only the layouts change.

## 4. Information architecture decisions

| Role | Destinations (after) | Justification |
|---|---|---|
| Host | **Overview · Caterers · Requests** | Three jobs: understand my event, choose who cooks, track what I sent. "Safety & Support" was a notice, not a job — its content is now a disclosure inside Overview (safety stays on the event itself, where it belongs) and the switcher. |
| Partner caterer | **Requests · My Kitchen · Payouts** | Inbox with the safety brief, the profile/handover, and the honest payout placeholder. Unchanged in count because each is a real job. |
| Field crew / supervisor | **Jobs · Equipment · Incidents** | The two worked surfaces (stages, return counts) plus the honest incident placeholder; the supervisor works the same two surfaces with the extra sign-off. |
| Any role | Persona switcher | One screen, grouped by role, each group carrying "what this role does"; the active persona is marked. No admin persona. |

Nothing is deleted from the product: every removed tab's content still exists, just not as a
destination competing for a thumb.

## 5. Design system (implemented in `src/tokens.ts`)

- **Colour:** cool neutrals (`#f5f7f8` canvas, `#ffffff` surface, `#eceff2` sunken), ink `#12161a`,
  secondary `#4d545e`, hairline `#dce1e6`, interactive border `#79818c` (3.94:1); **one brand hue**
  `#0f4150` with `#0a2f3b` pressed and `#e8eff1` tint; status `#146b3a/#e7f2eb`,
  `#8a5300/#fbf0de`, `#9e2b20/#fbe9e7`; chrome `#0c0f12`.
- **Type:** Newsreader 400/600 (display, titles, section titles) + IBM Plex Sans 400/600 (body,
  captions, controls, numerals). Full ratios in `src/signin-contrast.test.ts`.
- **Space:** 4 · 8 · 16 · 24 · 32. **Radius:** 8 · 12 · 16 · pill. **Controls:** 44 dp minimum,
  52 dp primary.
- **States:** every press target has a pressed style; inputs/selectors have focus; disabled states
  explain themselves in text; loading is a labelled state ("Sending…"); errors are announced.

## 6. Anti-template audit (run before requesting approval — see §9 result)

Banned-check: no uppercase eyebrows, no `·` badge rows, no gradient/glow/glass, no decorative
shape, no emoji, no banned font (Inter/Roboto/Poppins/Montserrat/Open Sans/Lato/Archivo/DM Sans/
Manrope/Plus Jakarta/Space Grotesk/Geist/Funnel/*Grotesk/Instrument Serif/Playfair/Fraunces), no
colour-only meaning, no repeated identical card grid, no hover-only affordance, no dead control.
Result and any residual findings are recorded at the end of `docs/SESSION_HANDOFF.md` (Session 35).
