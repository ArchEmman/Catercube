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

### D-012 — Production authentication provider (OPEN — assessed, NOT selected) (2026-12-04)
- **Status:** **Open.** An assessment has been completed; **no provider is selected or activated**, no
  account/credential exists, and no Production auth was changed. `D-012` closes only under the criteria
  in the last bullet.
- **Blocks:** mobile API wiring, real user onboarding, and any Production release
  (`productionAuthReady` is hard-coded `false` and asserted by a test).
- **Context.** The console uses an `HttpOnly` HMAC-signed cookie with timing-safe verification and an
  8-hour TTL; a React Native app has no shared cookie jar, so it cannot reuse that mechanism. Identity is
  currently a **synthetic fixture list** — there is no user store, no revocation, no refresh, and no
  sign-in rate limiting. The **authorization boundary itself is already provider-agnostic and correct**
  (`authorizeAction` is deny-by-default, scoped by role and object; `Principal` is resolved server-side),
  so this decision is about **how the credential is proven**, not about rewriting authorization.
- **Assessment:** full detail, sources and source-conflicts in **`docs/AUTH_PROVIDER_ASSESSMENT.md`**.
  Summary:
  - **A. Firebase Auth (phone/SMS)** — mature abuse controls (reCAPTCHA, SMS region policy, per-IP caps),
    but India SMS is **$0.07/SMS (≈₹6)**, needs the Blaze plan, and sends from **Google's sender
    identity** with **no DLT registration** for you.
  - **B. Supabase Auth + bring-your-own Indian SMS provider** — 50k MAU free / 100k on the $25 Pro plan,
    **no per-message fee for phone sign-in**, and lets us attach **our own DLT-registered header** at
    ≈₹0.16–0.25/OTP. (Phone *as a second factor* is a separate $75/mo add-on, excluded from the spend
    cap — noted, not needed for this flow.)
  - **C. India CPaaS directly (MSG91/Gupshup/Kaleyra) + own token service** — cheapest per OTP, but we
    own OTP hashing, expiry, rotation, reuse detection and revocation. Highest-risk to build first.
  - **D. Clerk/Auth0** — US-retail SMS and per-MAU pricing (≈$1,025/mo at 100k MRU for Clerk); poor fit
    for an India-OTP-first, price-sensitive marketplace.
  - **India-specific constraint that dominates the choice:** TRAI **DLT** registration (Principal
    Entity ~₹5,900 + header + per-template approval, days-to-weeks) is required for credible domestic
    OTP SMS. A provider that lets us use **our own** header wins on both cost and sender branding.
- **Candidate validation completed 2026-12-04** against vendor documentation and published package
  source (full evidence table with page dates in `docs/AUTH_PROVIDER_ASSESSMENT.md` §3):
  - **Cost is not the deciding factor.** ≈₹0.20–0.30 per delivered OTP (MSG91 ₹0.16–0.25 + 18% GST).
    Supabase Free (50k MAU) **pauses after 1 week idle**; Pro $25/mo is the realistic pilot tier.
  - **Correction to the earlier draft:** MSG91/Gupshup are **not** native Supabase SMS providers
    (only Twilio, MessageBird, Vonage, TextLocal). MSG91 requires the **Send SMS Hook** we deploy and
    operate — Supabase's own docs name MSG91 as the India example, so the path is supported, but it is
    real extra work and a real extra failure mode.
  - **Correction on Firebase:** Firebase Auth **does** allow a data location at project creation
    (e.g. `asia-south1`), permanently. The earlier "no region choice" claim was wrong.
  - **Web regression risk found:** `@supabase/ssr@0.12.7` defaults to **`httpOnly: false` and
    `maxAge: 400 days`** (verified in the published tarball). Shipping defaults would be worse than
    today's cookie. The console must **keep its own `HttpOnly` session** and must never authorize from
    `getSession()` (use `getClaims()`/`getUser()`).
  - **Mobile is simpler than assumed:** phone OTP needs **no webview, redirect URI or PKCE**
    (`signInWithOtp` → `verifyOtp`). RFC 8252/PKCE applies only if a browser-based provider is added later.
  - **Refresh rotation comes free:** Supabase refresh tokens are **single-use** with **reuse detection**
    and a **10 s grace window**; session limits (time-box/inactivity/single) are **Pro+ only**.
  - **Revocation is not instant:** a JWT stays valid until expiry (default 1 h) → keep access tokens
    10–15 min and use the `session_id` claim for urgent revocation in our middleware.
  - **Residency:** Mumbai `ap-south-1` is selectable but **permanent**; region ≠ compliance. Logs are
    reported to sit in the EU, so a DPA review is required.
  - **DLT remains the hard dependency:** PE ₹5,900 incl. GST, header, and per-template approval where
    the message text must match **exactly** — including Supabase's OTP wording. Category **-T vs -S**
    is still unresolved.
- **Recommendation (provisional, owner must approve):** **Supabase Auth (Mumbai `ap-south-1`) + MSG91
  over the Send SMS Hook**, with our own DLT header/template. Runner-up **Firebase** only if integration
  speed outranks a 20–30× per-OTP cost and a Google-branded sender. Do **not** build option C first —
  home-grown rotation/reuse detection is where such systems leak.
- **Conditions that must hold or the choice reopens:** (1) a DLT template matching Supabase's OTP text is
  approved **and one test OTP is delivered**; (2) MSG91 and Supabase DPAs are acceptable for DPDP;
  (3) the web console keeps `HttpOnly` cookies from day one; (4) a fail-closed daily spend ceiling exists
  in the SMS hook; (5) roles/tenants come only from server-controlled stores.
- **Target design recorded:** web keeps `HttpOnly` cookies (+ server-side revocation) and **never**
  trusts `getSession()` server-side; native uses **phone OTP** (`signInWithOtp` → `verifyOtp`, **no
  webview / redirect / PKCE needed for OTP**), **no client secret in the binary** (RFC 8252 §8.5),
  **single-use refresh with reuse detection** (provided by Supabase, RFC 9700-shaped), single-flight
  refresh in the client, and **server-side revocation on logout**. **PKCE S256 + external user agent**
  become mandatory only if a **browser-based** provider (Google/Apple) is added later. Access 10–15 min, refresh 30 days rotating, absolute
  cap 90 days (owner-adjustable). Secure storage: `expo-secure-store` **rejects values over ~2,048 bytes**
  — use an **AES-256 key in SecureStore with ciphertext in AsyncStorage**, and remember **iOS Keychain
  survives app reinstall** (uninstall is not logout).
- **Owner direction (2026-12-04, Session 9):** the board rejection is **superseded**; resume the
  Supabase + MSG91/Gupshup path, proceeding **development/Preview only**. Provider selection is not to be
  reopened unless implementation uncovers a **verified** blocker.
- **Integration built behind configuration (Session 9).** No provider account, credential or real OTP —
  the code exists so the security properties are testable before anyone signs a contract:
  - `identity-provider.ts` — JWT verification (ES256/HS256, `alg` allowlist, `iss`/`aud`/`exp`/`nbf`),
    **server-side `Principal` mapping**, bounded **revocation store**, **OTP throttling + fail-closed
    daily spend ceiling**, strict Indian-number normalisation, mock sender, refusing MSG91 sender.
  - `request-principal.ts` — one `Principal` from either cookie **or** bearer token.
  - `/api/v1/auth/otp` — request/verify, deny-by-default, no code echo, no enumeration, 429 + `Retry-After`.
  - **`authorizeAction` is untouched**, and a test asserts provider-derived and sandbox principals yield
    identical authorization results.
  - **Deny by default is enforced, not documented:** no provider → 503 (no sandbox fallback); mock on a
    production-mode start → 503 unless explicitly marked synthetic.
- **Reconciled to the preferred path (Session 10).** Session 9's integration duplicated the provider and
  has been corrected:
  - **Removed:** custom OTP **generation** (`randomInt`), code **storage/compare** (`pendingCodes`), and a
    conflicting **5-minute TTL / 5-attempt** policy. Supabase issues, verifies and expires codes
    (60 s resend, **1 h expiry**); duplicate policy made our weaker rules the effective ones.
  - **Removed:** the **mock identity provider** as a selectable mode. `CATERCUBE_IDENTITY_PROVIDER=mock`
    is now refused — a test double reachable by environment variable is an authentication bypass waiting
    for a typo. Test doubles live only in tests.
  - **Kept (provider-neutral plumbing):** JWT verification, JWKS parsing, server-side `Principal`
    mapping, revocation store, input normalisation, the OTP **spend** guard, and the SMS sender port.
  - **Added:** a `ProviderOtpClient` seam. Send and verify **delegate** to the provider; we never see or
    store a code. The live Supabase body is deliberately **not written** and returns `null` even when
    both env values are present, so the endpoints answer **503** rather than pretending.
  - **Refresh rotation and reuse detection remain Supabase's** — we do not implement them.
- **Recorded gaps that block production regardless of provider:** the OTP **send** limit (our
  denial-of-wallet guard, not OTP logic) is **process-local memory** — resets on restart, not shared
  across instances; durable storage is required. `apps/mobile` has **no** `expo-secure-store` wiring or
  network layer yet. The live provider client is unimplemented pending owner prerequisites.
- **Still required before any real OTP — owner actions, not agent actions:** provider account, TRAI DLT
  header + template (text must match the OTP message **exactly**), and legal/terms + DPA review.
