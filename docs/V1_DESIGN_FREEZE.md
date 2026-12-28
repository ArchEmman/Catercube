# V1 design freeze — revision 1

**Status: FROZEN.** The owner approved the current design on 2026-12-28 and asked for it to be
frozen. This document is the specification of record for the V1 interface as it exists in the app
today. It is not a proposal, not a menu of options, and not a place to reopen the direction.

| | |
| --- | --- |
| Freeze revision | **1** |
| App commit (the frozen build) | **`fef7e24`** (`tracking summary: wrap long facts at 320 dp …`) — design content from `b6e3a43` + one layout guard |
| Frozen docs / plan commit | `2bb5045` (S44 plan + report) |
| Preview build | stamp `20261228132154`, `live.js` 3 562 021 B, sha256 `3dea1510b1e754e06e1e97585fefcb59e32b21d2743e98e77ae0bef7983ade9b` (bundle built at docs commit `f9e8f50`; app code identical to `fef7e24`) |
| Palette | `ember` (default; no other palette ships) |
| Machine manifest | [`design-freeze.v1.json`](./design-freeze.v1.json) — 18 hashed files |
| Drift check | `npm run freeze:check` |
| Frozen screens | [`docs/ux-audit/finishing-s44/`](./ux-audit/finishing-s44/README.md) — 13 renders at 320 / 360 / 390 dp |

**What "frozen" means.** These files are the approved design: their visuals, component APIs, token
values, layout rules and user-visible copy. Work on logic, data, tests, docs, infrastructure and
preview tooling may continue freely; work that changes any of the below needs the owner's explicit
approval and a new freeze revision (see §11).

---

## 1. How the implementation session should use this

1. **Read this document before touching UI.** Then read
   [`UX_FINISHING_PASS_S44_PLAN.md`](./UX_FINISHING_PASS_S44_PLAN.md) for the reasoning behind each
   decision, and [`UX_FINISHING_PASS_S44.md`](./UX_FINISHING_PASS_S44.md) for the measured results.
2. **Run `npm run freeze:check` first.** It compares the working tree against
   `docs/design-freeze.v1.json` and names every design file that has drifted. A pass means the
   approved surface is intact; a fail means someone changed it (or a merge did).
3. **Match the spec, not the screenshot pixels.** The frozen renders are at 320 / 360 / 390 dp;
   dp values in this document are the authority, because screenshots carry unknown scale and chrome.
4. **When implementing a new screen or state**, reuse the components in §5 rather than restyling.
   The shared components are the design; a copy of a component's styles in a screen file is a bug.
5. **When a change is genuinely needed**, follow §11: get approval, change the code, regenerate the
   renders, regenerate the manifest (`node .rendercheck/freeze-manifest.mjs`), and record the new
   revision here.

Reference material that travels with the freeze:

| Artefact | Path | What it is |
| --- | --- | --- |
| This spec | `docs/V1_DESIGN_FREEZE.md` | the frozen design, screen by screen |
| Plan / rationale | `docs/UX_FINISHING_PASS_S44_PLAN.md` | per-item research, decisions, followable instructions |
| Report | `docs/UX_FINISHING_PASS_S44.md` | Pass / Fail / Not-tested at the frozen build |
| Renders | `docs/ux-audit/finishing-s44/` | Overview, Caterers, Requests, Planner at three widths + the dish step |
| Manifest | `docs/design-freeze.v1.json` | sha256 of every frozen file |
| Live preview | `:8080` (`/`, `/gallery`) | the same code running on react-native-web |
| Owner brief | `docs/UX_FINISHING_BRIEF.md` (branch `arena/e4382f25-catercube`, `7b3dbdb`) | the eight-item work order this satisfies |

---

## 2. Design law (non-negotiable, applies to every surface)

1. **One warm family.** Cream ground, paper raised surface, espresso field, burnt orange as the
   single accent. No second hue family, no gradients, no photographic wallpaper.
2. **Orange is an accent, not a status and not a background.** Semantic green and cherry red keep
   their jobs and are never used decoratively.
