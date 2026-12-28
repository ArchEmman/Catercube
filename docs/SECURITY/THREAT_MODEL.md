# CaterCube initial threat model & security review ledger

**Last updated:** 2026-12-04 (Implementation Session 3)
**Scope:** `@catercube/core`, `@catercube/admin` (Next.js App Router API + Operations Console), `@catercube/mobile` (Expo Android/iOS role-separated client/vendor/field/supervisor app).
**Important disclaimer:** Passing automated tests and `npm audit` checks does **not** constitute a formal security certification, legal compliance sign-off, or production readiness.

## 1. Assets & safety-critical data
- **Dietary & allergy briefs (`DietarySafetyBrief`):** Safety-critical medical allergens vs preferences, vendor acknowledgment timestamps, and field-team read-confirmations.
- **Booking lifecycle & equipment ledger (`BookingRecord`, `AuditEvent`):** Immutable quote snapshots in integer paise, stage transitions, CaterCube plates/chafing/utensil counts, and supervisor sign-off.
- **Tenant & role isolation (`Principal`):** Clients, partner caterers (`vendorId`), assigned field crew (`assignedFieldWorkerIds`), assigned supervisors (`assignedSupervisorId`), and internal operations admins.
- **Session credentials:** HMAC-SHA256 signed `HttpOnly` session cookies (`cc_sandbox_session`) in `apps/admin`.

## 2. Trust boundary coverage ledger

| Boundary / Surface | Source Files | Controls Implemented | Automated Verification | Residual / Open Risks |
|---|---|---|---|---|
| **Server-side authorization & IDOR/BOLA** | `packages/core/src/authz.ts`, `apps/admin/src/lib/store.ts`, `apps/admin/src/app/api/v1/bookings/**` | Deny-by-default `authorizeAction` + `projectBookingForPrincipal`: clients see only own bookings; vendors see only own `vendorId` orders with exact client venue hidden; field staff see only assigned jobs; internal vendor settlement redacted from client & field views. | `packages/core/src/core.test.ts` + `apps/admin/src/lib/admin-security.test.ts` + live HTTP 401/403 smoke tests. | Persistent database row-level / query-level enforcement pending database provisioning (`DATABASE_URL`). |
| **Allergy & serving safety invariants** | `packages/core/src/booking.ts` | `VENDOR_ACCEPTED` blocked without `vendorAcknowledgedAt`; `SERVING_STARTED` blocked without `fieldTeamReadConfirmedAt`; `EQUIPMENT_RETURNED` blocked without returned plate/chafing/utensil counts; `CLOSED` restricted to assigned supervisor or admin. | `packages/core/src/core.test.ts` + live HTTP 422 test. | Real operational SOP, escalation phone tree, and legal disclaimer wording require owner/advisor review (`D-008`). |
| **Session authentication (`apps/admin`)** | `apps/admin/src/lib/session.ts`, `apps/admin/src/app/api/v1/session/route.ts` | HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax` cookie, `timingSafeEqual` verification, 8h expiry, fail-closed in production when `CATERCUBE_SESSION_SECRET` (<32 chars) is missing. | `apps/admin/src/lib/admin-security.test.ts` (valid, tampered, expired tokens) + production-mode fail-closed check verified on `next start`. | Sandbox role selector is strictly for non-production pilot review; real OTP/SSO + MFA + rate limiting required before production (`D-007`). |
| **Client booking creation & safety data (`POST /api/v1/bookings`)** | `packages/core/src/booking-request.ts`, `packages/core/src/safety.ts`, `apps/admin/src/lib/store.ts`, `apps/admin/src/app/api/v1/bookings/route.ts` | Only an authenticated `client` may create; `clientId` must equal the session principal (spoof → 403). Prices recomputed server-side from catalog + rate config; client price fields ignored. 32 KB body cap (413), strict schema (400), idempotency per `(clientId, requestKey)` so retries cannot double-book, sandbox rate limit 10/10 min/principal (429). Allergen labels restricted to a 12-label lexicon; unknown labels rejected. Conflict acknowledgement required by stable flag id and recorded in the audit log. Fixture reset moved to admin-only `/api/v1/sandbox/reset`. | `packages/core/src/booking-request.test.ts` (18), `apps/admin/src/lib/admin-security.test.ts` (+6), live HTTP 400/401/403/413/422/429 checks. | Lexicon is not exhaustive and needs advisor review before production (`D-008`). Rate limit is per-process in-memory; a shared store is required for real deployment. Idempotency keys live in memory and are lost on restart. |
| **Field-role commercial over-exposure (FIXED, Session 3)** | `packages/core/src/authz.ts` | `projectBookingForPrincipal` previously returned the full client price breakdown (and deposit/balance) to field workers and supervisors. Fixed: price fields are now **omitted** from `PublicQuoteView` for field roles, not zeroed, so consumers cannot mistake 0 for a real amount. | `apps/admin/src/lib/ui/static-guards.test.ts` ("never renders a price without a not-shared fallback") + live HTTP check of the field `quoteView`. | Any future consumer must use the `money()` helper / optional-field handling; the static guard enforces this for the console page. |
| **Vendor verification integrity** | `apps/admin/src/lib/store.ts`, `apps/admin/src/app/api/v1/vendors/[id]/verify/route.ts` | Unverified vendors (`DOCUMENTS_UNDER_REVIEW`) excluded from client discovery; non-admin self-verification rejected (`403`); admin status changes require non-empty `verificationEvidenceNote` (`422`). | `apps/admin/src/lib/admin-security.test.ts`. | Actual India FSSAI/hygiene document storage and verification SOP open (`D-001`, `D-008`). |
| **Search-engine indexing & telemetry** | `apps/admin/next.config.ts`, `apps/admin/src/app/layout.tsx`, `apps/admin/src/app/robots.ts` | `robots.txt` (`Disallow: /`), `X-Robots-Tag: noindex, nofollow, noarchive`, `X-Content-Type-Options: nosniff`, `NEXT_TELEMETRY_DISABLED=1`. | Live HTTP header check on `http://127.0.0.1:3000/robots.txt`. | Ensure authentication gate precedes all admin views before any public URL exposure. |
| **Supply chain & dependencies** | `package.json`, `.github/workflows/ci.yml` | Upgraded `next` to `^16.5.0` (resolving `postcss` advisory) and pinned `minimatch` override `^11.0.10`; CI runs `npm audit --audit-level=high`. | `npm audit` → `found 0 vulnerabilities`. | Re-run dependency & lockfile audits on every dependency change. |

## 3. Allergy safety control notes (Session 3)
- Safety evaluation is deterministic and offline; no AI classification is used on safety data.
- Free text never substitutes for structured allergens, and a free-text denial ("no peanuts") raises a **critical** flag rather than being trusted.
- A qualified vendor label (`"Tree Nuts (optional garnish)"`) previously failed to match a declared Tree Nuts allergy, producing **no** conflict flag. Fixed in `canonicalizeAllergenLabel` with a longest-word-boundary-trigger fallback; regression test added.
- No generated or user-facing message may assert that food is safe or allergen-free; a test asserts this over all emitted flag messages.
- Removing a previously declared allergy from a new request is allowed (a guest may no longer attend) but is flagged and must be acknowledged — it is never silently dropped.
- **Residual risk:** a client can acknowledge a critical conflict and submit anyway. That is intentional (CaterCube is a coordination layer, not a medical authority) but it means the vendor acknowledgment and the field crew's pre-serving read confirmation are the real safety gates. They are enforced in `transitionBookingStatus` and must not be weakened.

## 4. Untested / out-of-sandbox scope (reported honestly)
- **Physical iOS/Android runtime & screen readers:** TypeScript compilation and navigation unit tests pass for `apps/mobile`, but neither iOS Simulator nor Android Emulator is installed in this Linux container. VoiceOver/TalkBack, native safe-area insets, and offline retries must be tested on simulators and physical devices in Gate 5.
- **External providers:** Payment webhooks, OTP throttling, masked calling, and signed private media object storage are not yet wired to external providers (`D-006`, `D-007`). No live capture, recording, or continuous GPS is enabled.
- **Browser rendering & automation:** Chromium cannot be downloaded in this sandbox (network allowlist), so no automated accessibility scan, no screenshot review and no browser e2e run were performed. Console UI quality was assessed by code review, live HTML/JSON inspection and the static guards in `apps/admin/src/lib/ui/static-guards.test.ts`. This is **not** a substitute for a real browser/device pass.
- **Mobile:** `apps/mobile` is not connected to the API (`D-012`), so no authenticated mobile request has ever been made; its screens remain local-fixture only.


## Session 4 additions — vendor response escalation & auth boundary

