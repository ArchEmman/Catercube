# V2-B acceptance & regression checklist — booking decision paths (vendor decline + host cancellation)

**Status: PREPARED, NOT IMPLEMENTED.** V2-B stays **paused** per the owner: implementation may not
start until the independent UX audit completes **and** the V1 usability fixes are verified
on-device (plus integration of PR #2, which is DIRTY — see the round-16 report). No V2 or
remediation APK build. This checklist is the explicit acceptance criteria required by the V2 gate
in `docs/VERSION_PLAN.md`; it is reviewed against the code seams as of the pre-integration SHA
`567ec5a` (verified below) and must be re-validated after the UX handoff integrates.

## 1. Scope (V2 gate, qualitative mapping — no invented weights)

- **MVP line:** "Client, vendor, field team, and admin basics" — the decision paths of the booking
  lifecycle that V1 did not expose: the vendor can **decline** a requested event (with the
  mandatory allergy-brief acknowledgement still enforced), and the host can **cancel** their own
  request/accepted event.
- **Hard boundaries:** core authorization untouched (`booking:vendor_decide` for decline — assigned
  vendor only; `booking:cancel` for cancel — the booking's own client or admin; admin stays out of
  the mobile switcher). All actions local/simulated/non-binding; no network; the "demo" framing on
  every new control.

## 2. Core seams to use (verified to exist — `packages/core`)

- `transitionBookingStatus(rec, 'VENDOR_REJECTED', vendorPrincipal, …)` — allowed from REQUESTED;
  requires `booking:vendor_decide` (assigned vendor; verified `authz.ts:37-42`).
- `transitionBookingStatus(rec, 'CANCELLED', actor, …)` — allowed from REQUESTED **and**
  VENDOR_ACCEPTED and OPERATIONS_ASSIGNED (per `ALLOWED_TRANSITIONS`); requires `booking:cancel`
  (own client or admin; verified `authz.ts:113-120`). Field/supervisor roles must stay denied.
- The existing `EventTimeline` already collapses VENDOR_REJECTED/CANCELLED to one honest terminal
  stage ("Declined by the caterer" / "Event cancelled") — **reuse, do not fork**.
- Ops dispatch (`simulateOpsDispatch`) already refuses non-`VENDOR_ACCEPTED`; cancellation paths
  must not bypass or weaken that.

## 3. Acceptance criteria (each must be pinned by a test before the slice is "done")

1. **Vendor decline (authorized):** the assigned vendor sees a decline control on a REQUESTED card;
   tapping it drives the real core transition; the record ends `VENDOR_REJECTED`; an audit event
   records the decision (note states the demo context); the caterer-order/dispatch controls stop
   rendering.
2. **Vendor decline (unauthorized):** non-vendor or non-assigned vendor principals cannot trigger
   it — pinned by a negative test at the model level (engine refuses; UI hides the control via the
   projection).
3. **Allergy invariant preserved:** the decline path does NOT require the allergy brief, but the
   **accept** path still does (existing invariant test stays green).
4. **Host cancel:** the host sees cancel on their own REQUESTED and VENDOR_ACCEPTED bookings
   (pre-dispatch), not on others' bookings (negative test), not on field/crew cards.
5. **Cancel after dispatch:** the existing core rule decides (CANCELLED allowed from
   OPERATIONS_ASSIGNED); the UI may only offer what the engine accepts for the CURRENT status —
   no status-specific dead ends invented in the UI.
6. **State-machine guards:** after VENDOR_REJECTED or CANCELLED, no further transition is offered
   or accepted (engine refuses; double-tap guard test: the second action is refused by the status
   guard, and the UI renders no control on terminal records).
7. **Audit/timeline:** every decision appends exactly one audit event with the demo-context note;
   the host card timeline collapses to the single terminal stage (existing model, no fork);
   `humanStatus` language for both terminal states stays non-empty and product-phrased.
8. **Simulated framing:** every new control states the demo (e.g., the same "recorded on this
   device; nobody is contacted" framing); no real notification/cancellation business logic is
   implied (D-006 refund/cancellation policy remains undecided — no refund language, ever).
9. **Copy discipline:** no fixture IDs in any new copy; the "Declined by the caterer"/"Event
   cancelled" wording is reused verbatim from the timeline model.
10. **Accessibility:** every new control carries role/label(/hint where behavior needs it), meets
    the 44 px touch-target floor, and states are not conveyed by color alone.

## 4. Regression checklist — the V1 journey must remain intact

Re-run and keep green **after integration of the UX remediation branch and again after V2-B
implements** (the checklist travels through the remediation's renamed surfaces — e.g., "Plan an
event" on Overview, "Record equipment return (demo)" — not the old labels):

- **Model suite:** every existing mobile test (387 at `c3928c3`; expect the remediation's ~411
  post-merge) including the V2-A customization suite (engine pass-through, off-menu rejection,
  cleanup rules), the reconciliation suite (all directed cases), the dispatch suite (real core
  transition + simulation audit note), the reduced-motion behavioral suite, and the wiring guards.
- **Core suite (92):** authorization negatives, lifecycle invariants, equipment-return invariant —
  no core file may change in V2-B.
- **Real-bundle smoke (81 checks at `c3928c3`; expect the remediation's 86 post-merge), in order:**
  1. Welcome → Explore the preview → workspace renders.
  2. **Plan an event** (post-remediation: on Overview) → choose caterer → select dish →
     **choose a customization option** (V2-A: reaches the record) → venue → terms → send →
     banner "simulated only; nobody was contacted".
  3. Vendor: **acknowledge allergy brief → accept** (order intact; decline control may sit beside
     it only after V2-B) → host dispatch → crew: pickup → arrival → brief read → serving →
     **record equipment return (demo)** → supervisor review/sign-off → host timeline "Event
     completed (done)".
  4. Post-remediation additions must stay green: persona task lines, Caterers browsing-only
     orientation hint, planner on Overview with Close from step 1, Android-Back decision core
     (its pure tests), grouped equipment controls.
- **Rendered evidence:** refresh the event-builder evidence pages (builder, timeline incl. both
  terminal states, dispatch, reconciliation, customization) + the 320 px narrow-width raster; add
  one page showing a declined/cancelled card with its collapsed timeline.
- **Accessibility re-check:** contrast pairs unchanged (9/9 ≥ 4.5:1); new controls' labels verified
  in the rendered DOM; reduced-motion guard still pins the entrance.
- **Docs:** PROGRESS/SESSION_HANDOFF/VERSION_PLAN updated per slice; skills ledger written before
  implementation.

## 5. Sequence gates (owner-set, standing)

1. UX remediation PR #2 reviewed → integrated on this branch → post-integration SHA reported.
2. Independent UX audit completes.
3. Owner verifies the V1 usability fixes on-device (install-over-V0 journey, Back behavior,
   equipment controls, planner placement) — device checks remain **untested until performed**.
4. Only then may V2-B implementation start. **No V2/remediation APK build without explicit owner
   authorization** (single planned build per version; ask before any retry; stop on charge
   prompts).
