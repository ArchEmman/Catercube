# CaterCube delivery plan — four cumulative versions (D-029)

**Source:** owner directive (this session, 2026-12-04). The directive defines the plan; this file
records it verbatim in structure. The existing pilot APK (EAS build `26b6ecf7-…`, versionCode 1) is
**Version 0 and excluded** from this sequence.

| Version | Share | Content | Status |
|---|---|---|---|
| V0 | — | Existing pilot APK (versionCode 1, owner device-tested). Excluded from the new sequence. | Delivered (excluded) |
| **V1** | **25%** | **The complete local synthetic demo journey, delivered as the next private synthetic-showcase APK** (`pilot-android` profile, versionCode 2, package version **0.2.0**, release notes labelled **"V1 — 25%"** in `CHANGELOG.md`): host event/menu/safety/quote/request preview → vendor acknowledgement/acceptance → clearly simulated ops dispatch → field stages/equipment return → supervisor closeout. Core authorization intact; admin out of the mobile persona switcher; every action local, simulated, and non-binding. | **Delivered — EAS build `c240dde7-751e-44e5-8db7-7a1450db2578` FINISHED (versionName 0.2.0, versionCode 2, source `d13be84`, APK sha256 `41b6e267…850a9`); owner device verification pending. Dates in these records are normalized to the session date (see the note below); the run/build IDs are the verifiable time anchors.** **VersionCode-3 usability remediation (D-030, PR #2) DELIVERED: build `898a6b48-a687-4fee-b6d0-7d8901ac89f2` FINISHED, versionName 0.2.0 / versionCode 3, source `da5df7a`, APK sha256 `df5fab7f...1314`, run `49950854978` (owner-gated, both jobs success); device checks pending (incl. the versionCode 2 -> 3 upgrade path).** **VersionCode-4 build (findings round 2, owner-authorized candidate `21eba77`) DELIVERED: build `40de354f-52b4-45c9-887e-af076a1e0a59` FINISHED, versionName 0.2.0 / versionCode 4, APK sha256 `8644ef3f...e2a4`, run `50398118284` (owner-gated, both jobs success); not submitted/released; device checks pending (incl. the versionCode 3 -> 4 upgrade path).** |
| V2 | 50% | **Gate defined this session, before implementation (below); CONFIRMED by the owner** — the qualitative 50% framing is accepted and **V1 counts as its cumulative base**. Five deliverables (V2-A…E), all MVP-scoped; brief's product-v2/v3 categories excluded. V2-A implemented and evidenced. **V2-B stays paused until (a) the UX remediation PR is reviewed and integrated **(DONE - PR #2 merged `da5df7a`, versionCode-3 remediation build delivered; PR #3 findings-round-2 integrated `4566971`, NOT yet in any APK)** and (b) the V1 usability fixes are verified on-device.** No V2 EAS build requested. | **Planning gate CONFIRMED; V2-A done; V2-B paused (remediation integrated + built `da5df7a`; on-device checks pending); build NOT requested** |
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

## V2 gate — cumulative 50% framing (defined this session, corrected before further implementation)

> **Correction (owner directive):** an earlier draft of this section assigned invented numeric
> weights (a 100-point capability ledger, "V1 ≈ 46/100", per-deliverable "+N" arithmetic). Those
> weights were this plan's own construction, not an owner-approved metric, and are **removed**.
> The **25% / 50% figures are the owner's milestone labels from D-029** — this plan does not
> derive or re-compute them. The V2 gate is the deliverable-to-MVP-line mapping below plus the
> acceptance criteria: V2 is done when **V2-A…E are all implemented, tested, and evidenced**, the
> brief's product-v2/v3 categories remain excluded, and the **owner confirms** the cumulative 50%
> framing is satisfied.

**Denominator (unchanged, from the approved MVP roadmap — product brief §9, verbatim six lines):**
1. Client, vendor, field team, and admin basics
2. Menu browsing, customization, allergy fields
3. Booking, payments, and invoices
4. Order tracking and field team checklists with photo proof
5. Masked calling and in-app support
6. Ratings and reviews

**Deliverable → MVP-line mapping (qualitative; V1 state verified against the code):**

| MVP line (verbatim) | V1 delivered (verified) | V2 deliverable |
| --- | --- | --- |
| Client, vendor, field team, and admin basics | Full 4-role demo journey (admin remains the web console by recorded decision); vendor decline / host cancel paths not exposed in the UI | **V2-B** booking decision paths (decline/cancel) for authorized roles |
| Menu browsing, customization, allergy fields | Browsing + allergy fields done; customization was not selectable (the core seam already existed) | **V2-A** per-dish customization through the real core seam; caterer sees the customized order — **implemented** |
| Booking, payments, and invoices | Simulated request done; payment status `QUOTE_ONLY_SANDBOX`; no invoice | **V2-D** honest sandbox payment view (deposit/balance/status; no checkout, no invoice — D-006/D-019/D-021 gates make a demo checkout misleading) |
| Order tracking and field team checklists with photo proof | Client timeline + stage checkpoints + equipment reconciliation; no photo proof | **V2-C** structured per-stage checklist evidence; photo capture rendered clearly unavailable in the demo (D-008) |
| Masked calling and in-app support | Support tab exists; masked calling stays off (D-008; the demo must not imply it) | Unchanged in V2 |
| Ratings and reviews | Not started | **V2-E** post-closeout host rating + review of the caterer (synthetic, local), visible to the caterer; no public-review surface |

**Record dates vs. run dates — the chronology conflict is UNRESOLVED and prose dates are NOT
evidence of when anything ran.** Two different clocks appear in this delivery's records:

- **Record/review date:** the session's own clock, **2026-12-04** — the date under which this plan
  and this session's records (PROGRESS.md, SESSION_HANDOFF.md, PILOT_RELEASE_PLAN.md, the ledgers)
  are written and reviewed. This is a bookkeeping stamp, nothing more.
- **GitHub/EAS platform timestamps:** the timestamps the platforms themselves attach — e.g., the
  V1 pipeline run `49121895044`'s gated job started `2026-12-13T14:44:54Z` per the GitHub API, and
  other runs/stamps in the same period read 2026-12-12/13.

These clocks conflict. The conflict is **deliberately left unresolved here**: no prose date in
these records is presented as, or may be cited as, proof of when a build ran or a record was
written. The verifiable facts about the V1 build are its **pipeline run ID (`49121895044`), EAS
build ID (`c240dde7-751e-44e5-8db7-7a1450db2578`), source SHA (`d13be84`), and APK SHA-256
(`41b6e267…850a9`)** — each checkable against the GitHub run summary and the Expo dashboard
independently of any prose date. Reconciling which clock is authoritative (and producing a
reconciled timeline) is a separate, owner-side task that must complete before any chronology
claim is made in these records. Earlier sessions' record stamps are left untouched.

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

**Planning-gate confirmation (owner, this session):** the qualitative 50% gate — the
deliverable→MVP-line mapping above plus the V2-A…E acceptance criteria — is **confirmed**, and
**V1 counts as the cumulative base** of the 50% framing. No numeric weights were introduced by
this confirmation (the labels stay owner-defined per D-029).

**V2-B start conditions (owner directive):** V2-B remains **paused** until BOTH hold:
1. The **UX remediation PR is reviewed and integrated** (when it lands, the agent reviews it,
   integrates it on this branch, and reports the exact post-integration SHA; app files are not
   edited concurrently with the UX branch while it is in flight);
2. The **V1 usability fixes are verified on-device** (owner device checks — still **untested
   until performed**, alongside the install-over-V0 journey check).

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