| Threat | Surface | Control | Verified by |
| --- | --- | --- | --- |
| A client, vendor or field worker reads other parties' pending bookings via the escalation queue | `GET /api/v1/escalations` | Admin-only check in `listEscalationsForPrincipal` **and** in the route (defence in depth); aggregation across caterers is the reason it cannot be role-widened | Live HTTP matrix: 401 unauthenticated, 403 for client / vendor / field worker / supervisor, 200 admin; unit test iterates all four roles |
| A synthetic sandbox session is minted on a production deployment | `POST /api/v1/session` | `sandboxAuthRefusalReason` fails **closed**: production-looking env without an explicit opt-in returns `403 SANDBOX_AUTH_DISABLED`; an existing cookie stops granting access too | Live `next start` without opt-in returned 403; unit tests cover dev / preview / production / Vercel-production |
| A missing or corrupted request clock silently reads as "healthy" | SLA engine | Missing/invalid `requestedAt` and misconfigured policy both yield `UNKNOWN` **with** `requiresOperationsAttention: true` | Unit tests assert the flag is true for both paths |
| Escalation copy invents commercial consequences (refund, penalty, credit) or blames the caterer | Core SLA text + console UI | Generated strings contain no consequence or blame language; the API returns `isApprovedPolicy: false`; a static guard test rejects promise-shaped phrasing while permitting the explicit denial disclaimer | `sla.test.ts` regex assertions + `static-guards.test.ts` |
| Allergy bookings get deprioritised among routine escalations | Escalation queue | Declared-allergy bookings escalate as `severity: 'critical'` and their next action always references the allergy plan | Unit test asserts severity, summary and next-action content |
| The console reports "nothing needs attention" when the queue actually failed to load | `EscalationQueue.tsx` | Explicit `loading` / `ready` / `error` states with `role="alert"` and retry; a failed fetch never renders the empty state | Static guard test requires `setState('error')`, the error heading and `role="alert"` |

**Still open (unchanged, production blockers):** D-012 identity/OTP provider selection and
implementation; removal or disabling of sandbox authentication for production; secured
multi-instance storage (state is still in-process memory).


## Session 4 follow-up — session forgery via fallback secret (fixed)

| Threat | Surface | Control | Verified by |
| --- | --- | --- | --- |
| An attacker forges an admin session cookie using the fallback signing secret, which is committed to this public repository | `apps/admin/src/lib/session.ts` `getSigningSecret()` | Fail closed whenever `NODE_ENV=production` **or** `VERCEL_ENV` is set and no valid ≥32-character `CATERCUBE_SESSION_SECRET` exists. The local fallback is reachable only when nothing is deployed | Live run of a real production server with `VERCEL_ENV=preview` and no secret → HTTP 500, no `Set-Cookie`; with the secret → HTTP 200. Six regression tests in `admin-security.test.ts` |
| A workspace install is misconfigured so the deploy silently ships a broken or unintended app | Vercel project settings | `vercel.json` pins install/build/output; Root Directory must be `./` (**D-014**) | Reproduced the `apps/admin`-root `E404` failure from a pristine checkout, then verified the root configuration builds successfully |


## Session 5 — mobile identity-chooser polish (reviewed, no new auth surface)

| Item | Assessment | Evidence |
| --- | --- | --- |
| Presentational regrouping of identities (Host first, grouped by role) | **Not a security control.** Ordering and grouping grant nothing; every route/action still resolves authorization in `@catercube/core` and, on the web surface, server-side. Explicitly documented in `D-018` so a future reader cannot mistake UI order for permission. | `apps/mobile/src/identities.ts` doc comments; `identities.test.ts` asserts admin never appears in mobile |
| Stale identity state after switching role | **Fixed.** `Switch role` previously did only `setPrincipal(null)`, leaving the departing identity's banner/error and tab selection in component state, so the next screen could show content belonging to the previous session. `signOut()` now clears principal, tab, banner, error and quote counter together. | `signin-hygiene.test.ts`; guard proven to fail when the banner reset is removed |
| Admin identity reachable from mobile | **Not reachable.** The chooser filters `role !== 'admin'`, and a test asserts it. The admin web console remains the only admin surface. | `identities.test.ts` |
| Sandbox-only disclosure weakened by shortening copy | **No.** The notice was made more prominent, not briefer at the cost of accuracy: it still states sandbox/no-live-sign-in, synthetic principals, and no OTP/password. | `signin-hygiene.test.ts` asserts the notice text is present |
| App-owned overlays obscuring content or touch targets | **Not present.** The app has no absolute positioning, z-index or elevation. A guard fails the suite if any is introduced. | grep + `signin-hygiene.test.ts`, proven to fail when `position:'absolute'` is injected |
| Identity test ids rendered in the UI | **Deliberate and acceptable in sandbox.** These are synthetic fixture ids already public via `GET /api/v1/session`, so displaying them aids testing and leaks nothing real. They must not survive `D-012`. | `D-018`, `D-012` |

**Unchanged and still open:** `D-012` (production identity/OTP) and `D-015` (session secret must fail
closed) are untouched by this session. No authentication semantics were relaxed.

**Not verified in this session:** safe areas, keyboard/focus traversal and screen-reader behaviour on a
real device; no simulator, emulator or browser is available in this sandbox.

## Session 6 — sandbox payment engine (reviewed; new money-shaped surface, no money can move)

**New trust boundary.** `GET/POST /api/v1/bookings/[id]/payments` is the first endpoint that *accepts*
money-shaped input (an amount, a currency, and a provider event). It is the closest thing in this
codebase to a webhook, so it was attacked deliberately rather than assumed safe.

| Threat | Control | Evidence |
| --- | --- | --- |
| Client pays a lower amount than quoted (price tampering) | Amount is read only from `booking.quoteSnapshot.depositDuePaise`; a caller-claimed amount is used **only** to detect tampering, then rejected. | Live: `422 Amount mismatch: … deposit is 1283250 paise but 1 was claimed` |
| Client switches currency | Same pattern; claimed currency compared to the snapshot. | Live: `422 Currency mismatch: booking is INR but USD was claimed` |
| Forged/cross-order provider event | Binding checked **before** mutation: `bookingId`, `paymentIntentId`, `amountPaise`, `currency` must all match the server intent. | 32 core tests + live `422` on wrong amount/booking |
| Replayed webhook double-counts money | Applied event ids recorded per intent; redelivery returns `duplicate_ignored` and does not mutate. | Live: replay → `duplicate_ignored`, one applied id |
| Out-of-order / late event overwrites settled state | `occurredAtIso` compared to the last applied event; older events return `stale_ignored`. Terminal states are not reopened. | Live: older `payment.captured` → `stale_ignored` |
| Client refunds their own deposit | `payment:refund` is admin-only. | Live: `403 Denied: only internal operations may initiate a refund.` |
| Failed refund silently reads as refunded | A `refund.failed` maps back to `DEPOSIT_RECORDED_SANDBOX`; only `refund.processed` reaches `REFUNDED_SANDBOX`. | Live: `refund.failed` → booking stays `DEPOSIT_RECORDED_SANDBOX` |
| Double deposit on one booking | Refused when the deposit is already recorded, pending refund, or refunded. | 2 tests, guard proven to fail when removed |
| Cross-tenant reconnaissance | `GET` returns an identical **404 with no payload** for "not yours" and "does not exist". | 13 admin tests, leak-test proven to fail when the projection check is removed |
| Malformed / hostile JSON | Strict hand-written parser; unknown shapes are `400`, never coerced. | Live: 4 body shapes → all `400` |
| Simulated result mistaken for a real payment | Every result extends `SimulationBrand` (`isSimulation: true` + `PAYMENT_SIMULATION_NOTICE`); the route echoes both; audit actor is `payment_provider_sandbox`, note "No money moved." | Type-enforced + live response body |
| Stored XSS / injection via event strings | Event ids and references are length-capped (`slice(0, 200)`) and only ever used as opaque strings; no HTML rendering path exists. | Code review |
| Indexing / caching of payment data | `X-Robots-Tag: noindex` from `next.config.ts`; `Cache-Control: no-store` on every payment response. | Live header check |
| SSRF / outbound call | **No outbound request exists.** The provider is an in-process double; the engine has no `fetch`, no SDK, no URL. | Code review + grep |

**Deliberately not present (and why):** no provider credentials, no webhook signature verification
(impossible without a chosen provider — `D-007`), no real capture, no payout, no escrow interaction,
no card data or PAN storage (nothing in the code path accepts card data at all).

**Residual risk to record, not fix here:** the sandbox store is `globalThis` in-memory state, so
payment intents vanish on restart and are per-process. That is acceptable for a synthetic preview and
**unacceptable for a live payment**; it is one more reason `R-002` blocks live money until a real
store and the owner's `D-006`/`D-007` decisions exist.

## Session 6b — product-direction review (`D-020`): availability and money-movement trust boundaries

Reviewing the owner/board's confirmed direction turned up two places where the product could
**mislead a customer** if the code were left as-is. Both are honesty/abuse boundaries, not
authentication boundaries, and both were reviewed against the skill's "never claim more than is true"
and "deny by default" rules.