- **Mobile secure-session foundation built (Session 11), mocks only.** `apps/mobile/src/secure-session.ts`
  persists **provider-issued** sessions and manages restore / refresh / logout / account switch.
  - Storage is **`expo-secure-store` only** (`WHEN_UNLOCKED`, namespaced keychain service). No
    AsyncStorage, no plain preferences, no logging of tokens — enforced by source guards.
  - **The 2,048-byte keychain limit fails closed:** an oversized session is refused rather than
    truncated or moved to weaker storage. A ciphertext-overflow store is deliberately **not** wired;
    that would put ciphertext outside the keychain and needs its own review.
  - **Refresh rotation stays the provider's.** We call `refresh()` and persist whatever pair it returns;
    there is no second token system, and no reuse-detection heuristic of ours.
  - **Every failure clears credentials** — rejected, revoked, offline, empty response, unstorable
    rotated session, corrupt entry. A session that cannot be refreshed must not linger.
  - **Logout revokes then clears**, in that order, so a live refresh token is not orphaned on the
    provider. A failed revoke still clears locally and is reported for retry.
  - **Fail closed on missing config:** `resolveProviderConfig()` returns `null` for absent values or a
    non-https URL, and **no code path reaches the demo identities**. A guard test asserts it.
  - **Mobile env names:** `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (public by
    design). Setup instructions: **`docs/PROVIDER_SETUP_SHEET.md`** (names only, never values).
- **Real Supabase Auth adapter for mobile built (Session 12), flag off.**
  `apps/mobile/src/supabase-session-provider.ts` + `supabase-client-factory.ts`.
  - **Thin translation only.** `signInWithOtp` / `verifyOtp` / `refreshSession` / `signOut` / `getUser`
    are called on the SDK; **no code is generated, stored, hashed or compared, and no token is minted or
    rotated by us.** Source guards fail if `randomInt`/`createHash`, `pendingCodes`, `jwt.sign` or a custom
    rotation path appears.
  - **`persistSession: false`, `autoRefreshToken: false`, `detectSessionInUrl: false`.** The SDK's default
    React Native storage is unencrypted; letting it persist would place a refresh token outside the
    keychain. `SecureSessionManager` is the single credential owner, so the SDK is stateless storage-wise.
    Consequence: after a cold start the SDK holds nothing, so the stored pair **must** be handed back via
    `setSession` before a refresh or a revoke. `seedStoredSession()` does this, and the adapter now calls it
    before both. Missing this was a real defect caught in Session 12: refreshes would fail on every cold
    start and be misreported as revoked credentials. To allow it, the `SessionProvider` port takes the
    stored pair instead of a bare token.
  - **Fail-closed activation** requires **all three**: `EXPO_PUBLIC_SUPABASE_AUTH_ENABLED === 'true'` (exact
    string), a valid https URL + publishable key, and a client factory. Otherwise the factory returns
    `null`, no client is built, and the app shows sign-in. **The flag is `false` in this repo.**
  - **Provider text never reaches the UI** — errors are mapped to a closed set of reasons; the provider's
    message contains the phone number and stays internal.
  - **Partial sessions are refused** (both tokens + subject required), so a malformed response cannot
    become a credential that can never be refreshed.
- **Sign-in wired into the app with the two surfaces kept apart (Session 13).**
  - **Mode precedence:** a configured provider outranks the sandbox flag, so a real deployment cannot
    be demoted to shared fixtures by a leftover preview flag. Demo identities require the sandbox gate
    and are refused unconditionally for a `production` deployment. Neither available → an explicit
    "not configured" dead end that offers no account.
  - **A verified provider session does not grant a role.** The app shows `SignedInPendingRole` rather
    than the chooser or the event UI, because `Principal` is resolved server-side from a directory the
    mobile app is not yet connected to. Deriving a role from the token would violate the standing rule
    that roles never come from the client.
  - **The surfaces are separate branches, not a fallback chain.** A provider failure returns to the
    sign-in form, never to the demo chooser. Guarded by tests that fail if the branches are merged.
  - **Storage failure is not sign-in.** A session the keychain refuses leaves the user on the phone
    step with an explanation; it is never treated as authenticated and never downgraded to weaker
    storage.
- **The app can now obtain a server-resolved `Principal`, under a fixture-only directory (Session 14).**
  - **Roles and tenants come from one place: the server-side directory.** `GET /api/v1/auth/me`
    verifies the bearer access token with the existing verifier and looks the subject up in a mapping
    held entirely server-side. A token carrying `role: 'admin'` or tenant metadata gets the directory's
    answer, not the token's (tested at unit level and over live HTTP). Phone numbers and token
    metadata are never consulted for authorization.
  - **The mapping is explicitly non-production and fail-closed.** The fixture directory is served only
    behind `CATERCUBE_ALLOW_FIXTURE_DIRECTORY=true`; declared-production deployments
    (`VERCEL_ENV`/`EXPO_PUBLIC_DEPLOYMENT=production`) refuse it even with the flag, and every `/me`
    response labels its directory so the client can say "non-production mapping" honestly. Without
    the gate the endpoint answers 503 and every mapped account stays unassigned. There is no
    production directory yet — creating one is D-012 work.
  - **Unknown, unmapped and suspended are the same answer: unassigned, no privileged data.** The
    endpoint returns 200 with `principal: null` and `reason: 'unknown_or_suspended'` (deliberately not
    403, and not distinguishable between the three), and the app keeps the pending-role screen.
    Suspension is a `disabled` mapping record — verified users get no principal, and disabling takes
    effect on the next request with an unchanged token.
  - **The phone sends only the access token.** The refresh token never leaves `SecureStore`: the
    request path cannot read it (the header builder reads `session.accessToken` only), requests carry
    no body, no token is ever placed in a URL, and source guards fail if `.refreshToken` is referenced
    or `console.*` appears in the client. The web cookie flow and `authorizeAction()` are untouched;
    the bearer route refuses cookies outright (live-verified).
  - **An unexpected response is never an assignment.** The mobile client maps every response onto a
    closed outcome set; a malformed or foreign-shaped 200 body is `unavailable` (retryable), not
    `assigned`. A 401 carrying a principal body is still `unauthorized`.
  - **Pre-existing defect fixed:** `describeProvider(env)` consulted only an injected config that no
    call site passes, so the provider was reported unconfigured even with a fully valid environment —
    bearer authentication could never be enabled anywhere. Fixed by deriving the config from `env`
    (injected config still wins); pinned by a regression test that fails on the old behaviour.
- **The smallest read-only booking route accepts bearer credentials, through the shared resolver
  (Session 15).**
  - **One resolver, two mechanisms, same `Principal`.** `GET /api/v1/bookings` resolves through
    `resolveRequestPrincipal()` (rewritten around a pure, unit-tested decision core); a valid bearer
    access token and a valid sandbox cookie yield the same `Principal`, and the scoped projections —
    the only authorization the list needs — are unchanged by mechanism.
  - **A supplied bearer is authoritative: the cookie is never consulted, whatever the outcome.**
    Invalid/expired/revoked token → 401 with the cookie untouched; deployment that cannot verify →
    503 with the cookie untouched; wrong scheme or empty token → 401 `BEARER_REQUIRED`, cookie
    untouched. The old resolver shape (`Principal | null`) would have *forced* a cookie fallthrough
    on every failure; the outcome union makes the forbidden state unreachable. Encoded by tests that
    inject a valid cookie and prove the refusal, and by mutation checks.
  - **Unassigned callers get no booking data at all** — 403 `UNASSIGNED`, not a 200-empty list: "you
    have no bookings" and "you are not enrolled" must stay distinguishable, and no scoped payload is
    built. Roles/tenants still come only from the server-side directory; token claims are ignored
    (re-verified live: `role: admin` in the token still resolves to `client` and client-scoped data).
  - **Cross-tenant safety rides on the existing projections** — vendor B is authenticated and sees an
    empty list because the fixtures contain no coastal bookings; vendor A's non-empty list is the
    positive control. `authorizeAction()` remains the only write-path authority and is untouched.
  - **Writes are deliberately not migrated.** `POST /api/v1/bookings` still accepts cookies only —
    verified live: a valid bearer with no cookie gets the pre-existing 401. Migration proceeds one
    route at a time with the same guards.
  - **Latent defect fixed:** `/api/v1/auth/me` used a per-request `SessionRevocationStore`, so a
    revocation could never be observed across requests. All bearer routes now share one
    process-local store; a durable store remains D-012 production work.
- **The phone renders what the server resolved — and nothing else (Session 16).**
  - **The bookings request is gated on the server's assignment.** `/me` must answer `assigned`
    before `GET /api/v1/bookings` is called at all; an unassigned caller never triggers the request,
    and its screen has no data to show by construction.
  - **The client renders the server's list exactly.** No synthesis, no widening, no client-side
    filtering: server order is preserved, a malformed item is dropped (never defaulted into
    existence), and a body without a bookings array is `unavailable` — never disguised as an honest
    empty list. The cross-tenant absence vendor B sees is the server's scoped projection, not a
    client filter.
  - **Fixture data is labelled synthetic where the server says so.** The `access.directory.fixture`
    label the route sends travels with the response and surfaces as a visible "Synthetic data — not
    real events" notice on the populated and empty states.
  - **Only the access token is sent; the surface is read-only by construction.** The refresh token
    is unreachable from the request path (whole-request test), the request has no body, and the
    screen has no write controls — writes remain cookie-only web features with `authorizeAction()`.
  - **Accessibility is asserted on rendered DOM, not claimed.** Heading role, per-booking
    `aria-label`s, sign-out/retry button labels, polite live region, no booking rows in the
    unassigned state, synthetic label present — all checked in `.rendercheck/render-bookings.mjs`;
    the new card/pill contrast pairs are pinned. Native behaviour remains untested (no emulator).
- **A booking write accepts bearer credentials, with the action logic untouched (Session 17).**
  - **The same seam, now for writes.** `POST /api/v1/bookings/[id]/actions` resolves through the
    shared `resolveRequestPrincipal()` seam. A supplied bearer is authoritative — invalid, expired
    or revoked tokens are denied and the cookie is never read; verified-but-unassigned subjects get
    403 `UNASSIGNED` before the body is parsed. With no header, the sandbox-cookie flow is
    byte-identical (same 401 body, same `{ booking }` response).
  - **Authorization was not moved or weakened.** The route core performs no authorization of its
    own: `authorizeAction()`, the allowlisted transitions, the invariants, the audit event and the
    post-write projection all remain in `executeBookingCommand()`. The parser moved **verbatim**
    into a lib for testability — the schema rules are unchanged, and any client-supplied `role`,
    `actorId`, `principalId` or `vendorId` field is dropped.
  - **Audit integrity is the new thing tested:** the audit actor is always the server-resolved
    principal (proved for vendor and field actions across both mechanisms), and a mutation test
    shows a resolver that returns an elevated principal would forge the audit actor — which the
    audit assertions catch.
  - **Idempotency semantics preserved:** a duplicate `VENDOR_ACCEPTED` transition is rejected by the
    state machine with no duplicate audit event. Re-acknowledgement remains permitted (pre-existing
    behavior, now pinned by a test and recorded as a known gap — deduplicating it is a semantics
    change needing a decision, not a slide-in).
- **Auth-contract audit outcome: no policy change, zero confirmed defects (Session 25).**
  - **What it was:** a mock-only, end-to-end audit of the mobile sign-in/session flow and every API
    route, classified as a security/readiness audit. Playbooks became explicit acceptance checks
    before any work. Evidence: a new machine-readable route-inventory test (the fs-enumerated route
    set must equal the classified inventory, so credential mode cannot drift silently) plus a live
    local HTTP matrix over fixtures only — never against deployed state.
  - **Result:** every standing authorization property held (bearer authority with no cookie
    fall-through for every bearer class; unassigned/suspended pre-parse denials; cross-tenant
    scoping with indistinguishable 404s; all three admin routes still grant no bearer access;
    session/OTP unchanged; production declarations refuse every fixture/mock path — proven live
    with a locally production-declared server). **Zero confirmed defects; no code change beyond the
    audit test.**
  - **Recorded observations:** dead unused credential imports in the bookings route (hygiene, no
    call sites, no security impact — cleanup deferred); one rejected finding (a subdirectory-scoped
    `git ls-files` misread; disproven); three audit-harness defects honestly recorded.
  - **Consequence:** `D-012` stays OPEN with the same owner-side prerequisites (provider account,
    DLT + SMS, the production-gated staff/admin directory with owner-approved role assignment,
    secret flow, deployment-fence decision).
- **Sandbox reset stays fail-closed for bearer callers (Session 24).**
  - **Classification and STOP-gate:** a destructive privileged operation. Sandbox-only was verified
    before any change: the reset is an in-process fixture swap; the store reaches no network, no
    filesystem and no environment; no shared or Production backing store exists (the per-process
    fixture store is the system's only state, a recorded limitation). The reset was exercised only
    against isolated local fixtures — never against deployed Preview or Production state.
  - **Authorization note (recorded, not changed):** this route's admin gate always lived in the
    route file (the store helper is deliberately unguarded); the gate moved verbatim into the pure
    core and still runs before the destructive effect. Authorization semantics are byte-preserved.
  - **Fail-closed recognition without access (the S20/S23 pattern, third application):** bearers
    resolve through the shared seam — a failed bearer can never fall back to an admin cookie — and
    every authenticated bearer caller is denied by the verbatim gate (403, exact text). Every denial
    leaves the full resettable state byte-unchanged, proven against deliberately drifted state (a
    seeded sandbox deposit) so "unchanged" can only mean the reset did not run.
  - **Prerequisite (same as escalations and vendor verify, still open):** a server-side,
    production-gated directory mapping staff/admin subjects with owner-approved role assignment
    (D-012).
- **Vendor verification stays fail-closed for bearer callers (Session 23).**
  - **Classification and bar:** a privileged vendor-verification write — the status gates which
    caterers may receive bookings (client discovery filters on `VERIFIED_PILOT_PARTNER`), so the
    write moves the trust boundary itself. The store's admin gate is defence in depth and stays
    untouched; the route adds bearer *recognition* through the shared seam (a failed bearer can
    never fall back to an admin cookie) while every authenticated bearer caller is denied by the
    untouched gate (403, exact text). Vendor verification state is byte-compared unchanged on every
    denial path.
  - **Audit semantics preserved:** the store records no audit event for vendor verification — the
    evidence note IS the evidence record. Nothing was added, and the invariant that a verified
    badge requires recorded evidence (422 on an empty note) is unchanged.
  - **Byte-preservation over polish:** the route historically sends no `Cache-Control` header; the
    wrapper preserves that exactly rather than silently "improving" it — response bytes are the
    contract.
  - **Prerequisite (same as escalations, still open):** a server-side, production-gated directory
    mapping staff/admin subjects with owner-approved role assignment (D-012).
- **The payment POST accepts bearer credentials after a verified simulation-only audit (Session 22).**
  - **The STOP-gate ran first and passed:** the only provider implementation is the in-process
    synthetic double, the core refuses any provider not branded `isSandboxOnly: true`, no network
    primitive is reachable from the route→store→core chain, and every outcome carries the
    simulation notice. No gateway call, live-charge path, provider configuration, mobile payment UI,
    or Production flag was added.
  - **A pre-existing denial-ordering defect was found during the audit and fixed minimally:** the
    store's `apply_event` branch applied events before the booking-read projection, so a
    cross-principal 403 arrived after a real intent mutation (confirmed by experiment). The
    projection now precedes the mutation — authorized callers see identical results; denials leave
    payment state byte-unchanged. No transition, pricing, refund, or idempotency rule changed.
  - **Recorded honestly, unchanged:** `apply_event`'s effective authorization is the booking-read
    projection (owning client/vendor, assigned field roles, admin can apply strictly-bound sandbox
    events; duplicates and terminal states are protected by the core). Whether event application
    should additionally require a payment-action role is an open owner decision — flagged in the
    threat model, deliberately not changed in this slice.
  - **Admin stays cookie-only by construction:** the fixture directory maps no admin subject, so no
    bearer can reach the admin payment capabilities (refund, event application as admin) — pinned by
    test, consistent with Sessions 19–21.
- **Escalations stays fail-closed for bearer callers (Session 20).**
  - **Investigation first:** the route is admin-only cross-tenant operational aggregation (GET-only,
    no mutation, no audit records) gated twice — cookie 401 then the store's `role !== 'admin'` →
    403. The fixture directory deliberately maps **no admin subject**, and the legitimate staff
    mappings that do exist (supervisor, field worker) are not admin: elevating them would widen
    authorization. Per the slice's own rule, no fixture admin was added and no token role claim is
    trusted.
  - **Fail-closed recognition without access:** the route resolves through the shared seam, so a
    supplied bearer is authoritative — invalid/expired/revoked → 401 with the cookie never read,
    unmapped/suspended → 403 `UNASSIGNED`, and authenticated bearer callers are denied by the
    untouched store admin gate (403, exact text). The route never inspects the credential mechanism;
    if a production directory someday legitimately maps staff/admin subjects, the same code path
    admits them with no route change.
  - **Prerequisite for safe bearer access (open, recorded):** a server-side, production-gated
    directory mapping staff/admin subjects to the admin principal with owner-approved role
    assignment (D-012), plus an explicit owner decision on which staff roles may read the
    cross-tenant queue. Until then, deny-closed is the correct posture.
- **The payments READ route accepts bearer credentials (Session 19); the payment POST stays cookie-only.**
  - **Classification and bar:** authenticated access to sensitive payment data — denials must expose
    no payment state. The read core (`lib/payments-read.ts`) maps refusals through the shared table
    and delegates the read to the untouched `listPaymentIntentsForPrincipal()`; object scope
    (`booking:read` via `projectBookingForPrincipal()`), the 404 masking that hides existence from
    unassociated callers, and the `{ simulation, simulationNotice, intents }` payload are all
    byte-unchanged.
  - **Why the POST is deliberately last:** GET is read-only and its refusals are provably inert
    (payment state byte-compared in tests and live); the POST executes sandbox charges, so it stays
    cookie-only until a dedicated slice with explicit attention to the charge boundary. No amount,
    pricing or payment semantics changed in this slice.
  - **Least privilege pinned:** the fixture directory maps **no admin subject** — a token can never
    elevate to admin (test-enforced), so bearer admin access to arbitrary payments is impossible by
    construction in this slice. Assigned field workers keep their existing `booking:read` visibility
    of intents (unchanged semantics, recorded as a fact rather than silently altered).
- **Booking creation and safety preview accept bearer credentials (Session 18).**
  - **The last booking route a phone needs is migrated.** `POST /api/v1/bookings` (`create` +
    `preview_safety`) resolves through the shared seam: a supplied bearer is authoritative, the
    cookie is never consulted on failure, and unmapped/suspended callers are refused (403
    `UNASSIGNED`) before the body is parsed. With no header, the sandbox-cookie flow is
    byte-identical — including the POST path's distinct 401 text and the `fieldErrors` response
    contract, which the new core initially got wrong (it spread field errors at the top level) and
    which a test caught before shipping.
  - **Identity and scope stay server-side.** `clientId` is always the resolved principal's id — a
    `clientId`, `role`, `actorId` or `tenantId` in the body is dropped by the verbatim parser and
    never read. Pricing stays server-computed; client-supplied price fields are dropped.
  - **Booking rules are untouched:** terms acceptance, the ≥48-hour floor, vendor verification,
    safety acknowledgement, request-key idempotency (replay → 200 `created: false`, no duplicate),
    the submission throttle, and audit behavior all remain in the store layer. `preview_safety`
    still persists nothing (byte-identical store snapshot before/after).
  - **Deliberately not migrated:** the payment, escalation, vendor-verification and sandbox-reset
    routes remain cookie-only, and no mobile create UI exists — the slice is API-boundary only.
- **Consequence until closed:** `apps/mobile` still runs on local synthetic fixtures in development and
  has never contacted a real project (flag off, mocks only, no credential). It can now reach
  `/api/v1/auth/me` and — through the same gated fixture directory — read its scoped bookings from
  `GET /api/v1/bookings` with its access token; **write and payment routes remain cookie-only**, so a
  phone cannot yet act on bookings. Sandbox auth stays env-gated and fails closed on deployed environments.
  `productionAuthReady` remains **`false`** — a tested integration with mocks is **not** a production
  auth flow, and 3 tests fail if it is flipped (verified).
- **`D-012` closes only when ALL hold:** (1) the chosen approach is implemented and its tests pass
  (expiry, rotation, reuse revocation, disabled account, role change, cross-tenant denial, secure
  storage); (2) **sandbox auth is disabled/removed** for Production verifiably — not merely env-gated;
  (3) failure paths are covered; (4) the **owner confirms the transition** in writing. A plan is not
  evidence — `productionAuthReady` stays `false` until then.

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


### D-016 — Git auto-deploy is NOT reliably disabled; Vercel must be treated as able to publish (2026-12-04)

**Status:** Accepted, with a **corrected and important caveat**. Supersedes the earlier wording of this
decision, which wrongly claimed pushes could not deploy.

**What actually happened (verified, not inferred).** After `create_project` succeeded, `get_project`
reported `gitProviderOptions: {"createDeployments": "disabled"}` and `list_deployments` returned zero
deployments — twice. On the strength of that, a docs-only commit was pushed. **That push immediately
triggered a deployment from `arena/93c462e8-catercube` marked `target: "production"`**, which was first
observed in `INITIALIZING` state. It was cancelled and deleted within seconds, never reached READY, and
`aliasAssigned` was `false`; `catercube.vercel.app` still serves nothing (`HTTP 000`) and the project now
reports `hasDeployments: false`.

**Conclusion: do not trust `createDeployments: "disabled"` as a guarantee.** The field was present and
still did not prevent a Git-initiated deployment. The `target: "production"` label is Vercel's internal
default for a project's first/only deployment and does **not** imply the branch is the Production
Branch; `link.productionBranch` remained `main` throughout, and the git ref recorded on the deployment
was `arena/93c462e8-catercube`. But the lesson stands: **any push to the linked repo may produce a
deployment**, and the agent cannot fully prevent that through the connector.

**Rules that follow.**
1. **Do not push to this repository without expecting a possible Vercel deployment.** If the owner
   requires zero deployments, the only reliable controls are owner-side: change
   Settings → Git → "Ignored Build Step" to skip builds, disconnect/unlink the Git integration, or pause
   the project. The connector exposes no API for those settings.
2. If an unintended deployment appears, **cancel it immediately**, verify `ready_state: CANCELED` and
   `aliasAssigned: false`, then delete it and re-check `list_deployments` is empty.
3. Batch documentation commits instead of pushing frequently while the Git integration is live.
4. Never push a commit whose branch could be interpreted as a production release before D-012 is
   resolved.

**Other settings remain valid:** Root Directory = repo root (D-014), `productionBranch` = `main`,
install/build/output pinned, `CATERCUBE_ALLOW_SANDBOX_AUTH` preview-scoped only, and
`CATERCUBE_SESSION_SECRET` owner-entered/sensitive (D-015).

### Do NOT unlink the Git integration (verified constraint)
The sandbox **cannot reach `api.vercel.com` (`HTTP 000`)**, so neither the Vercel CLI nor a
file-upload (`files`) deployment is possible from here. `create_deployment` only works with a
`git_source`, which requires the Git link to exist. Unlinking Git would therefore **permanently strand
the Preview with no remaining deployment route**, while also not being something the connector can
re-link. Unlinking trades a controllable risk for a dead end.

**Recommended fence, in order of preference:**
1. Nothing at all — because a Preview can be deployed from the **already-pushed** commit without any
   further push. No push, no auto-deploy risk.
2. Owner-side Settings → Git → **Ignored Build Step** (`exit 0`) — skips every build. This also disables
   Vercel previews permanently, so only choose it if Vercel is being abandoned in favour of the Arena
   live preview.
3. Pause the project (`pause_project`) — stops serving, but may not stop builds.

> **Caveat on the Ignored Build Step fence.** `create_deployment` passes the same Git source through
> the same pipeline, so an unconditional `exit 0` will very likely make *explicit* API deploys report
> "skipped" too — which means **no preview at all**. Only set it if Vercel previews are not wanted;
> otherwise prefer option 1 (deploy from the existing commit, no push needed). The agent cannot
> distinguish the two behaviours without testing, and testing would itself risk a deployment.

### Owner directive for this phase (2026-12-04)
- The D-016 correction commits stay **local and unpushed**. Do not push them until the owner says so.
- **Do not** change GitHub's default branch.
- **Do not** add an "Ignored Build Step" or any fence that disables all builds.
- Before producing a Preview, confirm (a) `main` remains the Production Branch and (b) the CaterCube
  branch can only deploy as a protected Preview. Both were verified: `main` is the production branch
  and contains only `README.md` (no app), and the project carries
  `ssoProtection: all_except_custom_domains`. The residual gaps are documented in
  `docs/TESTING_AND_RELEASE.md` — chiefly that SSO gating is configured but unproven until a
  deployment exists, and that no per-deployment password gate is available.

**Revisit when** the owner decides whether Vercel previews are wanted at all, or when a real staging
ring with approved auth (D-012) makes automatic deploys acceptable.


### D-017 — Vercel cannot produce a branch Preview because `main` and the working branch have unrelated histories (2026-12-04)

**Status:** Open / blocked on owner action. **Do not retry `create_deployment` on this project.**

**Evidence.** Two attempts to deploy `arena/93c462e8-catercube` (once via git push, once via an
explicit ref-pinned call at `15dcc86`) were both labelled `target: "production"` with
`oidcTokenClaims.environment: "production"`. Both were cancelled and deleted within seconds; neither
reached READY, neither got an alias, all hosts return `HTTP 000`, and `list_deployments` is empty.
Both reported `isFirstBranchDeployment: true`.

**Root cause.** `git merge-base origin/main origin/arena/93c462e8-catercube` returns nothing: `main` is
`7fcb98d "Initial commit"` (README only) and shares **no** commit with the application branch. The
branch is not a descendant of the Production Branch.

**Hypothesis.** With no production deployment yet and a branch unrelated to `productionBranch`, Vercel
treats the build as the project's first/production-target deployment regardless of the ref or `target`
supplied. The connector cannot send `target: "preview"` (the API rejects that literal), so the intended
"deploy the branch as a Preview" path is unavailable through the available tooling.

**Why the risk is now higher than when this was first observed.** A mislabelled production build would
previously have failed authentication for lack of a session secret (D-015). The owner has now set
`CATERCUBE_SESSION_SECRET`, so such a build would run **with working sandbox auth**.

**Consequences / owner decision required.** Options, in preference order:
1. Owner creates the deployment from the Vercel dashboard, selecting **Preview** explicitly (the
   dashboard supports a target the connector cannot set). Safest, uses `15dcc86` as-is.
2. Reconcile branch topology so the app branch descends from `main` (cherry-pick onto a branch from
   `main`, or fast-forward `main` when approved). Fixes the cause, changes topology, needs approval and
   must not be done while pushes can auto-deploy.
3. Define a `staging` custom environment and deploy with `target: "staging"` — non-production by
   construction, but not a Vercel "Preview".

**Rejected.** Forcing `target: "preview"`; a second project whose production branch is the feature
branch (corrupts the meaning of production); unlink/re-link (impossible to revert and removes the only
deploy route — D-016).

**Resolution (2026-12-04): option 2 taken — history reconciled by the owner's instruction.**
`origin/main` was merged into `arena/93c462e8-catercube` with `--allow-unrelated-histories`. The merge
had **no conflicts**: the only file on `main` (`README.md`, content `# Catercube`) is byte-identical to
ours, so nothing had to be adjudicated and **no application file was modified or dropped**. Verified:
9 files changed, all documentation (`README.md` identical to `main`; the rest are the Session-4 docs).
`git merge-base origin/main HEAD` → `7fcb98d`, and `main` is now a proper ancestor of the branch, so the
condition that caused Vercel to treat the branch as production no longer holds.

