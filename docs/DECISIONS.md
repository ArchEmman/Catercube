# CaterCube decisions and assumptions log

Append dated decisions. Distinguish owner-confirmed facts from agent recommendations, provisional defaults, and unresolved questions. Never convert an agent suggestion into a legal/commercial policy without explicit approval.

## Owner-confirmed decisions (2026-12-04)

### D-001 — Initial target country: India
- **Status:** Owner-selected country; city/coverage and detailed jurisdictional setup remain open.
- **Context:** The uploaded brief is based on Indian concepts (Swiggy, rupee prices, GST/FSSAI, Hindi/Telugu); user selected India as first country.
- **Consequence:** Research current India provider availability and the applicable state/local requirements during implementation/release. INR, GST treatment, FSSAI registration/display, privacy, employment, consumer and payment handling must be verified against authoritative current guidance and qualified advisors; the brief is not legal advice.
- **Open:** City/cities, service radius, legal entity, first languages, rollout timing.

### D-002 — Standalone CaterCube, no Swiggy integration
- **Status:** Owner-confirmed.
- **Decision:** Build an independent booking/operations platform. Do not call, scrape, or imitate Swiggy API/brand. Revisit only with documented partnership/API authorization.

### D-003 — Operating model uses CaterCube's own field operation
- **Status:** Owner-confirmed.
- **Decision:** External caterers/hotels prepare food; CaterCube's own team collects food, brings and manages CaterCube plates/utensils, serves guests, returns with equipment, and has a company supervisor overseeing the process.
- **Open:** launch vendor supply, fleet/staff/supervisor count, city/service radius, maximum guest count, exact stage-recording/incident SOP.

## Agent recommendations requested by owner (provisional; rates/policies need approval)

### R-001 — Mobile-first app plus web operations console
- **Status:** Recommended baseline under owner's instruction to choose a suitable admin approach; confirm only if this does not fit business plans.
- **Recommendation:** Android/iOS are the main goal. One cross-platform client/vendor/field mobile app with distinct role-oriented flows and strong server-side authorization; separate responsive, authenticated web admin/operations console for assignments, vendor verification, queues, exceptions and analytics. Avoid multiple mobile apps until real role workflows justify the cost/security/release overhead.
- **Rationale:** One mobile codebase accelerates Android/iOS parity; administrative work is better suited to a large screen. This does not mean the product is a public website.
- **Domain:** Do not buy a custom domain for MVP. Use Vercel-generated preview/stable `.vercel.app` address for web admin and policy/support pages if suitable; keep admin authenticated and unindexed. Store/account requirements must be verified before public submission.
- **Review/testing:** Follow `docs/TESTING_AND_RELEASE.md`: fast refresh/dev builds → Vercel PR previews → staging/device QA → TestFlight and Play testing tracks → staged store launch. Updates install over existing apps; do not uninstall for each code change. OTA is restricted to compatible JS/assets changes and policy-compliant use; native changes need new store/test builds.

### R-002 — Transparent hybrid pricing, no arbitrary rates
- **Status:** Recommended commercial model; exact rates and terms are not approved.
- **Recommendation:** Quote food/menu cost, logistics, serving team/equipment/service charges and taxes as clearly visible line items; do not surprise users with undisclosed fees. A vendor commission can be a separate internal settlement item and should not obscure the client's price. A configurable deposit plus remaining balance before the event may fit the brief, but don't choose percentages or payout/holding rules without the owner's cost model, vendor agreements, provider and legal/accounting review.
- **MVP implementation implication:** Build quote/fee/tax configuration and immutable price snapshots; keep rates configurable. No live payments until payment provider, settlement/custody, refunds, tax treatment and cancellation policy are approved.
- **Owner input still needed:** choose rate schedule, deposit deadlines, vendor payout timing, cancellation/refund/guarantee terms.

### R-003 — Privacy/safety-first pilot evidence
- **Status:** Recommended safe default; validate consent, retention and policy before real events.
- **Recommendation:** Timestamped checklists and purpose-limited private photos of food/equipment/stages; avoid capturing guests/children where practical. No call recording, event video or continuous client-visible GPS tracking in the pilot. Do not expose evidence publicly; restrict access by assignment/role and establish retention/deletion, notice and consent. Use manually recorded stage updates instead of pretending to provide live GPS.
- **Rationale:** Minimize sensitive-data collection and operational/legal burden while preserving the accountability core.
- **Owner input still needed:** approve photo workflow, consent process, retention duration and access. Recording stays off absent explicit policy/legal approval.

