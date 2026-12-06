# CaterCube architecture (provisional baseline — ADR-001 implemented)

**Status:** Provisional baseline stack (`ADR-001`) implemented in sandbox across `packages/core`, `apps/admin`, and `apps/mobile`. External India provider contracts, persistent production database hosting, and commercial/legal policies remain pending (`docs/DECISIONS.md`).

## Requirements that architecture must satisfy
- First release supports distinct client, vendor, field-team, supervisor, and admin permissions.
- Domain lifecycle spans event request/booking → vendor decision/preparation → operations assignment → pickup → arrival → setup/serving → return/closeout; all critical changes are attributable and auditable.
- Allergy and event data are private and safety-critical; operations can see only authorized bookings; field staff get least-privilege task information.
- Payments/refunds/payouts, communications, maps, call masking, and storage remain behind replaceable provider interfaces.
- Support service category growth without service-specific conditionals contaminating the common booking/payment/identity core.
- Mobile clients must remain usable under unreliable network conditions and respect native input, permissions, safe areas, and accessibility.

## Recommended product surface (provisional baseline)
- One Android/iOS cross-platform app for clients, vendors, field workers, and supervisors, with role-oriented entry/navigation and strict server-enforced access controls. Keep experiences separate inside the product; users should not see another role's screens/data just because they share an installed app. If research proves role workflows/releases need separation, split apps later.
- A separate authenticated responsive web admin/operations console, because dense booking queues, vendor verification, team/vehicle assignment, exception handling and analytics are more efficient on larger screens. This is internal software, not a customer marketing website.
- Do not buy a custom domain for the pilot. Use generated preview/deployment hostname (e.g., Vercel `.vercel.app`) for review and a stable internal admin URL if acceptable; enforce authentication and avoid indexing. Stable privacy/support/legal pages can initially use a free hosted URL if current store rules allow. Validate current store rules before release.
- Proposed technology direction for later ADR: TypeScript monorepo; Expo/React Native mobile; Next.js (or a simpler proven React web app) for admin; typed versioned API plus relational database. This fits cross-platform mobile and Vercel previews, but is not an approved stack yet. Choose after evaluating data residency, India's available provider contracts, access control, costs, deployment, offline needs, team's capabilities, dependency/security posture and operational complexity. Do not assume a backend vendor.
- See `docs/TESTING_AND_RELEASE.md` for how preview, device testing, internal tracks and updates-in-place address the owner's concern about repeated installation. No public customer website is an MVP requirement.

### Vendor response SLA (Session 4)

`packages/core/src/sla.ts` computes a per-booking vendor-response state with an injected clock, so
the same code is deterministic in tests and correct at runtime. `NOT_APPLICABLE` (decided, or never
awaited a vendor) → `UNKNOWN` (no `requestedAt`, or misconfigured policy) → `ON_TRACK` →
`DUE_SOON` → `OVERDUE` → `BREACHED`. `UNKNOWN` is deliberately *not* a healthy state: it sets
`requiresOperationsAttention: true`, because a booking whose clock cannot be computed needs a human
far more than one with time left on a known clock.

The escalation queue is a narrow subset of `requiresOperationsAttention`: it carries `BREACHED`,
`OVERDUE`, `UNKNOWN` and `DUE_SOON`, ranked in that order and then by earliest deadline. `ON_TRACK`
never enters it. Aggregation across caterers is why the endpoint is admin-only at both the store and
route layers. Window values are sandbox defaults (`D-013`) — not an approved commercial promise, and
no refund/penalty/credit is ever applied automatically.

## Authentication and authorization boundary (`D-012`, assessed 2026-12-04)

**The important architectural fact: authorization is already separate from authentication.**
`authorizeAction()` / `projectBookingForPrincipal()` in `packages/core` take a `Principal` and decide
deny-by-default by role **and** object scope. They do not know whether that `Principal` came from an
`HttpOnly` cookie or a bearer token. Replacing the credential mechanism must therefore **not** touch the
authorization rules — and any proposal that would is wrong.

### Two surfaces, two mechanisms

| Surface | Mechanism | Why |
| --- | --- | --- |
| Web admin | `HttpOnly` + `SameSite` signed cookie | A browser can hold a cookie safely; JS-readable tokens would be exposed to XSS |
| Native app | OAuth 2.0 code + **PKCE**, short access token, rotating refresh | A native app has no cookie jar and cannot keep a secret (RFC 8252 §8.5) |

