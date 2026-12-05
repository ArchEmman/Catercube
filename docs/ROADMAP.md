# CaterCube roadmap

**Overall state:** Gate 1 foundation complete. Gate 2/3/4 sandbox vertical slices implemented across `@catercube/core`, `@catercube/admin`, and `@catercube/mobile`, and **the primary client journey is now reachable end-to-end** (Session 3): a client can create an allergy-aware booking request that a vendor acknowledges and accepts, an admin dispatches, the field crew executes with safety gates, and an assigned supervisor closes out. Market/provider/policy decisions in Gate 0 remain open before production integrations or store release.

## Gate 0 — Owner decisions and validation (OPEN FOR POLICY/MARKET LOCK)
- [x] Select launch country: India (owner-selected). [x] **Nationwide India launch intent, English first, public access confirmed (`D-020`).** [ ] **Still open:** serviceable-area/coverage matrix, city rollout sequence, additional languages, legal entity, and currency/tax treatment verification. **Nationwide intent is not a coverage or readiness claim.**
- [x] Choose product stance on Swiggy: standalone CaterCube; no integration without written approval. [x] **Confirmed as broad UX inspiration only — no copying or brand imitation (`D-020` A2).**
- [x] Confirm Android/iOS as primary; recommended baseline is one role-separated cross-platform app plus authenticated web admin. [x] Record stack ADR (`ADR-001` in `docs/DECISIONS.md`).
- [x] Confirm operating model: partner caterers prepare food; CaterCube owns pickup, plates/utensils, serving, return and supervision. [ ] Validate supplier/fleet/staff capacity, maximum guests, coverage and escalation owner. **Capacity and a coverage matrix remain unresolved (`D-005`) and block any availability claim (`D-020` E).**
- [x] Recommend transparent hybrid quote with separate service/logistics/equipment lines and vendor commission as internal settlement; no rates approved. [x] **Customer-facing, auditable charge breakdown confirmed as a requirement (`D-020` A6); exact rates/terms deferred.** [ ] Validate exact pricing, tax, deposit, refund/cancellation and settlement policy.
- [x] Recommend limited private stage photos/checklists only; no call recording, event video or continuous client-visible GPS in pilot. [ ] Confirm consent, access/retention and incident policies for India.
- [x] **Intended contract shape confirmed as product intent (`D-020` A3):** caterer↔customer contract, single CaterCube-collected checkout, later caterer settlement. [ ] **CA/legal validation required** on seller status, GST, e-commerce-operator TCS/TDS, invoicing, merchant of record and refund liability.
- [x] **At least 48 hours' advance booking confirmed (`D-020` A4), enforced in code** as `max(48, vendor lead time)`. [ ] Validate operationally that caterer + field-team capacity can be verified inside 48 hours at nationwide scale.
- [x] **Refund principle confirmed (`D-020` A5, extended by `D-021` A3):** refund if CaterCube fails to deliver a confirmed booking **or cannot fulfil at all after payment**. [ ] **Undecided:** amount, timing/SLA, partial vs full, and exceptions.
- [x] **Payment sequencing confirmed (`D-021`):** checkout is initiated **before** capacity review; the order shows **`PENDING REVIEW`, not confirmed**; refund follows a failed review. [ ] **Undecided:** the review SLA (max time in `PENDING REVIEW` before refund), and whether funds are **authorized/held** or **captured** at checkout — both need CA/legal + provider input.
- [ ] **Consumer-terms review of collecting before capacity is known** (`D-021` B): how long funds may be held, what the customer is told at checkout, and the refund deadline. **Blocks any live checkout.**
- [ ] Validate actual integrations/contracts/providers for India (payments, auth/OTP, messaging, maps, masked calls, media).
- [x] **D-012 auth provider assessment complete** (`docs/AUTH_PROVIDER_ASSESSMENT.md`): compared Firebase / Supabase+BYO SMS / India CPaaS / Clerk-Auth0 against mobile + web-admin needs, OTP abuse controls, token lifecycle, secure storage, revocation and server-side authz. Recorded source conflicts (DLT category for OTP, DLT fee cadence, Firebase-in-India feasibility). [ ] **Owner approves provider** — nothing selected or activated.
- [x] **D-012 candidate validation (Session 8):** Supabase Auth + MSG91 checked against live vendor docs and the `@supabase/ssr` package source. Confirmed MSG91 needs the **Send SMS Hook** (not a native provider), found the **`httpOnly:false` / 400-day** cookie default, and corrected the Firebase data-location claim. Evidence + dates in `docs/AUTH_PROVIDER_ASSESSMENT.md`.
- [ ] **DLT registration** (Principal Entity ~₹5,900 incl. GST, header, content templates, days-to-weeks) — needs PAN, GST and an authorised signatory. **Required for any credible domestic OTP SMS.** Owner/business action.
- [ ] **Validate one DLT template against Supabase's exact OTP wording** and deliver **one test OTP** via MSG91 "Test DLT". Blocking before any bulk traffic; template mismatch blocks at the operator even on HTTP 200.
- [ ] **DPA review:** Supabase (GDPR-oriented) + MSG91 for India **DPDP**; logs reportedly sit in the EU.
- [x] **D-012 integration built behind configuration (Session 9)** — JWT verification, server-side `Principal` mapping, revocation store, OTP throttling + fail-closed spend ceiling, bearer/cookie seam, mock sender, and OTP endpoints. `authorizeAction` and the `HttpOnly` cookie policy untouched. **No provider account, credential or real OTP.**
- [x] **Reconciled to the preferred path (Session 10)** — removed custom OTP generation/storage/comparison and the selectable mock provider; added the `ProviderOtpClient` delegation seam. Supabase owns issuance/verification/rotation; MSG91 is reached only via the SMS hook.
- [ ] **Implement the live `ProviderOtpClient` body** (`/auth/v1/otp`, `/auth/v1/verify`) with a mocked HTTP layer. The next safe provider-specific seam; do not invent a token exchange.
- [ ] **Durable send-throttle storage** — our denial-of-wallet guard is process-local memory (resets on restart, not shared across instances). Required before production.
- [ ] **Owner prerequisites before any real OTP** — provider account, DLT header/template with text matching the OTP message exactly, legal/terms + DPA. **Agent cannot complete these.**
- [x] **Mobile secure-session foundation (Session 11)** — `secure-session.ts`: SecureStore-only persistence, restore/refresh/logout/account-switch, fail-closed config, 28 mock-only tests. `expo-secure-store@~58.0.3` installed.
- [x] **Real Supabase Auth adapter for mobile (Session 12)** — `supabase-session-provider.ts` + `supabase-client-factory.ts`: delegates `signInWithOtp`/`verifyOtp`/`refreshSession`/`signOut`/`getUser` to the SDK with **no** code generation or token minting; SDK runs `persistSession:false` so SecureStore stays the only store; seeds the stateless SDK before refresh/revoke (cold-start defect found and fixed); fail-closed on `EXPO_PUBLIC_SUPABASE_AUTH_ENABLED` + config + factory. **Flag off in-repo**, 47 mock-only tests, `@supabase/supabase-js@^2.120.0`. **No real project contacted.**
- [x] **Mobile sign-in flow wired to the adapter (Session 13)** — phone entry, OTP entry, resend, loading and error states, session restore, logout, account switching, driven by the Session 12 adapter and the Session 11 manager. Provider mode, demo mode and "not configured" are separate branches; demo identities stay behind the sandbox gate and a configured provider outranks it. Signed-in users get a pending-role screen because `Principal` is server-resolved and the app is not yet connected to the API. 108 new mock-only tests, real (non-native) render evidence via react-native-web. **Flag off, no OTP, `D-012` OPEN.**
- [x] **Mobile session → authenticated API → server-resolved Principal (Session 14)** — `GET /api/v1/auth/me` (bearer-only) resolves the provider subject to a `Principal` held in a **server-side, explicitly non-production fixture directory** gated by `CATERCUBE_ALLOW_FIXTURE_DIRECTORY` (declared-production deployments refuse it unconditionally). The app sends **only the access token** — the refresh token is unreachable from the request path and source-guarded; unknown/unmapped/suspended subjects stay **unassigned** (200, `principal: null`) and keep the pending-role screen; role/tenant claims in the token are ignored (tested, including live HTTP). The mobile client maps responses to a closed outcome set and treats an unexpected body as `unavailable`, never an assignment. Fixed a pre-existing defect where `describeProvider()` could never report "configured" from env alone (bearer auth was permanently impossible). 84 new mock-only tests (54 admin directory/route + 29 mobile client + 1 regression), live HTTP evidence recorded. **Directory is fixture-only; booking routes remain cookie-only; `D-012` OPEN.**
- [ ] **Bearer access to booking routes** — wire `resolveRequestPrincipal()` (bearer + cookie, zero callers today) into `/api/v1/bookings*` so a mobile client can read and act on bookings with its access token; authorization must stay `authorizeAction()`.
- [ ] **Mobile live provider client** — wire the real Supabase session into the app (currently the `SessionProvider` port is exercised by fakes only). No OTP issuance or token system of our own.
- [ ] **Session overflow strategy** — sessions above ~2,048 bytes are currently refused. Decide whether to adopt the AES-key-in-SecureStore + ciphertext-elsewhere pattern (needs review: ciphertext leaves the keychain).
- [x] **Provider setup sheet** — `docs/PROVIDER_SETUP_SHEET.md`: exact variable names, placement, Send SMS Hook requirements, DLT steps, safe ordering. Names only.
- [ ] **Production transition** — real flow implemented + tested, sandbox auth disabled for Production, evidence reported, owner explicitly confirms. `D-012` closes only then.
- [ ] **Production auth implemented** per `D-012` closure criteria: PKCE + refresh rotation with reuse detection, SecureStore AES-key storage, server-side revocation, user store, sign-in rate limiting, session listing. [ ] **Sandbox auth removed for Production** (verifiably, not just env-gated). [ ] **Owner confirms the transition.**
- [ ] Conduct customer/vendor discovery and document MVP acceptance criteria / success metrics.
- **Exit:** approved product spec, initial threat model (`docs/SECURITY/THREAT_MODEL.md` drafted), architecture ADR (`ADR-001`), design direction/tokens, and testable milestone plan.

