# CaterCube roadmap

**Overall state (owner-directed four-version plan):** The first APK is Version 0 and excluded from the four planned versions. `docs/VERSION_PLAN.md` and D-029 define cumulative V1 25% (next private synthetic showcase APK), V2 50% (secure connected catering foundation), V3 75% (operational beta), and V4 100% (approved Android+iOS MVP submission-ready). This roadmap's technical gates map into those version gates; do not treat the percent labels as code/time estimates. Origin's code branch was read-only inspected at `14155e78ddef6f3d1cf8ddf5f10ddbd051af6e81`; the owner reports later unpushed local work through `bb77444`, which needs verification in the code-bearing session. No live production/service, real booking/payment, or public store launch is implied. D-012 remains OPEN and `productionAuthReady=false`.

## Gate 0 — Owner decisions and validation (CURRENT)
- [x] Select launch country: India (owner-selected). [ ] Confirm city/coverage, first language(s), legal entity and jurisdiction details. Currency/tax treatment remains to be verified.
- [x] Choose product stance on Swiggy: standalone CaterCube; no integration without written approval.
- [x] Confirm Android/iOS as primary; recommended baseline is one role-separated cross-platform app plus authenticated web admin. [ ] Record stack ADR.
- [x] Confirm operating model: partner caterers prepare food; CaterCube owns pickup, plates/utensils, serving, return and supervision. [ ] Validate supplier/fleet/staff capacity, maximum guests, coverage and escalation owner.
- [x] Recommend transparent hybrid quote with separate service/logistics/equipment lines and vendor commission as internal settlement; no rates approved. [ ] Validate exact pricing, tax, deposit, refund/cancellation and settlement policy.
- [x] Recommend limited private stage photos/checklists only; no call recording, event video or continuous client-visible GPS in pilot. [ ] Confirm consent, access/retention and incident policies for India.
- [ ] Verify Supabase email OTP delivery for Preview (D-024); the mobile email-code flow is implemented, but custom mail configuration and real delivery are not verified. MSG91/DLT is superseded and paused. Keep demo-only pilot independent of this gate.
- [ ] Conduct customer/vendor discovery and document MVP acceptance criteria / success metrics.
- **Exit:** approved product spec, initial threat model, architecture ADR, design direction/tokens, and testable milestone plan.

## Time-bound milestone — stronger private demo app by the 25th
- [ ] Freeze a small **private usability/demo** scope; no public store launch or live catering operation.
- [ ] Use existing synthetic, local demo mode; no real auth, real customer data, live booking/payment, privileged admin, or cross-device sync.
- [ ] Apply Gitleaks and scoped security checks; use ZAP/k6 only if the released path has an isolated, authorized server target. No new Sentry/Grafana service for this small cohort unless approved and justified.
- [ ] Share only through a private invite to ~10 testers; provide install, feedback, support/rollback instructions, build SHA/version/checksum and honest limitations.
- [ ] Revisit scope if testers require iOS, real email accounts, shared bookings, or actual service operations; these introduce separate prerequisites (Apple signing, email delivery + identity directory, durable storage, and legal/operational readiness).

### Current owner direction — expand the demo into a working product showcase
- [ ] Inspect the post-S29 code and identify what is already functional before adding anything; do not duplicate existing screens.
- [ ] Complete one host-led local journey: configure a synthetic event, choose from sample menu items, view dietary/allergen notes, and recalculate a clearly non-binding quote.
- [ ] Add an honest simulated request preview and a coherent local status timeline; no network submission, payment, or claim of real acceptance.
- [ ] Connect the same synthetic event to existing vendor/field/supervisor actions where safe: acknowledgement, pickup/service checklist, equipment return, and closeout. Keep role boundaries and safety warnings explicit.
- [ ] Keep shipping focused, testable product improvements through the deadline.
- **Decision rule:** D-028 is the first feature priority unless code inspection verifies its complete local journey is already working; then select the next highest-value unfinished roadmap item. The code session should make this call from evidence without asking the owner to choose routine implementation details.
- **Showcase exit:** one compelling end-to-end walkthrough works offline, every visible control is functional or clearly unavailable, and source-level tests/render evidence pass. This enriches the pilot only; it does not complete or reduce the standard Android+iOS MVP.

## Main delivery after the private pilot — complete standard MVP (owner-confirmed)
The Android demo APK is not the finish line. Following the pilot, continue the existing standard-MVP roadmap for both Android and iOS over the owner's two-plus-month horizon. Use tester feedback to prioritize, then complete the real account/directory and durable persistence foundations, client discovery/booking, vendor/operations/field lifecycle, allergy/safety and audit controls, approved commercial/payment policies, and operational/support readiness. Keep real payments and external messaging sandboxed until provider/legal/owner approval. Do not announce a completed MVP or public store launch until the applicable release gates pass.

## Gate 1 — Product foundation and design system
- [ ] Confirm app structure and technical stack with ADR.
- [ ] Preserve and inspect provided brand mark/icon; draft tokenized visual system and obtain owner sign-off if required.
- [ ] Build accessible reusable primitives and navigation per role; document loading/empty/error/offline states.
- [ ] Polish the existing web-admin sandbox identity/role-switch screen against the owner's supplied mobile screenshot: preserve working signout/switch behavior and synthetic-only notice, improve compactness/hierarchy, prevent fixed controls from obscuring content, and review narrow viewport, keyboard/touch, text zoom and reduced-motion behavior.
- [ ] Establish repository workspace, CI, environments, secure secret handling, local test fixtures, migration/test strategy.
- **Exit:** project boots, lint/type/test/build checks run, design foundations approved, security baseline in place.

