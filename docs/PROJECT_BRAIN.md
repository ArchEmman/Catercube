# CaterCube project brain

**Status:** Gate 1 foundation complete. Gate 2/3/4 sandbox vertical slices implemented (`@catercube/core`, `@catercube/admin`, `@catercube/mobile`, CI, threat model). Since Session 3 the **primary client journey is reachable end-to-end**: a client creates an allergy-aware booking request with server-computed pricing and explicit safety acknowledgement, and that request can be carried through vendor acceptance, operations dispatch, field execution and supervisor closeout. No live providers, production deployment, or store submission has been activated.
**Last verified:** 2026-12-04 (UTC; session date provided by Arena).
**Current repository:** `ArchEmman/Catercube` (work only on the active Arena branch named in the latest system message).

## Product in one sentence
CaterCube is envisioned as a trustworthy event-services booking and operations platform, launching with catering: clients book menus for events and a company-operated field team handles pickup, delivery, serving, supervision, equipment return, and traceable proof.

## Source materials in this repository
- Original product brief: `docs/product/originals/event-services-product-brief.pdf`
- Original user-provided design/build skill: `docs/product/originals/skill1-buildwithomar.pdf`
- Original user-provided UX/app architecture skill: `docs/product/originals/skill2-amanbirdi.pdf`
- Brand mark and icon: `assets/brand/catercube-logo.png`, `assets/brand/catercube-icon.png`
- Derived, cross-session working requirements: `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/DECISIONS.md`, `docs/PROGRESS.md`, `docs/SESSION_HANDOFF.md`, `docs/skills/`.

## Mission and differentiation from brief
The service is not merely a food-delivery marketplace. Its differentiated loop is caterer selection and customization → safety/allergy-aware booking → vendor acceptance/preparation → company-owned pickup/plates/utensils → staff delivery and service → supervisor oversight and event-stage records → equipment return/report → customer feedback. Food safety, accountability, customization, trust, and the reusability of the booking system for other event categories matter.

## Actors and surfaces (current recommendation)
- Clients / event hosts.
- Catering vendors.
- Field team: drivers, serving staff, supervisors.
- Internal administrators/operations.
Owner says Android and iOS are primary. Recommended baseline: one cross-platform mobile app with role-separated flows for clients, vendors and field team, plus a secure responsive web admin/operations console. This is internal software, not a public customer website. See testing/review guidance in `docs/TESTING_AND_RELEASE.md`; no purchased domain is required for the pilot.

## User-provided brand references
The user supplied a logo and icon. Preserve the mark; use the actual files rather than redrawing/approximating them. The provided image art uses a cream/ivory geometric cube and open C on near-black. Exact brand palette, font, logo clear-space, and light/dark usage have not been provided; document a proposed accessible token system for approval before treating it as locked. Inspect assets visually before producing application UI.

## Product and market caution
The owner selected India as the target country and confirmed the standalone model and CaterCube-owned field operations.

**Product direction confirmed 2026-12-04 (`D-020`)** — treat as settled *intent*, not as settled facts:
- **Nationwide India launch intent, English first, public access.**
- **Swiggy is broad UX inspiration only** — no integration, no API dependency, no copying or brand imitation.
- **Intended contract: caterer ↔ customer**, with a **single CaterCube-collected checkout** and **later caterer settlement**. **Pending CA/legal validation** (seller status, merchant of record, GST, TCS/TDS, invoicing, refund liability).
- **At least 48 hours' advance booking** — enforced in code as `max(48, vendor lead time)`.
- **Checkout happens BEFORE capacity review (`D-021`).** The customer pays first; the order then shows
  **`PENDING REVIEW`, explicitly not confirmed**. **Paying is never evidence of confirmation.**
- **Refund if capacity is unavailable or CaterCube cannot fulfil** — the trigger is confirmed; **amount, timing and exceptions are undecided**. A review SLA (max time before refund) is also undecided.
- **Customer-facing, auditable charge breakdown** required; **exact rates and terms deferred**.