| Threat | Why it matters | Control | Evidence |
| --- | --- | --- | --- |
| **Implied availability** — a caterer shown for a date reads as "you can book this" | A customer could reasonably treat a listed caterer/price as a confirmed commitment, then discover CaterCube has no field team in that area. Risk grows directly with nationwide intent (`D-020` A1). | No availability engine exists. Bookings are created `REQUESTED`, and confirmation requires **both** vendor acceptance and operations assignment. Requirement recorded for any future surface: availability needs verified caterer **and** CaterCube field-team capacity for that location/date, and must fail closed to "not confirmed" when either is unknown. | `docs/ARCHITECTURE.md` §availability boundaries; `PRODUCT_SPEC` guardrails |
| **Policy undercut via vendor config** — a caterer record with a short lead time overrides the published 48-hour minimum | A customer could book 6 hours out while public copy promised 48 hours, so the product silently breaks its own stated rule. | Floor moved into code: `MIN_ADVANCE_BOOKING_HOURS = 48`, effective requirement `max(48, vendor.leadTimeHours)`. | New test: 12-hours-out refused even for a 6-hour caterer; 72-hour caterer still wins. Guard proven to fail when `max()` is removed. |
| **Refund principle mistaken for a refund policy** — "refunded if we fail to deliver" rendered as a specific promise | Publishing an amount/deadline that the owner has not approved creates a consumer commitment CaterCube may not honour. | Amount, timing and exceptions remain undecided (`D-020` B). No refund percentage, deadline or promise is encoded in copy or config. Only the confirmed *principle* may be stated, with a "terms pending" note. | Code review of payment copy; `PAYMENT_PROVIDER_RESEARCH.md` |
| **Settlement modelled as customer-facing** | If collection and settlement share a state machine, a customer could be shown caterer-payout status as if they must resolve it, or a failure could be misattributed. | Collection-side only in `payments.ts`; **no payout implementation exists**. Settlement is documented as a separate internal flow. | `docs/ARCHITECTURE.md` §collections vs settlement |
| **Tax/contract facts encoded as implementation truth** | If the code assumed CaterCube is the seller, GST/TCS/TDS and invoice logic would bake in an unvalidated legal position. | No tax rate, GSTIN, invoice entity, merchant-of-record, or TCS/TDS logic exists in code. Recorded as pending CA/legal validation. | grep: no `gstin`, no tax rate constants beyond the labelled illustrative quote config |

**Residual risk, stated plainly:** nationwide intent with no coverage matrix means the *organisation*
cannot yet honour availability at national scale. The code cannot fix that; it can only refuse to imply
it. That refusal is the control, and it is enforced socially by these records plus the "request, not
confirmed" lifecycle rather than by a technical gate — a genuine gate needs the `D-005` capacity data.

**Unchanged:** payments stay sandbox-only (`D-019`); no provider, credential, live capture, or
Production deployment was added in this review.

## Session 6c — checkout before capacity review (`D-021`)

The confirmed sequencing change (pay first, then review capacity) creates a new **money-holding**
state that did not previously exist. Reviewed against the skill's "never claim more than is true" and
consumer-harm lenses.

| Threat | Why it matters | Control | Evidence |
| --- | --- | --- | --- |
| **Paid order reads as confirmed** — the customer or an operator treats a successful checkout as a guaranteed booking | This is the failure mode the decision explicitly forbids. Consequence: customer plans an event around an order CaterCube may cancel and refund. | Captured deposits land in `DEPOSIT_HELD_PENDING_REVIEW_SANDBOX`, never a "recorded/settled" state. `isBookingConfirmedForCustomer` requires **both** a committed lifecycle status **and** a non-pending payment. `describeOrderConfirmation` says "NOT confirmed … checking capacity" in words. | 9 new core tests; guard proven to fail when the pending-review exclusion is removed; live HTTP showed `paymentStatus: DEPOSIT_HELD_PENDING_REVIEW_SANDBOX` with `bookingStatus: REQUESTED` |
| **Raw enum leaked into the UI** — `DEPOSIT_HELD_PENDING_REVIEW_SANDBOX` printed verbatim to an operator | An enum string communicates nothing to a non-engineer and hides the not-confirmed fact. | Admin badge now renders `describePaymentStatus` copy plus an explicit "Not a confirmed booking — do not treat as guaranteed" line with `role="status"`. Verified: 0 occurrences of the raw enum in rendered HTML. | grep + live page fetch |
| **Refund unreachable after failed review** — refund requires a "recorded" deposit, but a failed review happens while pending | The customer's only remedy would be blocked by a state-machine detail — a real defect found during this review. | `createRefundIntent` accepts both post-capture states. | Live: admin refunded a pending-review order → `refund.processed` → `REFUNDED_SANDBOX` |
| **Refund double-spend / second charge while under review** | A retried checkout could charge twice while the first is unresolved. | A deposit intent already exists ⇒ replayed create returns it idempotently; exactly one DEPOSIT intent can ever exist per booking. | Store test asserts one and only one deposit intent |
| **Client self-refunding to escape review** | A client could refund at will, bypassing operations. | `payment:refund` is admin-only. | Live: `403 only internal operations may initiate a refund` |
| **Failed refund silently reads as refunded** | Accounting/consumer harm. | `refund.failed` returns to pending-review; never `REFUNDED_SANDBOX`. | Existing + updated tests |
| **Funds held indefinitely during review** | Consumer-protection exposure: the product accepts money and may never conclude the review. | **Not technically solved — recorded as a blocking owner/CA decision** (`D-021` B). No review SLA exists; no auto-refund timer exists. Provider limits (Razorpay 3-day auto-refund of uncaptured authorizations) are a constraint, not a solution. | `docs/PAYMENT_PROVIDER_RESEARCH.md`, ROADMAP blocker |
| **Settlement simulated as if it happened** | Presenting a payout as done would be a fabrication. | No settlement/payout code exists; `internalVendorNetPayoutPaise` is internal-only and redacted from customer views. | grep: no payout implementation |

**Residual risk stated plainly:** the sandbox can *model* pending review and refund, but it **cannot
determine capacity** (`D-005`), so it cannot conclude a review honestly on its own. Until a capacity
model exists, a real `PENDING REVIEW` order would have to be resolved by a human, and the maximum time
it may sit before refunding is an **open legal/consumer-terms decision**, not a solved control.

**Unchanged:** payments remain sandbox-only; no provider chosen; no credentials; no live checkout; no
Production setting touched. Every result still carries `isSimulation: true` and the "no money moved"
notice.

## Session 7 — D-012 production-auth assessment (reviewed; nothing activated)

Assessing a production identity provider means enumerating the attack surface **before** it exists, so
the controls are specified while they are still cheap to design in.

### Current boundary — what is already sound

| Property | Evidence |
| --- | --- |
| Deny-by-default authorization independent of credential type | `authorizeAction` scoped by role **and** object; 30+ negative-authz tests incl. cross-tenant |
| Timing-safe signature comparison | `timingSafeEqual` in `session.ts`, with length check first |
| Cookie is `HttpOnly` + `SameSite=Lax`, `Secure` derived from `x-forwarded-proto` | `session/route.ts` |
| Public fallback secret unusable when deployed | Throws on `NODE_ENV=production` or any `VERCEL_ENV` |
| Sandbox sign-in refuses production-looking deployments **and** invalidates existing cookies | `auth-strategy.ts` + `GET /api/v1/session` |
| Production auth cannot be marked ready by accident | `productionAuthReady: false` hard-coded; 4 tests fail if flipped (verified) |

### Gaps that must be closed before production (not yet fixable in sandbox)

| Gap | Risk if shipped | Required control |
| --- | --- | --- |
| No user store / no account disable | Cannot revoke a compromised or departing user | Directory with disable + role-change taking effect immediately |
| No token revocation | Stolen cookie valid until expiry (8h) | Server-side session store + revocation endpoint |
| No refresh/rotation | Mobile sessions would be long-lived and unrevocable | Rotation + reuse detection (RFC 9700) |
| **No sign-in rate limiting** | Credential stuffing; once OTP exists, **denial-of-wallet** | Per-number cooldown, per-IP/device limits, daily spend ceiling, sent-vs-verified ratio alerts |
| No device/session list | Users cannot detect or end a foreign session | Session listing + "sign out everywhere" |
| Mobile: no secure storage | Refresh token at rest unprotected | AES-256 key in SecureStore, ciphertext in AsyncStorage |
| iOS Keychain survives uninstall | "Reinstalled to sign out" silently fails | Explicit server-side revocation on logout |

### Threats specific to the planned OTP flow

| Threat | Control |
| --- | --- |
| **SMS traffic pumping / toll fraud** — attacker triggers codes to premium/expensive ranges; cost accrues per message *sent* | SMS region allowlist (India only), per-number + per-IP caps, reCAPTCHA before send, spend ceiling that **fails closed**, alert on sent-to-verified ratio |
| **OTP brute force** | Short code TTL (~5 min), max attempts per code, then invalidate; per-number attempt limits |
| **OTP interception / SIM swap** | Out of app control; mitigate with short TTL, attempt limits, and re-auth for sensitive actions. Do not treat OTP as sole factor for admin operations |
| **Refresh-token theft** | Rotation + reuse detection revoking the family; short access lifetime (10–15 min) |
| **Authorization-code interception in native redirect** | PKCE S256 (RFC 8252 §6); external user agent only; exact redirect matching |
| **Client-supplied role escalation** | `Principal` always resolved server-side; token role is a claim, never a decision |
| **Home-grown token service bugs** (if option C chosen) | Prefer managed provider; if not, treat rotation/reuse/revocation as security-critical with dedicated tests |

### Honest residual risk

Nothing in this assessment has been executed against a provider — **no OTP was sent, no token issued,
no provider contacted.** Every control above is a **specification**, not a verified implementation. The
existing sandbox remains the only thing tested, and it uses synthetic fixture identities with no real
user data. `docs/AUTH_PROVIDER_ASSESSMENT.md` records which source claims conflict and therefore need
verification before commitment.


## Session 9 — D-012 integration threats (controls built and tested)

The provider integration now exists behind configuration. Each row is a **tested** control, except
where marked as a recorded gap.