Both resolve to the **same server-side `Principal`**. A role inside a token is a claim to be verified,
never an authorization decision.

### What exists vs what is missing

Implemented: HMAC-SHA256 cookie sessions with timing-safe verification, 8h TTL, fail-closed secret
handling on any deployed environment, and an env-gated sandbox sign-in that refuses production-looking
deployments and invalidates existing cookies when it refuses.

Missing — and blocking production: a **user store**, **revocation**, **refresh rotation**, **sign-in
rate limiting**, and **device/session listing**. Mobile has no credential handling at all.

### The credential seam (built in development/Preview, `D-012`)

```
browser  --HttpOnly cookie-->  ┐
                               ├--> resolveRequestPrincipal() --> Principal --> authorizeAction()
native   --Bearer JWT------->  ┘        (identity-provider.ts)                    (unchanged)
```

`authorizeAction()` receives a `Principal` and **cannot tell** which mechanism produced it. That is the
whole design: authentication is swappable, authorization is not.

**`identity-provider.ts`** owns verification and the mapping. Two rules it enforces:
1. **A token never carries authority.** Role and tenant scope come from a **server-controlled
   directory**; `role`, `user_metadata.role` or similar claims in a token are ignored.
2. **Deny by default.** No configured provider means no credential is accepted — there is no fallback
   to sandbox sessions.

**`request-principal.ts`** is the only place both mechanisms meet. A bearer token that fails
verification returns unauthenticated rather than falling through to the cookie, so a bad token can
never silently downgrade to a weaker path.

**OTP belongs to the provider, not to us.** Supabase issues the code and verifies it; it also owns
refresh rotation and reuse detection. **Channel (Session 27, `D-024`): the mobile sign-in flow uses
Supabase **email** OTP — the MSG91/SMS direction is superseded and no MSG91/DLT work continues.** Our
server endpoints only
**delegate** through the `ProviderOtpClient` seam and add our own **send-spend guard**. We do not mint,
store or compare codes — Session 9 did, with a 5-minute TTL that contradicted Supabase's 1-hour expiry,
and it was removed (`docs/AUTH_PROVIDER_ASSESSMENT.md` §6c). There is a source-level test that fails if
custom OTP logic reappears.

**Test doubles are not configuration.** `MockSmsSender` exists for tests only; there is no selectable
mock provider, because a test double reachable by environment variable is an authentication bypass
waiting for a typo.

**Known non-production shortcuts (recorded, not hidden):** the OTP limiter and pending codes live in
process memory. They reset on restart and are not shared across instances, which is acceptable for
development/Preview and unacceptable for production. Durable storage is required before launch.

### Mobile session storage (`apps/mobile/src/secure-session.ts`, Session 11)

The native app holds **provider-issued** sessions. It does not issue OTPs and does not rotate tokens —
Supabase does both.

```
sign-in screen --(provider OTP)--> Supabase --session--> SecureSessionManager --> expo-secure-store
                                                            |  restore / refresh / signOut
                                                            v
                                                       SessionProvider (port; fakes in tests)
```

**Storage rule:** `expo-secure-store` only (`WHEN_UNLOCKED`, namespaced keychain service). No AsyncStorage,
no plain preferences, no token logging.

**Size rule:** the keychain rejects values around 2,048 bytes, so an oversized session is **refused**
(`too_large`) rather than truncated or downgraded. The AES-key-in-SecureStore + ciphertext-elsewhere
pattern is **not** adopted yet: it would place ciphertext outside the keychain and deserves a review of
its own. Refusing is the safe failure.

**Lifecycle rule:** any refresh failure clears credentials. A session that cannot be refreshed must not
linger, or the user gets stuck on a screen holding a dead token. Logout **revokes then clears**, so a live
refresh token is not orphaned on the provider.

**Config rule:** `resolveProviderConfig()` returns `null` for missing values or a non-https URL, and no
code path reaches the demo identities. Mobile reads only `EXPO_PUBLIC_*`, which are public by design —
which is why only the publishable key is there.

### Session cookie policy is now a single testable module

`apps/admin/src/lib/session-cookie.ts` owns the console's cookie options (`httpOnly: true`,
`SameSite=lax`, request-derived `Secure`, 8-hour ceiling). This exists because validating Supabase
found that **`@supabase/ssr` defaults to `httpOnly: false` and `maxAge: 400 days`** — adopting a
provider and letting library defaults win would *regress* the console. Tests pin the invariants.

### Required properties for the future implementation (recorded, not built)