Still open: **service coverage matrix and capacity limits (`D-005`)**, city rollout sequence, additional languages, providers (`D-007`), exact commercial policies and legal entity. **Nationwide intent is not a coverage claim, and availability must never be implied** — confirmation requires verified caterer *and* CaterCube field-team capacity for that location and date. INR/GST/FSSAI references in the brief are not a legal determination; verify current requirements for the actual state/city and business model. Do not silently assume details not yet approved. **Payments remain sandbox-only.**

## Product scope baseline from brief
- MVP emphasis: catering only; client/vendor/field-team/admin workflows; menu customization and allergy fields; booking/payments/invoices; order-stage tracking; field checklists and photo evidence; masked calling/support; ratings/reviews.
- Later: guest dietary collection, quantity/budget planning, occasion packages/add-ons/tastings, messaging/localization, vendor scorecards/inventory, other services, bundles/quotes, AI menu aid, corporate accounts, loyalty/donation, live video/reports, and any approved external marketplace partnership.
- These are source-brief proposals, not all verified as launch scope. See product spec, open decisions, roadmap.

## Current operating truth
- Workspace contains three TypeScript packages/apps:
  - `packages/core` (`@catercube/core`): shared types, deny-by-default authorization & least-privilege booking projection, catering lifecycle + allergy/equipment invariants, configurable integer-paise hybrid quote engine, a **deterministic dietary-safety rule engine** (`src/safety.ts`), **client booking-request creation** (`src/booking-request.ts`), and clearly labelled synthetic fixtures.
  - `apps/admin` (`@catercube/admin`): Next.js 16 App Router internal Operations & Role Sandbox Console with `HttpOnly` HMAC-signed sandbox sessions, server API routes (`/api/v1/*` incl. booking creation and safety preview), a **5-step client booking-request form**, and `noindex`/`robots.txt` protection.
  - `apps/mobile` (`@catercube/mobile`): Expo / React Native cross-platform Android/iOS app with 3-tab role-separated navigation for Clients, Partner Caterers, Field Crew, and Supervisors.
- All rates, vendors, and principals are explicitly marked synthetic sandbox values; live payments, call recording, event video, and continuous GPS remain disabled pending owner policy and provider approvals (`docs/DECISIONS.md`).
- Sandbox data is in-memory and resets on server restart. The mobile app is not yet connected to the API (open decision `D-012`).
- **Identity (`D-012`, assessed 2026-12-04 — OPEN, nothing activated).** Authorization is already
  separate from authentication and correct: `authorizeAction` is deny-by-default by role *and* object
  scope, and `Principal` is resolved server-side from the credential — replacing the credential
  mechanism must not change it. Web admin keeps `HttpOnly`+`SameSite` cookies; native will use OAuth 2.0
  code + **PKCE S256** with **no client secret** in the binary (RFC 8252), **refresh rotation with reuse
  detection** (RFC 9700), and server-side revocation on logout. `expo-secure-store` **rejects values
  >~2,048 bytes** (use an AES-256 key there, ciphertext in AsyncStorage) and **iOS Keychain survives
  reinstall** (uninstall ≠ logout). OTP abuse control is **denial-of-wallet** defence because SMS bills
  per message *sent*. Provisional recommendation only: **Supabase Auth + a DLT-registered Indian SMS
  provider** (runner-up Firebase); **TRAI DLT registration (~₹5,900, days-to-weeks) is an owner/business
  action**. `productionAuthReady` is hard-coded `false` and **4 tests fail** if flipped. Detail:
  `docs/AUTH_PROVIDER_ASSESSMENT.md`.
- **Session 8 validated the preferred candidate** (Supabase + MSG91). Three facts that must not be
  re-learned: MSG91 needs the **Send SMS Hook** (it is not a native Supabase provider);
  **`@supabase/ssr` defaults to `httpOnly:false` and a 400-day cookie**; **phone OTP needs no
  webview/PKCE**. The console's cookie policy now lives in `apps/admin/src/lib/session-cookie.ts` with
  tests that fail if those defaults creep in.