| Threat | Control | Evidence |
| --- | --- | --- |
| JWT `alg:none` / algorithm confusion bypass | Fixed allowlist; `none` and unknown algs rejected | `identity-provider.test.ts` — alg=none, HS512 refused |
| Forged/tampered token | Signature verified (ES256/HS256); tampered payload and wrong-secret both fail | tests assert `bad_signature` |
| Privilege escalation via token claims | Role/tenant read **only** from the server directory; `role`/`user_metadata` claims ignored | test: client token claiming admin stays client |
| Disabled account retaining access | Directory `disabled` checked on every resolve | test: valid signature + disabled ⇒ denied |
| Signed-out token still usable until expiry | `SessionRevocationStore` rejects a revoked `session_id` immediately | test: works → revoke → refused at `now+1` |
| **SMS denial-of-wallet / toll fraud** | Per-number cooldown, per-number and per-IP hourly caps, **fail-closed daily spend ceiling** | test: 50 valid sends → only 10 allowed at a ₹3 ceiling |
| OTP brute force | 5-minute TTL, 5 attempts then the code is burned, per-number cooldown | route test: wrong code ⇒ 401; attempts capped |
| Account enumeration via OTP endpoint | Identical generic response regardless of account existence | route returns 429/200 without revealing registration |
| OTP leaked in response or logs | Code generated, handed to sender, never returned; mock never prints | live proof: 200 body has `channel` + TTL only |
| Number aimed at premium/foreign range | Strict `+91` 6-9 10-digit normalisation | test: 8 invalid forms rejected |
| Mock accidentally serving a deployed preview | Mock refuses unless `CATERCUBE_ALLOW_MOCK_AUTH=true` | live proof: production-mode start ⇒ 503 |
| Bad bearer token downgrading to cookie | Bearer failure returns unauthenticated, no fall-through | `request-principal.ts` |
| Malformed JWKS weakening verification | Only EC P-256 accepted; malformed ⇒ null (authenticate nobody) | tests: RSA-only, empty, junk all reject |

**Recorded production gaps (must not ship as-is):**
1. OTP limiter + pending codes are **process-local memory** — resets on restart, not shared across
   instances. A horizontally scaled deployment would bypass per-IP caps across instances.
2. No durable revocation store — restarts forget revocations (bounded by access-token TTL).
3. `apps/mobile` has no `expo-secure-store` wiring; no refresh token is stored anywhere yet.
4. No real sender is enabled; MSG91 refuses by design.


## Session 10 — reconciliation threats (custom OTP removed)

The risk this session addressed is not a new attack; it is **a second source of truth**. Session 9
implemented OTP generation, storage and comparison alongside the provider's, with a 5-minute TTL where
Supabase uses 1 hour. Whichever layer ran last would define the real policy — and ours was weaker.

| Threat | Control | Evidence |
| --- | --- | --- |
| Two OTP policies diverging (ours 5 min vs provider 1 h) | Custom issuance/TTL/attempt logic **deleted**; only the provider decides validity | source guard test + §6c audit |
| Custom code comparison becoming a bypass | No stored codes, no comparison; verification is a provider call | route delegates to `ProviderOtpClient` |
| **Test double enabled in production** ("auth bypass by typo") | `CATERCUBE_IDENTITY_PROVIDER=mock` refused in **every** environment, including with `CATERCUBE_ALLOW_MOCK_AUTH=true` | 4 environment cases asserted |
| Live provider client half-wired and sending real SMS | `createProviderOtpClient` returns `null` even when URL + key are present; live body deliberately unwritten | 2 tests assert `null` |
| Regression: someone re-adds custom OTP logic | Source-level guard (comments stripped) fails on `randomInt` / `pendingCodes` / `OTP_TTL_MS` / code comparison | proven by re-injecting the Session 9 pattern |

**Unchanged and re-verified:** `authorizeAction()` untouched; the web cookie is still
`HttpOnly; Secure; SameSite=lax; Max-Age=28800`; both OTP paths answer **503** without a provider.

**Recorded gaps (still true):** the send-spend limiter is process-local memory; the live provider client
is unimplemented; mobile has no secure storage or network layer.


## Session 11 — mobile secure session storage

The risk here is a refresh token escaping the keychain, or a dead session lingering. Each row is a tested
control.

| Threat | Control | Evidence |
| --- | --- | --- |
| Refresh token readable by other apps or at rest in plain storage | `expo-secure-store` only, `WHEN_UNLOCKED`, namespaced keychain service | source guard rejects AsyncStorage / localStorage / plain-preference stores; positive control asserts the guard reads real code |
| Token leaked into device logs / crash reports | No `console.*` anywhere in the module | source guard |
| Oversized session silently downgraded to weak storage | `save()` throws `too_large` above the budget; nothing is written | test asserts zero stored values after refusal |
| Corrupt or partial keychain entry trusted | Shape validated; on failure the entry is deleted and `null` returned | 2 tests |
| Stuck session holding a dead token after failed refresh | Every failure path clears credentials (rejected / revoked / offline / empty / unstorable) | 6 tests |
| Orphaned live refresh token after sign-out | `signOut()` revokes **before** clearing; failed revoke still clears and reports | 3 tests |
| Account switch inheriting another user's session | Subject compared against the token's own subject and the expected subject; mismatch refused | 3 tests |
| Missing provider config falling back to demo identities | `resolveProviderConfig()` returns `null`; guard asserts no demo fixture references exist | 2 tests + guard |
| **Guards themselves failing for the wrong reason** | Comment stripping replaced with line filtering **plus positive controls** | found two real guard bugs this session |

**Recorded gaps (unchanged):** the session payload must fit the keychain (~2,048 bytes); larger sessions
are refused rather than encrypted-out. The `SessionProvider` port has **only** been exercised by fakes —
refresh rotation has never run against the real provider.

## Session 12 — real Supabase Auth adapter for mobile (flag off; reviewed)

New surface: the app now contains a **real** provider client path instead of only a port. The threat that
matters is the SDK becoming a *second* credential store, plus the app taking over auth logic the provider
must own. Each row is covered by a test.

| Threat | Control | Evidence |
| --- | --- | --- |
| SDK persists the session in **unencrypted** RN storage, leaving a refresh token outside the keychain | Client created with `persistSession: false`; `SecureSessionManager` remains the sole store | source guard asserts `persistSession: false`; `true` injected → test fails |
| App reimplements OTP issuance/verification (the Session 9 mistake) | Only `signInWithOtp`/`verifyOtp` are called; no generation, storage, hashing or comparison | guard rejects `randomInt`/`createHash`/`pendingCodes`; positive control requires `verifyOtp` |
| App mints or rotates tokens itself | Only `refreshSession()` is used; rotation + reuse detection are Supabase's | guard rejects `jwt.sign`/`jose`; injected substitution → 3 tests fail |
| App substitutes its own token into a refresh | `refresh()` delegates and the pair is seeded, never sent as a credential argument | test pins the exact call list |
| Real auth silently switches on | Three-way fail-closed factory (flag exact `'true'` + https config + factory) | 6 configuration tests; absent/`false`/malformed → `null` |
| Provider error text (containing the phone number) reaches the UI | Errors mapped to a closed reason set; `message` never surfaced | test asserts the number is absent from the result |
| Half-formed session persisted as an unrefreshable credential | `toSession()` requires both tokens **and** a subject | 3 tests |
| **Cold-start refresh failure misreported as revocation** (found in session) | SDK seeded from SecureStore via `setSession` before refresh/revoke | 5 seeding tests; removing the seed call fails the suite |
| Provider credentials in logs | No `console.*` in adapter or factory | source guard over both files |

**Honest residual risk:** `setSession` seeding has only ever run against a fake; the real SDK may retain
internal state between calls in ways a fake cannot reproduce. Token handling against a real project is
**unverified**, which is precisely why the flag stays off and `D-012` stays open.

## Session 13 — sign-in flow wired into the app (reviewed; mocks only)

The new risk surface is **mode selection**: which sign-in method the app draws. The dangerous failure
is not a crash, it is a *silent downgrade* — a user who tried to authenticate for real being handed a
shared synthetic identity. Every row below is covered by at least one test.

| Threat | Control | Evidence |
| --- | --- | --- |
| Provider error or missing config falls back to demo identities | Three modes are **separate branches of one ternary**, not a fallback chain; provider failures return to the sign-in form | guard fails if `enabled` and the chooser share a branch; injected fall-through → 2 tests fail |
| A leftover preview flag demotes a real deployment to fixtures | `resolveSignInMode` gives the provider precedence; the demo gate is not consulted when a provider exists | test: configured provider + demo flag → `enabled`; injected inversion → test fails |
| A stale demo flag survives into a production build | `demoIdentitiesAllowed` refuses when `isProductionBuild`, *checked before* the allow flags | injected removal of that line → 3 tests fail |
| A verified session is silently assigned a role | `SignedInPendingRole` shows the session reference and states the role is server-resolved; no role is read from the token | guard: subject must come from `sessionPhase`, never a literal; injected hardcoded subject → 1 test fails |
| A refused keychain write is treated as authenticated | `storage_failed` returns to the phone step; `signedIn` stays false; nothing is written elsewhere | 3 shell tests, including a 4 KB token that must exceed the budget |
| Sign-out forgets to revoke a real session | `signOut()` calls the shell (revoke → clear) before resetting UI; local clear still happens if revoke fails | guard on the `signOut()` body; injected omission → 1 test fails |
| Double-tap sends two SMS or submits twice | Reducer ignores a second `send_requested`/`verify_requested` while busy | 2 tests |
| A code issued for one number is submitted with another | `verify_requested` uses `pendingPhone`, never a re-read of the field; `edit_phone` clears the code | 2 tests |
| Provider text (containing the phone number) reaches the UI | Closed `ProviderErrorCode` set; copy is fixed strings with no digits | copy test asserts no 6+ digit sequence |
| Invisible disabled control / colour-only state | Disabled label switched to dark text (1.25:1 → 12.9:1); errors carry text and `role="alert"` | 15 contrast assertions + rendered-DOM checks |