3. **No boxes around icons.** An icon is a drawing placed on the surface, inline with its word. No
   plate, tile, badge or bordered square around a glyph anywhere in the app.
4. **State is never colour-only.** Every state has a word (`Done` / `Now` / `Upcoming`, `Selected`,
   safe/warn/danger wording) plus weight, glyph or shape.
5. **44 dp minimum touch target**, 52 dp for the primary action. Visual size may be smaller than the
   target, never the reverse.
6. **Honest surfaces only.** No fabricated ratings, reviews, verification badges, booking counts,
   availability, photos of a kitchen's own food, or service results. Synthetic data says so in words
   at the point of decision.
7. **V1 stays local and simulated.** No accounts, payments, external messages, vendor fulfilment,
   live dispatch or location, real price offers or allergen-free promises. No authorization change.
8. **One shared component per job.** Every occurrence of a stage rail, estimate, guest control,
   disclosure or banner is the same component.
9. **Calm chrome, memorable proof.** Navigation, steps and planner chrome stay operational; the
   receipt and the line-art motif carry identity.
10. **Never modify the supplied CaterCube mark.** `assets/brand/catercube-icon.png` (in-app square
    tile) and `catercube-logo.png` (splash) are supplied assets, byte-identical at freeze time.

---

## 3. Tokens as frozen

Source: `apps/mobile/src/tokens.ts`. The active palette is `ember`; the other named palettes exist
only for comparison evidence and never ship.

### Colour (`ember`)

| Token | Value | Used for |
| --- | --- | --- |
| `canvas` | `#faf3ea` | page ground |
| `paper` | `#fffdf9` | cards, sheets, receipt slip |
| `surface` | `#ffffff` | tab bar, raised controls |
| `subtle` / `brandSubtle` | `#f7e3d1` | quiet tint, pressed primary |
| `brand` | `#b23f14` | accent text, active tab, outlined controls |
| `brandPressed` | `#8f320d` | pressed accent |
| `brandBright` | `#f6a85c` | accent on the ink field (9.30:1) |
| `brandBrightInk` | `#8f320d` | accent ink on light fields |
| `textPrimary` | `#1b1310` | body and headings |
| `textSecondary` | `#4a3a30` | captions, metadata |
| `border` | `#f0dcc4` | hairlines on paper |
| `borderStrong` | `#7c6353` | meaningful boundaries, unselected ring |
| `ink` | `#1b1310` | the dark field (hero, tracking summary, chosen dish) |
| `inkRaised` | `#2a1d17` | raised detail on ink |
| `inkText` | `#fdf4e9` | text on ink |
| `inkMuted` | `#cdb9a6` | secondary text on ink |
| `inkBorder` | `rgba(253,244,233,0.18)` | hairline on ink |
| `focusRing` | `#8f320d` | keyboard focus |
| `scrim` | `rgba(27,19,16,0.88)` | sheets/dialogs |
| `safe` / `safeBg` | `#146b3a` / `#e3efe7` | confirmed, no conflict |
| `warn` / `warnBg` | `#8a5300` / `#fbf0de` | needs a human |
| `danger` / `dangerBg` | `#a4142c` / `#fbe7ea` | conflict, error, missed |
| `textOnBrand` | `#ffffff` | only on filled brand (primary action) |
| `pressOverlay` | `rgba(10,20,24,0.06)` | pressed neutral |

### Type

Two families only: **Newsreader SemiBold** for display and section headings, **IBM Plex Sans** for
everything else. Tabular figures on every money value.

| Role | Size / line height / weight | Used for |
| --- | --- | --- |
| `displayXL` | 42 / 44 / 600 | welcome headline |
| `display` | 34 / 38 / 600 | screen titles |
| `titleL` | 28 / 33 / 600 | section leads |
| `title` | 24 / 30 / 600 | card titles |
| `section` | 19 / 25 / 600 | section headings, receipt title |
| `body` | 16 / 24 / 400 | body copy |
| `bodyStrong` | 16 / 24 / 600 | labels, banner titles |
| `bodyLarge` | 18 / 27 / 400 | welcome body |
| `caption` | 14 / 20 / 400 | metadata, caveats |
| `label` | 13 / 18 / 600 | small labels, dates on ink |
| `labelSmall` | 12 / 16 / 600 | state words |
| `control` | 16 / 20 / 600 | button labels |
| `numeric` | 17 / 22 / 600 | receipt amounts |
| `numericLarge` | 26 / 32 / 600 | tracking facts, totals |
| `numericHero` | 44 / 46 / 600 | the guest count |