### R-004 — MVP scope restraint
- **Status:** Recommended; consistent with the brief.
- **Recommendation:** Validate the end-to-end catering plus field-team loop first. Defer future service categories, AI menus, video, loyalty, Swiggy, and advanced automation until service quality and capacity are proven.

## Open decisions / blockers

- **D-004 Launch detail:** India is selected, but state/city/coverage, legal entity, languages, currency display, launch date and operating base are not yet supplied.
- **D-005 Capacity:** number of launch caterers/hotels, fleet, drivers, serving staff, supervisors, maximum guests/event and operations schedule.
- **D-006 Commercials:** actual food pricing model, fee amounts, commission, provider/settlement, taxes, advance/balance timing, cancellation/refund and service guarantee.
- **D-007 Provider contracts:** auth/OTP, payment/payout, maps, media, push/SMS/WhatsApp, masked calls, hosting; availability and terms must be researched for India.
- **D-008 Evidence/privacy/legal:** approve photo policy/retention/consent; call direction/hours and recording remain disabled until decided; lawful basis and data access review required.
- **D-009 Brand/launch:** confirm supplied logo/icon finality, exact typography/colors if known, first language, support/privacy pages and release timing.

## Standing workflow instruction (owner-confirmed 2026-12-04)

### Skills/playbooks are always-on before edits
- **Status:** Owner instruction for every Arena session and every task; no per-session reminder is required.
- **Decision:** Before the first edit, inspect `docs/skills/README.md`, classify the task, read and apply every relevant local playbook, and derive concrete acceptance checks from it. Apply guidance through planning, implementation, testing and review. For UI, use the applicable design/frontend, responsive/accessibility, interaction/motion, component workflow, visual critique/anti-slop and product workflow guidance; for auth/admin/data, also apply security/privacy. Do not force unrelated skills or libraries.
- **Consequence:** `AGENTS.md` and `docs/NEXT_SESSION_PROMPT.md` are updated to enforce this as standing repository policy. Sessions must not wait for the owner to ask for skills to be used.

## Cross-branch implementation decisions (synced 2026-12-06)

These are working choices recorded in the code-bearing branch's D-022/D-023 at `6ad9841`; they do not authorize account creation, credential handling, real OTP delivery, or Production changes.

### D-022 — MSG91 as working Preview SMS provider (superseded)
- **Status:** Superseded by the owner's later instruction to use email instead of MSG91.
- **Historical decision:** MSG91 was selected as a working India Preview SMS delivery option; Supabase would generate and verify OTPs and MSG91 would deliver through the Supabase Send SMS Hook. No account, credential, hook, OTP, or Production change was made.
- **Consequence:** Do not continue DLT registration, MSG91 account setup, or SMS-hook implementation unless the owner later reverses the email direction.

### D-023 — Least-privilege staff/admin working default
- **Status:** Owner-delegated working default; no identity has been provisioned or elevated.
- **Decision:** No admin bearer identities mapped now. Any future admin must be individually owner-designated and server-assigned. Ordinary staff roles remain scoped and never inherit cross-tenant admin access. Keep admin routes fail-closed until a legitimate production-gated directory and revocation path exist.
- **Consequence:** Do not add fixture admins, trust role claims, or infer operational coverage from access policy.

### D-024 — Supabase email OTP instead of SMS for the Preview auth path
- **Status:** Owner-directed working path; mobile code migration completed in code-branch Session 27, actual email delivery remains unconfigured/unverified. Not Production approval.
- **Decision:** Replace phone/SMS sign-in with Supabase email one-time codes using code entry (not magic-link deep linking). Supabase alone generates and verifies codes; no custom OTP/token system.
- **Security/product constraints:** The server resolves the authenticated subject to a Principal; email address/claims never grant roles. Unknown/unmapped users remain unassigned. Keep demo/provider paths separate, `productionAuthReady` false, and D-012 OPEN.
- **Delivery limitation:** Session 27 verified the built-in Supabase sender is restricted to project-team addresses and low throughput, unsuitable for a ten-person external cohort. The owner is obtaining a domain. Custom SMTP/provider selection and credentials remain pending; no secret goes in mobile code, Git, or chat. No real email send has occurred.
- **Consequence:** MSG91/DLT remains superseded. The first private usability build may use the existing local demo mode; email-auth delivery is a later Preview gate unless the custom SMTP setup is ready in time.

