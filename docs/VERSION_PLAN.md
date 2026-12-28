# CaterCube four-version delivery plan

**Owner direction (2026-12-04):** deliver four cumulative versions after the already-built APK; that APK is the baseline and is excluded from the four-version count. Version 1 is the next APK and represents the first 25% milestone. Version 2 targets 50%, Version 3 75%, and Version 4 is the complete, submission-ready approved MVP.

**Meaning of percentages:** these are cumulative product-scope gates, not percentages of code, elapsed time, or screens. A version is complete only when its acceptance criteria pass and its evidence is recorded. Future-category ideas in the original brief are not silently included in the 100% MVP.

## Baseline: existing app and evidence status

- The active orchestrator checkout is docs/assets-only on `arena/e4382f25-catercube`; it has no app source and must not be used to claim app implementation.
- Read-only inspection of origin's `arena/93c462e8-catercube` found SHA `14155e78ddef6f3d1cf8ddf5f10ddbd051af6e81` (S29). That tree contains an Expo/React Native mobile app, Next.js admin/API, shared `packages/core`, role-separated client/vendor/field/supervisor flows, local synthetic demo mode, booking lifecycle, allergy acknowledgement, scoped authorization, pricing, and an admin-only operations assignment transition. The mobile role chooser deliberately excludes admin; operations work belongs in the web console.
- The owner-provided code-session report says local commit `5bbf5dc` added the event builder and `bb77444` completed a simulated ops-dispatch path through field and supervisor closeout, with 362 mobile tests and 62 real-bundle smoke checks passing. These commits/results are **not on the remote branch above and cannot be independently inspected from this docs checkout**. The implementation session must reconcile its actual current SHA/tree and rerun the gates before calling Version 1 complete.
- The previously existing APK is **Baseline / Version 0**, not Version 1. Version 1 must be a distinct, verified app state.

## Version gates

### Version 1 — 25%: Complete private synthetic showcase APK

**Goal:** one compelling, coherent demonstration of CaterCube's differentiating catering-to-operations loop, using only on-device synthetic data and explicitly simulated actions. This is the next APK deliverable; the prior APK is excluded from version numbering.

**Current gate assessment (2026-12-04):** remote code branch `arena/93c462e8-catercube` is at `d13be84a8e51f3a87356fc1a7cddb30134e30304`. GitHub CI run `49121895132` is green; the code session reports typecheck clean, full monorepo tests 874/0 (mobile 379), and live-bundle smoke 77/77. The V1 EAS run `49121895044` targets that exact SHA; its preflight/Gitleaks job passed and its `eas-pilot` build is waiting for reviewer approval. No APK/checksum exists, so V1 is not delivered or confirmed. The reduced-motion race has been addressed with an initial `unknown` state that blocks motion until the platform preference resolves; the code session reports nine behavioral tests. Package versioning is now `0.2.0`, while release notes label the milestone “0.2.0 — V1 — 25%”. I independently checked branch/run metadata and the commit patch, but did not rerun the app suite or inspect the actual rendered app in this docs-only checkout. An attempt to approve the pending deployment was rejected by GitHub with HTTP 403 (“Resource not accessible by integration”); no approval or build was triggered. The owner must reconnect/repair GitHub approval access, then approve only the pending run above if still intended. Native device install/interaction checks remain pending until an APK exists.

**Included:**
- A clear first-run/demo entry into the host's event workspace; role switching remains available without showing admin as a mobile persona.
- Create/edit a synthetic event; choose from sample menu items; guest/date/venue summary and dietary/allergy details; visible deterministic safety flags/acknowledgements; recalculated, non-binding estimate.
- A request preview that clearly says it is simulated and remains on-device; no external submission or claimed real acceptance.
- The same local event continues through vendor allergy acknowledgement/acceptance, honestly labelled simulated ops dispatch, assigned field-team safety read and service stages, equipment return, and supervisor closeout. The displayed final status must match the actual terminal state.
- Meaningful loading/empty/error/disabled states and a usable return/edit path. No dead controls, fixture IDs as ordinary copy, fake verified vendors, fake reviews, or false fulfillment/safety claims.
- A polished native mobile experience using CaterCube's supplied brand identity: visible safe areas/status bar, unclipped reachable controls, concise hierarchy, legible type, tested contrast, 44dp-class touch targets, scalable text, accessible names, and reduced-motion behavior.