### Space, shape, motion

| Token | Value |
| --- | --- |
| `spacing` | `xs 4 · sm 8 · md 16 · lg 24 · xl 32` |
| `radius` | `sm 8 · md 12 · lg 16 · xl 22 · pill 999` |
| `touchTargetMin` | 44 dp |
| `primaryControlHeight` | 52 dp |
| `motion` | `fast 120 ms · base 180 ms · slow 240 ms` |

Motion rules: entrance animation is skipped in the live preview and under reduced-motion; no looping
or decorative motion anywhere; the banner is the only animated component (translation only).

---

## 4. Icon family as frozen

`apps/mobile/src/icon.tsx` — one hand-built, flow-drawn family. No dependency, no emoji, no SVG, no
icon font, no `position: absolute`, no container.

`Icon({ name, size = 16, color = '#17181c', strokeWidth = 2, style })`

| Group | Names |
| --- | --- |
| Actions / state | `check` `chevron` `plus` `minus` `ring` `dot` `bang` |
| Structure | `calendar` `store` `doc` `list` `pot` `box` |
| Catering + facts | `people` `pin` `send` `route` `cloche` `shield` `plate` `cutlery` |

Meaning mapping (fixed): plan → `calendar`, safety → `shield`, send → `send`, track → `route`;
date → `calendar`, guests → `people`, venue → `pin`, caterer → `pot`, dishes → `plate`/`cutlery`;
destinations: Overview → `calendar`, Caterers → `store`, Requests/Orders/Jobs → `list`, My Kitchen →
`pot`, Equipment → `box`, Incident & SOP → `bang`.

Rules: a glyph is always beside its word, and is `aria-hidden` when the word fully names the thing;
glyph colour on light fields is `brand` or `textSecondary`, on ink it is `brandBright` or `inkMuted`;
stroke weight is 1.5–2.3 and encodes state in the stage rail (`upcoming` 1.5, `done` 2.0,
`current` 2.3).

---

## 5. Component catalogue (the frozen API surface)

| Component | File | Frozen signature | Where it appears |
| --- | --- | --- | --- |
| `Icon` | `src/icon.tsx` | `{ name; size?; color?; strokeWidth?; style? }` | everywhere |
| `StageRail` | `src/motif.tsx` | `{ stageIndex; tone?: 'light' \| 'dark' }` | Overview hero, Requests tracking card |
| `StageMark` | `src/motif.tsx` | `{ state: 'done'\|'current'\|'upcoming'; tone?; size? }` | planner step rail |
| `StateWord` | `src/motif.tsx` | `{ state; tone? }` | under each stage in the rail |
| `ScatterBand` | `src/motif.tsx` | `{ tone?: 'light' \| 'dark' }` | foot of every tab |
| `BrassRule`, `TableVignette` | `src/motif.tsx` | internal dividers | section rules |
| `EstimateReceipt` | `src/estimate-receipt.tsx` | `{ guestCount; min; max; onGuestCountChange; lines; totalLabel; total; caveat; guestHint? }` | Caterers (estimator), Planner step 7 |
| `GuestCountControl` | `src/guest-count-control.tsx` | `{ value; min; max; onChange; accessibilityLabelPrefix? }` | receipt + planner step 3 |
| `NoticeBanner` | `src/notice-banner.tsx` | `{ tone: 'success'\|'error'; title; message; onDismiss; autoDismissMs? }` | app shell (top) |
| `WelcomeScreen` | `src/first-journey-screens.tsx` | `{ onAck }` | first run |
| `PreviewChip` | `src/first-journey-screens.tsx` | `{}` | app shell under the header |
| `EventOverviewCard` | `src/first-journey-screens.tsx` | overview model props | Overview |
| `PlanEventCard` | `src/event-builder-screens.tsx` | builder screen (draft, vendors, handlers, errors) | planner |
| `PlanEventActionCard` | `src/event-builder-screens.tsx` | `{ heading; body; onOpen }` | Overview CTA, empty Requests |
| `EventTimeline` | `src/event-builder-screens.tsx` | `{ status }` | Requests, vendor order card |
| `OpsDispatchCard`, `EquipmentReturnCard`, `EquipmentDiscrepancyReviewCard`, `OrderedMenuCard`, `SpecialRequestsCard` | `src/event-builder-screens.tsx` | domain cards | crew/supervisor, vendor |
| `dishImageFor` | `src/dish-images.ts` | `(name: string) => ImageSource \| undefined` | planner menu step only |
| `getAppDestinationsForRole` | `src/navigation.ts` | `(role) => MobileTabDestination[]` | tab bar, persona landing |

