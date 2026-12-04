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

### D-011 — Client booking-creation safety rules are enforced server-side, with explicit acknowledgement (2026-12-04)
- **Status:** Agent-implemented engineering control; the *wording* and the underlying safety claims still need owner/advisor review (`D-008`).
- **Context:** Session 2 could only mutate seeded fixture bookings; there was no way to create the booking that drives the loop, and no tested rule for what a client must tell a caterer about allergies.
- **Decision:**
  1. `POST /api/v1/bookings` is the only creation path; it recomputes the quote from the vendor catalog + rate config and ignores any client-supplied price.
  2. A reported allergy requires **structured allergens** from a 12-label lexicon; free text never satisfies it.
  3. Deterministic rules (`packages/core/src/safety.ts`) raise flags that the client must **acknowledge individually by stable flag id** before submission; the acknowledgement is persisted and audited. Ambiguity is surfaced, never silently resolved in the client's favour.
  4. Vendor catalog labels are matched including qualifiers (`"Tree Nuts (optional garnish)"` → Tree Nuts) so a qualified label can never bypass a declared allergy.
  5. Submissions are idempotent per `(clientId, requestKey)` and rate-limited in the sandbox (10 / 10 min / principal).
  6. No customer-facing text may state or imply that food is allergen-free or safe.
- **Alternatives considered:** (a) Free-text-only allergy capture — rejected, unsafe and untestable; (b) AI/LLM classification of allergy notes — rejected for the pilot (non-deterministic safety path, data-protection burden, unauditable); (c) Hard-block on any conflict — rejected after it produced a dead end for clients with an earlier declared allergy; acknowledgement with a recorded audit trail is safer and still explicit.
- **Consequences:** Real pilots must have an operations owner review every `critical` flag before the vendor accepts. The lexicon needs clinical/legal review before production; it currently covers common Indian-menu allergens only and is explicitly not exhaustive.
- **Revisit criteria:** Owner approves final safety wording and escalation SOP (`D-008`); add allergens/regional food terms after advisor review.

### D-012 — Mobile API authentication approach (OPEN, needs owner/architecture decision) (2026-12-04)
- **Status:** Open. Recorded because it now blocks the next roadmap item.
- **Context:** The console authenticates browsers with an `HttpOnly` HMAC-signed cookie. A React Native app has no cookie jar shared with the browser session, so the mobile app cannot reuse that mechanism.
- **Options:** (a) Bearer session tokens issued by `/api/v1/auth/*` with short TTL + refresh + secure device storage (`expo-secure-store`); (b) device OTP flow via an India SMS provider (blocked on `D-007`); (c) keep the mobile app offline-fixture-only until providers are contracted.
- **Recommendation:** (a) for the pilot, since it needs no third-party contract, keeps the same `Principal` model, and can be swapped for OTP later behind the same token endpoint. Needs owner sign-off because it changes how sessions are stored on device.
- **Consequence until decided:** `apps/mobile` stays on local synthetic fixtures and is not presented as connected to the API.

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

### D-013 — Vendor response window is an internal operations aid, not a commercial SLA (2026-12-04)

**Status:** Proposed (sandbox defaults active; owner approval required before any customer-facing promise).

**Context.** Nothing tracked how long a partner caterer had gone without answering a booking
request. In a catering workflow a silent caterer is a real operational risk — especially where the
client has declared a medical allergy — but CaterCube has no approved commercial terms for
late responses (`D-005` rates/licensing, `D-006` pricing disclaimers both remain open).

**Decision.**
1. Compute a vendor-response state per booking in `packages/core/src/sla.ts`, clock-injected and pure,
   using an explicitly labelled **sandbox** policy (`SANDBOX_VENDOR_RESPONSE_POLICY`):
   120-minute response window, 30-minute due-soon lead, 240-minute breach grace.
2. States are `NOT_APPLICABLE` (decided or never awaited a vendor), `UNKNOWN` (request time missing
   or policy misconfigured), `ON_TRACK`, `DUE_SOON`, `OVERDUE`, `BREACHED`.
3. `UNKNOWN` and a misconfigured policy both set `requiresOperationsAttention: true`. A missing clock
   must never look healthy.
4. The escalation queue is **admin-only**. It aggregates across caterers, so vendor, client, field
   worker and supervisor roles receive `403` (store check + route check, defence in depth).
5. Copy is blame-free and consequence-free: no refund, penalty, service credit or "guarantee"
   language anywhere in generated text or UI. The sandbox policy self-identifies as
   "not yet a commercial promise".
6. Allergy bookings escalate as `severity: 'critical'` and their next action always references the
   allergy plan.

**Consequences.** Operations gets a prioritised queue today without inventing commercial terms.
Owner must still approve (a) the actual response window, (b) what CaterCube may do when it is
missed, and (c) whether clients ever see this state. Until then the values stay sandbox-only and
the API returns `isApprovedPolicy: false`.

**Revisit when** the owner approves vendor terms, or when real caterer response-time data from the
pilot shows the 120/30/240 defaults are unrealistic.


### D-014 — Vercel deploys the monorepo from the repository root, preview only (2026-12-04)