### D-025 — Closed ten-person installable pilot by the 25th
- **Status:** Owner-confirmed delivery target; exact calendar month is the owner's stated current-month deadline. This is not store publication or operational-service approval.
- **Decision:** Provide an installable private Android APK for approximately ten invited testers by the 25th, with a deliberately limited feature set and other capabilities visibly unavailable. No public Play Store/App Store launch; store publication is reserved for later final versions.
- **Consequence:** Plan a small, synthetic-data usability/demo release, with a clear tester cohort, install/update path, feedback owner, and release gates. Do not imply this is a complete app or live catering operation.

### R-005 — Android-only offline demo build for the first cohort
- **Status:** Owner-approved recommendation for this pilot only; it does not change the product's Android+iOS goal.
- **Recommendation:** Use a privately shared Android APK built from the existing Expo app's demo-only mode. Each install uses local synthetic fixtures; no real auth, network backend, real order, payment, admin, or cross-device synchronization. Android is the shortest path to a private installable cohort without store publication.
- **Rationale:** The current real-user directory is fixture-only and the service store is in-memory/non-durable. The local demo path provides a real installable experience without pretending those backend prerequisites are solved.
- **Prerequisites:** Establish an approved Android build/signing path (EAS internal build or local Android toolchain), add a release profile, and perform physical install smoke tests. If later requirements include shared live booking state, revise scope and schedule rather than disguising the gap.

### D-026 — Preserve the complete standard MVP as the main goal
- **Status:** Owner-confirmed long-term product objective; timeline is “two months plus” after the initial private pilot, not an exact promised ship date.
- **Decision:** The limited Android APK is only an early private checkpoint. Continue toward the complete standard MVP for both Android and iOS, with the approved core client/vendor/field/operations journey, backend persistence, real server-side identity/role enrollment, safety, operational workflows, approved commercial policies, and tested integrations. Do not treat the demo APK as MVP completion or shrink the product roadmap to the pilot scope.
- **Release boundary:** No public Play Store or App Store launch until the later final versions are ready and the release gates/owner approvals are met.
- **Consequence:** After pilot feedback, return directly to the standard MVP roadmap; use feedback to prioritize and refine it, not to replace it with the demo.

### D-027 — Historical Expo quota constraint (superseded by D-029 version plan)
- **Status:** Historical owner constraint, updated by the explicit four-version delivery direction in D-029 (2026-12-04).
- **Historical context:** The owner uses a free Expo account and did not plan a paid upgrade; limited build allowance motivated conserving attempts.
- **Current consequence:** Follow D-029: Version 1 is the next APK milestone. Do not accept a paid upgrade or unapproved repeat attempt; use the currently authorized no-cost path and stop at any new owner-only approval boundary.

### D-028 — Expand the private pilot into a coherent product showcase
- **Status:** Owner-directed product-scope refinement for the remaining pilot window; exact feature implementation remains to be selected from the existing code after skill-first reconnaissance.
- **Decision:** Do not stop at the welcome/role-switch polish. Add a small number of meaningful, working, synthetic/local features so the Dec-25 demonstration presents a stronger glimpse of the intended CaterCube app. Keep the full Android+iOS standard MVP as the main goal.
- **Recommended vertical slice (not live service approval):** host configures a sample event, browses/selects sample menu items, sees a recalculated non-binding quote, and reviews a clearly simulated request; then testers can switch roles and experience the existing vendor acknowledgement, field-service/checklist, and supervisor closeout steps against that same local event. Prefer completing and polishing one end-to-end story over adding disconnected placeholder screens.
- **Boundaries:** no real accounts, backend sync, actual order submission, payment, real vendor verification, external messages, or real personal/event/allergy data. Use synthetic fixtures only; no safety guarantees. Every visible action must work locally or be clearly unavailable.
- **Delivery gate:** This feature-first pilot recommendation is superseded by D-029's four-version plan. V1 is the next private synthetic-showcase APK after its acceptance gates; V2–V4 proceed in order from `docs/VERSION_PLAN.md`.
- **Execution/accountability:** The implementation session should inspect actual source and owner materials, choose ordinary feature priorities autonomously from the product/roadmap/skills, implement a complete working slice, and show evidence. Ask the owner only for genuine product, safety, legal, or irreversible-action decisions. The owner-facing pass/fail evidence rubric is in `docs/SESSION_HANDOFF.md`.

