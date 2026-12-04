# D-012 — Production authentication provider assessment

**Status:** Assessment complete. **`D-012` remains OPEN.** No provider selected, no account created, no
credential issued, no Production auth changed.

**Date:** 2026-12-04 · **Researched by:** agent via public web sources · **Network research:** possible.

> **This is not a security certification or legal opinion.** Prices and provider behaviour are quoted
> from third-party and vendor pages read on the date above and **change frequently**. Verify against the
> vendor's current page and a written quote before relying on any figure. Several sources disagree; those
> disagreements are recorded rather than averaged.

---

## 1. Current sandbox auth boundary (as implemented)

### What exists today

| Mechanism | Where | Detail |
| --- | --- | --- |
| Web admin session | `apps/admin/src/lib/session.ts` | HMAC-SHA256 signed token, base64url payload, **timing-safe** compare (`timingSafeEqual`), 8-hour TTL, `HttpOnly` + `SameSite=Lax` + `Secure` (derived from `x-forwarded-proto`), `path=/` |
| Sign-in | `POST /api/v1/session` | Accepts a `principalId` from a **fixed synthetic fixture list** (`DEMO_PRINCIPALS`). No password, no OTP, no user store |
| Sign-out | `DELETE /api/v1/session` | Clears the cookie with `maxAge: 0` |
| Boundary gate | `apps/admin/src/lib/auth-strategy.ts` | `sandboxAuthRefusalReason()` refuses sandbox sign-in on a production-looking deployment and **invalidates already-issued cookies** when it refuses |
| Secret handling | `session.ts` | Committed fallback secret is **refused on any deployed environment** (`NODE_ENV=production` or any `VERCEL_ENV`) — fails closed rather than signing with a public constant |
| Native app | `apps/mobile` | **No auth at all.** No `expo-secure-store`, no `fetch`, no token storage, no API wiring. Runs on local fixtures only |

### Authorization boundary — already provider-agnostic (the important part)

`packages/core/src/authz.ts` `authorizeAction()` is deny-by-default and scoped by role **and** object
ownership/assignment (client owns booking, vendor matches `vendorId`, field worker assigned, supervisor
assigned). `projectBookingForPrincipal()` renders the least-privilege view, including redacting internal
settlement figures from customers. **This is the real security boundary and it does not know or care how
the caller authenticated.**

That is the sound part of the current design: swapping the credential mechanism does not require
rewriting authorization, and it must not. The target design keeps one `Principal` resolved
**server-side from the verified credential** — never from client-supplied roles.

### Gaps this assessment confirms

| Gap | Consequence today | Notes |
| --- | --- | --- |
| Identity is a **fixture list**, not a real directory | Cannot onboard a real caterer or customer | By design for sandbox |
| **No user store** | No way to disable an account, change a role, or revoke one user | Blocking for production |
| **No token revocation** | A signed cookie is valid until expiry; logout only clears the client | Acceptable for 8h sandbox sessions, not for production |
| **No refresh/rotation** | No long-lived session management | Mobile needs this |
| **No OTP / no second factor** | Single credential = a signed cookie | Production needs a real first factor |
| **No rate limiting on sign-in** | `POST /api/v1/session` is not throttled (booking creation *is*) | Sandbox-only risk today; **must** exist for OTP (SMS is a paid, abusable channel) |
| **No device/session listing** | Users cannot see or end other sessions | Required by RFC 9700 practice |
| Mobile has **no** secure storage | Nothing to protect yet | Must be built with the token flow, not after |

---

## 2. Options considered

### A. Firebase Authentication (Google) — phone/SMS OTP
- **Cost:** free to 50,000 MAU for non-phone methods. SMS is billed **per message sent**, India listed at
  **$0.07** (≈₹6 at ₹83/$); first 10/day unbilled. Phone auth **requires the Blaze plan** with a billing
  account (Spark was removed for SMS in Sept 2024).
- **Abuse controls:** reCAPTCHA on web phone auth, per-project SMS caps (3,000/day without Identity
  Platform upgrade; **900/min** per project, **50/min and 500/hour per IP**), SMS **region policy**
  (new projects default to *no* regions allowed). Google's own docs flag a sent-to-verified ratio below
  ~50–75% as a traffic-pumping signal.
- **India problem — the decisive one:** Firebase sends from **Google's** sender identity. It **does not
  handle TRAI DLT registration** for you, and you cannot point it at your own DLT-registered header.
  Domestic OTP to Indian numbers is expected to require registered Principal Entity + header +
  template; Firebase's route is effectively **international/less brandable** and is the most expensive
  per-OTP option reviewed (≈6× a domestic DLT route).