- **Session 9 built the integration behind configuration (mocks only).** `identity-provider.ts` owns
  verification + the server-side `Principal` mapping; `request-principal.ts` maps cookie **or** bearer
  to the **same** `Principal`; `/api/v1/auth/otp` is deny-by-default. **`authorizeAction` and the
  `HttpOnly` cookie policy are unchanged and must stay that way** — a test asserts identical
  authorization results across both mechanisms. **Deny by default is enforced:** no provider ⇒ 503, and
  the mock refuses on deployed environments. Recorded gaps: the send-spend limiter is **process-local
  memory** (not multi-instance safe, resets on restart) and mobile has no secure-storage/network layer.
- **Session 10 reconciled the integration to the preferred path.** Supabase owns **OTP issuance,
  verification and refresh rotation**; MSG91 is reached only via the **Send SMS Hook**; we verify
  provider-issued credentials and map them to a `Principal`. Session 9's custom OTP generation/storage/
  comparison (with a 5 min TTL that contradicted Supabase's 1 h expiry) was **removed**, as was `mock` as
  a selectable provider mode. OTP routes now **delegate** through `ProviderOtpClient`, whose live body is
  deliberately unwritten (returns `null`). A source-level test fails if custom OTP logic reappears.
- **Session 11 built the mobile secure-session foundation.** `apps/mobile/src/secure-session.ts` persists
  **provider-issued** sessions in **`expo-secure-store` only** (`WHEN_UNLOCKED`), with restore / refresh /
  logout / account-switch, and clears credentials on **every** failure. It does **not** issue OTPs or
  rotate tokens. Oversized sessions are **refused** (~2,048-byte keychain limit) rather than downgraded;
  the overflow pattern is not wired. Missing config returns `null` and never reaches demo identities.
  Setup reference: `docs/PROVIDER_SETUP_SHEET.md` (names only, never values).
- **Session 12 added the real Supabase Auth adapter** (`apps/mobile/src/supabase-session-provider.ts`,
  `supabase-client-factory.ts`). The SDK owns OTP issuance, verification, refresh rotation and revocation;
  the app owns SecureStore. The SDK runs `persistSession: false` because its default React Native storage is
  unencrypted — so it must be **seeded with the stored pair (`setSession`) before any refresh or revoke**.
  Removing that seeding silently breaks every cold start and mislabels good credentials as revoked; that
  defect was found and fixed in Session 12. Activation is fail-closed on
  `EXPO_PUBLIC_SUPABASE_AUTH_ENABLED === 'true'` + https config + a client factory; **the flag is `false`**,
  and no Supabase project has ever been contacted.
- **Session 13 wired that adapter into the app UI** (`signin-flow.ts`, `sandbox-gate.ts`,
  `session-shell.ts`, `signin-runtime.ts`, `signin-screens.tsx`). Provider mode, demo mode and "not
  configured" are separate branches, and a configured provider always outranks the sandbox flag, so a
  real deployment cannot be demoted to shared fixtures. A verified session shows a **pending-role**
  screen rather than the event UI: the role is server-resolved and the app is not connected to the API
  yet — do not fill that gap with the demo chooser or a token claim.
- **Session 14 closed the "who am I?" gap end-to-end, fixtures only.** `GET /api/v1/auth/me` verifies
  the bearer access token and resolves the subject through a server-side directory that is
  **explicitly non-production** (`CATERCUBE_ALLOW_FIXTURE_DIRECTORY` gate, declared-production
  deployments refuse it, every response carries the fixture label). The mobile client sends **only**
  the access token — the refresh token is structurally unreachable from the request path and guarded
  by source tests — and maps responses to a closed outcome set, never inventing a role from an
  unexpected body. Token claims (`role`, tenant metadata) are ignored: the directory is the only
  source of roles. Unknown/unmapped/suspended subjects get an explicit "unassigned" answer and stay
  on pending-role. Session 14 also found and fixed a pre-existing defect: `describeProvider()` could
  never report "configured" from environment variables alone, making bearer authentication impossible
  on any deployment.
- **Session 15 opened the booking data to verified phones — read-only, one route.** `GET
  /api/v1/bookings` resolves through the shared `resolveRequestPrincipal()` seam, now rebuilt around a
  pure decision core with one rule: **a supplied bearer is authoritative and the cookie is never
  consulted, on failure or otherwise.** Both mechanisms land on the same `Principal` and the same
  scoped projections; unmapped/suspended callers get 403 with no data. Writes and payments remain
  cookie-only, one-route-at-a-time migration being the deliberate pace.
- **Session 16 put that data on screen.** When `/me` assigns a principal, the app fetches the
  bearer-protected bookings through the shell and renders a small read-only list with honest
  loading/empty/unassigned/error states, the server's order and nothing synthesized, and fixture
  data visibly labelled synthetic. The client never widens the list and never sends anything but the
  access token. Booking detail/actions/payments on mobile wait on bearer support for those routes.
- **Session 17 opened the booking-write route to bearer credentials.** `POST
  /api/v1/bookings/[id]/actions` uses the same bearer-authoritative seam while `authorizeAction()`,
  the transitions, the invariants and the audit records stay untouched; the audit actor is always
  the server-resolved principal and client-supplied identity claims are dropped. The write path from
  a phone is now *possible at the API* but has no mobile UI by design.
- **Session 18 completed the booking routes.** `POST /api/v1/bookings` (`create` +
  `preview_safety`) accepts bearer credentials under the same rules: identity and scope resolve
  server-side (`clientId` is never taken from the body), pricing/terms/48-hour floor/verification/
  acknowledgement/idempotency/audit are untouched, and preview still persists nothing. Every
  booking route a phone needs now accepts bearer; payments and the admin-only routes remain
  cookie-only, and there is deliberately no mobile create UI.
- **Session 19 opened the payments read to bearer credentials.** `GET
  /api/v1/bookings/[id]/payments` uses the same seam with the same rules; scope stays in the
  untouched `booking:read` projection, denials expose no payment data, and no token can elevate to
  admin (the directory maps no admin subject). The payment POST — the only place a charge can be
  initiated — stays cookie-only by deliberate sequencing: reads first, charge execution last.
- **Session 21 gave the phone its first write.** The mobile bookings screen offers exactly one
  guided action per booking — derived from the server-resolved role and the server-projected list,
  never from token claims — and sends it to the Session-17 route with the access token only. The
  client cannot express an assignment, a payment, or an identity field; after every outcome it
  refetches and speaks only in terms of the refreshed status; a dropped network on a write is an
  explicit "may or may not have gone through" state, not a retry loop; and the acknowledgement's
  missing server-side duplicate guard is mitigated by single-flight UI until a server decision
  lands.
- **Session 28 turned the sandbox app into a distributable pilot artifact — on paper first.** The
  pilot lives entirely in a build profile: `pilot-android` (EAS internal distribution, APK,
  demo-only flags, no provider configuration) alongside an explicit fail-closed `production` profile.
  The durable lesson: a demo-only artifact can be *proven* local-only — with the provider gate off,
  the runtime has no shell, so the API entry points do not exist; tests assert the SDK factory is
  never invoked. The sandbox still cannot compile Android binaries, so the release step is an owner
  runbook with credentials that never touch chat. The Android+iOS MVP goal is unchanged.
- **Session 27 moved Preview sign-in from SMS to email.** The owner superseded the MSG91 direction
  one session after it was chosen: the mobile flow now does Supabase **email** OTP, with the adapter
  as thin as ever (no code is generated, stored or compared by the app). Two facts now live in code:
  the email address is the OTP user identity (the same normalised string must reach send and verify),
  and the built-in Supabase sender is a team-only, 2/hour smoke-test service — real Preview needs
  owner-side custom SMTP with a `{{ .Token }}` template. Everything that mattered survived the
  channel change untouched: SecureStore-only persistence, the server-side subject→Principal mapping,
  fail-closed unmapped users, and the sandbox-only demo surface.
- **Session 26 fixed the SMS delivery choice and the staff/admin default.** MSG91 is the working
  initial Preview provider (`D-022`, owner-delegated; Gupshup deferred), reached only through
  Supabase's Send SMS Hook — Supabase still generates and verifies every OTP, so no custom OTP logic
  will ever be written here. The verification moved two facts from "open question" to "answered":
  OTP templates are **Service Implicit** (Transactional is banks-only), and the **PE–TM chain
  binding** is a mandatory registration step, not an optional detail. The secret store is determined
  by the architecture: MSG91 credentials live only in the Supabase hook environment — our server and
  the mobile bundle are credential-free by construction. Staff/admin policy is now an explicit
  recorded default (`D-023`): no admin bearer identities, owner-designated server-assigned admin
  roles, staff roles never cross-tenant admin.
- **Session 25 audited the whole auth contract and changed nothing.** The route inventory is now
  machine-checked (a test enumerates every route file and pins its credential mode, so an
  unclassified route cannot appear silently), and a live fixture-only matrix re-proved every
  standing property end-to-end, including live production-refusal behaviour. Result: zero confirmed
  authorization defects; the D-012 route survey (S24) is validated, not rewritten. The one durable
  lesson: audit harnesses fail too — three first-run failures were the audit's own bugs mimicking
  contract violations, each disproved against the existing suites before any conclusion.
- **Session 24 completed the D-012 route survey.** Sandbox reset — the last admin-only route — was
  investigated and kept fail-closed like escalations and vendor verify: the destructive effect is
  verified sandbox-only (in-process fixture swap, no network/fs/env reach, no shared store exists),
  bearers are recognized through the shared seam, and no bearer caller can trigger the reset until
  a legitimate staff/admin directory mapping exists. The route-migration programme now stands at:
  every client-facing route accepts bearer; the three admin capabilities are fail-closed pending
  the D-012 prerequisite; the session/OTP routes remain intentionally cookie-only.
- **Session 23 investigated vendor verification and kept it fail-closed** (the Session-20 pattern,
  second application). The route moves the trust boundary that decides which caterers may receive
  bookings, it is admin-only, and the directory maps no admin subject — so bearers are recognized
  through the shared seam but no bearer caller can write; the prerequisite for granting access is
  the same production staff/admin directory as escalations.
- **Session 22 opened the payment POST to bearer credentials — after proving it simulation-only.**
  The audit confirmed the sandbox engine cannot reach a real provider (synthetic double only, and
  the core refuses anything not branded sandbox-only). The audit also surfaced a real pre-existing
  defect: a cross-principal payment event was applied before its own denial — the denial ordering
  was fixed so no refusal ever mutates payment state.
- **Session 20 investigated the escalations route and kept it fail-closed.** The queue is admin-only
  cross-tenant aggregation and the directory maps no admin subject, so no bearer access was granted
  — the route now *recognizes* bearers through the shared seam (a failed bearer can never fall back
  to an admin cookie) while every authenticated bearer caller is denied by the untouched store gate.
  The prerequisite for granting access is a real staff/admin directory mapping with owner-approved
  role assignment — a D-012 production item, not a fixture change.
- Allergy handling is deliberately conservative: structured allergens only, deterministic flags, explicit per-flag acknowledgement, and no claim that food is allergen-free. The lexicon needs professional review before production.

## Persistent context contract
Start each new Arena session by reading `AGENTS.md`, then all files listed in its mandatory startup section. At session end, update the persistent files specified there. `docs/NEXT_SESSION_PROMPT.md` is the copy/paste bootstrap prompt, but the repo contract and latest handoff remain authoritative.