`main` was **not** modified, neither locally nor on the remote; the GitHub default branch is unchanged.
The merge commit is `f9bcb28` (parents `ab2719d` + `7fcb98d`).

**Still to prove:** that Vercel now classifies a build from this branch as a Preview. The push that
followed the merge created `dpl_ALAVqNQrDCvrDVWFY7GDUybr9a1Y`, which was **`BLOCKED` — never built**,
because the project was paused (`paused: true`, set outside this session). No alias was assigned and
every host returns `HTTP 000`. A blocked build therefore proves nothing about the classification, so
D-017 remains **unresolved pending a build that is actually allowed to run**. The owner also set
`autoAssignCustomDomains: false`, which usefully prevents a build from claiming the project alias on its
own.

**Revisit when** the owner chooses an option above.


### D-018 — Mobile identity chooser is grouped and ordered for scanning; the session teardown is single-path (2026-12-04)

**Status:** Accepted, implemented, tested.

**Context.** The owner reported that the mobile sandbox identity/role-switch screen still needed UI
improvement, and asked for a compact, scannable chooser that preserves the working switch-role and
sign-out behaviour without redesigning authentication.

**Decision.**
1. **Group by role, Host first.** Principals are grouped under plain headings in the order
   Event host → Partner caterer → Field crew → Field supervisor. Ordering is *presentational only*: an
   evaluator normally starts as the Host, so it must be reachable without scrolling on a 360px phone.
   It grants no permission; authorization stays in `@catercube/core` and the server API.
