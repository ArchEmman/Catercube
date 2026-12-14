# CaterCube delivery plan — four cumulative versions (D-029)

**Source:** owner directive (this session, 2026-12-04). The directive defines the plan; this file
records it verbatim in structure. The existing pilot APK (EAS build `26b6ecf7-…`, versionCode 1) is
**Version 0 and excluded** from this sequence.

| Version | Share | Content | Status |
|---|---|---|---|
| V0 | — | Existing pilot APK (versionCode 1, owner device-tested). Excluded from the new sequence. | Delivered (excluded) |
| **V1** | **25%** | **The complete local synthetic demo journey, delivered as the next private synthetic-showcase APK** (`pilot-android` profile, versionCode 2, package version **0.2.0**, release notes labelled **"V1 — 25%"** in `CHANGELOG.md`): host event/menu/safety/quote/request preview → vendor acknowledgement/acceptance → clearly simulated ops dispatch → field stages/equipment return → supervisor closeout. Core authorization intact; admin out of the mobile persona switcher; every action local, simulated, and non-binding. | **Delivered 2026-12-13 — EAS build `c240dde7-751e-44e5-8db7-7a1450db2578` FINISHED (versionName 0.2.0, versionCode 2, source `d13be84`, APK sha256 `41b6e267…850a9`); owner device verification pending** |
| V2 | 50% | **Gate defined 2026-12-13 (below).** Cumulative 50% of the approved MVP denominator (product brief §9, verbatim six lines). Four deliverables, all MVP-scoped; brief's product-v2/v3 categories excluded. First slice (V2-A) implemented; no V2 EAS build yet. | **Scope recorded; V2-A implemented; build NOT requested** |
| V3 | 75% | Cumulative share of the approved Android+iOS MVP. | Not started |
| V4 | 100% | Full approved Android+iOS MVP (product brief §9: 4-role basics, menu browsing + customization + allergy fields, booking/payments/invoices, tracking + field checklists with photo proof, masked calling, ratings). | Not started |

## Standing constraints for every version
- Synthetic local data and simulated actions only until the owner authorizes real providers; no
  real accounts, network bookings, payments, external messages, fulfillment claims, or safety
  guarantees in demo versions.
- D-012 stays OPEN; `productionAuthReady=false`; no Production changes.
- Cloud-build economy: every EAS build counts against the free plan — one planned build per
  version, owner-gated through the `eas-pilot` environment; `versionCode` bumped before each build
  (`autoIncrement: false`); APK + URL never in artifacts or logs; stop on any charge/upgrade
  prompt; ask before any retry.
- The Android+iOS MVP roadmap is unchanged — versions are a delivery/cadence overlay, not a scope
  change.

## V2 gate — cumulative 50% (defined 2026-12-13, before implementation)

**Denominator (unchanged, from the approved MVP roadmap — product brief §9, verbatim):**
1. Client, vendor, field team, and admin basics
2. Menu browsing, customization, allergy fields
3. Booking, payments, and invoices
4. Order tracking and field team checklists with photo proof
5. Masked calling and in-app support
6. Ratings and reviews

**Capability ledger (weights sum to 100; state at V1 delivery, verified against the code):**

| MVP line | Weight | V1 state (verified) | V2 target |
| --- | --- | --- | --- |
| Role basics + lifecycle | 20 | 15 — full 4-role demo journey; admin stays web-console (out of APK by decision); vendor decline + client cancel paths not exposed in UI | 18 — booking decision paths (decline/cancel) exposed for authorized roles |
| Menu browsing, customization, allergy fields | 20 | 12 — browsing + allergy fields done; **customization not selectable** (builder sends menuItemId only; the core seam already validates customizations) | 18 — per-dish customization selection through the real core seam; caterer sees the customized order |
| Booking, payments, invoices | 20 | 8 — booking request done (simulated); payments QUOTE_ONLY_SANDBOX; no invoice | 13 — clearly-simulated sandbox payment status/deposit-balance view; **no** checkout (D-006/D-020/D-021 gates make a demo checkout misleading) |
| Order tracking + field checklists w/ photo proof | 15 | 8 — client timeline + stage checkpoints + equipment reconciliation; no photo proof | 13 — structured per-stage checklist evidence; photo capture shown honestly unavailable in demo (D-008) |
| Masked calling + in-app support | 10 | 3 — support tab exists; masked calling stays OFF (D-008; demo must not imply it) | 3 — unchanged this version |
| Ratings and reviews | 15 | 0 — not started | 8 — post-closeout host rating + review of the caterer (synthetic, local), visible to the caterer |