**Known-unverified in this surface:** no emulator or device exists here, so native rendering, gestures,
safe areas, dynamic type and screen-reader behaviour are **untested**; the render evidence proves DOM
structure only. (Since Session 14 the app *does* present its access token to `/api/v1/auth/me` — see
below.)

## Session 14 — mobile session → authenticated API → server-resolved Principal (reviewed; fixtures only)

The new risk surface is **the bearer path**: a phone-issued access token reaching the server and a
role coming back. The dangerous failures are privilege escalation from token content, refresh-token
exfiltration, and the fixture directory leaking into production. Every row is covered by at least one
test; several were additionally exercised against a live `next start` server.

| Threat | Control | Evidence |
| --- | --- | --- |
| A role claim in the token grants privilege | Roles/tenants come **only** from the server-side directory; token `role`, `user_metadata` and app_metadata are never consulted for authorization | unit test + live HTTP: token with `role:'admin'` + metadata for a client subject resolves `role:'client'` |
| Role or tenant sent by the phone is trusted | `/me` accepts no client-supplied role/tenant at all; the request carries only the bearer token, and the body of every request is empty | live matrix + client tests assert headers are exactly `authorization` + `accept` and there is no body |
| Phone numbers or token metadata used to infer roles | No phone-based inference exists anywhere in the directory or route; mapping is subject→record only | validator tests; source contains no phone-based branch |
| Refresh token exfiltrated via request/header/URL/log | The request path cannot read it: `bearerHeader()` reads `session.accessToken` only; no body; no token in URL; `console.*` banned in the client | source guard fails on `.refreshToken`; test serialises the whole outgoing request and asserts the refresh secret is absent (with a positive control) |
| Cookie confused-deputy on the bearer route | `/me` ignores cookies entirely — a valid session cookie without a bearer header is 401 `BEARER_REQUIRED` | live HTTP: cookie-only request → 401; web cookie flow untouched |
| Suspended user keeps privileged access | Suspension is a `disabled` mapping record; disabled ⇒ 200 `unassigned` with `principal: null`; takes effect on the next request with an unchanged token | unit tests incl. disable-then-retry with same token; live HTTP |
| 401 bodies reveal which check failed (enumeration/oracle) | All token failures share one indistinguishable `INVALID_TOKEN` body; unmapped vs suspended are the same `unknown_or_suspended` | unit test + mutation: leaking the reason in the body fails a test |
| Fixture directory served in production | `CATERCUBE_ALLOW_FIXTURE_DIRECTORY` gate; declared-production deployments (`VERCEL_ENV`/`EXPO_PUBLIC_DEPLOYMENT`) refuse **even with the flag**; every response carries the fixture label so the client can say so honestly | 4 gate-precedence tests; mutation (gate removed) fails a test |
| Unknown/malformed response trusted as an assignment | `interpretWhoAmI()` maps to a closed outcome set; unexpected 200 shapes, unparseable JSON, and 401-with-principal bodies are never `assigned` | 7-shape test + nested/alternate-field role test |
| Client-side role invention as a fallback | No demo-identity fallback in the client; no API configured ⇒ stays pending-role with `resolvePrincipal() === null` | source guard bans `DEMO_PRINCIPALS`/fixture references in `api-client.ts`; shell test asserts `null` |
| Provider "configured" misjudged (never/always) | **Pre-existing defect fixed:** `describeProvider(env)` ignored env-derived config so bearer auth was permanently impossible; now derives from env, injected config still wins, incomplete env still refuses | regression test fails on old behaviour; live before/after (503 → working) |

