# V1 visual-redesign audit — current state before any design code

**Date:** 2026-12-14 (session 32) · **Branch:** `arena/4457c257-catercube` (fast-forwarded onto the
integrated base `8b03fb4` — PR #3 integration intact) · **Task:** owner-approved visual redesign,
audited before code. Evidence kind is named throughout: static renders = SSR text + custom
rasterizer (not a browser), live smoke = jsdom DOM, code = source reading. No browser/emulator
existed in this sandbox before the Expo web preview was set up.

## 1. What exists today (inspected, not assumed)

**Stack.** Expo SDK 58 / React Native 0.88 / React 19 (`apps/mobile`), `@catercube/core` domain
package, admin web app (`apps/admin`) with hand-rolled CSS (`globals.css`), no Tailwind, no
component library. `docs/skills/components-and-shadcn-workflow.md` therefore has nothing to
activate: shadcn is inapplicable to the native app **and** to the RN-web preview surface (no
Tailwind/Radix stack), and the admin app is not shadcn-based either.

**Tokens (single source of truth):** `apps/mobile/src/tokens.ts`, mirroring
`apps/admin/src/app/globals.css` — colors (canvas `#faf9f6`, surface `#ffffff`, subtle ivory
`#f4f1ea`, brand near-black `#0d0d0b`, text `#141413`/`#4a4a44`, on-brand `#f4f1ea`, border
`#dfd9cd`, status pairs safe/warn/danger), radius 8/10/14/pill, spacing 6/10/16/22, touch target
44. **Missing token layers:** no type tokens (every text uses the platform system font), no
elevation tokens (admin has only `--cc-shadow-sm`), no motion tokens (a separate
`motion-preference.ts` handles reduced-motion). Computed now: textSecondary/canvas **8.47:1**,
status pairs 6.3–8.3:1, decorative hairline `#dfd9cd`/canvas **1.33:1** (pre-existing, decorative).

**Brand assets.** Only `assets/brand/catercube-logo.png` + `catercube-icon.png` (ivory cube +
open C on near-black; `app.json` splash/adaptive-icon on `#0d0d0b`). `PROJECT_BRAIN.md`: exact
palette, font, clear-space and light/dark usage **were never provided** — the token system must
be documented and **owner-approved before it is treated as locked** (this task is that workflow).
**No food/event photography or illustration exists anywhere in the repo**; Swiggy is broad UX
inspiration only, explicitly not a visual reference to copy. The owner-uploaded product brief PDF
contains no visual-direction content (checked: no design/colour/type/brand passages); the design
guidance on file is the two uploaded skill PDFs (BuildWithOmar, AmanBirdi), already distilled into
`docs/skills/`.

**Screens.** `App.tsx` (1949 lines): welcome gate → app shell (brand header + PreviewChip +
scroll area + 4-tab bar); provider sign-in branches are separate and never fall back to demo.
`first-journey-screens.tsx` (welcome, overview cards), `event-builder-screens.tsx` (8-step
planner), `signin-screens.tsx` (provider mode only), persona switcher entry surface
(`principal === null` → grouped identity wall: 4 role groups, 6 personas with task lines).

**First screen (welcome).** Cube logo, pinned headline "A working preview of CaterCube", honest
sandbox body copy, "Explore the preview" CTA, small print naming the demo event host. Disclosure
is already concise and unmistakable — but there is **no product-journey content at all**: the
screen explains what the build is, not what the journey does. Copy is pinned by
`first-journey.test.ts` + live smoke (headline, CTA, /simulated/, /no real sign-in/,
/demo event host/).

**First workspace screen.** Header (icon, "CaterCube", three-line subtitle at 320 px, "Switch
role" button), PreviewChip, then one long event card: date/guests/venue/caterer → status chip →
what-happens-next → menu → quote → allergy & dietary safety → equipment → "Plan an event" CTA →
tab bar. **Hierarchy is flat:** sections are homogeneous hairline-separated text blocks at the
same weight; no type personality (system font throughout); no imagery; the safety content is
correct and prominent only by position.

**Persona switcher ("wall of synthetic identities").** Reachable only via the header "Switch
role" (demo-only semantics, documented hints). As an entry surface (`principal === null`) it is
a full identity-first screen — after every role switch the user lands on the identity wall rather
than on the journey. Owner direction: journey first, switching stays discoverable as a demo
control.

**Header / clipped right-edge control / overlay ownership.** `styles.header` uses
`paddingHorizontal: 16`, brand row `flex: 1`, `switchBtn` min 44×44 with label. Static 320 px
render shows the button's border intact but flush-right with a three-line subtitle squeezing the
row — **clipping has not been reproduced yet**; it must be verified live at 320 px before any
code change, and any Arena/platform overlay (preview chrome) must be identified as **not
app-owned** before the app is touched for it. App-owned overlays that do exist: PreviewChip
(quiet, persistent, correct), error/ok banners (above scroll, correct).

**Safe area / status bar.** RN `SafeAreaView` (iOS insets) + `headerWithInset` pads
`RNStatusBar.currentHeight + 12` because Android draws the status bar over the header (the S29
collision fix); `expo-status-bar` switches dark/light per surface. On web these are no-ops —
the web preview must not be presented as proof of native inset behavior.

**Rendering evidence today.** `.rendercheck/`: SSR static pages (TextInput omitted — pre-existing
limit), jsdom live smoke **112/112**, custom rasterizer (no browser) producing 320/390 PNGs.
Fresh audit renders: `out/audit-firstjourney-{launch,workspace,persona-switcher}-320.png`.

## 2. Findings (ranked; exact screen + fix direction)

**Blocking for the redesign goal**
1. Welcome screen has no journey focus (launch render) — add a compact, honest product-journey
   presentation (plan → safety review → simulated send → track) while keeping all pinned copy.
2. No type pairing or type-role tokens anywhere — every screen reads as default system UI;
   distinction cannot exist until type roles + tonal palette are tokenized.
3. Workspace hierarchy is flat (workspace render) — same-weight hairline blocks; section
   hierarchy must vary by task (event status > safety > money > logistics).

**Important**
4. Identity wall is a full entry surface (persona-switcher render) — demote to a discoverable
   demo control; journey surfaces stay primary after a role switch.
5. Header subtitle wraps to three lines at 320 px and squeezes "Switch role" flush-right —
   verify live at 320; fix belongs to the app only if the app clips it.
6. Section homogeneity + no visual material — no approved imagery exists, so distinction must
   come from type, tone, rules and layout; photographic/event material is an owner decision
   (assets must be approved before use).
7. No elevation/motion token layer — states (focus/pressed/disabled/error) rely on ad-hoc values.

**Polish**
8. Welcome composition (logo scale, CTA weight, small-print rhythm); tab bar active state;
   chip styling; hairline color (1.33:1 — decorative, but treatment B can strengthen rules).

**What already works (preserve):** honest disclosure copy + pins; 44 px touch targets;
reduced-motion support (`motion-preference.ts`); near-black/ivory brand base; status color pairs
(6.3–8.3:1); checkmark-free selected states; error summary/inline error behavior; PreviewChip;
deny-by-default provider/demo separation; no gradients, badges, or decorative animation today.

## 3. Hard constraints for this redesign (do not silently change)

Booking behavior, authorization, safety disclosures and their copy pins, demo/sandbox status and
scope, `D-012` open, `productionAuthReady=false`, locked copy pins (equipment/guidance/ack banner
list), FIRST_RUN copy pins, send-error reveal behavior, checkmark-free selected states, and the
custom-only/dish-request acknowledgement semantics from PR #3. No APK/EAS build, no merge to 93c,
no V2-B. Role switching stays a labelled demo control; allergy/safety content stays synthetic and
fully disclosed; no telemetry, no external font CDNs at runtime (fonts must be locally bundled).

## 4. Approval-artifact plan (this task's deliverable sequence)

1. This audit + applicability ledger (`SKILL_LEDGER_V1_VISUAL_REDESIGN.md`) + direction note
   (`UX_REDESIGN_DIRECTION.md`) — before UI code (BuildWithOmar: lock tokens first).
2. Interactive **Expo web preview** in Arena: the real app components/tokens, demo fixtures,
   click-through host/caterer/field/supervisor flows, persistent process, `0.0.0.0` bind,
   relative URLs only (demo mode performs no network calls; Supabase factory is not constructed
   in `demo_only`).
3. Two token-level treatments (A/B) switchable inside the same preview; behavior identical.
4. Width/text/contrast/state/reduced-motion verification with results reported honestly —
   what was tested and what was not (native insets, TalkBack, gestures remain untested until an
   authorized device run).
5. **Pause for the owner's visual approval** before the direction is treated as approved or any
   build is prepared.