### D-029 — Four cumulative CaterCube versions; existing APK excluded (owner-directed, 2026-12-04)
- **Status:** Owner-approved product delivery framework; exact gates are in `docs/VERSION_PLAN.md`.
- **Decision:** Treat the already-produced APK as Version 0 / baseline, excluded from the four planned versions. Version 1 targets the first 25% of the approved product and is a distinct private synthetic showcase APK; Version 2 targets 50%, Version 3 75%, and Version 4 is the complete approved Android+iOS MVP, submission-ready after required owner-side approvals.
- **Version 1 scope:** complete local synthetic event-to-operations journey: host event/menu/dietary/quote/request preview; vendor safety acknowledgement/acceptance; clearly simulated operations dispatch; field stages and equipment return; supervisor closeout. Keep core authz intact, no admin mobile persona, and no real account, network booking, payment, vendor fulfillment, or safety guarantee.
- **Consequences:** Percentages are cumulative scope gates, not code/time estimates. Gate completion requires evidence, tests, actual rendered review and documented gaps. V2+ follows the secure connected foundation → operational beta → submission-ready sequence in `docs/VERSION_PLAN.md`. Broader service categories stay outside the denominator unless explicitly reprioritized.
- **Release boundary:** V4 means all approved MVP scope and submission materials are technically ready; it does not fabricate legal/provider approval, owner credentials, store submission or public availability. Preserve D-012 OPEN and `productionAuthReady=false` until owner-approved prerequisites are met.

## Technical choices
This docs-only branch is not the source of truth for application stack or deployment configuration. The current code-bearing branch has a Supabase Auth adapter, a synthetic/mock-only SMS sender, and a Vercel Preview; inspect its actual source before changing implementation assumptions. Keep provider interfaces replaceable and do not infer Production readiness from a Preview.

### R-006 — Owner-approved V1 design implementation with launcher-icon prerequisite (2026-12-04)
- **Status:** Owner approved the current warm/near-black/burnt-orange visual direction for implementation. The owner requests one prerequisite before the app port continues: fix the apparent launcher-icon crop/safe-area problem shown in `Screenshot_20261228-125350.jpg`.
- **Context:** The approved preview direction follows the earlier coherent refinement across tracking summary/stages, synthetic caterer fixtures, estimate, navigation, dark hero, planner active step and descriptive progress. The icon screenshot looks tight/cut at the launcher tile edge; confirm the actual configured source and mask behavior rather than assuming the supplied logo artwork itself is defective.
- **Working direction:** In the code-bearing UX session, inspect current Android/iOS icon configuration and actual generated outputs. Preserve the exact supplied CaterCube mark; use safe-area padding/scale in a derived icon export if needed, never redraw or distort it. Verify supported launcher masks, then proceed directly with implementation of the already-approved visual direction without requesting another general design choice. Keep V1 synthetic/local/non-binding, preserve authorization, and keep app behavior unchanged unless already approved. The proposed background motif remains subject to legibility checks as described in the brief.
- **Evidence:** `docs/UX_FINISHING_BRIEF.md` records the approved scope, eight finishing screenshots, latest app-icon capture, focused research and implementation gates. The encrypted reference archive now contains 130 images, including `Screenshot_20261228-125350.jpg`.
- **Consequence:** App UI implementation is approved after the icon correction. This does not authorize APK/build/signing/submission/release, PR merge, V2-B, live service, or a V1 scope expansion. This docs-only checkout made no app source/render/build. Report exact source SHA and actual mask/render validation from the code-bearing session.
- **Open:** Exact icon padding/config change must be determined from real app files and launcher-mask renders. The logo art itself must remain unchanged.