- **No client secret in the binary** (RFC 8252 §8.5); the `service_role` key never ships.
- **Phone OTP needs no browser**: `signInWithOtp` → `verifyOtp`. **PKCE S256 + external user agent
  become mandatory only if a browser-based provider (Google/Apple) is added later.**
- **Refresh rotation with reuse detection** — Supabase provides this (single-use refresh, reuse
  detection, 10 s grace). We still need **single-flight refresh** in the client.
- **Server-side revocation on logout**, not merely deleting local state. Note revocation is **not
  instant**: a JWT stays valid until expiry (default 1 h) → keep access tokens 10–15 min and reject a
  revoked `session_id` in our own middleware for urgent cases.
- **Secure storage:** `expo-secure-store` rejects values >~2,048 bytes, so store an **AES-256 key** in
  SecureStore and the ciphertext in AsyncStorage. iOS Keychain **survives reinstall** — uninstall is not
  logout.
- **OTP abuse controls are a denial-of-wallet defence**, because SMS is billed per message *sent*,
  including codes nobody enters.

Full assessment, provider comparison and source conflicts: `docs/AUTH_PROVIDER_ASSESSMENT.md`.

## Money movement and availability boundaries (Session 6, `D-020`)

Two architectural boundaries now carry owner-confirmed intent. Both are deliberately **narrow and
incomplete**, because the confirming facts are not yet validated.

### 1. Collections and settlement are separate flows

The intended model is **one CaterCube-collected checkout** with **later caterer settlement**
(`D-020` A3). Architecturally that means:

- **Collection** is a customer-facing flow: one payment from the customer to CaterCube, producing an
  auditable charge breakdown (`D-020` A6 — content deferred to `D-006`).
- **Collection happens BEFORE capacity review (`D-021`).** A captured deposit lands in
  `DEPOSIT_HELD_PENDING_REVIEW_SANDBOX`, never in a state that reads as confirmed. Confirmation is a
  *separate* fact requiring vendor acceptance + operations assignment; the two are combined only via
  `isBookingConfirmedForCustomer`. This ordering means the payment state machine, not the booking state
  machine, is where "we owe this customer a refund" becomes visible.
- **A failed review is refundable while still pending.** `createRefundIntent` accepts both
  `DEPOSIT_HELD_PENDING_REVIEW_SANDBOX` and `DEPOSIT_RECORDED_SANDBOX`; requiring a "recorded" deposit
  would have made the confirmed failed-review remedy unreachable. A failed refund returns to
  pending-review, not to a confirmed-looking state.
- **Settlement** is an internal, caterer-facing flow. The customer must never see settlement status as
  something they must resolve, and settlement must never be modelled as "the customer pays the caterer
  directly".
- These are **not the same state machine**. Conflating them would hide who owes whom. The current
  sandbox engine (`packages/core/src/payments.ts`) models **collection-side intents and events only**
  and has **no settlement/payout implementation** — deliberately, because the payout chain depends on
  the unresolved merchant-of-record question.
- **Nothing here is legally validated.** Merchant of record, GST, e-commerce-operator TCS/TDS,
  invoicing and refund liability all remain open (see `docs/PAYMENT_PROVIDER_RESEARCH.md`).

### 2. Settlement is absent by design, and must not be simulated

There is **no settlement or payout state machine**. `internalVendorNetPayoutPaise` exists only as an
illustrative internal number inside the quote snapshot and is redacted from customer-facing views. It is
**not** a payout instruction and no code moves it anywhere. Adding a settlement model now would encode
an unvalidated merchant-of-record position (`D-020` A3, `D-021` B), so the collection side and the
settlement side are deliberately asymmetric: collection is modelled, settlement is not.

### 3. Availability is a computed permission, never a default

`D-020` E requires verified capacity. The architecture must therefore treat availability as an
**explicit, expensive-to-earn assertion**:

- **Absence of a conflict is not availability.** No availability engine exists today. There is no
  calendar, no per-location inventory, no concurrent-event counter, and no field-team throughput model.
- A booking is created as `REQUESTED`, never as confirmed. Confirmation requires **both** vendor
  acceptance **and** operations assignment — two independent human-verified facts.
- Any future availability surface must require **verified caterer capacity AND verified CaterCube
  field-team capacity for that location and date**, and must fail closed to "request received — not
  confirmed" when either is unknown. A response shaped like a boolean `available: true` is not
  acceptable, because it cannot express "we don't know".