2. **Three-line rows, no cards.** Short name / one secondary line / test id, hairline-separated inside
   one bordered container. Six separate cards were taller and harder to scan.
3. **Never invent identity copy.** Vendor rows resolve their organisation from the real `DEMO_VENDORS`
   fixture (with the redundant "(Synthetic Fixture)" suffix stripped for display only). Everyone else
   shows the descriptor already present in the fixture name, or the role, or nothing — never fabricated
   text. `identitySubtitle()` returns `null` rather than repeating the group heading.
4. **Sandbox warning is not abbreviated away.** A bordered notice keeps both facts visible: sandbox/no
   live sign-in, and "these are fixed test principals, not real accounts… no OTP or password".
5. **One teardown path.** `signOut()` clears principal, active tab, banner, error and the client quote
   counter together. The previous `setPrincipal(null)` left a stale banner from the departing identity
   visible on the sign-in screen.
6. **Admin stays out of mobile.** The chooser filters `role !== 'admin'`; the web console is the only
   admin surface.

**Consequences.** The chooser is shorter and scannable, and the UI can no longer display one identity's
error banner over another identity's sign-in screen. Display logic lives in `apps/mobile/src/identities.ts`
so it is unit-testable without a renderer. Guards now fail the suite if an absolutely-positioned
app-owned overlay or ungoverned animation is introduced.