V1 ≈ 46/100 ≈ **25%** (consistent with the owner's framing). V2 adds the four targets above
(+27) and trims the gate to the delivered state; the **V2 acceptance gate = cumulative ≈50% with
every V2 deliverable implemented, tested, and evidenced**. Nothing outside the six lines is added;
the brief's product-v2/v3 categories remain excluded; payments stay sandbox-simulation only
(D-019), masked calling stays off (D-008), and no invoice is issued (D-006: no approved commercial
terms — an invoice would imply real charges).

### V2 acceptance criteria (explicit, written before implementation)

- **V2-A Menu customization selection (first slice):**
  1. The builder offers each selected dish's declared customization options as toggles; choices
     reach the record through the real core seam (`menuSelections[].customizations`), so the
     engine — not the UI — rejects anything off-menu (`fieldErrors.customizations.{itemId}`).
  2. `selectVendor` (caterer switch) and dish deselection never leave stale customization entries.
  3. The caterer's order card renders the ordered dishes with their chosen customizations from the
     existing least-privilege projection (`selectedMenuItemIds` + `selectedCustomizations`).
  4. Behavioral tests: pass-through to `booking.selectedCustomizations`, engine rejection of an
     off-menu option, cleanup rules, option-less dishes unaffected; smoke taps a customization
     end-to-end in the real bundle and finds it on the caterer card; rendered evidence shows the
     builder mid-choice and the caterer's customized order.
- **V2-B Booking decision paths:** vendor decline and host cancel controls for authorized roles;
  timeline collapses honestly (existing model); audit trail records the decision; double-action
  guards come from the state machine.
- **V2-C Stage evidence checklists:** structured per-stage checklist items recorded by the crew;
  photo capture rendered as **clearly unavailable in the demo** with the D-008 rationale (no fake
  photos, no media store).
- **V2-D Sandbox payment view:** deposit/balance breakdown and `QUOTE_ONLY_SANDBOX` status shown
  honestly on the host card (no checkout button, no charge language beyond the existing notice).
- **V2-E Ratings (start of line 6):** after `CLOSED`, the host can rate the caterer 1–5 + optional
  note (synthetic, local); the caterer card shows received ratings; no public-review surface.

**V2 process gates (unchanged):** skills ledger per round; tests + typecheck + smoke + rendered/
accessibility review per slice; records updated in handoff; **no V2 EAS build until the owner
authorizes it after the scope and implementation gates pass**; V1 device checks stay marked
untested until performed.

## V1 acceptance criteria (this release)
1. The exact journey runs end-to-end in the real app flow, proven by executable evidence:
   mobile suite, monorepo suite, typecheck/lint, and the real-bundle smoke
   (plan → send → vendor ack/accept → dispatch → field stages → equipment return incl.
   discrepancy → supervisor closeout → "Event completed").
2. Visual/accessibility inspection of the running app: hierarchy, safe areas/status bar, floating
   controls, narrow layouts (320/360/375 px where practical), large text, contrast, touch targets,
   accessible labels/focus, reduced motion. Failures fixed before the build; device-only checks
   reported as not performed.
3. Skills gate applied before decisions/edits (full index, applicability ledger, applicable
   playbooks in full).
4. Distinct private APK via the authorized push-triggered pipeline (gitleaks preflight →
   reviewer-gated `eas-pilot` environment → EAS `pilot-android`): report source SHA, version/build
   number, APK SHA-256 (computed in the runner summary), install notes, exact test results, and
   remaining gaps. **Met:** build `c240dde7-751e-44e5-8db7-7a1450db2578` FINISHED; full record in
   `docs/PILOT_RELEASE_PLAN.md` (§5, V1 APK record).
