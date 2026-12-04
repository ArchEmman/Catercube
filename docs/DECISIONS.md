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

### D-010 — End-of-session commit and push to active Arena branch (2026-12-04)
- **Status:** Owner-confirmed workflow rule.
- **Decision:** At the end of each Arena session, after running the available checks and updating the persistent handoff records, automatically commit all intended code and documentation changes (or a clearly documented `WIP:` commit if checks fail) and push them to the current active Arena branch (`git push origin <active-branch>`). Never switch/create/rename branches, never open or merge a PR unless explicitly asked, never commit secrets, and never claim the next session can see the work until `git push` is verified.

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

## Technical choices
### ADR-001 — TypeScript monorepo (`@catercube/core` + Next.js `apps/admin` + Expo `apps/mobile`) (2026-12-04)
- **Status:** Provisional implementation baseline (reversible; implemented across all three workspaces).
- **Decision:** Use an npm-workspaces TypeScript monorepo with:
  1. `packages/core`: shared domain types, deny-by-default server-side authorization (`authorizeAction`, `projectBookingForPrincipal`), booking lifecycle state machine with safety/equipment invariants (`acknowledgeVendorAllergyBrief`, `assignOperationsTeam`, `confirmFieldSafetyBriefRead`, `transitionBookingStatus`), and integer-paise configurable hybrid quote calculator (`calculateQuoteSnapshot`).
  2. `apps/admin`: Next.js 16 App Router authenticated responsive web Operations & Admin Console (`noindex, nofollow`, `X-Robots-Tag`, `robots.txt` disallowing indexing) with HMAC-signed `HttpOnly` sandbox session cookies and server API routes (`/api/v1/session`, `/api/v1/bookings`, `/api/v1/bookings/[id]/actions`, `/api/v1/vendors/[id]/verify`).
  3. `apps/mobile`: Expo / React Native cross-platform Android/iOS app (`@catercube/mobile`) consuming `@catercube/core` with 3-tab role-separated navigation for Client, Partner Caterer, Field Crew, and Supervisor, using native semantic tokens (`apps/mobile/src/tokens.ts`) and the supplied CaterCube brand assets.
- **Alternatives considered:** Separate repositories per surface (rejected due to contract/invariant drift); forcing web CSS/shadcn into React Native (rejected per native UI craft rules); splitting 3–4 separate mobile binaries now (deferred per `R-001` until pilot operations prove necessary).
- **Rationale:** Strict TypeScript + shared domain invariants prevent client/admin drift, enforce least-privilege redaction in one tested place, keep rates/providers configurable, and fit Vercel previews for `apps/admin` without requiring a custom domain.