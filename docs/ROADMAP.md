# CaterCube roadmap

**Overall state:** 0% implementation complete. This is a discovery-to-store plan; only repository context/bootstrap has been prepared. Dates are not estimated because market, provider, platform, and operations decisions are open.

## Gate 0 — Owner decisions and validation (CURRENT)
- [x] Select launch country: India (owner-selected). [ ] Confirm city/coverage, first language(s), legal entity and jurisdiction details. Currency/tax treatment remains to be verified.
- [x] Choose product stance on Swiggy: standalone CaterCube; no integration without written approval.
- [x] Confirm Android/iOS as primary; recommended baseline is one role-separated cross-platform app plus authenticated web admin. [ ] Record stack ADR.
- [x] Confirm operating model: partner caterers prepare food; CaterCube owns pickup, plates/utensils, serving, return and supervision. [ ] Validate supplier/fleet/staff capacity, maximum guests, coverage and escalation owner.
- [x] Recommend transparent hybrid quote with separate service/logistics/equipment lines and vendor commission as internal settlement; no rates approved. [ ] Validate exact pricing, tax, deposit, refund/cancellation and settlement policy.
- [x] Recommend limited private stage photos/checklists only; no call recording, event video or continuous client-visible GPS in pilot. [ ] Confirm consent, access/retention and incident policies for India.
- [ ] Validate actual integrations/contracts/providers for India (payments, auth/OTP, messaging, maps, masked calls, media).
- [ ] Conduct customer/vendor discovery and document MVP acceptance criteria / success metrics.
- **Exit:** approved product spec, initial threat model, architecture ADR, design direction/tokens, and testable milestone plan.

## Gate 1 — Product foundation and design system
- [x] Confirm app structure and technical stack with ADR (`ADR-001` in `docs/DECISIONS.md`).
- [x] Preserve and inspect provided brand mark/icon; draft tokenized visual system (`apps/admin/src/app/globals.css`) and obtain owner sign-off if required.
- [ ] Build accessible reusable primitives and navigation per role; document loading/empty/error/offline states.
- [x] Establish repository workspace (`package.json`, `packages/core`, `apps/admin`), `.env.example`, and local test/typecheck/build gates. [ ] Add CI workflow and database migration strategy.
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