**Boundaries:** synthetic fixtures only; local state only; no real account, server booking, payment, live inventory, vendor verification, real-world dispatch, external message, or allergen-free promise. Do not weaken core authorization or expose admin identity in the chooser to make the demo work. Any host-triggered ops dispatch must remain clearly a demo simulation, use the existing core transition, record an explicit simulation note, and never be represented as a real operational audit event.

**Version 1 exit criteria:**
1. The same event moves through the entire supported status sequence without a dead end, invalid transition, duplicate dispatch, or stale role view.
2. Focused tests cover validation, quote recomputation, safety acknowledgements, simulated dispatch guards, role-specific access, equipment counts, and final closeout; the full available mobile/core test suite, typecheck, lint and smoke checks pass (exact commands/results recorded).
3. The actual running app is exercised—not only rendered to static HTML. Capture evidence for narrow and common phone widths; verify safe areas, touch/interactions, large text, contrast, screen-reader labels/focus as available, and reduced motion. State any physical-device/emulator checks not available.
4. Local/offline boundaries are tested and the demo disclosure is visible at the relevant entry/action points.
5. Produce the Version 1 APK through the already-approved no-cost route, with source SHA, app version/build number, checksum, install notes, test results, and limitations. Do not accept a paid upgrade or unapproved repeat attempt. If the accepted path is unavailable, report the concrete blocker instead of claiming delivery.

**Not included:** real users/auth, shared database, production operations, real payment capture/refund, public store launch, or future service categories.

### Version 2 — 50%: Secure connected catering foundation

**Goal:** turn the demo's core client/vendor loop into a persistent, testable non-production product foundation.

**Included:**
- Resolve the owner/provider prerequisites for D-012 before enabling real authentication; use server-resolved principals and SecureStore-backed mobile sessions, deny-by-default object/role authorization, tenant isolation, revocation and abuse controls.
- Durable, versioned server persistence and migrations for users/organizations, vendor catalogs, menus, event requests, quote snapshots, safety acknowledgements and audit events. Remove process-local state as the source of truth for connected flows.
- Client discovery/profile/menu, capacity/lead-time checks, customization, event request, transparent quote/terms snapshot, and honest pending-review status; vendor receives only its authorized requests and can acknowledge safety requirements and accept/reject.
- Admin web console foundations for vendor evidence/verification and booking queues; never show a verified mark without actual evidence.
- Isolated staging/demo data, negative authorization tests, API contract tests, idempotency and lifecycle validation. Payment remains sandbox-only until commercial/provider/legal approvals exist.

**Version 2 blockers/owner decisions:** D-012 provider activation and identity enrollment; service-area/capacity policy; exact commercial, tax, cancellation and refund terms; legal/privacy review as applicable. Keep safe mock/staging work moving while those owner decisions are pending, but do not fake production readiness.

### Version 3 — 75%: Operationally complete catering beta

**Goal:** connect client/vendor requests to accountable field operations and closeout in a controlled test environment.

**Included:**
- Operations queue, assignment, exception/escalation and auditable role-scoped actions.
- Assigned field-team job view, minimum-necessary event data, allergy brief read-confirmation, pickup/arrival/serving checklists, equipment sent/returned counts and discrepancy handling, supervisor signoff, incident/report path, and honest client-visible status updates.
- Private evidence/media controls only if approved: purpose, consent, access, retention and deletion. No continuous GPS, recording, or public media by default.
- Offline/retry/conflict and idempotency behavior for operational actions; notifications/support adapters use mocks or approved sandboxes.
- Payment/refund lifecycle and reconciliation in provider sandbox only after terms and provider are selected; client status must distinguish quote, request, pending review, accepted, and paid.
- End-to-end tests across roles, staging security review and a bounded usability pilot with synthetic data until real service readiness is approved.

### Version 4 — 100%: Approved MVP, Android+iOS submission-ready

**Goal:** complete all approved catering MVP requirements and prepare a credible Android+iOS release candidate.

**Included:**
- Android/iOS parity across client, vendor, field-worker and supervisor flows; authenticated responsive web operations/admin console; production-grade authorization, durable data, auditability, safe recovery and support.
- Owner-approved and contracted integrations for auth, payments/refunds, messaging, maps/calls/media only where needed; provider failure states, webhook verification, idempotency and reconciliation. No integration is considered live merely because an adapter exists.
- Final verified vendor/service-area/capacity onboarding; approved price/tax/refund/cancellation terms; reviewed safety and incident operations; privacy/data lifecycle and consent materials.
- Complete regression, role/tenant security, accessibility, performance/reliability, backup/restore, monitoring/support/runbook and device testing; resolve or explicitly accept residual risks.
- Store-ready Android and iOS artifacts, identifiers/signing, screenshots, descriptions, privacy/data declarations, support/legal URLs, review notes and rollback plan.

