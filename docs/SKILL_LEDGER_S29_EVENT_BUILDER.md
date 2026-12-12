# S29 event-builder slice — skill applicability ledger (owner-mandated, written BEFORE design/edits)

Read in full before this feature: `docs/skills/README.md` (complete index), all eight playbooks in
`docs/skills/`, and the three owner-supplied originals in `docs/product/originals/`
(`skill1-buildwithomar.pdf`, `skill2-amanbirdi.pdf`, `event-services-product-brief.pdf`).

| Skill / source | Applicability | Acceptance checks derived for this slice |
| --- | --- | --- |
| `product-and-session-workflow.md` | **Applicable (every task)** | Orient from repo evidence first; scope notes (target user, journey, cut list) recorded before code; acceptance criteria before implementation; one end-to-end vertical slice (no disconnected scaffolds); business rules in `@catercube/core`, screens thin; no dead buttons; fixtures labelled synthetic; full gates (typecheck/tests/build) + render review with exact commands; docs synced at end. |
| `security-and-privacy.md` | **Applicable (booking + allergy data, demo-local)** | No network submission from the builder (extends the demo-local source guards); no real identities/data; allergy input structured + labelled synthetic; no allergen-free guarantee claims anywhere in copy; no secrets; demo mutations remain pure local core calls (existing pilot guards keep passing). |
| `design-system-and-frontend.md` | **Applicable (new UI)** | Only `tokens.ts` colours/radii/spacing; square app-tile brand idiom (no portrait logo slab); real domain terms (event, guests, menu, caterer, safety brief); no all-caps eyebrows/badges/decorative numbers/gradient/glow; one memorable moment max (the request timeline); semantic primitives reused. |
| `responsive-and-accessible-ui.md` | **Applicable (new screens)** | Every control: `accessibilityRole` + label (+ hint where non-obvious); touch targets ≥ `tokens.touchTargetMin`; no clipping/overflow at 320/360/412px; status never colour-only (text carries it); the builder's empty/selected/error states rendered; disclosure text visible, not colour-only. |
| `interaction-and-motion.md` | **Applicable (state changes)** | Feedback matches simulated truth: "request sent" is REQUESTED, never accepted; quote updates are instant recalcs, no fake spinners; submit label = outcome ("Send request" + honest simulated banner); no motion added beyond existing welcome entrance. |
| `visual-review-and-anti-slop.md` | **Applicable (review gate)** | Render evidence at 412px of every new state; anti-slop scan (no template card grids, no decorative badges); findings ranked blocking→polish with fixes verified; evidence limitations stated (no emulator). |
| `components-and-shadcn-workflow.md` | **Not applicable (native stack)** | shadcn is web React; mobile is RN with its own primitives. Check enforced: no web UI library imports into `apps/mobile`; composition follows existing `App.tsx` card/Pressable patterns and tokens. |
| `skills/README.md` (governance) | **Applicable (process)** | This ledger exists and is committed; no telemetry/reference-site pings; attribution preserved; conflicting advice resolves to project/owner rules. |
| `skill1-buildwithomar.pdf` | **Partially applicable** | Tokens locked before feature (done — `tokens.ts` reused, nothing new); local-first (everything local); visual verification before ship (renders + live preview); docs/brain synced at session end. |
| `skill2-amanbirdi.pdf` | **Applicable (strongly)** | Smallest coherent slice (MVP cut-list below); NO new top-level tab — the builder consolidates INTO the existing host journey (Caterers tab + Overview), keeping 3–5 destinations; 3-second hierarchy on the builder screen; every screen state designed (empty selection / populated quote / blocked-submit with reason / success banner). |
| `event-services-product-brief.pdf` (domain source) | **Applicable (defines the slice)** | Implements §3 steps 2–6 only: pick caterer → pick items + guest count → customization/allergies → event details → vendor accepts (accept flow exists). Non-binding quote per §8.4 RFQ spirit with the configured-rate notice. Explicitly NOT built (v1 brief deferrals / open decisions D-006/D-007): payments/invoices, live tracking, masked calling, guest dietary-form links, ratings, photos. |

## MVP cut-list for this slice (must-have vs not-now)

**In:** local event builder (caterer from verified fixture catalog → menu multi-select with
per-item allergen/dietary info → guest count → date/time with the core 48-hour floor → synthetic
venue + allergy brief inputs) → live non-binding quote recalc → "Send request" creating a LOCAL
`BookingRecord` via core `createBookingRequest` → visible in host Overview/My Events (REQUESTED)
and the chosen caterer's Orders with the existing ack/accept actions.

**Not now:** anything touching the server, payments, guest dietary links, calling, tracking,
ratings, new categories, AI menu assistant, notifications.