## Gate 1 — Product foundation and design system
- [x] Confirm app structure and technical stack with ADR (`ADR-001` in `docs/DECISIONS.md`).
- [x] Preserve and inspect provided brand mark/icon; draft tokenized visual system (`apps/admin/src/app/globals.css` and `apps/mobile/src/tokens.ts`) and obtain owner sign-off if required.
- [x] Build accessible reusable primitives and role-separated navigation (`apps/mobile/src/navigation.ts`, `apps/admin/src/app/page.tsx`) with loading, unauthenticated, empty, populated, and error/retry states.
- [x] Compact, scan-friendly sandbox identity chooser on mobile (`apps/mobile/src/identities.ts` + `App.tsx`): role-grouped rows, short names plus test ids, visible sandbox-only notice, and a single `signOut()` that clears all identity-scoped state. 18 new tests; overlay and reduced-motion guards added. [ ] Real-device visual/safe-area/keyboard verification (blocked: no simulator or emulator in this sandbox).
- [x] Establish repository workspace (`package.json`, `packages/core`, `apps/admin`, `apps/mobile`), `.env.example`, GitHub Actions CI (`.github/workflows/ci.yml`), and local test/typecheck/audit/build gates. [ ] Add persistent relational database schema & migration strategy when `DATABASE_URL` target is selected.
- **Exit:** project boots, type/test/audit/build checks pass; persistent database migration strategy and owner brand sign-off remain before locking Gate 1.

