# CaterCube delivery plan — four cumulative versions (D-029)

**Source:** owner directive (this session, 2026-12-04). The directive defines the plan; this file
records it verbatim in structure. The existing pilot APK (EAS build `26b6ecf7-…`, versionCode 1) is
**Version 0 and excluded** from this sequence.

| Version | Share | Content | Status |
|---|---|---|---|
| V0 | — | Existing pilot APK (versionCode 1, owner device-tested). Excluded from the new sequence. | Delivered (excluded) |
| **V1** | **25%** | **The complete local synthetic demo journey, delivered as the next private synthetic-showcase APK** (`pilot-android` profile, versionCode 2, package version **0.2.0**, release notes labelled **"V1 — 25%"** in `CHANGELOG.md`): host event/menu/safety/quote/request preview → vendor acknowledgement/acceptance → clearly simulated ops dispatch → field stages/equipment return → supervisor closeout. Core authorization intact; admin out of the mobile persona switcher; every action local, simulated, and non-binding. | **Delivered 2026-12-13 — EAS build `c240dde7-751e-44e5-8db7-7a1450db2578` FINISHED (versionName 0.2.0, versionCode 2, source `d13be84`, APK sha256 `41b6e267…850a9`); owner device verification pending** |
| V2 | 50% | Cumulative share of the approved Android+iOS MVP. Scope is recorded when V2 starts (after V1 is delivered). | Not started — V1 delivered; scope recording is the first V2 step |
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