**Deliberately not done.** No auth redesign, no OTP/provider work, no change to `D-012` or `D-015`, no
new UI library, no new brand tokens.

**Revisit when** real device testing is possible (safe areas, keyboard, TalkBack/VoiceOver), or when
`D-012` is resolved and the chooser is replaced by a genuine sign-in screen.

### D-019 — Payments stay behind a sandbox-only provider port; no provider is chosen (2026-12-04)
- **Status:** Engineering decision made this session. Commercial/provider decisions **remain open**
  (`D-005`, `D-006`, `D-007`). Not owner-approved; revisit before any live money moves.
- **Context:** The payment slice needed to bind payment state to the correct order/amount/currency,
  survive duplicate and out-of-order events, and prove refund and unauthorized-access paths — without
  selecting an India provider, encoding unapproved rates, or touching live money.
- **Decision:**
  1. **Port + synthetic double, not an SDK.** `packages/core/src/payments.ts` defines a
     `SandboxPaymentProvider` port whose only implementation is
     `createSyntheticSandboxProvider()`, flagged `isSandboxOnly: true`. Any provider whose
     `isSandboxOnly` is not `true` is refused at the engine boundary. No vendor SDK, no API key, no
     network call, no credential of any kind exists in this build.
  2. **Server value wins or the call fails.** The payable amount is always read from
     `booking.quoteSnapshot.depositDuePaise`; a caller-supplied amount/currency is used **only to
     detect tampering**. A mismatch is rejected loudly (`Amount mismatch` / `Currency mismatch`)
     rather than silently charging the server figure.
  3. **Binding is checked before anything is mutated.** An event is applied only if its
     `bookingId`, `paymentIntentId`, `amountPaise` and `currency` all match the server-recorded intent.
     Order of checks: binding → duplicate (by provider event id) → stale (older `occurredAtIso`) →
     terminal state.
  4. **Idempotency at both levels.** Intent creation is keyed `payment:{bookingId}:{purpose}`, so a
     retried create returns the original intent. Event application records applied event ids, so a
     redelivered webhook returns `duplicate_ignored` and the money is not counted twice.
  5. **Two new statuses, no renames.** `DEPOSIT_FAILED_SANDBOX` and `REFUNDED_SANDBOX` were added to
     `PaymentStatus`. The four existing values are unchanged, so no existing consumer breaks.
  6. **A refused refund never reads as a refund.** A failed refund returns the booking to
     `DEPOSIT_RECORDED_SANDBOX`; only a successful `refund.processed` reaches `REFUNDED_SANDBOX`.
     A booking whose deposit is already recorded cannot be charged a second deposit.
  7. **Simulation is impossible to mistake for money.** Every result extends `SimulationBrand`
     (`isSimulation: true` + `PAYMENT_SIMULATION_NOTICE`), the HTTP route echoes both, and the audit
     trail records actor `payment_provider_sandbox` with the note "No money moved."
- **Why not pick a provider now:** Choosing one encodes its fee, settlement, escrow and payout model
  into the product before the owner has agreed the commercial terms, and before the
  seller-vs-facilitator tax question is answered. `docs/PAYMENT_PROVIDER_RESEARCH.md` records the
  researched options and the conflicts between sources instead.
- **Consequences:** The engine is provider-agnostic; swapping in a real provider later means
  implementing the port, not rewriting booking logic. `R-002` still blocks live capture, and the only
  exposed HTTP surface is `POST/GET /api/v1/bookings/[id]/payments`, authenticated and scoped.
- **Revisit when** `D-007` (provider) and `D-006` (fees/deposit/tax/refund) are approved, or when the
  owner's adviser resolves the seller-vs-facilitator question.

### D-020 — Owner/board product direction: nationwide India, one CaterCube checkout, 48-hour floor (2026-12-04)
- **Status:** **Owner/board-confirmed product intent.** Each clause below is separated into what was
  *decided* and what remains a **legal, tax or operational fact still to be validated**. This entry
  records direction; it does not approve any live provider, rate, or release.
- **Context:** The owner/board confirmed the commercial and market direction for CaterCube. Several
  earlier entries treated these as open (`D-001` launch geography, `R-002` pricing, `D-007` provider),
  so they are recorded here rather than silently re-scoped.

**A. Confirmed product intent**
1. **Nationwide India launch intent, English first, public access.** India is the launch market and the
   intent is nationwide reach (not a single pilot city). English is the first interface language, and
   the product is intended to be publicly accessible. *Supersedes the "launch city/cities open"
   framing in `D-001` as intent — it does not by itself confirm readiness in any specific location.*
2. **Swiggy is broad UX inspiration only.** Convenience and breadth of experience may inform design.
   **No integration, no API use, no copying of interface/asset/brand, no imitation of identity.**
   This restates and keeps `D-002` in force.
3. **Intended contract shape: caterer↔customer, collected by CaterCube.** The intended structure is
   that **the caterer contracts with the customer**, while **CaterCube collects a single checkout**
   and **settles to the caterer afterwards**. *This is intent, not a settled legal position.*
4. **At least 48 hours' advance booking.** A platform-wide minimum notice before an event.
5. **Refund if CaterCube fails to deliver a confirmed booking.** CaterCube stands behind a *confirmed*
   booking: if CaterCube fails to deliver it, the customer is refunded.
6. **Customer-facing, auditable charge breakdown.** The customer must see an itemised, traceable
   breakdown of what they are charged.

**B. Still requires professional validation — do NOT treat as settled**
- **Contract structure (A3) needs CA/legal review.** Who is the legal seller, who is the merchant of
  record for the payment, and therefore who carries **GST on supply, TCS/TDS (e-commerce operator
  status), invoicing, and refund liability**. `docs/PAYMENT_PROVIDER_RESEARCH.md` shows these are
  materially different under the two structures, and that sources disagree on the rates themselves.
- **Refund scope is undecided (A5).** The *trigger* is confirmed (CaterCube fails to deliver a
  confirmed booking). **Amount, timing/SLA, partial vs full, and exceptions** are **not** decided.
  Nothing may be published or coded as a specific refund promise until they are.
- **Charge breakdown content is undecided (A6).** The *requirement* for an auditable, customer-facing
  breakdown is confirmed. **Exact line items, rates, taxes and terms are deferred** (`D-006`).
- **48 hours (A4) is a product rule pending operational validation.** Whether CaterCube can actually
  confirm caterer + field-team capacity within 48 hours across a nationwide footprint is unproven.
- **Coverage and capacity remain unresolved.** There is **no** serviceable-area matrix and **no**
  approved maximum guest count / concurrent-event capacity (`D-005`). Nationwide intent must not be
  read as "available everywhere".

**C. Explicitly forbidden until professional review and owner approval**
- No live payment provider selection or activation; no live checkout; payments stay **sandbox-only**
  (`D-019`, `R-002`).
- No Production deployment or public launch.
- No availability, coverage, capacity, refund or pricing claim presented as confirmed.

**D. Engineering consequence applied this session**
The confirmed 48-hour floor is now enforced **server-side and independently of vendor configuration**:
`MIN_ADVANCE_BOOKING_HOURS = 48` in `packages/core/src/booking-request.ts`, and the effective
requirement is `max(48, vendor.leadTimeHours)`. Previously the floor existed only as whatever value a
caterer record happened to carry, so a caterer configured for 6 hours would have contradicted published
policy. A regression test proves a 12-hour-out request is refused even for a 6-hour caterer, and that a
stricter 72-hour caterer still wins.

**E. Availability must be earned, not implied (no code change claims this)**
No capacity or availability engine exists. A booking request is a *request*: it becomes a confirmed
booking only through vendor acceptance plus operations assignment, and neither is automatic. Any future
surface must require **verified caterer capacity and verified CaterCube field-team capacity for that
specific location and date** before showing availability, and must default to "request received, not
confirmed" when either is unknown.

- **Revisit when:** the owner's CA/legal adviser rules on the contract structure; refund amount/timing
  and charge-breakdown content are approved; a coverage/capacity matrix (`D-005`) is supplied; a
  provider is approved (`D-007`).