## Gate 2 — Secure identity, catalog, and discovery vertical slice
- [x] Sandbox session auth (`HttpOnly` HMAC-signed cookie in `apps/admin`) and server-enforced role/tenant/object authorization (`authorizeAction`, `projectBookingForPrincipal`). [ ] Production India OTP/SSO provider adapter & rate limiting (`D-007`).
- [x] Admin vendor verification guardrails (`updateVendorVerificationByAdmin` requiring recorded evidence note; unverified vendors hidden from client discovery). [ ] Persistent document upload & compliance checklist workflow.
- [x] Initial vendor catalog, menu items, allergens/customizations, capacity, and lead time domain model (`VendorCatalogRecord`). [ ] Admin/vendor CRUD persistence & availability calendar.
- [x] **Client booking creation flow (Session 3):** `createBookingRequest` in `packages/core/src/booking-request.ts` + `POST /api/v1/bookings` (`action: "create"`) + client console form (`apps/admin/src/components/NewBookingRequest.tsx`). Verified: server-computed pricing, idempotency, capacity/lead-time/terms validation, 201/401/403/413/422/429 paths. [ ] Search/filter beyond verified-partner list and saved-address book remain open.
- [x] **Deterministic allergy/dietary rule engine (Session 3):** `packages/core/src/safety.ts`, shared by client preview, server enforcement and vendor/field views. 8 flag codes incl. qualified catalog-label matching and previously-declared-allergen omission. [ ] Owner/advisor review of safety wording (`D-008`).
- [x] Initial contract and negative authorization tests (`core.test.ts`, `admin-security.test.ts`). [x] Static UI tripwires (`apps/admin/src/lib/ui/static-guards.test.ts`) because no headless browser is installable here. [ ] Browser Playwright & mobile simulator accessibility/responsive verification (blocked: Chromium download not on the sandbox allowlist).