`EstimateLine` is `{ label: string; amount: string }`; amounts arrive formatted — the receipt never
computes money.

---

## 6. Screen-by-screen frozen spec

Renders referenced below are in `docs/ux-audit/finishing-s44/`; every screen exists at 320, 360 and
390 dp with the same composition.

### 6.1 Welcome / first run

- Brand tile (`catercube-icon.png`, unmodified) above a display headline, honest sub-line, one
  primary action (`Explore the preview`) at 52 dp, and a four-stage journey strip (numbered 01–04,
  each with a one-line hint). Nothing to sign into.
- Copy: `A working preview of CaterCube` · `No sign-in in this pilot build` · `One event, start to
  finish` · stages `Plan`, `Safety review`, `Send` (*simulated — nothing leaves this device*),
  `Track`.
- Motion: one 12 dp settle on entry, skipped under reduced motion and in the live preview.

### 6.2 App shell (all roles)

- Header: brand tile 40 dp, role title (`Event host` / caterer / crew), persona name, `Switch`.
- `PreviewChip` under the header: `Preview build — demo data on this device`.
- Banners float above the scroll area, never inside it: `NoticeBanner` with tone disc, bold title,
  detail, 44 dp close (rotated plus), swipe-up dismissal, 7 s auto-retire for success only.
  Titles: `Saved on this device`, `Action not completed`.
- Bottom navigation: 3 destinations per role, glyph + label, active = 2 dp brand rule above a brand
  glyph and bold brand label on the surface; inactive = neutral glyph and `textSecondary` label.
  Host: Overview · Caterers · Requests. Caterer: Orders · My Kitchen · Payouts. Crew/supervisor:
  Assigned Jobs · Equipment · Incident & SOP. No filled orange block, no plate behind the glyph.
- `ScatterBand` closes the scroll content on every tab (decorative, aria-hidden).

### 6.3 Overview — host

Order of surfaces, top to bottom:

1. **Dark summary (ink field, full-bleed to the card edge, rounded bottom).** Composed header: the
   cloche at 34 dp (brand-bright) with a faint scatter of `plate`, `cutlery`, `pot` to its right at
   ~0.42 opacity. Then four labelled facts, each glyph + word: date (`calendar`), guest count
   (`people`, the strongest number, 44 dp), venue (`pin`), caterer (`pot`). Then the four-stage rail
   with connector, glyph, label and `Done` / `Now` / `Upcoming` words, then the next-step sentence.
   *No plate or box around any glyph; no separate high-contrast card inside the field.*
2. **Next step** block (quiet sunken surface) with the action guidance, prefix stripped.
3. **Event record / estimate summary** (paper): `Rates`, `Equipment`, allergen and dietary facts from
   the booking, each label/value aligned.
4. **Allergy & dietary safety brief** (paper): allergens on site, host notes, caterer acknowledgement,
   field-team read state — green/cherry semantics with words.
5. **On the table** — ordered dishes, name + declaration + allergen line. No photography here
   (owner rule).
6. **Plan a new event** primary action (52 dp, filled brand).
7. **Pilot limits & privacy** disclosure.
8. `ScatterBand`.

### 6.4 Caterers — host discovery + estimator