### B. Supabase Auth — phone OTP with **bring-your-own** SMS provider
- **Cost:** Free 50,000 MAU; Pro $25/mo includes 100,000 MAU then $0.00325/MAU. **Phone *sign-in* carries
  no Supabase per-message fee** — the messaging provider bills you. (Phone as a **second factor** is a
  separate **$75/mo** add-on, billed hourly, **excluded from the spend cap** — a real footgun to note.)
- **Why it stands out:** you wire **MSG91/Gupshup** yourself, so OTPs travel over **your own
  DLT-registered** header and template at domestic rates (~₹0.16–0.25/OTP) instead of $0.07.
- **Abuse controls:** default **30 SMS/hour** limit (raisable), codes expire in ~1 hour, plus whatever
  your SMS provider enforces. Weaker built-in anti-abuse than Firebase's reCAPTCHA + region policy, so
  **application-level throttling is mandatory**, not optional.
- **Fit:** matches Supabase's documented Expo/React Native path, including the 2,048-byte
  `expo-secure-store` caveat (below).

### C. India CPaaS OTP directly (MSG91 / Gupshup / Kaleyra) + our own token service
- **Cost:** ~**₹0.16–0.25** per OTP SMS + 18% GST (MSG91 published packs; Twilio India ≈₹0.45).
- **Requires** DLT: Principal Entity registration (~**₹5,900 incl. GST**, one-time on the first operator
  portal), header, and content templates; **days to weeks** for approval.
- **Ownership:** maximum control and the lowest per-OTP cost, but **we** own OTP hashing, expiry, resend
  cooldown, attempt limits, replay protection, and the whole refresh/rotation/revocation service.
  That is the most engineering and the most ways to get it wrong.

### D. Clerk / Auth0 (global managed identity)
- **Cost:** Clerk Pro $25/mo to 50,000 MRU then $0.02/MRU (≈**$1,025/mo at 100k**); SMS routed through
  Twilio retail (~$0.04) unless on Enterprise (reported $1,500+/mo) which unlocks custom SMS. Auth0 Free
  25,000 users, first paid B2C tier $35 for 500 rising steeply.
- **Rejected on cost/shape for this product:** an India-OTP-heavy, price-sensitive marketplace paying
  US-retail SMS rates and per-MAU fees, when the same OTP costs ₹0.2 domestically.

### What the sources disagreed on

| Point | Conflict |
| --- | --- |
| DLT category for OTP headers | One source says OTPs are **Transactional (-T)**; another says Transactional is limited to banks/RBI wallets and startups must use **Service Implicit (-S)**. **Must confirm with the operator portal/provider.** |
| DLT fee | ~₹5,900 incl. GST "one-time" vs "annual". Confirm at registration. |
| Firebase OTP feasibility in India | Sources describe it as working **without** DLT but as an expensive **international/unbranded** route. Treat as *possible but poor*, pending direct confirmation. |

---

## 3. Recommendation (provisional — owner must approve)

**Shortlist: Supabase Auth (phone OTP) with a DLT-registered Indian SMS provider. Runner-up: Firebase
Auth if speed of integration outranks cost and branding.**

Reasoning, in the order that matters here:

1. **DLT is unavoidable for a credible Indian OTP.** Any option that decides this for us badly
   (Firebase's Google-controlled sender) creates a permanent cost and branding penalty. Choosing a
   provider that lets us attach **our own DLT header** keeps the sender identity ours and the cost ~6× lower.
2. **Cost at scale is dominated by SMS, not MAU.** At 100k MAU: Supabase ≈ $25 + SMS; Clerk ≈ $1,025 +
   retail SMS. For an OTP-first product this is the single biggest lever.
3. **It fits the existing architecture.** We keep `Principal` resolution server-side and swap only the
   credential verification. `authorizeAction` does not change — which is the whole point.
4. **The runner-up is legitimate** if time-to-market dominates and the owner accepts higher per-OTP cost
   and a Google-branded sender.

**What I would NOT do:** build option C (raw CPaaS + custom token service) first. It has the best unit
economics and the worst failure modes: refresh-token rotation, reuse detection, revocation and OTP abuse
controls are exactly the places where a home-grown implementation leaks. Revisit only if a provider
proves unworkable.

**This is a recommendation, not a selection.** No account, key, or provider was created.

---

## 4. Target design (to be built *after* owner approval)

### Web admin — keep `HttpOnly` cookies
- Keep server-side session cookies; **do not** move the admin console to bearer tokens in browser
  storage. `HttpOnly` + `SameSite` remains the right defence against token theft via XSS.
- Add: server-side session store with **revocation**, an absolute session cap, and a session/device list.

### Native app — OAuth 2.0 authorization code + **PKCE**, per RFC 8252
- **PKCE is mandatory** for native public clients (RFC 8252 §6, RFC 7636); use **S256**, never `plain`.
- **External user agent only** — system browser, never an embedded WebView (RFC 8252 §4).
- **No client secret in the app.** A secret in a distributed binary is not a secret (RFC 8252 §8.5).
- **Refresh token rotation with reuse detection** (RFC 9700): every refresh issues a new token and
  invalidates the old; presenting an already-invalidated token means theft → revoke the whole family.
- **Single-flight refresh.** The classic bug is five parallel 401s each triggering a refresh, which
  rotation then reads as reuse and signs the user out. One HTTP client, one mutex, retry once.
- **Never sign out on a network error** — distinguish offline from `invalid_grant`.
- **Logout must revoke server-side**, not just delete locally.

### Secure storage — the concrete trap
`expo-secure-store` is AES-encrypted (Android Keystore / iOS Keychain), **but values above ~2,048 bytes
are rejected by the platform**. A real session (access + refresh + user object) exceeds that. Recommended
pattern: **AES-256 key in SecureStore, ciphertext in AsyncStorage**. Also note:
- iOS Keychain **persists across app reinstall** with the same bundle ID; Android does not. Never rely on
  uninstall as a logout.
- `keychainAccessible: WHEN_UNLOCKED` (default) rather than `AFTER_FIRST_UNLOCK` for refresh credentials.

### Token lifetimes (starting proposal, owner-adjustable)
| Token | Lifetime | Rationale |
| --- | --- | --- |
| Access (native) | **10–15 min** | Short enough that a stolen token dies quickly |
| Refresh (native) | **30 days**, rotating, revocable | Marketplace-grade; matches published guidance for e-commerce |
| Web session | **8 h** current, consider shorter + re-auth for admin actions | Admin console holds sensitive operations |
| Absolute session cap | **90 days** | Forces periodic re-authentication |

### Server-side authorization — unchanged, and that is the point
Every request resolves `Principal` **from the verified credential**, then `authorizeAction` /
`projectBookingForPrincipal` decide. **A role claim in a token is a hint to be verified, never an
authorization decision.** Tenant/object scope stays where it is today.

### OTP abuse controls (mandatory, whichever provider wins)
Per-number cooldown + escalating resend delay, per-IP and per-device limits, per-day spend ceiling with
alerting, **sent-to-verified ratio monitoring** (traffic pumping), reCAPTCHA or equivalent before send on
web, SMS region allowlist (India only), and a hard cap that fails closed rather than silently spending.
Because SMS is billed **per message sent**, including codes nobody enters, this is a **denial-of-wallet**
surface, not just a UX problem.

---

## 5. Implementation & test plan (not started)

**Phase 0 — owner decisions (blocking).** Approve provider + SMS provider, token lifetimes, and the DLT
entity/header/template registration owner (needs PAN, GST, authorised signatory, ~₹5,900, days-to-weeks).

**Phase 1 — credential abstraction (no provider yet).** Introduce a `CredentialVerifier` port returning
`Principal | null`; make every route call it. **Tests: same authz results for both mechanisms.**

**Phase 2 — web hardening.** Server-side session store + revocation + session listing.
**Tests:** revoked session rejected immediately; role change takes effect; cross-tenant still denied.

**Phase 3 — native token flow.** PKCE + refresh rotation + SecureStore AES-key pattern.
**Tests (must exist before release):** token expiry, refresh rotation, **reuse detection revokes the
family**, offline does not sign out, logout revokes server-side, disabled account rejected, role change
reflected, cross-tenant denied, reinstall on iOS does not resurrect a session.

**Phase 4 — sandbox auth removal.** `sandboxAuthRefusalReason` becomes a hard *always-refuse* in
production builds; fixture principals are removed from the deployed surface, not merely gated.

**`D-012` closes only when ALL of these are true:**
1. Chosen approach is **implemented** and its tests pass.
2. **Sandbox auth is disabled/removed** for Production, verifiably (not just env-gated).
3. Failure paths are covered: expired, revoked, disabled, role-changed, cross-tenant.
4. The **owner confirms the transition** in writing.

A passing plan is **not** evidence. `describeAuthBoundary()` keeps `productionAuthReady: false` until
then, and a test asserts it.

---

## 6. Explicitly not done

- No provider selected, no account, no credential, no DLT registration.
- No OTP sending, no SMS/WhatsApp integration, no token endpoint.
- No `expo-secure-store` wiring, no mobile API connection.
- No Production auth change, no Production deploy.
- No claim that any provider "works" for us — nothing was contacted.