- The confirmed **48-hour floor** (`MIN_ADVANCE_BOOKING_HOURS`) is enforced in
  `packages/core/src/booking-request.ts` as `max(48, vendor.leadTimeHours)` — the platform rule can no
  longer be undercut by a caterer record. Whether 48 hours is *operationally* enough to verify capacity
  nationwide is unproven.

## Implemented surface (Session 3)
`apps/admin` exposes the versioned sandbox API below. All routes are authenticated by an `HttpOnly`
HMAC session cookie and enforce authorization server-side; the client UI is not a security boundary.

| Route | Method | Purpose | Authorization |
|---|---|---|---|
| `/api/v1/session` | GET / POST / DELETE | Sandbox sign-in / identity / sign-out | none (issues synthetic principals only) |
| `/api/v1/auth/otp` | POST `send` / `verify` | Provider-OTP send/verify (D-012) — 503 unless a real provider is configured; never mints or stores codes | none (issues provider credentials on verify) |
| `/api/v1/auth/me` | GET | Who am I? — verifies the `Authorization: Bearer` **access token only** and resolves the subject to a server-side `Principal` from a gated non-production fixture directory; unknown/unmapped/suspended → 200 `unassigned`; cookies are refused | bearer token; directory mapping held server-side (`CATERCUBE_ALLOW_FIXTURE_DIRECTORY`) |
| `/api/v1/bookings` | GET | Scoped bookings + vendors + rate config + terms version | any signed-in principal, output projected per role. Credential: sandbox cookie **or** `Authorization: Bearer` access token (Session 15) via the shared resolver — a supplied bearer is authoritative and the cookie is never consulted; unknown/unmapped/suspended → 403 `UNASSIGNED`; response carries `access.mechanism` (+ fixture directory label on the bearer path). Consumed by the mobile `AssignedBookings` screen (Session 16; **Session 21 adds one guided write affordance per booking** on the actions route below — guidance derives from this projection, the list itself is still rendered exactly as served) |
| `/api/v1/bookings` | POST `action: "preview_safety"` | Deterministic safety review of a draft (also considers allergies declared on earlier bookings); persists nothing | `client` only. Credential: sandbox cookie **or** bearer access token (Session 18) via the shared resolver |
| `/api/v1/bookings` | POST `action: "create"` | Create a `REQUESTED` booking (server-computed quote, idempotency key, safety acknowledgement, versioned terms) | `client` whose id equals the **resolved** principal (cookie or bearer, Session 18); body identity/price claims are dropped |
| `/api/v1/bookings/[id]/actions` | POST | Vendor ack/decision, operations assignment, field stage, closeout | per-action `authorizeAction` + invariants. Credential: sandbox cookie **or** bearer access token (Session 17) via the shared resolver — a supplied bearer is authoritative; refusals reuse the shared outcome table; audit actor is always the resolved principal. **Session 21:** the mobile app submits here with one guided affordance (closed command set, access token only, single-flight, refresh-after-every-outcome) |
| `/api/v1/bookings/[id]/payments` | GET | List sandbox payment intents for a booking (read-only; `{ simulation, simulationNotice, intents }`) | `booking:read` scope via the untouched projection (owning client/vendor, assigned field worker/supervisor). Credential: sandbox cookie **or** bearer access token (Session 19) via the shared resolver — a supplied bearer is authoritative; out-of-scope and missing bookings are indistinguishable 404s; no token can resolve to admin (the fixture directory maps no admin subject); denials carry no payment data |
| `/api/v1/bookings/[id]/payments` | POST | Sandbox payment commands (`initiate_deposit`, `initiate_refund`, `apply_event`) — never a live charge (the core refuses non-`isSandboxOnly` providers) | owner/admin per the untouched store command logic. Credential: sandbox cookie **or** bearer access token (Session 22) via the shared resolver — a supplied bearer is authoritative; simulation-only verified before migration; denials leave payment state byte-unchanged (incl. the Session-22 apply_event ordering fix); admin capabilities stay cookie-only (no bearer admin mapping exists) |
| `/api/v1/vendors/[id]/verify` | POST | Record vendor verification status + evidence note | `admin` only via the untouched store gate — moves the trust boundary that gates which caterers may receive bookings. Credential: sandbox cookie; a supplied bearer is **recognized but access-denied fail-closed** (Session 23) — a failed bearer never falls back to the cookie, and no directory mapping can produce a bearer admin yet (prerequisite recorded in D-012) |
| `/api/v1/sandbox/reset` | POST | Restore synthetic fixtures (in-process swap; destructive) | `admin` only via the verbatim route-owned gate. Credential: sandbox cookie; a supplied bearer is **recognized but access-denied fail-closed** (Session 24) — a failed bearer never falls back to the cookie, no directory mapping can produce a bearer admin yet (prerequisite in D-012), and every denial leaves the resettable state byte-unchanged |
| `/api/v1/escalations` | GET | Vendor-response escalation queue (blame-free copy, `isApprovedPolicy: false`) | `admin` only via the untouched store gate — aggregates across caterers. Credential: sandbox cookie; a supplied bearer is **recognized but access-denied fail-closed** (Session 20) — a failed bearer never falls back to the cookie, and no directory mapping can produce a bearer admin yet (prerequisite recorded in D-012) |