- Intro: two synthetic fixtures only, with the disclosure `Synthetic demo fixture · no real
  verification, rating, booking or fulfillment.`
- Fixture card: emblem, name (plus `(Synthetic Fixture)`), cuisines, `Serves X–Y guests`, `N h lead
  time`, a visible `Simulated approval state` line under a `Demo fixture` label. No trust signals, no
  invented metadata, no food thumbnails.
- Then the frozen **EstimateReceipt** (below), then `ScatterBand`.

### 6.5 The estimate (frozen receipt)

`EstimateReceipt` is a literal slip, in this exact order:

1. Warm paper slip (`radius 6`, 1 dp `border`), inset burnt-orange hairline frame (`rgba(178,63,20,
   .34)`), decorative torn foot of canvas-coloured teeth.
2. Ornate head flourish: hairline · curled hairline · dot · 7 dp diamond · dot · curled hairline ·
   hairline, in brand at ~55 % composite. Decorative, aria-hidden. Mirrored at the foot.
3. Kicker `CaterCube · event kitchen`, title `Estimate`, byline `Prepared on this device ·
   simulated rates`.
4. `Guests` section under a dotted rule, containing the guest control (below).
5. Ledger rows with dotted leaders; a label longer than 24 characters stacks — description on one
   line, amount led to on the next — so no amount can be pushed off the slip.
6. Double rule (1.5 dp + hairline), then `TOTAL ESTIMATE` and the total in tabular figures.
7. Caveat as receipt small print:
   `Rates are configurable sandbox/pilot values; final commercial & GST terms require owner/advisor
   sign-off.`

Rows, order fixed: `Menu subtotal`, `Pickup and logistics`, `Serving team`, `Plates and chafing
equipment`, `Configurable tax estimate`, then the total. 60 guests ⇒ ₹84 370; 80 guests ⇒ ₹73 514.
No receipt number, due date, GST claim, `paid` state, barcode or checkout exists.

### 6.6 Guest count control (frozen)

`A table for` (brand label, centred) · 46 dp count on an 84 × 2 dp brand rule · `guests` · 52 dp
round outlined ±1 buttons either side (20 dp glyphs, disabled at 40 % opacity at the bounds) ·
44 dp `− 10` / `+ 10` pills · caption `30–250 guests accepted. Type an exact count, or move ten at
a time.`

Behaviour: exact numeric entry clamped to the caller's bounds, commit on blur/return, ±1 disabled at
the bounds, ±10 always available. No preset-only path, no boxed numeric field.

### 6.7 Requests — host tracking

- **Dark tracking card** (ink): date (`calendar`), guest count (`people`), venue (`pin`), caterer
  (`pot`) as labelled fact rows — long facts wrap rather than overflow at 320 dp — then the stage
  rail and the simulated-approval note.
- **Live timeline** (vertical): stage rows with shape + word for done/now/upcoming, from the core's
  own transition table. No live location, no dispatch claim.
- **Allergy & dietary safety brief** and `What happens next` blocks.
- Empty state uses `PlanEventActionCard` (`No events yet`).

### 6.8 Planner — Plan an event (8 steps, 3 acts)

Header `Plan a new event` with `Close`; intro copy stating it is simulated and local; progress block:

- `N of 8 steps done` (truth, never decorative).
- A connected 8-step rail (`StageMark` shapes: done square, current haloed disc, upcoming hollow
  ring) grouped into acts by a wider gap after steps 2 and 5.
- Sentence: `Step N of 8 · <act>` or `All 8 steps done · ready to send`.

Acts and steps (fixed): **Act 1 The kitchen** (*Who cooks, and what is on the table*) — 1 Choose the
caterer, 2 Pick the dishes. **Act 2 The event** (*How many guests, the room, and what they cannot
eat*) — 3 Guests and day, 4 Where, 5 Allergies and dietary needs. **Act 3 Safety, cost and send**
(*Read the review, check the quote, accept the terms*) — 6 Safety review, 7 Quote (*An estimate, not
a bill.*), 8 Pilot terms.

Step headers: `Step N` as sequence text with a state word (`You are here` / `Done`), then the step
title — no numbered disc, no leading orange stripe. A quiet surface and corner rule mark the act in
progress.