## Gate 2 — Secure identity, catalog, and discovery vertical slice
- [ ] Auth/profile and role/organization authorization; server-enforced policies.
- [ ] Admin vendor onboarding/verification workflow (verification evidence, no fake badges).
- [ ] Vendor catalog, menu, allergens/customizations, capacity, lead time and availability.
- [ ] Client search/filter/profile/menu experience with all primary states.
- [ ] Contract and authorization tests; responsive/mobile/a11y review.

## Gate 3 — Safety-aware booking and commercial lifecycle
- [ ] Event details, price snapshot, explicit terms, customization and dietary/allergy form.
- [ ] Vendor accept/reject/timeout, mandatory safety acknowledgment, operations escalation.
- [ ] Payment provider sandbox adapter, payment/refund state model, webhook verification/idempotency; no production capture until approved.
- [ ] Invoice/tax approach as approved for launch jurisdiction.
- [ ] Cancellation/refund/support processes implemented and tested against approved policies.

## Gate 4 — Operations, field evidence, and closeout
- [ ] Operations order console, staff/vehicle assignment and exception handling.
- [ ] Field team job details, least-privilege event information, stage checklists, inventory counts.
- [ ] Private media evidence, access controls, retention, consent, incident report and supervisor sign-off.
- [ ] Honest status tracking / client updates; handle offline/retries/conflicts.
- [ ] Closeout report, feedback/reviews, dispute/support queue.
- [ ] Masked-calling integration only after provider/legal approval; in-app/support fallback.

## Gate 5 — MVP hardening and pilot readiness
- [ ] Full role-based functional and integration testing with synthetic fixtures.
- [ ] Security threat-model review, focused audit, remediation, privacy/data lifecycle review.
- [ ] Accessibility and design review (mobile and admin), performance/network/offline testing, backup/restore drill.
- [ ] Operational runbooks, monitoring/alerts, support process, vendor/staff training, incident response.
- [ ] Pilot release with real contracted vendors and human-supervised operations; feature flags and rollback.
- **Exit:** release criteria and safety/compliance sign-offs are met; unresolved risks documented and approved by owner.

## Gate 6 — Store release preparation and publication
- [ ] App identifiers, signing, privacy disclosures, data safety labels, age/content ratings, screenshots, descriptions, support URL, legal pages, reviewer/demo accounts.
- [ ] Android internal testing, Play policy review; iOS TestFlight, Apple review and compliance.
- [ ] Store assets, localized copy, staged rollout plan, monitoring and rollback.
- [ ] Owner configures/approves developer accounts, signing credentials, legal/business verification, paid provider accounts and final store submissions.
- **Exit:** store listings accepted and public release verified in both stores. Never claim publication before store confirmation.

## Gate 7 — Maintenance and expansion
- [ ] Monitor crashes, security advisories, payment reconciliation, allergy/safety incidents, service quality, latency and costs.
- [ ] Patch dependencies/OS targets, manage secrets/certs, backup restore and incident drills.
- [ ] Measure MVP success and prioritize validated demand.
- [ ] Then consider guest dietary form, occasion packages/calculators, tastings, localized communications, other categories, quotes/bundles, AI menu support, corporate use, loyalty/donations, only after operational/legal review.

## Session discipline
Tasks must be decomposed to small slices with acceptance criteria; mark checked only with evidence in `docs/PROGRESS.md`. Blocked tasks must name the dependency and the exact owner answer/action needed. Keep phase 2+ features out of MVP unless explicitly approved.

## V1 interface implementation — owner-approved visual direction (icon correction first)
- [ ] First inspect the actual configured Android/iOS launcher icon and correct the apparent safe-area/mask clipping in `Screenshot_20261228-125350.jpg` without altering the CaterCube mark; validate with platform mask renders. Then reconcile source branch/SHA and owner references; inspect shared components, existing design tokens, fixture data, installed icon family and role-specific navigation.
- [ ] Refine guest/venue event summary with semantic icons and tune shared dark hero hierarchy without altering CaterCube logo.
- [ ] Upgrade all existing synthetic caterer fixture cards/disclosures without fabricating real trust/fulfillment claims.
- [ ] Prototype and inspect complete estimate receipt composition and tactile guest control; retain exact entry, ±1/±10, non-binding copy and all safe boundaries.
- [ ] Improve shared navigation icon family/active states and Plan/Safety/Send/Track icon-and-connector component with non-color status.
- [ ] Replace planner active card stripe and eight plain dots with accessible, descriptive shared progress components using actual state/labels.
- [ ] A/B inspect sparse, outlined burnt-orange catering motif on an actual screen vs no motif; apply more broadly only if rendering proves legibility and hierarchy. Respect reduced-transparency support where available.
- [ ] Run app interaction/accessibility checks and relevant tests; capture navigable Arena preview and exact screen/render evidence across supported sizes/text scales. Document physical-device gaps.
- [ ] Obtain owner approval of rendered experience before any build decision. No APK build, PR merge, V2-B, or version-scope change is authorized by this item.
- **Acceptance/evidence contract:** `docs/UX_FINISHING_BRIEF.md`. Nothing in this item is checked complete based on the handoff text alone.