**100% definition:** all owner-approved MVP scope is implemented and evidence-gated, with submission materials ready. Store submission/publication, legal/business attestations, account-only actions, production credentials and final release authorization remain with the owner. “100% built” does not mean legal approval, provider contracts, or public availability can be fabricated by engineering. New service categories, AI menu claims, loyalty, donations and other post-MVP ideas remain out of the 100% denominator unless the owner explicitly reprioritizes them.

## Orchestration rules for every implementation session

- Use the current code-bearing session/worktree and current branch only. Start with `git status`, exact SHA, tree, tests, and actual rendered app; do not treat a user-pasted report as verified source state.
- Before feature decisions or edits, read the full skill index, inspect owner materials, make an applicability ledger for every entry, and read applicable playbooks in full. The ledger and acceptance checks are required outputs.
- Choose the next incomplete version gate autonomously from evidence; do not ask the owner to pick routine implementation details. Ask only for a genuine product, legal, safety, or irreversible owner decision.
- Finish one coherent vertical slice, run tests/typecheck/lint/smoke, inspect the actual rendered interaction, fix findings, and update the version ledger. Continue only after the gate is met; avoid unrelated scope creep.
- Report version, scope, source SHA, files, exact commands/results, evidence paths, accessibility/privacy checks, limitations, owner decisions needed, and next gate. Mark each criterion Pass / Fail / Not tested. Never convert a test count or code commit alone into a completion claim.

## Skill applicability ledger for the four-version plan

| Index entry | Applies / disposition |
|---|---|
| 1. UI UX Pro Max | Apply product-specific patterns as research input; do not install a pack or emit generic patterns. |
| 2. Addy Osmani Agent Skills | Apply plan → incremental work → test → review → handoff at every version. |
| 3. Impeccable | Apply context, deliberate art direction and critique; do not assume plugin commands exist. |
| 4. Anthropic frontend design | Apply hierarchy, typography, restraint, responsive behavior and reduced motion to UI. |
| 5. beautiful-shadows | Apply only where elevation serves function; avoid decorative glow/shadow stacks. |
| 6. Superfuture design-review | Apply evidence-led visual review; do not send telemetry. |
| 7. shadcn/ui | Conditional: use only if a compatible web surface already uses it; never force it into Expo native UI. |
| 8. Impeccable adapt | Apply mobile/task adaptation, safe areas, devices, inputs and touch targets. |
| 9. wshobson interaction design | Apply clear state feedback, interruptible motion and reduced-motion support. |
| 10. plugin87 UX/UI | Apply measurable accessibility/design gates; do not wholesale import the package. |
| 11. AI Hero | Apply project-brain, discovery, test-first slice and cross-session handoff. |
| 12. heydamir/unslop | Apply anti-template audit and actual-render critique. |
| 13. Cloudflare security audit | Apply source-first trust-boundary analysis and synthetic local regression tests; no live probing. |
| 14. BuildWithOmar | Apply tokens before UI, modular local-first code, project memory and rendered verification. |
| 15. AmanBirdi | Apply lean MVP, consolidated journeys, 3-second comprehension and clean states. |
| 16. Sentry | Not applicable unless an approved configured service or authorized issue exists; do not add telemetry by default. |
| 17. OWASP ZAP | Conditional: only an authorized isolated local/staging API; offline V1 has no DAST target. |
| 18. Grafana | Not applicable without an approved configured monitoring need; do not provision it for the pilot. |
| 19. Gitleaks | Apply to source changes and especially APK preparation when the binary is available; redact output. |
| 20. k6 | Conditional: only a justified isolated network target; no load testing for local offline V1. |
| 21. Unvibe | Apply app-specific anti-template and numeric contrast/touch checks; preserve CaterCube identity and disclosures over generic source rules. |

**Conflict rule:** CaterCube's approved brand (monochrome cube/open-C mark and current tokens), owner decisions, platform-native behavior, and safety disclosures take precedence over generic prescriptions such as a mandatory cool palette or web-only components. No unsupported rates, claims, vendors, compliance badges, or safety guarantees.