**Dish cards (step 2).** Each dish is a card. Unselected: quiet paper, hairline divider, 56 dp
illustrative thumbnail (when an asset exists), name, per-plate price and dietary/allergen line, and
an empty 26 dp ring. Selected: the card flips to the ink field with cream text, the ring fills with
brand and a dark check (9.30:1), and `Selected` appears in brand-bright uppercase; the options and
free-text request sit on a paper inset inside the card. Step caption:
`Photos are illustrative only — not the caterer's own dishes.` Option chips and the special-request
field keep their measured contrast on the inset.

**Review, quote and send.** Step 7 renders the frozen `EstimateReceipt` plus the non-binding caveat;
step 8 holds pilot terms with explicit acknowledgement controls; the send action stays local and
saves a `REQUESTED` booking on the device. Success banner text: `Request saved on this device as
REQUESTED — simulated only; nobody was contacted. The caterer decides next in this preview.`

### 6.9 Persona switcher

Role-separated list of the demo identities (host, caterer, crew, supervisor) with role labels and
what each can see; switching lands on that role's primary tab and resets the planner. No admin
persona on mobile.

### 6.10 Caterer, crew and supervisor surfaces

Same shell, same tokens, same icon family: incoming order cards with mandatory allergy
acknowledgement, kitchen/menu view, sandbox payout view with its not-enabled disclosure; crew job
cards with safety read-confirmation, equipment return counts and incident/SOP status. Simulated
approval and dispatch wording is explicit wherever a state could be mistaken for a real one.

---

## 7. Copy contract (do not drift)

These strings are load-bearing: they carry the honesty of the pilot and are asserted by tests or the
smoke suite. Change one only with approval, and update the assertion in the same commit.

| Context | Frozen string |
| --- | --- |
| Preview marker | `Preview build — demo data on this device` |
| Welcome | `A working preview of CaterCube` · `Explore the preview` · `No sign-in in this pilot build` |
| Fixture label / state | `Demo fixture` · `Simulated approval state` |
| Fixture disclosure | `Synthetic demo fixture · no real verification, rating, booking or fulfillment.` |
| Fixture facts | `Serves X–Y guests` · `N h lead time` |
| Estimate labels | `Configurable tax estimate` · `Total estimate` |
| Estimate caveat | `Rates are configurable sandbox/pilot values; final commercial & GST terms require owner/advisor sign-off.` |
| Receipt | `CaterCube · event kitchen` · `Estimate` · `Prepared on this device · simulated rates` · `A table for` · `30–250 guests accepted. Type an exact count, or move ten at a time.` |
| Dish step | `Photos are illustrative only — not the caterer's own dishes.` · `Selected` · `Options for this dish` · `Special request (optional)` · `Sent as a request — the caterer must confirm it before it is agreed. It never changes the price or the caterer's declared options.` |
| Planner progress | `N of 8 steps done` · `Step N of 8 · <act>` · `All 8 steps done · ready to send` · `You are here` |
| Step 7 support | `An estimate, not a bill.` |
| Safety | `Allergy & dietary safety brief` · `Caterer acknowledgement` · `Field team read` |
| Tracking rail (a11y) | `Journey: Plan done, Safety done, Send done, Track now.` |
| Request banner | `Request saved on this device as REQUESTED — simulated only; nobody was contacted. The caterer decides next in this preview.` |
| Banners | `Saved on this device` · `Action not completed` · `Dismiss confirmation` · `Dismiss error` |
| Overview action / disclosure | `Plan a new event` · `Pilot limits and privacy` |

---

## 8. State and semantics (frozen mapping)

| Surface | Done / selected | Now / current | Upcoming / unselected |
| --- | --- | --- | --- |
| Stage rail (light) | brand glyph + connector, label, `Done` | brand glyph, 2.3 stroke, bold label, `Now` | `borderStrong` glyph, 1.5 stroke, `Upcoming` |
| Stage rail (ink) | `brandBright`, `inkText` label, `Done` | `brandBright`, `Now` | `inkMuted`, `Upcoming` |
| Planner step rail | filled square mark | haloed disc + `You are here` | hollow ring |
| Dish card | ink surface, filled ring + check, `Selected` | — | paper, empty ring |
| Navigation | 2 dp brand rule + brand glyph + bold brand label | — | neutral glyph + `textSecondary` |
| Safety | `safe` green + word + glyph | `warn` + word | `danger` cherry + word |
| Banner | success: safe disc, check, auto-retire | — | error: danger disc, bang, persistent |