### D-021 — Checkout precedes capacity review; a paid order is PENDING REVIEW, never "confirmed" (2026-12-04)
- **Status:** **Owner/board-confirmed product intent**, recorded as an *amendment to `D-020`*. It
  **supersedes** the ordering implied by `D-020` A5, which conditioned the refund on a *confirmed*
  booking and leaned on vendor acceptance + operations assignment. It does **not** relax any of
  `D-020` B/C — the contract structure, refund amount/timing/exceptions, rates, coverage and capacity
  remain unvalidated, and payments remain **sandbox-only**.
- **Context:** `D-020` A5 said "refund if CaterCube fails to deliver a **confirmed** booking", and
  `D-020` E said confirmation needs vendor acceptance **plus** operations assignment. Read literally,
  that put capacity review *before* money. The owner/board has now confirmed the opposite commercial
  sequence, which is common for event marketplaces and materially changes what the customer sees
  immediately after paying.

**A. Confirmed product intent**
1. **Checkout is initiated before caterer and field-team capacity review.** The customer pays first;
   CaterCube then determines whether it can actually fulfil the order. Capacity review is *after*
   checkout, not a gate in front of it.
2. **After payment the order is `PENDING REVIEW` — explicitly not confirmed.** The post-payment state
   must name the outstanding review. Paying does **not** produce a confirmed booking, and no surface
   may suggest it does.
3. **If capacity is unavailable, or CaterCube cannot fulfil, the customer is refunded.** Refund is the
   remedy for a failed review. This *extends* `D-020` A5 from "fails to deliver a confirmed booking"
   to also cover "cannot be fulfilled at all".
4. **A successful checkout must never be rendered as a confirmed booking.** This is a hard copy and
   state rule, not a styling preference.

**B. Still requires professional validation — do NOT treat as settled**
- **Contract structure remains unresolved (`D-020` A3/B).** Collecting money *before* CaterCube knows
  whether it can perform makes the legal questions sharper, not softer: who is the merchant of record
  for funds held during review, whose liability attaches while the order is unfulfillable, and how long
  CaterCube may hold funds before refunding. **CA/legal must review this sequencing specifically.**
- **Refund amount/timing/exceptions are still undecided (`D-020` B, `D-006`).** "Refunded if capacity is
  unavailable" is the confirmed *principle*; the deadline by which a review must conclude and a refund
  must be issued is **not** set. Holding customer money for an undefined period is a consumer-protection
  exposure that must be resolved before any live checkout.
- **The review SLA itself is undecided.** How long a `PENDING REVIEW` order may sit before CaterCube
  must either confirm or refund is an operational and consumer-terms decision, not an engineering one.
- **Capacity is still unmodelled (`D-005`).** Nothing in the codebase can determine whether capacity
  exists; today the review outcome is driven by ordinary booking lifecycle actions.
- **Authorization (hold) vs capture.** Whether funds are *authorized* at checkout and *captured* only
  after review passes — or captured immediately and refunded on failure — is a **provider and legal
  question**, not yet decided. It changes both the customer's experience and CaterCube's exposure.
  Provider support for this is researched in `docs/PAYMENT_PROVIDER_RESEARCH.md`.

**C. Explicitly forbidden**
- No live provider selection or activation, no live checkout, no Production change (`D-019`, `R-002`).
- No copy anywhere that equates payment with confirmation.
- No availability, capacity, refund-timing or coverage claim presented as confirmed.

**D. Engineering consequence — sandbox accuracy reviewed, not rebuilt**
The sandbox was reviewed against A1–A4. What already held and what was wrong:
- **Already correct:** a booking starts `REQUESTED`; payment success only moves the *payment* label;
  vendor acceptance still requires explicit safety acknowledgement; a failed refund never reads as
  refunded; no settlement/payout model exists (correct — see E).
- **Wrong and fixed:** `DEPOSIT_RECORDED_SANDBOX` reads as "deposit recorded", which a customer or
  operator can easily mistake for "paid, therefore sorted". Nothing in the state named the outstanding
  review. Added **`DEPOSIT_HELD_PENDING_REVIEW_SANDBOX`**, which the deposit `payment.captured` event now
  produces, plus `describePaymentStatus` copy that states review is pending and the booking is not
  confirmed. A single helper, `isBookingConfirmedForCustomer`, now encodes the rule that a confirmed
  booking requires a real confirmation status **and** a payment that is not pending review — so the two
  cannot drift apart in future UI.
- **Not added: a separate settlement/payout model.** Deferred deliberately (see E).

**E. Settlement is intentionally still absent**
CaterCube collects, then later settles to the caterer (`D-020` A3). No settlement or payout state
machine exists, and none should be added yet: the payout chain depends on the unresolved merchant-of-
record and escrow design, and building it now would encode an unvalidated legal position. The existing
`internalVendorNetPayoutPaise` figure remains an **internal, illustrative** sandbox value that is
redacted from customer views (`authz.ts`) — it is not a payout instruction.

- **Revisit when:** CA/legal rules on collecting before capacity review (including hold-before-capture);
  the review SLA and refund deadline are set; `D-005` supplies a capacity model; a provider is approved
  (`D-007`).

### D-022 — MSG91 is the working initial SMS delivery provider for Preview; Gupshup deferred (2026-12-06, owner-delegated)

- **Decision:** The owner delegated the initial Preview SMS provider choice to the agent. **MSG91 is
  adopted as the working choice**; **Gupshup is deferred** (no work, no evaluation continuation). This
  is the *delivery* provider only, reached through Supabase Auth's **Send SMS Hook** — MSG91 is not a
  native Supabase SMS provider.
- **Division of responsibility (unchanged and binding):** **Supabase Auth generates and verifies the
  OTP** and owns refresh rotation/reuse detection. **MSG91 delivers the message only.** No custom
  OTP/token logic may be implemented on our side — the repo's deliberate posture stands: `SupabaseOtpClient`
  only calls `/auth/v1/otp` + `/auth/v1/verify` and never mints/stores/compares a code;
  `Msg91SmsSender` remains **deliberately not implemented** (returns a refusal) until real
  prerequisites exist; the only wired sender in any test is the mock. The Session-9-era self-issued-OTP
  code stays deleted.
- **Verification performed BEFORE any credentials exist** (no account created, no key issued, no OTP
  sent, nothing deployed, `D-012` OPEN):
  - **Supabase path re-verified against current docs** (Auth Hooks page dated Nov 20, 2026; self-hosting
    hook config Nov 26, 2026): the Send SMS hook is still the custom-provider path; HTTP hooks follow
    the **Standard Webhooks** spec with a `v1,whsec_…` secret; the hook's total time budget is **5 s
    including up to 3 retries (2 s backoff) on retryable 429/503**; payload limit **20 KB**; the hook
    fires only when phone auth is enabled **and** `GOTRUE_SMS_AUTOCONFIRM` is off. Phone-login native
    providers remain Twilio/MessageBird/Vonage/TextLocal (MSG91 needs the hook) per the assessment's
    Nov 16, 2026 read.
  - **India DLT requirements re-verified** (MSG91 help pages current June 2026): Principal Entity
    registration (**₹5,000 + GST per operator portal** — consistent with the recorded ₹5,900 incl. GST),
    **6-alphabet header** (company-name correlation may be challenged), content template with `{#var#}`
    variables (1–2 max, **not the last token**, **brand name mandatory in the body**, ~2–4 business days),
    and **`PE_ID` + `DLT_TE_ID` + sender on every API call**.
  - **Two deltas recorded against the 2026-12-04 assessment:** (1) the Transactional-vs-Service-Implicit
    conflict is **resolved by MSG91's own current FAQ — OTPs register under Service Implicit; the
    Transactional category is for banks only** (MSG91 recommends applying under both if unsure and using
    the Service-Implicit id); (2) **PE–TM chain binding is mandatory for ALL message types including OTP**
    (TRAI rule since Dec 2024) — the owner must add MSG91's Telemarketer (Walkover Web Solutions,
    TM ID `1302157225275643280`) on the DLT portal and complete the binding, or delivery blocks.
- **Secret store (verified from the actual integration, not invented):** the MSG91 **authkey** and the
  `SEND_SMS_HOOK_SECRET` live **only in the Supabase Send SMS hook's environment** (Supabase Edge
  Function secrets — `supabase secrets set …` / dashboard), configured by the owner directly. The admin
  server reads no MSG91 credential at all (grep-verified; `CATERCUBE_DLT_TEMPLATE_ID` is a template id,
  not a secret, and is only passed to the sender that currently refuses). The mobile app receives only
  the **publishable (anon) key**, public by design. Nothing provider-secret ever enters Git, chat, or
  the app bundle; the `service_role` key, JWT secret and DB password are read by nothing in this repo.
- **Consequence:** `D-012` **stays OPEN**. This decision changes what the owner should register
  (MSG91 + DLT with the PE–TM step), not what runs. No real OTP send is authorized; the fail-closed
  gates (`CATERCUBE_SUPABASE_OTP_ENABLED`, refusing senders, 503s) are the proof and stay untouched.

### D-023 — Staff/admin authorization working default: least privilege, no admin bearer identities, owner-designated admin roles (2026-12-06, owner-delegated)