**Known-unverified in this surface:** no emulator/device (native rendering etc. untested, as above);
the directory has no persistence or admin enrol path (fixture-only by design); the reverse
cross-tenant direction (vendor A attacking vendor B's bookings) has no fixture bookings to exercise —
only vendor B→A is proven; mid-session suspension is enforced on next launch, not live.

## Session 15 — bearer access to the smallest read-only booking route (reviewed; fixtures only)

The new surface is **booking data reaching a bearer-authenticated caller**. The dangerous failures:
a failed bearer silently degrading to a cookie (wrong principal's data served), token claims granting
data, unassigned callers receiving a data-shaped response, and the fixture directory leaking into
production. Every row is covered by at least one test; the full matrix was additionally exercised
against a live `next start` server.

| Threat | Control | Evidence |
| --- | --- | --- |
| Failed bearer falls back to the cookie (wrong principal's data) | Any `Authorization` header is **bearer-authoritative**: the wrapper does not even read the cookie when a header is present, and the outcome union has no "bearer failed, try cookie" state | 4 tests inject a valid cookie + expired/bad-sig/disallowed-alg/revoked bearer → all refused; live HTTP: invalid/expired bearer + valid cookie → 401, cookie data never served |
| Cookie identity mixed with bearer identity | Bearer wins when both are present; the cookie principal is not consulted at all | mixing test + live: vendor-B bearer + client cookie → vendor B's (empty) list |
| Token claims (role/tenant) grant booking data | Roles/tenants come only from the server-side directory; the route never sees token claims, only the resolved `Principal` | live: `role: admin` token → `role=client` and client-scoped list; unit: directory is the only role source |
| Unassigned caller receives data-shaped output | 403 `UNASSIGNED`, and the 200 payload (scoped projections) is never built for unassigned/refused/unavailable outcomes | mapping test asserts 403≠401≠200; mutation (downgrade to 200) fails 2 tests |
| Revoked session keeps reading bookings | Shared `SessionRevocationStore` consulted on every verify; **fixed the latent `/me` per-request store that made revocation unobservable** | unit: revoked session id refused, different id authenticates (positive control) |
| Cross-tenant leakage via the bearer path | The pre-existing scoped projections are unchanged by mechanism | vendor B → empty list, vendor A → non-empty (positive control); client 1 ≠ client 2 lists |
| Deployment without a directory serves bearer data | 503 `DIRECTORY_NOT_CONFIGURED`, cookie path unaffected (cookie never required the directory) | live: gate-less server → bearer 503, cookie 200 |
| Writes reachable with a bearer before migration | Only `GET /api/v1/bookings` was wired; `POST` still reads the cookie only | live: valid bearer + no cookie on POST → 401 |
| Resolver drifts toward role logic or sandbox fallback | Source guards on the new modules: no role literals, no demo/store references, no logging; cookie read must sit behind the header-absence guard | 4 source-guard tests |
| The wrapper's cookie read silently reintroduced on failure | Outside a request scope `cookies()` throws — tests prove it is not called when a header is present, and *is* reached when no header exists (positive control) | wrapper tests incl. assert.rejects |

## Session 16 — the phone renders its bookings (reviewed; fixtures only)

The new surface is **booking data on screen**. The dangerous failures: the client widening or
synthesizing the server's list, an unassigned caller receiving data, fixture data presented as real,
and the bookings request re-introducing a token-leak path.

| Threat | Control | Evidence |
| --- | --- | --- |
| Client-side list widening or synthesis | `interpretBookings()` copies the server's items in order into a closed shape; a malformed item is dropped, never defaulted; no fixture ids or demo references exist in the client (source guard) | shape/order tests incl. field-for-field deep-equal; mutation-free source guards |
| A server fault disguised as "no bookings" | A body without a bookings array is `unavailable`, never `loaded []`; an unparseable 200 is `unavailable` | 5-shape test |
| Unassigned caller sees data | The request is gated on the `/me` assignment; the 403 outcome carries no `bookings` field; the render evidence asserts no booking rows in the unassigned state | client test + DOM assertion in `.rendercheck/render-bookings.mjs` |
| Fixture data presented as real | The route's `access.directory.fixture` label surfaces as a visible "Synthetic data — not real events" notice on populated and empty states | render assertion + copy test |
| Token leak via the new request path | Same single header builder as `/me`; no body; no query string; whole-request refresh-token assertion; source guards (`.refreshToken`, `console.*`) | tests assert the full outgoing request contains the access token and not the refresh token |
| 401 body sneaking bookings past the client | Non-2xx outcomes never parse a body for data | 401-with-bookings-body test |
| Inaccessible states | Render evidence asserts heading role, per-booking `aria-label`s, `Sign out`/`Try again` labels, polite live region; new contrast pairs pinned | `.rendercheck/render-bookings.mjs` (fails the run on any miss) + `signin-contrast.test.ts` |
| Write actions reachable from the phone | The screen is read-only by construction — no write controls; writes remain cookie-only routes | no action affordances in any rendered state |

**Known-unverified in this surface:** native layout, gestures, safe areas, dynamic type and screen
readers (no emulator/device); the render evidence proves DOM structure and accessible names only.

## Session 17 — bearer authentication for the booking-write route (reviewed; fixtures only)

The new surface is **state-changing requests from bearer-authenticated callers**. The dangerous
failures: a failed bearer degrading to a cookie (a write on someone else's session), identity claims
in the body (role/actor escalation, forged audit), parser weakening that reclassifies malicious
payloads, and duplicate submissions corrupting the audit trail.

| Threat | Control | Evidence |
| --- | --- | --- |
| Failed bearer falls back to the cookie on a WRITE | Same bearer-authoritative rule as the read route; the refusal happens before the body is parsed | expired/bad-sig/revoked bearer + valid vendor cookie → 401, **store byte-unchanged**; mutation: fallback → write succeeds (caught) |
| Client-supplied role/actor/tenant claims grant privilege | The parser drops unknown fields; the core has no authorization logic — `authorizeAction()` decides from the resolved principal | body with `role:'admin'`+`actorId` → 403; audit actor still the resolved principal |
| Forged audit trail | The audit event is written by the untouched executor with the resolved principal; mutation test shows an elevated resolver output forges the actor — which the audit assertions catch | audit-actor tests across both mechanisms + mutation |
| Malicious payload reclassified by a weakened parser | Parser moved verbatim; schema 400s vs lifecycle 422s pinned separately | bogus status → 400 (schema) not 422; mutation: weakened parser → 422 (caught) |
| Duplicate submissions corrupt state/audit | The state machine rejects invalid re-transitions with no audit append | duplicate accept → 422, audit length unchanged |
| Cross-tenant writes | `authorizeAction()` tenant check, unchanged | vendor B → 403 `Denied:` (unit + live) |
| Unassigned caller triggers writes | 403 `UNASSIGNED` before body parsing; no booking data in any refusal | unmapped/suspended → 403, denied pre-parse |
| Token leakage on the write path | Same shared resolver; no logging (source guards) | source guards on all three modules |
| Cookie flow broken by the migration | Byte-identical 401 body and 200 shape; cookie/bearer outcome equivalence | dedicated compatibility tests + live |

**Known-unverified in this surface:** revocation store is process-local memory (per-process, shared
across routes); no mobile write UI exists (by design — API boundary only); native rendering remains
untested. Re-acknowledgement stays permitted (pre-existing; pinned; dedup needs a decision).

## Session 18 — bearer authentication for booking create/preview (reviewed; fixtures only)

The new surface is **booking creation from bearer-authenticated callers**. The dangerous failures: a
failed bearer degrading to a cookie (creating bookings on someone else's session), identity or price
claims in the body (booking scoped to another client, client-set pricing), and the create path
drifting from its validation contract (field errors, size guards, terms).

| Threat | Control | Evidence |
| --- | --- | --- |
| Failed bearer falls back to the cookie on CREATE | Same bearer-authoritative rule; refusal before body parsing | expired/bad-sig/revoked bearer + valid client cookie → 401, **store byte-unchanged** (no booking, no audit); mutation: fallback → create succeeds (caught) |
| Booking scoped to another client via body `clientId` | `clientId` comes only from the resolved principal; the parser drops body identity | body `clientId: demo_client_2` + `role: admin` + `actorId` → 201 scoped to `demo_client_1` (unit + live) |
| Client-set pricing | Price fields are dropped by the parser; pricing is server-computed in the store (untouched) | unit + live: claims incl. `totalPaise` ignored; quote `currency: INR` server-computed |
| Non-client creates | The route's own client-only gate (verbatim) + the store's role check | vendor bearer → 403 with the exact text naming the role; mutation: elevated resolver → create succeeds (caught) |
| Unassigned caller triggers creates/previews | 403 `UNASSIGNED` before body parsing; no booking data | unmapped/suspended → 403 pre-parse |
| Validation-contract drift in the new core | The 413/400/`fieldErrors` contracts pinned against the exact pre-existing bodies; **a real drift (fieldErrors spread) was caught by the tests before shipping** | malformed JSON 400, unknown action 400, schema 400s distinct, 48h floor text in `fieldErrors.eventDateIso`, oversize 413 (header + raw) |
| Preview side effects | `previewBookingSafety` persists nothing; store snapshot byte-identical before/after | unit test |
| Duplicate bookings on retry | Request-key idempotency untouched | replay → 200 `created: false`, same id, one booking (unit + live) |
| Cookie flow broken | Byte-identical 401 body and 201 contract on the cookie path | dedicated compatibility tests + live |
| Token leakage | Same shared resolver; source guards (no logging, no demo refs, no payment functions) | source-guard tests |

**Known-unverified in this surface:** revocation store is process-local memory; the submission
throttle (429) is covered by the store-level suite, not re-pinned at this boundary; no mobile create
UI exists (by design); native rendering remains untested.

## Session 19 — bearer authentication for the payments READ route (reviewed; fixtures only)

Classification: **authenticated access to sensitive payment data** — the strictest bar in the
project. The dangerous failures: a failed bearer degrading to a cookie (reading payment intents on
someone else's session), identity claims in the token deciding scope (cross-principal payment
reads), an existence leak on out-of-scope bookings, and payment data appearing in any denial body.

| Threat | Control | Evidence |
| --- | --- | --- |
| Failed bearer falls back to the cookie on a payment read | Same bearer-authoritative rule; refusal before any booking lookup | expired/bad-sig/revoked bearer + valid cookie → 401, **payment state byte-unchanged**; live-proven; mutation: fallback → the seeded intent leaks (caught) |
| Cross-principal payment read (IDOR/BOLA) | Scope stays in the untouched `booking:read` projection; 404 masking identical to a missing booking | client1 on client2's seeded booking → 404, no `intents` key, data exists behind the denial (unit + live); vendorB cross-tenant → 404 both bookings |
| Token identity claims decide scope | Identity/scope resolve server-side through the directory; the read core performs no authorization of its own (source-guarded) | mutation: client-1 token resolved to client-2 → cross-principal read succeeds (caught) |
| Token elevates to admin and reads arbitrary payments | The fixture directory maps **no admin subject** — pinned by test; admin stays cookie-only in this slice | directory-records assertion |
| Payment data in a denial body | Denial bodies carry only `{ error [, code] }`; `intents` key asserted absent on every denial; payment state byte-compared | section-3/4 unit tests + live matrix |
| Read path mutates payment state | Read-only by construction: no payment command reachable from the core (source guard); `listPaymentIntentsForPrincipal()` untouched | source guards; live seed via untouched cookie POST only |
| Response-shape drift / extra fields | 200 key set pinned exactly (`simulation`, `simulationNotice`, `intents`); cookie and bearer payloads asserted byte-identical | unit + live |
| Unassigned caller probes bookings | 403 `UNASSIGNED` before any booking lookup — even for nonexistent ids | unit + live |
| Cookie flow broken | Byte-identical 401/404 bodies and 200 shape on the cookie path | dedicated compatibility tests + live |

**Known-unverified in this surface:** revocation store is process-local memory; the payment POST
remains cookie-only (charge boundary deliberately deferred); native rendering remains untested.

## Session 20 — escalations investigated: fail-closed, no bearer access granted (fixtures only)

Classification: **admin-only, cross-tenant operational aggregation** (GET-only, no mutation, no
audit records) — the queue exposes the existence and timing of every party's bookings, so the
dangerous failures are: a failed bearer degrading to a valid admin cookie, token role claims
deciding access, staff roles (supervisor/field worker) being elevated to admin, and any widening of
the queue's audience.

| Threat | Control | Evidence |
| --- | --- | --- |
| Failed bearer falls back to a valid admin cookie | Same bearer-authoritative rule — the shared resolver refuses before the cookie is read | expired/bad-sig/revoked/wrong-scheme bearer + valid admin cookie → 401, booking state byte-unchanged (unit + live); mutation: fallback → the cross-tenant queue leaks on an expired token (caught) |
| Token role claims decide access | Claims are ignored; identity resolves only through the server directory | forged `role: admin` claim → 403 store text (unit); live client bearer → 403 store text |
| Staff roles elevated to read the cross-tenant queue | The untouched store gate requires `admin`; supervisor/field-worker mappings exist but are not admin | every mapped subject (client, client2, vendorA, vendorB, supervisor, fieldWorker) → 403 exact store text (unit + live) |
| Fixture admin invented to make the slice "pass" | Explicitly forbidden by the slice rule; pinned as a property | `FIXTURE_DIRECTORY_RECORDS` contains no admin record (test) |
| Unmapped/suspended caller probes the queue | 403 `UNASSIGNED` before any queue build | unit + live (suspended + valid admin cookie) |
| Read path mutates state | Read-only by construction: no mutation function reachable (source guard); the queue is derived from untouched state | source guards; booking-state snapshot byte-compared on denials |
| Cookie flow broken | Byte-identical 401 body, exact store 403 text, exact 200 key set (`checkedAt`, `escalations`, `isApprovedPolicy: false`, `policy`) | compatibility tests + live (`queue=1: DEMO-BK-102/BREACHED`) |

**Fail-closed outcome and prerequisite:** no bearer access was granted — the route is admin-only and
no legitimate server-side bearer admin mapping exists (the directory deliberately maps none, and
elevating staff roles would widen authorization). **Prerequisite for safe bearer access:** a
server-side, production-gated directory that legitimately maps staff/admin subjects to the admin
principal with owner-approved role assignment (D-012), plus an owner decision on which staff roles
may read the cross-tenant queue. The route already admits such a mapping with no further change.

## Session 21 — the mobile write interaction (reviewed; fixtures only)

The new surface is **a write affordance on an untrusted device**. The dangerous failures: a write
forging identity or scope (client-supplied role/actor/assignment), the refresh token leaving the
device, a refused bearer degrading to a fallback, accidental duplicate writes (the acknowledgement
still has no server-side duplicate guard), a UI claiming success the server did not grant, and the
client inventing a transition.

| Threat | Control | Evidence |
| --- | --- | --- |
| Client-supplied identity/scope in a write | The payload union is closed to three existing commands with no identity fields — `assign_operations`, payment commands, cancellation and any `toStatus` beyond `VENDOR_ACCEPTED` are inexpressible (source guard) | unit guard over the type union; server re-authorizes anyway (S17 tests) |
| Refresh token leaves the device | The write path reads the access token through `bearerHeader` only; the refresh token is unreachable from the request | request-hygiene tests assert the header set and scan the whole outgoing message; existing source guard `/.refreshToken/` still passes |
| Refused bearer falls back to cookies/demo identities | The client has no cookie jar and no demo path; 401 → `unauthorized` after exactly one request | invalid-bearer test: one call, no cookie header, no demo endpoint, no retry |
| Accidental duplicate acknowledgement | Single-flight: every write affordance disabled while a write or refresh is in flight; no auto-retry anywhere (source guard over the client) | `actionButtonState` table test; retry-loop source guard; **the server-side duplicate guard is still an open decision (D-pinned)** |
| UI claims success/capacity the server did not grant | Refresh-after-every-outcome; success copy names the refetched status; success-with-failed-refresh is a warning that claims nothing; ambiguous says "may or may not have gone through" | flow-copy table tests; a copy guard asserts no branch claims confirmation/capacity/delivery |
| Client invents a transition or a booking state | Guidance derives from the server-resolved role (`/me`) and the server-projected list only; every non-candidate role/status offers no affordance | guidance-matrix tests incl. client/supervisor/admin → none; live loop proof |
| Stale guidance sends a now-invalid action | The server's own denial text is shown verbatim (403 `Denied: …`, 422 invariant text) | mapping tests + live 422 |
| Accessibility regression on the new control | RN-web DOM assertions: `role="button"`, booking-naming labels, `aria-disabled`/busy, `role="alert"` on denials, polite live regions | 18/18 rendercheck; **TalkBack/VoiceOver and on-device touch ergonomics remain unverified** |

**Known-unverified in this surface:** native device behavior (screen readers, hardware touch
targets, on-device layout); the server-side duplicate-acknowledgement guard (open decision); the
demo surface was not modified (source-guarded) and remains a separate branch.

## Session 22 — bearer authentication for the payment POST (reviewed; fixtures only)

Classification: **access to a sensitive payment write**. The STOP-gate ran first: **simulation-only
confirmed** — the only provider implementation is the in-process synthetic double, the core refuses
any provider not branded `isSandboxOnly: true`, no network primitive is reachable from the
route→store→core chain, and every outcome carries the simulation notice. The dangerous failures: a
failed bearer degrading to a cookie (mutating payment state on someone else's session), a forged
amount or identity deciding a charge, state mutation behind a denial, and a real-provider path
appearing unnoticed.

| Threat | Control | Evidence |
| --- | --- | --- |
| Real provider / live charge reachable | Simulation-only audit + source guards: no network primitive in the write surface; the core refuses non-`isSandboxOnly` providers; the store injects only the synthetic double | unit source guards over route, cores, store, and `packages/core/src/payments.ts`; live outcomes all branded `sim=true` |
| Failed bearer falls back to the cookie on a payment write | Same bearer-authoritative rule; refusal before body parsing | expired/revoked/bad-sig/wrong-scheme bearer + valid owner cookie → 401, payment state byte-unchanged (unit + live); mutation: fallback → deposit proceeds on an expired token (caught) |
| Forged amount decides a charge | The store's tamper check: `claimedAmountPaise` must match the server quote or the command is 422-rejected with nothing written; the amount is always server-computed | fresh-state forged claim → 422 `Amount mismatch`, state byte-unchanged; live: a forged claim on an existing intent rides the idempotent replay (same intent, no second collect) |
| Forged identity/scope in a payment write | The verbatim parser drops actor/role/tenant/assignment fields; `clientId`/role claims are never read; scope comes from the resolved principal | forged-field deposit → 200 but still the owner's booking and the server amount; cross-principal → 403 exact text |
| State mutation behind a denial (pre-existing defect, fixed) | **Session-22 store fix:** the `apply_event` branch now projects before mutating — previously a cross-principal 403 arrived after the intent was applied (confirmed by experiment, intent id guessable `pi_<booking>_DEPOSIT`) | regression test: cross-principal apply_event → 403 with state byte-unchanged; live: intent stays `PENDING` with zero applied events after the 403 |
| Duplicate charges / replayed events | Purpose-scoped idempotency untouched: a replayed deposit returns the original intent (exactly one exists); duplicate event delivery is `duplicate_ignored`; terminal states are protected | idempotent-replay tests + live (`duplicate_ignored`) |
| Token elevates to admin payment capabilities | The fixture directory maps no admin subject — pinned by test; admin refund/event paths stay cookie-only | directory-records assertion; live admin capability exercised via cookie only |
| Cookie flow broken | Byte-identical 401 body, 400 texts, denial shapes (with the simulation notice) and success key set (incl. the raw undefined-valued `outcome` key) | compatibility tests + live |

**Recorded honestly (unchanged, needs an owner decision):** `apply_event`'s effective authorization
is the booking-read projection — owning client/vendor, assigned field roles, and admin can apply
strictly-bound sandbox events; whether event application should additionally require a
payment-action role is flagged as an open decision. **Known-unverified:** durable revocation
(process-local memory), native rendering.

## Session 23 — vendor verify investigated: fail-closed, no bearer access granted (fixtures only)

Classification: **privileged vendor-verification write** — the status gates which caterers may
receive bookings (client discovery filters on `VERIFIED_PILOT_PARTNER`), so the write moves the
trust boundary itself. The dangerous failures: a failed bearer degrading to a valid admin cookie
(moving vendor trust on someone else's session), token role claims deciding access, staff roles
being elevated to admin, and any drift in the verification state behind a denial.

| Threat | Control | Evidence |
| --- | --- | --- |
| Failed bearer falls back to a valid admin cookie | Same bearer-authoritative rule — the shared resolver refuses before the cookie is read | expired/bad-sig/revoked/wrong-scheme bearer + valid admin cookie → 401, vendor catalog byte-unchanged (unit + live); mutation: fallback → the privileged write proceeds on an expired token (caught) |
| Token role claims decide access | Claims are ignored; identity resolves only through the server directory | forged `role: admin` claim → 403 store text (unit); live client/vendor/staff bearers → 403 store text |
| Staff roles elevated to admin | The untouched store gate requires `admin`; supervisor/field-worker mappings exist but are not admin | all six mapped subjects → 403 exact store text (unit + live) |
| Fixture admin invented to make the slice "pass" | Explicitly forbidden by the slice rule; pinned as a property | `FIXTURE_DIRECTORY_RECORDS` contains no admin record (test) |
| Verification state drifts behind a denial | Every denial precedes mutation; the vendor catalog (statuses + evidence notes) is byte-compared on every denial path | unit tests per denial; live: after a reset, the expired-bearer and vendor-bearer denials left coastal invisible to client discovery |
| Unmapped/suspended caller probes the write | 403 `UNASSIGNED` before body parsing — even a malformed body | unit + live |
| Audit semantics drift (fake audit trail added) | Preserved exactly: the store records no audit event for vendor verification — the evidence note IS the record; the empty-note 422 invariant is unchanged | verbatim parser + store untouched; tests pin the 422 text |
| Cookie flow broken (incl. the no-cache-header posture) | Byte-identical 401 body, exact `{ vendor }` 200 key set, unchanged 400/422/404 texts in the same order | compatibility tests + live |

**Fail-closed outcome and prerequisite:** no bearer access was granted — the route is admin-only and
no legitimate server-side bearer admin mapping exists. **Prerequisite for safe bearer access:** a
server-side, production-gated directory that legitimately maps staff/admin subjects with
owner-approved role assignment (D-012). The route already admits such a mapping with no further
change.

## Session 24 — sandbox reset investigated: fail-closed, no bearer access granted (fixtures only)

Classification: **destructive privileged operation**. The STOP-gate ran first: the reset is an
in-process fixture swap (`globalThis.__catercubeSandboxState = createFreshState()`) — the store
contains no network primitive, no filesystem access and no environment read; no shared or Production
backing store exists (the per-process fixture store is the system's only state, a recorded
limitation). The reset was exercised only against isolated local fixtures, never against deployed
Preview or Production state. The dangerous failures: a failed bearer degrading to a valid admin
cookie (triggering the wipe on someone else's session), token role claims deciding access, and any
drift of the destructive effect behind a denial.

| Threat | Control | Evidence |
| --- | --- | --- |
| Failed bearer falls back to a valid admin cookie and wipes state | Same bearer-authoritative rule — the shared resolver refuses before the cookie is read | expired/bad-sig/revoked/wrong-scheme bearer + valid admin cookie → 401 with **deliberately drifted state byte-unchanged** (unit + live); mutation: fallback → the reset destroys the drifted state on an expired token (caught) |
| Token role claims decide access | Claims are ignored; identity resolves only through the server directory | forged `role: admin` claim → 403 route text (unit); live client/vendor/staff bearers → 403 route text |
| Staff roles elevated to admin | The verbatim route-owned gate requires `admin`; supervisor/field-worker mappings exist but are not admin | all six mapped subjects → 403 exact text and no reset (unit + live) |
| Fixture admin invented to make the slice "pass" | Explicitly forbidden by the slice rule; pinned as a property | `FIXTURE_DIRECTORY_RECORDS` contains no admin record (test) |
| The destructive effect runs behind a denial | Every refusal precedes the gate and the gate precedes the single reset call; state byte-compared against a deliberately drifted snapshot so "unchanged" proves non-execution | unit tests per denial; live: the seeded deposit survived all five denial cases and was wiped only by the admin-cookie reset |
| Reset reaches shared/Production state | Sandbox-only reach guard: no network/fs primitive in the store, no env read in the reset function | source guards with positive controls; live evidence is local-only |
| Cookie flow broken (incl. `no-store`) | Byte-identical 401 body, exact route 403 text, exact `{ ok, bookings, vendors }` 200 key set with fixtures restored pristine | compatibility tests + live |

**Fail-closed outcome and prerequisite:** no bearer access was granted — the route is a destructive
privileged operation and no legitimate server-side bearer admin mapping exists. **Prerequisite for
safe bearer access:** a server-side, production-gated directory that legitimately maps staff/admin
subjects with owner-approved role assignment (D-012). The route already admits such a mapping with
no further change.

## Session 25 — mock-only end-to-end auth-contract audit (coverage ledger, zero confirmed defects)

Classification: security/readiness audit. Scope: the mobile sign-in/session flow and every API route
(9 route files, 11 endpoints). Method per the security playbook: static reconnaissance → coverage
ledger → smallest deterministic local tests with synthetic principals → attempt to disprove →
classified findings. No deployed system was probed; the live evidence ran on two isolated local
servers over fixtures (one sandbox, one locally production-declared via `VERCEL_ENV` only).

### Coverage ledger

| Surface | Checked | Status |
| --- | --- | --- |
| Route inventory completeness | `auth-contract-audit.test.ts` fs-enumerates every route file; the set must equal the classified inventory | covered (drift guard) |
| Credential wiring per route | seam routes resolve only via `resolveRequestPrincipal`; session cookie-only; `/auth/me` bearer-only; OTP provider-boundary, never mints codes; call-site guards with positive controls | covered |
| Bearer authority / no fall-through | expired, bad-signature, revoked, wrong-scheme, malformed bearer **plus a valid admin cookie** → refused, no principal attached (unit matrix + live on /bookings and payments) | covered |
| Unassigned / suspended | valid token with unknown/suspended subject → `unassigned` even with an admin cookie present (unit + live 403 pre-parse) | covered |
| Cross-tenant / object scope | client2 vs client1 booking: indistinguishable 404 (payments), exact `authorizeAction` 403 (actions), vendorB other-tenant 404; list scoping | covered |
| Admin routes grant no bearer access | vendor/client/suspended bearers + valid admin cookie → 403 exact store texts on escalations, verify, reset; vendor state byte-unchanged after the verify denial; no admin mapping in the directory (pinned); forged role claims ignored | covered |
| Production refusal of fixtures | unit matrix on `resolveDirectoryForDeployment` + secret/OTP/payments gates; **live**: production-declared server → 403 `SANDBOX_AUTH_DISABLED`, 503 `DIRECTORY_NOT_CONFIGURED`, OTP 503 | covered |
| Mobile session flow | `api-client.ts` sends only the access token (source-guarded); SecureStore lifecycle clears on refresh failure; live matrix ran access-token-only requests | covered (unit + live) |
| Payments stay sandbox-only | `isSandboxOnly: true` type pin + runtime refusal; store uses the synthetic double and reads no provider config | covered |
| Repo hygiene | no tracked `.env`/key material; placeholder-only env template; audit 0 | covered |

### Findings

- **Confirmed authorization defects: none.**
- **Observation (needs-validation → hygiene, no security impact):** dead unused credential imports
  in `apps/admin/src/app/api/v1/bookings/route.ts` (`cookies`, `SESSION_COOKIE_NAME`,
  `verifySignedSessionToken`) with no call sites. Not fixed (not a demonstrated behavioral defect;
  the audit mandate forbids non-defect changes). Cleanup deferred to the next slice touching the file.
- **Rejected:** `.env.example` untracked (disproven — a subdirectory-scoped `git ls-files` misread).
- **Audit-harness honesty:** three first-run failures were the audit's own bugs (token helper not
  forwarding the signing secret; revocation store not passed; DER→raw parsing in the minter), each
  initially mimicking a contract violation and disproved against existing suites.

No claim of complete security is made; the residual known gaps (process-local revocation store,
per-process rate limiter and idempotency index, no duplicate-acknowledgement guard) remain recorded
above and in the handoff. `D-012` stays OPEN.

## Session 26 — SMS provider choice verified; secret store pinned; staff/admin policy default recorded

Owner-delegated decisions recorded (`D-022`, `D-023`) with **no code change and no credential**.
Verification was done against current vendor docs before any account exists — no OTP sent, nothing
deployed.

| Item | Finding | Threat it addresses |
| --- | --- | --- |
| OTP ownership | Supabase Auth generates and verifies every OTP; MSG91 delivers only via the Send SMS Hook; no custom OTP/token logic may be implemented (the repo's `Msg91SmsSender` deliberately refuses; the mock is the only wired sender) | Prevents a second, weaker OTP implementation from ever reappearing (the Session-9 defect class) |
| Secret store | MSG91 authkey + `SEND_SMS_HOOK_SECRET` live **only in the Supabase hook environment** (owner-configured Edge Function secrets). The admin server reads no MSG91 credential (grep-verified); the mobile bundle receives only the publishable key; `service_role`/JWT secret/DB password are read by nothing | Provider-secret leakage into Git, chat, or the app bundle would let anyone send billed SMS or mint sessions; the integration gives those secrets no path into any client surface |
| Hook integrity | Standard Webhooks signature (`v1,whsec_…`) verified in the hook; 5 s total budget incl. up to 3 retries (2 s backoff) on 429/503; 20 KB payload; fires only with phone auth enabled and autoconfirm OFF | Unauthenticated hook = free billed SMS for anyone; the signature and the fail-closed gates (`CATERCUBE_SUPABASE_OTP_ENABLED`, 503s) keep that closed until the owner configures it |
| DLT delivery integrity | OTP templates are **Service Implicit** (Transactional is banks-only, per MSG91's current FAQ); **PE–TM chain binding is mandatory** (MSG91 TM = Walkover, `1302157225275643280`); `PE_ID`+`DLT_TE_ID`+sender on every call; template text must match the rendered OTP exactly | A wrong category or missing chain silently blocks delivery while APIs return 200 — recorded so the owner registers correctly the first time |
| Staff/admin privilege | Working default (`D-023`): least privilege; no admin bearer identities mapped now; admin roles individually owner-designated and server-assigned (future production-gated directory); ordinary staff roles never gain cross-tenant admin access (assignment-scoped in `authorizeAction()`, code-verified) | Blocks role inflation through tokens, client claims, or "staff" being read as "admin"; keeps all three admin capabilities fail-closed for bearers |

`D-012` remains OPEN. The prerequisites list in the handoff is unchanged apart from the now-explicit
PE–TM binding step and the resolved template category.

## Session 27 — Preview sign-in migrated to Supabase email OTP (`D-024`); MSG91/SMS superseded

Owner decision, executed as a mobile-only migration. Supabase Auth remains the **sole OTP generator
and verifier** — the adapter translates only, so the "second, weaker OTP implementation" defect class
stays structurally impossible. No MSG91/DLT work continues; the recorded SMS findings remain for a
possible revert.

| Property after migration | Control | Evidence |
| --- | --- | --- |
| OTP generation/verification stays provider-only | `signInWithOtp({ email })` + `verifyOtp({ email, token, type: 'email' })`; no code minted, stored or compared app-side | mock-only suite: the request call carries exactly the normalised email and no code-like value; verification passes the typed code to the provider |
| The address is the OTP user identity | `normalizeEmail()` (trim + lowercase) applied before BOTH send and verify — differing casing is the classic "code never works" failure | unit tests assert identical normalisation across calls; adapter test pins `verifyOtp` receiving the pending address |
| SecureStore remains the only session store | `SecureSessionManager` untouched; half-sessions refused; storage failure reported honestly, nothing saved | email-flow suite: resume/revoked-clears/neutral signed-out; provider half-session → `provider_rejected`, store empty |
| Fail-closed unmapped users | The app asks `/api/v1/auth/me` and never self-assigns; `unassigned` → pending-role | email-flow suite: unassigned/bearer-only/unavailable-retryable/unauthorized paths |
| Demo identities stay sandbox-only | `resolveSignInMode` precedence unchanged; a provider build cannot degrade into the chooser | precedence tests retained (signin-flow.test.ts) |
| Deliverability/abuse reality for Preview | Built-in sender = team addresses only, 2 emails/hour, no SLA; custom SMTP (credentials in Supabase only) + `rate_limit_email_sent` + `{{ .Token }}` template required for real recipients; 6-digit code, 1 h expiry, 60 s per-user resend, 30 req/5 min per IP on /otp + /verify | verified from current Supabase docs (rate limits Oct 26 2026; auth-smtp Nov 18 2026); owner steps in the setup sheet |
| No phone-era remnants | The email input guard fails the suite if any phone keyboard or `+91` prefix survives | signin-wiring-guards.test.ts (20) |

`D-012` OPEN; `productionAuthReady` false; no real email sent; nothing deployed.