**Status:** Accepted (implementation verified; deployment still requires owner-side GitHub app access).

**Context.** Earlier guidance in this repo said to set the Vercel **Root Directory** to `apps/admin`.
That is wrong for this repository and was corrected after reproducing the failure from a pristine
checkout.

**Decision.** The Vercel project imports the repository with **Root Directory `./`**, and a root
`vercel.json` pins the build:

```
installCommand:  npm ci --no-audit --no-fund
buildCommand:    npm run build -w @catercube/core && npm run build -w @catercube/admin
outputDirectory: apps/admin/.next
```

Preview deploys branch `arena/93c462e8-catercube`; `main` remains the Production Branch and this
branch is never promoted to Production.

**Why `apps/admin` cannot be the root (three independent blockers):**
1. `@catercube/core` is private and unpublished (`npm view` → `E404`); it resolves only via the
   workspaces symlink created by a root install. A root-relative install inside `apps/admin` fails
   outright. Vercel's "include source files outside the Root Directory" setting applies to the build
   step, not to dependency installation, so it does not help.
2. `apps/admin/tsconfig.json` extends `../../tsconfig.base.json`, outside the subtree.
3. `packages/core/dist` is gitignored and uncommitted, but is the package's `main` entrypoint, so core
   must be compiled before `next build`.

**Consequences.** Deploys are inherently monorepo-wide (a core change rebuilds the admin preview),
which is correct for a two-package repo and avoids a publish step for a private package. If the repo
later grows packages that should not deploy with the console, prefer Vercel "Monorepo" project settings
with an explicit root install over moving the Root Directory to a subdirectory.

**Revisit when** `@catercube/core` is published to a private registry, or the workspace splits.

### D-015 — Deployed environments must never sign sessions with the committed fallback secret (2026-12-04)

**Status:** Accepted and implemented.

**Context.** `apps/admin/src/lib/session.ts` had a `DEFAULT_DEV_SECRET` committed to this public
repository, used whenever `CATERCUBE_SESSION_SECRET` was unset. Its guard only threw when
`NODE_ENV === 'production' && !process.env.VERCEL_ENV`. Because Vercel sets `VERCEL_ENV` on **every**
deployment, a preview (or even a Vercel production deployment) with a missing secret would happily sign
cookies with a **publicly known constant** — anyone reading the source could forge an admin session.

**Decision.** Fail closed on **any** deployed environment: if no valid ≥32-character secret is
configured and either `NODE_ENV === 'production'` or `VERCEL_ENV` is set, throw. The local development
fallback is reachable only when nothing is deployed. Six regression tests cover production, preview,
Vercel production, a too-short secret, the valid-secret path, and the local-dev path.

**Consequences.** A misconfigured preview fails loudly (500, no cookie) instead of silently accepting
forgeable admin sessions. Before deploying, both `CATERCUBE_SESSION_SECRET` and
`CATERCUBE_ALLOW_SANDBOX_AUTH` must be set, then the project redeployed.

**Still open.** This is sandbox-only authentication and does not satisfy D-012; production requires a
real identity provider.


### D-016 — Vercel project is linked but push-deploys are disabled; previews are explicit (2026-12-04)

**Status:** Accepted and implemented.

**Context.** The Vercel API previously rejected project creation because the GitHub App had no
repository access. That access is now in place, so `create_project` succeeded for `catercube`
(`prj_73GaE7Bi5kpvF9MbgJAGNEFiC1Hk`) linked to `ArchEmman/Catercube` (repoId `1482289924`).

**Risk being managed.** Linking a GitHub repo to Vercel can silently make every push deploy, and the
Vercel import UI defaults to `main`, which does not contain `apps/admin`. Either would publish
something the owner explicitly asked not to publish, or produce a broken deployment.

**Decision.**
1. The project was created via the API **without triggering any deployment**; `deployments = 0` was
   verified immediately afterwards and again after settings changes.
2. `gitProviderOptions.createDeployments` is **`"disabled"`**, so pushes to any branch — including
   `main` — do not auto-deploy. Deployments happen only by explicit call.
3. `productionBranch` remains `main` and has never been deployed.
4. Root Directory stays the **repository root** (D-014); install/build/output are pinned explicitly so
   the deployment does not depend on framework auto-detection.
5. A preview is created only by an explicit `create_deployment` pinned to a specific branch ref with
   `target: null`. The API rejects the literal `"preview"`, and `"production"` is never sent.
6. `CATERCUBE_ALLOW_SANDBOX_AUTH=true` is scoped to **preview only** — never production.
7. `CATERCUBE_SESSION_SECRET` is owner-entered, Preview-scoped and Sensitive. It is never generated,
   read, echoed, or committed by the agent.

**Consequences.** The owner's constraints are enforced by configuration rather than by care alone: an
accidental push cannot publish, and a preview cannot silently come from `main`. The trade-off is that
a preview must be requested explicitly each time rather than appearing automatically on push.

**Revisit when** the pilot moves to a real staging ring with approved production auth (D-012); at that
point automatic preview deploys per branch may become desirable, but production on `main` still must
not happen until D-012 is genuinely resolved.