- **Decision (working default until a production directory exists):**
  1. **Least privilege everywhere** — every authorization decision stays deny-by-default and scoped by
     role *and* object ownership/assignment (`authorizeAction()` / `projectBookingForPrincipal()`).
  2. **No admin bearer identities are mapped now** — the fixture directory continues to map **no admin
     subject** (pinned by tests), so all three admin capabilities (escalations, vendor verify, sandbox
     reset) remain bearer-recognized but **fail-closed**, and admin capability stays web-cookie-only.
  3. **Admin roles are individually owner-designated and server-assigned** — when the production
     directory is built, an admin subject appears only through a server-side, owner-approved role
     assignment recorded in our own store. Token claims (`role`, `app_metadata` content we did not
     write, client input) never grant or elevate a role.
  4. **Ordinary staff roles never gain cross-tenant admin access** — supervisor and field-worker
     principals are scoped to their **assignment** in `authorizeAction()` (verified in code), and no
     staff role passes any admin gate; "staff" is not a synonym for "admin".
- **Why recorded:** the owner stated this as the working default for staff/admin policy. It restates
  and locks in the pattern the code already enforces (S20/S23/S24 fail-closed outcomes; the
  directory-maps-no-admin property test; the forged-claim tests), so future sessions must treat any
  widening of bearer admin access as a change requiring the D-012 production-gated directory with
  owner-approved role assignment.
- **Consequence:** no code change in this session (the default is already the implemented behaviour);
  `D-012` stays OPEN with the directory prerequisite; the S25 audit's route matrix remains the
  reference for which routes this affects.

### D-024 — Preview sign-in migrates from SMS to Supabase email OTP; the MSG91/SMS direction is superseded (2026-12-06, owner decision)

- **Decision:** The owner changed the Preview auth direction. **Supabase email OTP replaces SMS** for
  the mobile sign-in flow: the phone-entry screen is now an **email code-entry flow**, and **Supabase
  Auth remains the sole OTP generator and verifier** (`signInWithOtp({ email })` +
  `verifyOtp({ email, token, type: 'email' })`). **`D-022` (MSG91 working choice) is superseded for
  this Preview direction**: no MSG91/DLT work continues — no account, no DLT registration, no hook
  implementation. The recorded MSG91 findings remain history (and remain *the* SMS path if the owner
  ever reverts), and the server's SMS-shaped seams (`/api/v1/auth/otp` 503 seam, `Msg91SmsSender`
  refusal) are **unchanged code** that nothing depends on for this flow — the mobile app talks to
  Supabase directly, as it always has.
- **What was migrated (mobile only; no server change):** `signin-flow.ts` state machine
  (email normalisation — trim/lowercase, pragmatic validation, `EMAIL_MAX_LENGTH` 254 — the address
  is the OTP user identity, so **the same normalised string goes to send and verify**), the adapter
  (`SupabaseAuthLike` now `signInWithOtp({ email })` / `verifyOtp({ email, token, type: 'email' })`),
  the screens (`EmailEntry` with email keyboard/content-type/autofill and `autoCapitalize: none`;
  code entry unchanged except channel copy), `App.tsx` wiring, and the render-evidence script.
- **Preserved (verified by the retained/new tests):** **SecureStore is still the only session store**
  (SecureSessionManager untouched; refresh/rotation still entirely Supabase's); the **server-side
  subject→Principal mapping** is untouched (the app still asks `/api/v1/auth/me` and never
  self-assigns); **fail-closed unknown users** (unassigned → pending-role screen, pinned by test);
  **demo identities remain a separate sandbox-only surface** (the precedence in `resolveSignInMode`
  is pinned; a provider build can never degrade into the demo chooser).
- **Supabase email-delivery reality for Preview (verified Dec 2026 docs):** the **built-in sender**
  delivers **only to the project's team addresses**, is capped at **2 emails/hour** (changeable
  without notice, no SLA) and is explicitly non-production — sufficient only for owner-side smoke
  tests. **Custom SMTP is required for any real Preview recipient**: owner configures
  Authentication → Emails → SMTP (host/port/user/password/from — credentials live in Supabase only),
  after which the email limit starts at **30/hour** and is raisable (Authentication → Rate Limits,
  `rate_limit_email_sent`); the **Magic Link template must contain `{{ .Token }}`** to deliver a
  6-digit code instead of a link; codes are **6 digits, 1-hour default expiry, 60 s per-user resend
  window**, /otp and /verify at **30 req/5 min per IP**. The email limit is **project-wide**, so the
  app's own throttle copy is honest.
- **No custom OTP logic:** the adapter still only translates; it never generates, stores or compares
  a code. No real email was sent; nothing deployed; **`D-012` OPEN**; `productionAuthReady` false.

### D-025 — First private Android pilot APK: dedicated EAS internal-distribution profile, demo-only, store-free (2026-12-06, owner decisions)

- **Decision:** The owner set the pilot scope: **Android-only, private APK, ~10 invited testers,
  target by the 25th; no public store launch now; a limited demo/usability build, not a live service;
  the full Android+iOS MVP remains the roadmap goal.** MSG91/DLT stays superseded (`D-024`).
- **Classification:** private mobile release/build task. Build system: **Expo EAS internal
  distribution** (verified against current docs, Dec 2026): `distribution: "internal"` +
  `android.buildType: "apk"` → signed installable APK; EAS generates the Android keystore (owner
  approves in the CLI; credentials live in Expo's service, never in Git or chat). No Play Store step
  exists anywhere in the profile.
- **Profile isolation:** a dedicated **`pilot-android`** profile carries the pilot flags — demo
  identities enabled, **Supabase auth explicitly not enabled**, deployment labelled `preview`, and
  **no Supabase URL, no publishable key, no secret-shaped value** (pinned by tests that report
  locations, never values). The `production` profile pins the opposite (store bundle, production
  label, demo refused). Defaults and Production behaviour unchanged.
- **Scope enforcement (pinned by 16 new tests):** the pilot env resolves to `demo_only` with **no
  provider, no shell** — the API entry points do not exist on the runtime; the SDK client factory is
  never invoked (recording stub, count asserted zero) even with leaked URL/key; the demo UI mutates
  local synthetic state only (source guards prove no `fetch`/API call in the demo branch). **ZAP and
  k6 are not applicable** — no server is part of the artifact. **Sentry/Grafana not added** per the
  small-cohort guidance. **Gitleaks unavailable** in the sandbox (stated plainly, not claimed as a
  pass); compensating redacted manual scan over 148 files: 5 candidates, all disproven as documented
  test/dev constants.
- **Boundaries kept:** no real sign-in, no real bookings, no live server calls, no payments, no
  admin/vendor-verification surface, no messaging, no cross-device sync, no real personal/event
  data. Demo labels (synthetic identities, estimates, sandbox notices) preserved and unchanged. The
  full MVP architecture is untouched — the pilot lives entirely in the build profile.
- **Honest status:** the **APK itself is pending the owner's EAS build** (account + network; this
  sandbox has no JDK/Android SDK and the required hosts are unreachable — verified). Physical-device
  verification is **pending** (no device here; never claimed). App version `0.1.0`, `versionCode: 1`
  (auto-incrementing), package `com.catercube.pilot`; the owner records the artifact SHA-256 and
  source commit after the build (placeholders deliberately blank in `PILOT_RELEASE_PLAN.md` §5).

### D-029 — Delivery reset: four cumulative versions (V1–V4); existing APK is V0 and excluded (2026-12-04, owner directive)
- **Decision:** delivery is reset into four cumulative versions. The existing pilot APK
  (build `26b6ecf7…`, versionCode 1) is **Version 0 and excluded**. **V1 = 25%** and is the next
  **private synthetic-showcase APK**; V2 = 50%; V3 = 75%; V4 = 100% of the approved Android+iOS
  MVP. `docs/VERSION_PLAN.md` records the plan; V2–V4 scope is written down when each version
  starts (the directive does not enumerate them).
- **V1 scope (from the directive):** the same synthetic event run through host event/menu/safety/
  quote/request preview → vendor acknowledgement/acceptance → clearly simulated ops dispatch →
  field stages/equipment return → supervisor closeout; core authorization intact; admin out of the
  mobile persona switcher; all actions local, simulated, and non-binding. No real accounts, network
  bookings, payments, external messages, fulfillment claims, or safety guarantees.
- **Build authorization:** once V1 acceptance passes, the distinct private APK is prepared through
  the existing authorized path (push-triggered `eas-pilot-android.yml`, gitleaks preflight,
  reviewer-gated `eas-pilot` environment, `pilot-android` profile, versionCode 2, APK/URL never in
  artifacts or logs, stop on charge prompts). This directive constitutes the owner's approval for
  the single planned V1 build; the retry rule (ask first) is unchanged.
- **Sequencing:** do not start V2 until V1 is delivered.
- **Addendum (this session — planning-gate confirmation):** the owner **confirmed the qualitative
  V2 50% gate** (deliverable→MVP-line mapping + V2-A…E acceptance criteria in
  `docs/VERSION_PLAN.md`) and confirmed that **V1 counts as its cumulative base**. No numeric
  weights were introduced. **V2-B is explicitly paused** until the UX remediation PR is reviewed
  and integrated **and** the V1 usability fixes are verified on-device; the agent must not edit
  app files concurrently with the UX branch, and must not trigger a V2 or remediation APK build.

### D-030 — V1 usability remediation: Plan an event on Overview, task-oriented persona switching, grouped equipment controls, Android Back as in-app navigation (2026-12-14, owner Android report + acceptance criteria)
- **Context:** the owner walked the installed V1 APK (build `c240dde7…`, source `d13be84`) and
  reported discoverability/navigation blockers with 11 screenshots: no obvious way to start an
  event; unclear which demo persona to use; no findable place to record equipment returns/damage;
  a damaged-count control wrapping away from its label; hardware Back exiting the app. Per the
  directive the screenshots were treated as evidence, not a complete bug list — a first-time-user
  review added the extra defects below.