## Gate 3 — Safety-aware booking and commercial lifecycle
- [x] Client event booking submission API & form (date/venue, menu customization, structured allergy + free-text ambiguity detection, immutable quote snapshot, terms acceptance). **Session 3**, see `docs/SESSION_PLAN_S3.md`.
- [x] Vendor accept/reject and mandatory allergy acknowledgment invariant (`acknowledgeVendorAllergyBrief` + `transitionBookingStatus` server guard).
- [x] Vendor response window + operations escalation queue (`packages/core/src/sla.ts`, `GET /api/v1/escalations`, admin-only `EscalationQueue` panel). Sandbox window values only — **not** an approved commercial promise (D-005, D-006). [ ] Owner approves response window + consequence policy (currently sandbox-only; no refund/penalty/credit terms exist).
- [x] Sandbox payment engine: `SandboxPaymentProvider` port with a synthetic double, deposit/refund state machine, server-side order/amount/currency binding, idempotent intent creation, duplicate/stale/out-of-order event handling, `GET/POST /api/v1/bookings/[id]/payments`. **Session 6**, `D-019`, `docs/PAYMENT_PROVIDER_RESEARCH.md`. No provider SDK, no credentials, no network call, no production capture.
- [ ] Real provider adapter + **signature-verified** webhook endpoint. Deliberately not built: the port is in place, but implementing it requires an approved provider (`D-007`). Signature verification is unreachable work until then.
- [ ] Owner selects India payment provider and payout/settlement model (`D-007`); options and source conflicts recorded in `docs/PAYMENT_PROVIDER_RESEARCH.md`.
- [ ] **CA/legal review of the intended contract shape** (`D-020` A3): seller status, merchant of record, GST, e-commerce-operator TCS/TDS, invoicing, escrow/payout chain, refund liability. **Blocks any live checkout.**
- [ ] **Refund policy decided** (`D-020` A5 / `D-021` A3): amount, timing/SLA, partial vs full, exceptions — before any refund promise is shown to a customer.
- [ ] **Review-resolution flow built** once capacity (`D-005`) exists: `PENDING REVIEW` → confirmed, or → refunded. Today the sandbox models the *states and refund path* but nothing can actually determine capacity, so review cannot be concluded by the system.
- [ ] **Settlement/payout model built** once merchant-of-record is settled (`D-020` A3). Deliberately absent today — the sandbox collects but never pays a caterer, because the payout chain is legally unresolved.
- [ ] **Charge-breakdown contents approved** (`D-020` A6, `D-006`): exact line items, rates, taxes and terms; then encoded as configuration rather than copy.
- [ ] **Coverage matrix + capacity model supplied** (`D-005`): serviceable areas, verified caterer inventory per area, field-team throughput, max guests, concurrent-event limit. **Blocks any availability or nationwide claim.**
- [ ] **Availability engine** that requires verified caterer **and** CaterCube field-team capacity per location/date and fails closed to "not confirmed". Must not exist as a boolean `available` flag.
- [ ] **Collections vs settlement split** implemented (customer-facing collection only; internal caterer settlement as a separate flow) once merchant-of-record is settled.
- [ ] Validate that the confirmed **48-hour floor** is operationally achievable at nationwide scale, and revisit the value if not.
- [ ] Public-access readiness review: English-first copy review, consumer-protection obligations, and a production launch gate that explicitly requires professional review + owner approval.
- [ ] Owner + CA resolve seller-vs-facilitator structure and TCS/TDS position — blocks `D-006` and any live money.
- [ ] Approved fee/deposit/tax/refund/cancellation terms encoded as configuration (`D-006`); current values remain labelled illustrative sandbox figures.
- [ ] Invoice/tax approach as approved for launch jurisdiction (`D-001`, `D-006`).
- [ ] Cancellation/refund/support processes implemented and tested against approved policies.

## Gate 4 — Operations, field evidence, and closeout
- [x] Operations order console, crew/supervisor/vehicle dispatch (`assignOperationsTeam`), and stage transition API (`apps/admin`).
- [x] Field team least-privilege job view, mandatory safety-brief read confirmation (`confirmFieldSafetyBriefRead`), stage checkpoints, and returned plate/chafing/utensil inventory counts.
- [ ] Private media evidence adapter (`PrivateMediaStore` port), upload validation, short-lived authorized retrieval, retention/deletion, incident report, and consent notice.
- [ ] Client-facing live status sync & mobile API client wiring with offline retry/conflict handling. **Blocked on `D-012`** (mobile session/API authentication approach — the console deliberately uses browser `HttpOnly` cookies, which a native app cannot reuse).
- [ ] Post-event closeout report, separate vendor vs CaterCube team ratings/reviews, and support/dispute queue.
- [ ] Masked-calling integration only after provider/legal approval; in-app/support fallback.

## Gate 5 — MVP hardening and pilot readiness
- [ ] Full role-based functional and integration testing with persistent DB and synthetic fixtures.
- [ ] Security threat-model review, focused audit, remediation, privacy/data lifecycle review.
- [ ] Accessibility and design review (mobile simulators/devices and admin browser), performance/network/offline testing, backup/restore drill.
  - Partial evidence recorded Session 5: computed WCAG AA contrast for the identity chooser tokens, DOM-level rendered structure via a `react-dom/server` shim, and proven-failing regression guards. Pixel layout, real safe areas, keyboard traversal and screen readers remain **untested**.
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