Known structural limits: state lives in process memory (`globalThis`) so it is lost on restart and is not
shared between instances; the rate limiter and idempotency index are per-process. Replacing the
`apps/admin/src/lib/store.ts` boundary with a relational repository is the planned next step once
`DATABASE_URL` is provisioned.

### Logical modules (independent of stack)
- Identity and access control: principals, roles, organization membership, device/session controls.
- Catalog: service categories, vendors, menus/items, allergens, customizations, capacity, availability.
- Events and bookings: event details, quote/price snapshots, lifecycle state and cancellation.
- Safety: structured dietary needs/allergy information, acknowledgement records, escalation and incident workflow.
- Operations: assignments, vehicles/equipment inventory, stage checklist, evidence metadata, supervisor signoff.
- Money: price/tax snapshot, payment intent/state, refunds, vendor settlement ledger; payment provider adapter.
- Communications: in-app support/threading, notification events, masked-call adapter, consent and audit metadata.
- Media: private object storage, scoped signed access, retention/deletion policies, evidence metadata.
- Trust: verification evidence, ratings, complaint cases, admin audit trail.
- Future category adapters: category-specific listing/package/availability detail over common booking interface.

### Data and workflow invariants
1. Server is source of truth; user-supplied client state cannot authorize pricing, booking transitions, payments, roles, or evidence access.
2. Booking state changes use explicit server-side transitions, actor/role validation, timestamps, idempotency, and append-only audit events for privileged/important changes.
3. Store an immutable price/terms snapshot for each confirmed booking; never silently rewrite a booked price when catalog pricing changes.
4. A vendor cannot accept without acknowledging the order's dietary/allergy instructions; serving cannot be signed off until the assigned team sees the safety brief or a documented exception is approved.
5. Payment state is confirmed server-to-server from provider webhooks with signature validation, idempotency, replay handling, reconciliation, and audit trail; no payment credentials are stored by CaterCube.
6. Private media is not exposed through guessable/public URLs. Authorize each retrieval and apply retention/deletion policy.
7. Avoid logging OTPs, payment data, full phone numbers, exact sensitive allergy detail unless strictly necessary, access tokens, or raw signed URLs.
8. Track physical operations honestly: do not fabricate live GPS or stage completion; report timestamps and source/provenance.

### API and integration boundaries
- Define versioned, typed API contracts and schema validation at every boundary.
- Provider ports: `PaymentProvider`, `MessagingProvider`, `MapsProvider`, `CallMaskingProvider`, `PrivateMediaStore`, `IdentityProvider` (names illustrative; adapt to selected stack).
- Webhooks: signature verification, idempotency, bounded payload size, replay defense, secret rotation, event deduplication, and dead-letter/reconciliation path.
- External marketplace integration is dormant; do not implement or call Swiggy without written authorization and confirmed API terms.

### Initial engineering conventions
- Strict typing, feature/domain-oriented modules, service/business logic separated from screen rendering, documented API contracts, migrations reviewed, tests with synthetic data.
- Secure config via environment variables and managed secret stores; `.env.example` contains names only; ensure real secrets are excluded from Git.
- Accessible component primitives, semantic design tokens, design references in `docs/skills/`, realistic fixtures clearly marked as demo.
- CI should run formatting/lint, type checks, unit/integration tests, migration checks, dependency/security scanning where available, and a production build. Coverage is evidence, not a substitute for threat-based testing.

## Decisions still pending
All technology selections and deployment topology are pending answers to `docs/PRODUCT_SPEC.md`, product validation, and threat modeling. A later session must write an Architecture Decision Record in `docs/DECISIONS.md` before initial app scaffolding; present trade-offs and reasoned recommendation rather than choosing tools by habit.