- **Decisions:**
  1. **Planner placement.** The host Overview always carries a prominent **Plan an event**
     action; My Events' empty state carries the same action; the planner renders on Overview and
     My Events while open with a header **Close planner** control visible from step 1. Caterers
     stays a browsing tab with an orientation hint. After a send: land on My Events, record the
     origin surface in tab history (Back returns), and extend the banner to point at the first
     card and its request timeline — the disclosure sentence stays byte-preserved.
  2. **Task-oriented switching.** Every persona group states one task line (`identities.ts`
     `task`/`personaTask`, rendered in the switcher); after switching, the app lands on the
     persona's primary work area via `getAppDestinationsForRole(role)` — the same list the tab
     bar renders (one source of truth: host → Overview, caterer → Orders, crew/supervisor →
     Assigned Jobs). The shared synthetic event survives every switch (bookings are never
     cleared by switching — pinned by test). Admin stays out of the mobile persona switcher.
  3. **Equipment return redesign.** Per-item groups with Returned/Damaged as atomic control
     clusters (label directly above its cluster; `minWidth: 148`; no wrap inside a cluster;
     wrapping only between groups) so labels can never separate from their +/- controls at
     narrow width. All bounds, disabled-state reasons, value text, totals and the
     discrepancy-note gate come from the pure model (`stepEquipmentCount`,
     `equipmentCountGroups`, `equipmentReturnFormState`); the requirement is visible warn copy,
     not an implied greyed button; the action reads **Record equipment return (demo)**.
  4. **Android hardware Back** is a pure decision core (`src/android-back.ts`:
     `backActionFor`, `pushTabHistory`): welcome → dialog → switcher → planner → tab history →
     root. Root returns `decline` so the platform default applies at a true root screen (never
     swallowed; no programmatic exit anywhere). Closing the planner or exiting the switcher is
     non-destructive: drafts are kept; "Switch role" saves `{principal, tabId}` so Back restores
     the exact prior persona and tab; a direct persona pick still resets deliberately.
  5. **First-time-review extras:** vendor acceptance appears only after the allergy-brief
     acknowledgement (the previous button always errored — dead control); action banners sit
     above the scroll area; My Kitchen renders the declared catalog; the Equipment tab renders
     per-event return state with a jump to Assigned Jobs; secondary-tab descriptions match what
     they show.
- **Boundaries kept:** synthetic/local-only disclosures, safety wording and core authorization
  untouched (authorization tests unchanged and green); no EAS build and no APK requested; V2-B
  remains paused; V1 owner acceptance remains pending and is exactly what this remediation
  targets.
- **Evidence (kinds stated honestly):** pure behavior tests + render-free source guards (24 new
  tests; mobile 411), smoke-live 86/86, all render scripts + contrast green, before/after PNGs
  at 320 px (structure/copy/colour raster evidence regenerated from a pristine `c3928c3`
  worktree for the "before" side). No emulator/device exists in this sandbox: Android Back
  keypresses, TalkBack, larger-text zoom and gesture behavior remain owner/device checks and
  are NOT claimed as passed.


### D-031 — V1 findings round 2: separate request/reporting channels, three-channel selected state, reveal-on-send validation (2026-12-14, owner findings 1–4)
- **Context:** the owner's second V1 usability round found four issues in the planner: no way to
  ask for something off-menu per dish; no way to add an allergy/dietary entry the lexicon does
  not list; selection signalled with decorative checkmarks; and a Send button that could sit
  silently disabled with no explanation. Standing constraint: core validation and least-privilege
  projections must not be weakened; if that were impossible, stop and report instead.
- **Decisions:**
  1. **Per-dish special requests are a distinct field, not a customization.** The draft gains
     `specialRequests[menuItemId]`; the core gains an optional `specialRequest` per selection,
     validated for length only (≤200, trimmed) and stored as `BookingRecord.selectedSpecialRequests`
     — deliberately NOT checked against the dish's declared `customizationOptions` (it is a
     request, not an agreed choice) and never touching `selectedCustomizations`, pricing, or the
     declared-options rule (regression-pinned: the same words as a customization are still
     rejected). The caterer's card shows it with confirm-or-decline wording; the host's card
     shows "not agreed until they confirm". Deselecting a dish or changing caterers drops
     requests; guest-level user-reported entries deliberately survive caterer changes (they
     belong to the guests, not the menu).
  2. **User-reported allergy/dietary entries are a third channel on the safety brief.**
     `customReportedAllergies` / `customReportedDietary` on the input and the brief: trimmed,
     de-duplicated case-insensitively, ≤120 chars each, ≤8 entries (core-enforced; UI explains
     every refused add). They are NEVER canonicalized, NEVER merged into `allergens` /
     `dietaryPreferences`, NEVER able to satisfy the structured-allergen requirement, and
     remain separate from the canonical lexicon. (Originally they were not
     `evaluateDietarySafety` inputs; **the revision below changes that** — they now enter the
     evaluator solely to produce the required `USER_REPORTED_ALLERGY_UNVERIFIED`
     acknowledgement. **Safety-evaluation behavior changed, additively.**) They ride the brief,
     so every authorized reader sees them before acknowledgement, with explicit wording:
     user-reported, unverified, no allergen-free guarantee, no automatic menu-safety check.
     Turning the allergy gate off clears both allergy channels (structured + custom); dietary
     entries are not gated. Visibility decided after reviewing `projectBookingForPrincipal`:
     same sensitivity class as the existing brief/customizations (all authorized readers);
     the vendor venue redaction stays the only redacted field.
  3. **Selected state = fill + border + typography, not colour alone.** Decorative ✓ removed
     from selectable chips and caterer/dish cards (progress/completion ✓ on the request
     timeline stays). Selected = ivory `subtle` fill + 2px `borderStrong` (vs 1px `border`) +
     weight step (chip 600→700, dish 600→700, vendor 700→800). Roles and
     `accessibilityState.checked/selected` unchanged — screen readers keep the authoritative
     signal.
  4. **Send is enabled except while sending; attempts reveal errors.** `builderReady` is now a
     progress hint only. A press runs the real core validation and shows a visible announced
     error summary (section-prefixed lines) above the button, inline errors beside each field,
     focus on the first invalid text field (venue/notes) and a scroll to its section; errors
     clear field-by-field as they are corrected (vendor change clears all). The venue
     requirement (6–240 chars + engine-valid example) sits beside the field before any attempt
     (`VENUE_REQUIREMENT_HINT`, test-pinned to the engine bounds). One real gap this surfaced
     and fixed: `submitEventRequest` used to hardcode the terms version, so the checkbox was
     enforced only by the disabled button — it now submits an empty version when unchecked and
     the core raises the terms error (regression test added).
- **Guardrail check:** every change is additive-optional in the core API
  (`BookingRequestInput`, `DietarySafetyBrief`, `BookingRecord`, `ScopedBookingView`) plus new
  validation; no existing rule, flag, projection redaction, or safety-engine input changed —
  so no wider contract or safety behavior needed weakening. D-012 stays open;
  `productionAuthReady=false` untouched. Full ledger:
  `docs/SKILL_LEDGER_V1_FINDINGS_ROUND2.md`.
- **Revision (2026-12-14, review blockers before PR #3 review):** two safety gaps in decisions
  1–2 above were closed without weakening anything they promised:
  1. **Custom-only allergy submissions now work, behind a required acknowledgement.** A user
     with an allergy the lexicon does not list no longer has to tick a known allergen they do
     not have: `hasAllergies` with only `customReportedAllergies` entries submits once the
     client acknowledges the new `USER_REPORTED_ALLERGY_UNVERIFIED:client` flag. Custom
     entries remain separate from canonical allergens and are not automatically matched
     against the menu, but they **now enter the safety evaluator**, which is what produces
     that flag — a custom-only allergy can proceed only through that explicit acknowledgement
     path. The flag is warning severity, ack-required, wording pinned to: user-reported,
     unverified, **NOT automatically matched against the menu**, no allergen-free guarantee.
     The stored brief keeps `allergens: []` (no invented canonical declaration); custom
     entries ride as before.
     `ALLERGY_DECLARED_WITHOUT_ALLERGEN` is suppressed **only** when custom entries exist —
     its "select every allergen" message would contradict this path. Everything else stands:
     notes-only still rejected, unknown canonical labels still rejected, `hasAllergies=false`
     with custom entries still rejected, `NO_ALLERGEN_GUARANTEE` still on every brief.
  2. **Allergen words in per-dish special requests now run through safety review.** The
     engine's `analyzeFreeTextAllergens` runs over `specialRequests` texts; any mention not
     already declared raises `ALLERGEN_MENTIONED_IN_DISH_REQUEST:dish-request` (attention,
     ack-required): it is a request, not a safety declaration, and stays a request until the
     caterer confirms. Declared mentions do not double-warn ("no peanuts" with Peanuts
     declared → the allergen itself carries the strict rule). Tests pin that the text stays
     verbatim, never becomes a canonical allergen, an approved menu option, or an agreed
     modification (`selectedCustomizations` untouched, pricing untouched).
     Acknowledgement rides the **existing** `safetyConflictAcknowledgement.acknowledgedFlagIds`
     (`code:discriminator` ids — no new booking field), so the caterer's brief card shows the
     host's acknowledgement-on-file lines **before** their own Acknowledge button, and the
     field-reader projection carries it unchanged.
- **Revision guardrail check:** **safety-evaluation behavior changed** — the evaluator now
  receives `customReportedAllergies` and dish-special-request texts and produces two new
  flags. The change is additive only (new `SafetyFlagCode` members, new optional input
  fields): no existing flag, rule, projection, or disclosure was weakened; the known-allergen
  validation, the reveal-on-send error behaviour, and the checkmark-free selected state are
  untouched and regression-tested. This supersedes the "no safety-engine behavior changed"
  wording in decision 2 and the round-19 guardrail above.