The rail's `stageIndexForStatus` comes from the booking lifecycle: `REQUESTED` / `VENDOR_REJECTED` /
`CANCELLED` ⇒ Send (index 2); everything later ⇒ Track (index 3). Never derive it from the planner's
done-count.

---

## 9. Measured accessibility at freeze

Source: `node .rendercheck/contrast-finishing.mjs` — **38 pairs, 0 failing**, composited before
measurement. Headline pairs:

| Pair | Ratio | Required |
| --- | --- | --- |
| Receipt body on paper | 18.02 | 4.5 |
| Receipt secondary on paper | 10.66 | 4.5 |
| ± glyph / ticket border on paper (non-text) | 5.72 | 3 |
| Dish name on ink (selected) | 16.82 | 4.5 |
| Dish meta on ink (selected) | 9.66 | 4.5 |
| `Selected` word on ink | 9.30 | 4.5 |
| Check glyph on brand ring (non-text) | 9.30 | 3 |
| Unselected ring on paper (non-text) | 5.49 | 3 |
| Banner title / message on paper | 18.02 / 10.66 | 4.5 |
| Nav active label / icon on surface | 5.81 | 4.5 / 3 |
| Focus ring on paper (non-text) | 7.86 | 3 |
| Safe / danger / warn on their tints | 5.56 / 6.53 / 5.61 | 4.5 |

Targets and semantics: every control ≥ 44 dp (visual glyphs may be smaller); icons beside their word
are aria-hidden; the stage rail, the mosaic/scatter and the receipt ornament are aria-hidden;
decorative opacity is never the only carrier of a boundary.

Re-run the same command after any colour or surface change; a frozen pair that moves below its
requirement is a fail regardless of how it looks.

---

## 10. Frozen screens and what is not proven

**Renders:** `docs/ux-audit/finishing-s44/` — Overview, Caterers, Requests, Planner at 320 / 360 /
390 dp, plus `s44-dishes-320.png` (menu step with two dishes chosen). They prove structure, copy,
spacing and computed colour at those widths.

**Not proven by the render set (and therefore not claimed):** native iOS/Android layout, screen
reader output, reduced-transparency behaviour, physical touch targets, gesture/swipe on hardware,
tablet layout, and the live appearance of the new icon set and banner motion. The static rasteriser
draws glyphs as bars; icons were judged only in the live preview.

The 320 dp tracking-summary defect found while preparing this freeze (the date took its intrinsic
width and spilled past the ink card) is fixed at commit `fef7e24` by a shrink guard — no visual or
copy change at 360/390. The renders above were regenerated after that fix.

---

## 11. Change control

1. **Ask the owner before changing anything frozen**: tokens, the icon family, component APIs,
   screen composition, the copy contract, or the semantics table.
2. **Approved change ⇒ new revision.** Update the code and this document, regenerate the renders
   (`node .rendercheck/render-finishing.mjs` + rasterise at 320/360/390), re-run the gates
   (`npx tsc --noEmit`, `npm test`, `node .rendercheck/build-live.mjs`, `node
   .rendercheck/smoke-live.mjs`, `node .rendercheck/contrast-finishing.mjs`), then regenerate the
   manifest with `node .rendercheck/freeze-manifest.mjs` and retitle this document
   `revision N+1` with the new commit and build identity.
3. **Not a design change** (no new revision): logic, data, validation, tests, docs, preview tooling,
   accessibility bug fixes that do not alter the visual language or copy.
4. **Never** satisfy a design request by adding a screenshot-local override: extend the shared
   component, then re-freeze.
5. Build, APK/EAS, merge, store submission and any V2 scope remain separately authorised — this
   freeze is not an authorization for any of them.
