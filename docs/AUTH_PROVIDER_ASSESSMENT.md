# D-012 — Production authentication provider assessment

**Status:** Assessment complete, **candidate validation complete**. **`D-012` remains OPEN.** No provider
selected or approved, no account created, no credential issued, no OTP sent, no Production auth changed.

> **Session 27 addendum (2026-12-06, owner decision — `D-024`):** **Preview sign-in migrates from
> SMS to Supabase email OTP; the MSG91/SMS direction (Session 26's `D-022`) is superseded** and no
> MSG91/DLT work continues. Supabase Auth remains the sole OTP generator/verifier
> (`signInWithOtp({ email })` + `verifyOtp({ email, token, type: 'email' })`). Verified current
> limits/config: **built-in sender = team addresses only, 2 emails/hour, no SLA** (owner smoke tests
> only); **custom SMTP** (Authentication → Emails → SMTP) removes the recipient restriction and
> starts at **30 emails/hour** (raisable under Rate Limits); the **Magic Link template needs
> `{{ .Token }}`** for a 6-digit code; codes expire after 1 h with a 60 s per-user resend window and
> 30 req/5 min per IP on /otp and /verify. The mobile flow was migrated (mock-only tests; SecureStore,
> server-side subject→Principal mapping, fail-closed unmapped users and demo-identity separation all
> preserved). No custom OTP logic; no real email sent; `D-012` OPEN.
>
> **Session 26 addendum (2026-12-06, owner-delegated — `D-022`):** **MSG91 adopted as the working
> initial Preview SMS provider; Gupshup deferred.** Delivery only — Supabase Auth still generates and
> verifies every OTP via the Send SMS Hook; no custom OTP/token logic. Re-verification against current
> docs **before any credentials exist**: Supabase Auth Hooks (Nov 20, 2026) and self-hosting hook
> config (Nov 26, 2026) confirm the hook path, Standard Webhooks secret (`v1,whsec_…`), 5 s budget
> *including* up to 3 retries (2 s backoff) on 429/503, 20 KB payload, and the autoconfirm-OFF
> requirement; MSG91 help pages (June 2026) confirm the DLT requirements and **resolve the two open
> questions above**: OTP templates register under **Service Implicit** (Transactional is banks-only),
> and **PE–TM chain binding is mandatory for OTP** (MSG91 Telemarketer = Walkover Web Solutions,
> TM ID `1302157225275643280`). The secret store is fixed by the integration: MSG91 authkey + hook
> secret live **only in the Supabase hook environment**; this repo reads no MSG91 credential and the
> mobile bundle receives only the publishable key. Staff/admin policy working default recorded as
> **`D-023`** (least privilege; no admin bearer identities mapped; admin roles owner-designated and
> server-assigned; ordinary staff never cross-tenant admin).

**Date:** 2026-12-04 · **Evidence convention:** **[V]** = verified from vendor docs or published package
source · **[S]** = secondary source · **[A]** = assumption, unconfirmed. Dates below are the page's own
last-updated date where the vendor published one.

### Sources read (2026-12-04)

| Source | Page date | What it settled |
| --- | --- | --- |
| `supabase.com/docs/guides/auth/phone-login` | Nov 16, 2026 | Native SMS providers are **Twilio, MessageBird, Vonage, TextLocal only**; 60 s resend, 1 h OTP expiry; Supabase explicitly warns about **India TRAI DLT** |
| `supabase.com/docs/guides/auth/auth-hooks/send-sms-hook` | Dec 9, 2025 | Send SMS Hook is the **only** path for MSG91; **names MSG91 as the India example**; hook payload includes the OTP; Standard Webhooks signing; 5 s HTTP / 2 s Postgres timeout |
| `supabase.com/docs/guides/auth/auth-hooks` | Nov 20, 2026 | Send SMS hook available on **Free and Pro** |
| `supabase.com/docs/guides/auth/rate-limits` | Oct 26, 2026 | 30 SMS/h project default; 30 req/5 min per IP on OTP + verify; 60 s per-user window |
| `supabase.com/docs/guides/auth/sessions` | Dec 2, 2026 | Access token 1 h default (5–60 min guidance); **single-use refresh**; **reuse detection with 10 s reuse interval**; session limits **Pro+ only** |
| `supabase.com/docs/guides/auth/server-side/creating-a-client` | Oct 1, 2026 | **Never trust `getSession()` server-side**; use `getClaims()`/`getUser()` |
| `supabase.com/pricing` | live, 2026-12-04 | Free 50k MAU + **pause after 1 week idle**; Pro $25 → 100k MAU, $0.00325/MAU; Team $599 |
| `supabase.com/docs/guides/platform/regions` | Nov 22, 2026 | **Mumbai `ap-south-1` exact region**; region **cannot be changed**; region ≠ compliance |
| `@supabase/ssr@0.12.7` published tarball (`dist/main/utils/constants.js`) | package source | **`httpOnly: false`, `maxAge: 400 days`** by default — read directly, not from a blog |
| `msg91.com` OTP pricing + template/help pages | checked 2026-12-04 | ₹0.25→₹0.16 volume slabs, +18% GST; `PE_ID` + `DLT_TE_ID` required per call; "Verified by DLT" template state |
| DLT / TRAI third-party guides (multiple) | Oct–Nov 2026 | PE ₹5,900 incl. GST one-time, shared nationally; template 24–48 h; **category -T vs -S conflict** |
| Gupshup pricing pages (third-party analysis) | Oct 2026 | **No published India SMS rate** — quote only; WhatsApp OTP ≈₹0.20 |

**Caveat:** prices and provider behaviour change. Re-verify before signing anything.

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
- **Cost (verified, supabase.com/pricing):** Free $0 / 50,000 MAU / 500 MB DB, **projects pause after
  1 week of inactivity**, limit 2 active projects. Pro from **$25/mo**, 100,000 MAU then **$0.00325/MAU**,
  includes $10/mo compute credit. Team from $599/mo (SOC 2 + ISO 27001). **Phone *sign-in* carries no
  Supabase per-message fee** — the messaging provider bills you.
- **Why it stands out:** OTPs travel over **our own DLT-registered** header and template at domestic
  rates (~₹0.16–0.25/OTP) instead of Google's $0.07. Supabase's **own Send SMS Hook docs name MSG91 as
  the India example**, which is the strongest available signal that the path is supported rather than
  merely possible.
- **Important correction to the earlier draft:** MSG91 and Gupshup are **not** native Supabase SMS
  providers. Built-in config supports Twilio, MessageBird, Vonage and TextLocal (community-supported).
  MSG91/Gupshup require the **Send SMS Hook** — an HTTP edge function or Postgres function we deploy and
  maintain. That is real extra work and a real extra failure mode; see §3.
- **Abuse controls (verified):** project-wide **30 SMS/hour** default (customizable), sign-in/OTP
  endpoints **30 req / 5 min per IP** with burst 30, **60-second per-user OTP window**, verification
  **30 req / 5 min per IP**, token endpoint 150 req / 5 min. Weaker than Firebase's reCAPTCHA + SMS
  region policy, so **application-level throttling and a spend ceiling remain mandatory**.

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

## 3. Deep validation: Supabase Auth + MSG91/Gupshup (preferred candidate)

**Evidence convention used below:** **[V]** verified from the vendor's own documentation or published
package source on 2026-12-04; **[S]** secondary source (third-party page, issue report, pricing blog);
**[A]** assumption we have not confirmed with the vendor and **must not** build on.

### 3.1 Cost model

| Line | Amount | Status |
| --- | --- | --- |
| Supabase Free | $0, 50k MAU, **pauses after 1 week idle** | **[V]** |
| Supabase Pro | from $25/mo, 100k MAU, then $0.00325/MAU | **[V]** |
| Supabase per-SMS fee (phone sign-in) | **none** — provider bills | **[V]** |
| Phone as **second factor** (not needed) | $75/mo, hourly, **excluded from spend cap** | **[S]** |
| MSG91 OTP SMS | ₹0.25 @5k slabs → ₹0.16 @~9.6 lakh; negotiated to ₹0.13 | **[V]** (vendor pricing page) |
| Gupshup OTP SMS | **no published SMS rate** — quote-only; third-party estimates ~₹0.17 | **[S]/[A]** |
| DLT Principal Entity | ₹5,900 incl. GST, one-time, one operator portal, ledger shared nationally | **[V]** (multi-source agree) |
| DLT header + templates | free–₹5,900 depending on portal; templates 24–48 h | **[S]** |
| GST on SMS | **18% on top** of every rate above | **[V]** |

**Working figure for planning: ≈₹0.20–0.30 per delivered OTP** (₹0.16–0.25 + 18% GST). At 10,000
sign-in OTPs/month that is roughly **₹2,000–3,000/month** in messaging — trivial next to engineering
cost, which is why **cost is not the deciding factor here**. It only becomes material under abuse (see
3.5) or at very large volume.

> **Cost is not the strongest argument for Supabase.** The strongest argument is **DLT ownership**
> (our header, our templates, our brand) plus **no per-MAU toll** on an OTP-first marketplace.

### 3.2 India DLT registration, header and template requirements

| Requirement | Detail | Status |
| --- | --- | --- |
| Principal Entity (PE) ID | 19-digit ID from any operator portal (Jio/Airtel/Vi/BSNL) using PAN + GSTIN + corporate docs; **shared nationally across operators** | **[V]** |
| Header / Sender ID | 6-char alphanumeric, per brand/use case, registered under a category | **[V]** |
| Content template | Exact text with `{#var#}` placeholders; **≤2 variables**; variable cannot be the last token | **[S]** |
| Transmission | `PE_ID` + `DLT_TE_ID` + header sent **on every API call**; operator blocks on mismatch | **[V]** |
| Approval time | ~24–48 h templates; entity commonly days to weeks | **[S]** |
| Cost | PE ₹5,900 incl. GST one-time (header may be free or charged by portal) | **[V]** |

**Unresolved, must be confirmed on the actual portal (do not assume either way):**
- **Header category: Transactional (-T) vs Service Implicit (-S).** Sources conflict. Gupshup guidance
  points to Service Implicit for non-bank OTP; another source treats OTP as transactional. A wrong
  category means **messages block at the switch**, sometimes while the API still returns HTTP 200.
- Whether the ₹5,900 is strictly one-time or recurring. Most 2026 sources say one-time; one disagrees.
- Whether DLT flags our specific OTP template for variable-position or brand-name rules.

**Consequence:** DLT registration is **not** something an agent can do, and it is **not** something a
sandbox can test. It needs company documents and an authorised signatory, and it must happen **before**
any real OTP can be delivered.

### 3.3 Data handling and residency

| Property | Detail | Status |
| --- | --- | --- |
| Region choice | **South Asia (Mumbai) `ap-south-1`** is an exact selectable region; primary Postgres + Auth + Storage are hosted there | **[V]** |
| Region is permanent | **Once selected you cannot change it** — migrate to a new project instead | **[V]** |
| Region ≠ compliance | Supabase states region selection is a data-location control, **not proof of regulatory compliance** | **[V]** |
| India DPDP | The 2025 DPDP Rules are phased to ~May 2027 and reportedly do **not** require blanket localisation; India-only would be our own stricter choice | **[S]** |
| Residency exceptions | **Logs stored in the EU**; Storage may be CDN-cached; sub-processors and backups can sit outside the region | **[S]** — needs DPA review |
| Contract | Supabase offers a **DPA**; GDPR-oriented, so India DPDP terms need legal review | **[V]/[A]** |

**What Supabase would hold as data controller/processor:** the user's **phone number** (a personal
datum under DPDP), auth user IDs, session metadata, and OTP request logs. **We must keep PII out of logs**
and confirm retention. We would **not** store passwords (there are none).

**MSG91 would additionally hold:** phone numbers and message content/DLT IDs, with its own retention.
Its DPA and India-specific data-handling terms are **unread [A]** — this is an owner/legal task, not an
engineering one.

### 3.4 Web admin — HttpOnly session flow (a real regression risk)

The current console already has the property we want: `HttpOnly` + `SameSite=Lax` + `Secure`, 8-hour
TTL, timing-safe HMAC verification.

**Adopting `@supabase/ssr` naively would make this worse.** Verified from the published package
`@supabase/ssr@0.12.7` (`dist/main/utils/constants.js`):

```js
DEFAULT_COOKIE_OPTIONS = {
  path: "/",
  sameSite: "lax",
  httpOnly: false,        // <-- script-readable
  maxAge: 400 * 24 * 60 * 60,  // <-- 400 days
}
```

So the default stores the **access and refresh tokens in a JS-readable cookie with a 400-day life**.
Community security audits report exactly this in real projects (CWE-1004/CWE-614). Any script that runs
on the origin could read the refresh token.

**Therefore, if Supabase is chosen for web:**

1. **Keep the existing `HttpOnly` cookie as the browser-facing session.** Do not let the browser hold
   Supabase tokens directly.
2. Preferred shape: server exchanges the Supabase session for **our own opaque session** in a
   `HttpOnly; Secure; SameSite=Lax; __Host-` cookie, with a server-side record we can revoke.
3. If `@supabase/ssr` is used at all, **pass `cookieOptions` explicitly** (`httpOnly: true`,
   `secure: true`, short `maxAge`) and **never** rely on library defaults.
4. **Never authorize from `getSession()`** — it reads the cookie without verifying it. Use
   `getUser()`/`getClaims()` server-side. **[V]** — this is the single most commonly reported Supabase
   auth mistake.

**Net:** web can be done safely, but it is **not** "install the SDK and get HttpOnly". This must be an
explicit acceptance criterion, not an implementation detail.

### 3.5 OTP abuse controls (denial-of-wallet)

Verified Supabase defaults: project **30 SMS/hour**, OTP endpoints **30 req/5 min per IP** (burst 30),
**60 s per-user** resend window, verify **30 req/5 min per IP**.

**Gap:** a 30 SMS/hour project cap is far too low for real traffic and **must** be raised — and once
raised, Supabase's limits are no longer a meaningful spend guard. The real controls must live in **our**
Send SMS hook and app layer:

| Control | Where |
| --- | --- |
| Per-number cooldown + escalating backoff | app + hook |
| Per-IP and per-device caps | app (Supabase IP limits help, `Sb-Forwarded-For` needs enabling) **[V]** |
| India-only number allowlist | app |
| **Hard daily spend ceiling that fails closed** | hook |
| Sent-vs-entered ratio alerting (traffic pumping) | hook + dashboards |
| CAPTCHA before send | Supabase supports CAPTCHA; **[V]** enable it |

### 3.6 Mobile — refresh token lifecycle and secure storage

| Property | Supabase behaviour | Status |
| --- | --- | --- |
| Access token | JWT, default **1 hour**; **5–60 min** sensible; <5 min discouraged (clock skew) | **[V]** |
| Refresh token | **Single-use**; exchanged each time for a new pair | **[V]** |
| Reuse detection | **Yes** — reuse outside a **10 s reuse interval revokes the session family** | **[V]** |
| Session limits | Time-boxed, inactivity, single-session — **Pro plans and up only** | **[V]** |
| Sign-out | Revokes refresh token server-side | **[V]** |
| Session identity | `session_id` claim maps to `auth.sessions` row | **[V]** |

**The 10-second reuse interval is a gift:** it absorbs the classic parallel-401 race that bites
home-grown rotation. We should still implement **single-flight refresh**, but a bug there degrades to a
brief retry rather than a spurious global sign-out.

**Secure storage (unchanged, still binding):**
- `expo-secure-store` **rejects values >~2,048 bytes**; a Supabase session exceeds that.
  → **AES-256 key in SecureStore, ciphertext in AsyncStorage**, exactly as Supabase's own Expo guide
  prescribes. **[V]**
- **iOS Keychain survives app reinstall** (same bundle ID) → uninstall is **not** logout; call sign-out.
- Prefer `keychainAccessible: WHEN_UNLOCKED`.
- Background refresh: iOS suspends timers — start/stop auto-refresh on `AppState` change. **[V]**

**Note:** Supabase's Expo guidance covers **social/OAuth** (PKCE + deep links). **Phone OTP is a
different flow** — code entry, `verifyOtp`, no browser redirect. So the RFC 8252 external-user-agent and
PKCE redirect requirements apply only if we later add a browser-based provider. **Phone OTP does not
need a webview or a redirect URI**, which removes a whole class of native-auth bugs.

### 3.7 Revocation and logout

| Requirement | Support | Status |
| --- | --- | --- |
| Sign-out kills refresh token | Yes | **[V]** |
| Reuse detection revokes family | Yes (outside 10 s window) | **[V]** |
| Time-box / inactivity / single-session | **Pro+ only** | **[V]** |
| Admin disable a user | Via admin API / `auth.users` — needs confirming our exact mechanism | **[A]** |
| Immediate kill of an in-flight access token | **No** — JWT stays valid until expiry (≤1 h default) | **[V]** |

**That last row is the honest limitation.** Revocation is effective at the next refresh, not instantly.
Mitigation: **keep access tokens short (10–15 min)**, and for genuinely urgent revocation use the
session table to reject the `session_id` in our own middleware. This must be a **documented decision**,
not discovered in an incident.

### 3.8 How the existing server-side authorization boundary stays unchanged

This is the part that must **not** change, and the evidence that it does not need to:

1. **Today:** `session.ts` verifies a signed cookie → resolves a `Principal` → every route calls
   `authorizeAction` / `projectBookingForPrincipal`. Authorization never inspects the credential.
2. **With Supabase:** a `CredentialVerifier` returns a `Principal` from the verified Supabase user →
   the **same** `authorizeAction` runs on the **same** `Principal` shape.
3. **The only new mapping is `Supabase user → Principal`.** That mapping is the security-critical seam:
   - resolve role from a **server-controlled store** (`app_metadata` or a roles table), **never** from
     `user_metadata` (user-editable) or from the client;
   - resolve `clientId`/`vendorId`/`fieldWorkerId` from our own database, not from a token claim we
     didn't write;
   - deny by default if the mapping is missing.
4. **`authorizeAction` and its tests stay untouched.** If a proposed change requires editing authz rules
   to "support Supabase", the proposal is wrong.
5. **Proof to run in Phase 1:** the existing negative-authz suite (cross-tenant, role escalation,
   disabled user) must pass **unchanged** with `Principal` supplied from the new verifier. Same tests,
   different credential source.

### 3.9 Supabase vs Firebase — only where it matters (corrections to the earlier draft)

| Dimension | Supabase + MSG91 | Firebase | Which matters here |
| --- | --- | --- | --- |
| India SMS cost | ≈₹0.20–0.30/OTP | **≈₹6/OTP ($0.07)** | **Decisive** — 20–30× |
| Our own DLT header/brand | **Yes** | No — Google's sender | **Decisive** |
| Abuse controls out of the box | Moderate; **we build the rest** | **Strong** (reCAPTCHA, region policy, ratio signals) | Firebase wins clearly |
| India region for auth data | **Mumbai `ap-south-1`** | **Correction:** Firebase Auth *does* let you select a **data location** at project creation (e.g. `asia-south1`), which **cannot be changed** afterwards. The earlier draft called this "no region choice" — that was wrong. | Both acceptable; Firebase is **not** regionless |
| Messaging integration work | **Send SMS Hook we deploy** (MSG91 named in Supabase docs) | Built-in, zero code | Firebase wins |
| Session/rotation maturity | Single-use refresh + reuse detection, 10 s grace | Solid | Comparable |
| Exit cost | Postgres + standard JWT — low lock-in | Google-specific | Supabase edges ahead |

**Why Supabase still wins for this product:** the **20–30× per-OTP cost difference** and **sender
identity** compound across every login for every user, forever. Firebase's advantages (better abuse
controls, zero integration code) are **one-time engineering costs we would have to build anyway for
denial-of-wallet safety** — Supabase does not remove that obligation, but the hook is ours to
instrument, which is arguably better for a spend ceiling.

**Where Firebase would win:** if the owner prioritises **speed to a working, abuse-hardened flow** and
accepts ≈₹6/OTP plus a Google-branded sender. That is a legitimate commercial choice, not a mistake.

### 3.10 Unresolved questions (blocking or near-blocking)

| # | Question | Who | Blocking? |
| --- | --- | --- | --- |
| 1 | DLT header category **-T vs -S** for OTP | owner + provider | **Yes** (messages block) |
| 2 | Is DLT PE fee strictly one-time? | owner | No, but budget |
| 3 | MSG91 / Gupshup **DPA + India data-handling** terms | owner + legal | **Yes** (DPDP) |
| 4 | Supabase DPA adequacy for **DPDP** (GDPR-oriented) | legal | **Yes** |
| 5 | Does the **Free plan** suffice for pilot, given pause-on-idle and 2-project limit? | owner | No — Pro at $25 is the realistic answer |
| 6 | Exact **admin-disable** mechanism we will expose | engineering | Yes for Phase 2 |
| 7 | Buy vs build the **Send SMS hook** (edge function vs Postgres function) | engineering | No |
| 8 | Does Supabase's OTP length / message template satisfy DLT template rules? | engineering + provider | **Yes** — OTP text must match an approved template **exactly** |

**#8 is the subtle killer.** Supabase generates the OTP and hands it to the hook; our DLT template must
be approved for the **exact** message text we send. Any mismatch (padding, wording, brand name) is
blocked at the operator while the API may still report success. **This must be validated with a single
test number via MSG91's "Test DLT" option before any bulk use.**

---

## 4. Recommendation (provisional — owner must approve)

**Shortlist for the pilot: Supabase Auth (phone OTP, Mumbai `ap-south-1`) + MSG91 over the Send SMS Hook,
with our own DLT-registered header and template. Runner-up: Firebase Auth if integration speed outranks
cost and sender branding.**

**Confidence: medium-high on the Supabase choice, low on any specific SMS vendor until a DLT template is
actually approved and one test message is delivered.** Gupshup is an acceptable MSG91 alternative but is
**quote-only** on India SMS, so MSG91 is preferred purely because its pricing is published.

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

**Conditions attached to this recommendation** (any one failing should reopen the choice):

1. A DLT template matching Supabase's OTP message format is **approved** and one test OTP is
   **delivered** to an Indian number via MSG91's "Test DLT" flow.
2. MSG91's DPA / data-handling terms are acceptable for **DPDP**, and Supabase's DPA covers our use.
3. The web console **keeps `HttpOnly` cookies from day one** — no reliance on `@supabase/ssr` defaults.
4. A hard daily **spend ceiling** exists in the Send SMS hook before any real traffic.
5. `Principal` mapping is from **server-controlled** role/tenant stores only.

**This is a recommendation, not a selection or approval.** No account, key, credential or provider
relationship was created, and no OTP was sent.

---

## 5. Target design (to be built *after* owner approval)

### Web admin — keep `HttpOnly` cookies (and override library defaults)
- Keep server-side session cookies; **do not** move the admin console to bearer tokens in browser
  storage. `HttpOnly` + `SameSite` remains the right defence against token theft via XSS.
- **`@supabase/ssr` defaults to `httpOnly: false` and `maxAge: 400 days`** (verified in
  `0.12.7` package source). Shipping defaults would be a **regression** from the current cookie.
  Pass `cookieOptions` explicitly, or keep our own opaque `HttpOnly` session and never expose
  Supabase tokens to the browser. See §3.4.
- **Never authorize from `getSession()`** server-side — use `getClaims()`/`getUser()`. **[V]**
- Add: server-side session store with **revocation**, an absolute session cap, and a session/device list.

### Native app — phone OTP + token handling
- **Phone OTP needs no browser at all.** `signInWithOtp(phone)` → user types the 6-digit code →
  `verifyOtp({ phone, token, type: 'sms' })` → session. **No webview, no redirect URI, no PKCE**
  for this flow, which removes an entire class of native-auth bugs. **[V]**
- **PKCE (S256) and the external-user-agent rule (RFC 8252) apply only if we later add a
  browser-based provider** (Google/Apple sign-in). Do not introduce them for OTP.
- **No client secret in the app.** A secret in a distributed binary is not a secret (RFC 8252 §8.5).
  Supabase's publishable/anon key is public by design; the **service_role key must never ship**. **[V]**
- **Refresh rotation is already provided** — Supabase refresh tokens are single-use and reuse outside a
  **10 s grace window revokes the session family** **[V]**. This is the RFC 9700 behaviour we would
  otherwise have to build, and the 10 s grace absorbs most races.
- **Single-flight refresh still required.** Even with the grace window, five parallel 401s should
  produce one refresh. One HTTP client, one mutex, retry once. A bug here now degrades to a short retry
  rather than a spurious global sign-out — but do not rely on that.
- **Never sign out on a network error** — distinguish offline from `invalid_grant`.
- **Logout must revoke server-side**, not just delete locally.

### Secure storage — the concrete trap
`expo-secure-store` is AES-encrypted (Android Keystore / iOS Keychain), **but values above ~2,048 bytes
are rejected by the platform**. A real session (access + refresh + user object) exceeds that. Recommended
pattern: **AES-256 key in SecureStore, ciphertext in AsyncStorage**. Also note:
- iOS Keychain **persists across app reinstall** with the same bundle ID; Android does not. Never rely on
  uninstall as a logout.
- `keychainAccessible: WHEN_UNLOCKED` (default) rather than `AFTER_FIRST_UNLOCK` for refresh credentials.

### Token lifetimes (verified defaults vs what we should set)
| Token | Supabase default | **We should set** | Rationale |
| --- | --- | --- | --- |
| Access (native) | **1 h** **[V]** | **10–15 min** | Dying JWT can't be revoked; short life bounds the damage |
| Refresh (native) | Never expires, **single-use**, 10 s reuse grace **[V]** | 30 days + absolute cap | Rotation is handled for us |
| Web session | 8 h (our current cookie) | keep 8 h, consider **shorter + re-auth** for admin actions | Console holds sensitive operations |
| Absolute session cap | Pro+ session limits **[V]** | **90 days** | Forces periodic re-authentication |

**Do not go below 5 minutes** for the access token — Supabase explicitly warns about clock skew and
refresh storms **[V]**. 10–15 min sits safely inside the guidance.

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

## 6. Implementation & test plan (not started)

**Phase 0 — owner decisions (blocking).** Approve provider + SMS provider, token lifetimes, and the DLT
entity/header/template registration owner (needs PAN, GST, authorised signatory, ~₹5,900, days-to-weeks).

**Phase 1 — credential abstraction (no provider yet).** Introduce a `CredentialVerifier` port returning
`Principal | null`; make every route call it. **Tests: same authz results for both mechanisms.**

**Phase 2 — web hardening.** Server-side session store + revocation + session listing.
**Acceptance criterion (not optional):** session cookie remains `HttpOnly` + `Secure` + `SameSite` +
`__Host-`, and the Supabase token is **never** placed in a JS-readable cookie. A test must assert the
`Set-Cookie` header contains `HttpOnly` — otherwise `@supabase/ssr` defaults silently regress it.
**Tests:** revoked session rejected immediately; role change takes effect; cross-tenant still denied;
`Set-Cookie` is `HttpOnly`; `getSession()` is not used for any access decision.

**Phase 3 — native token flow.** Phone OTP (`signInWithOtp`/`verifyOtp`) + SecureStore AES-key pattern +
single-flight refresh. Rotation/reuse detection is provided by Supabase; we test that we rely on it
correctly.
**Tests (must exist before release):** token expiry, refresh rotation, **reuse detection revokes the
family**, offline does not sign out, logout revokes server-side, disabled account rejected, role change
reflected, cross-tenant denied, reinstall on iOS does not resurrect a session, session >2,048 bytes
round-trips through the AES-key store.

**Phase 3b — Send SMS hook + DLT gate (must precede any real OTP).** Deploy the hook with a hard daily
spend ceiling that fails closed; register the DLT template against the **exact** message text; validate
with one test number via MSG91 "Test DLT". **No bulk traffic until one message is confirmed delivered.**
**Tests:** spend ceiling stops sending; unapproved template fails loudly rather than silently;
non-India numbers rejected.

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

## 6b. Implementation status (Session 9 — built behind config, mocks only)

The owner superseded the board rejection and asked for the path to be built in **development/Preview**
with safe mocks. What now exists, and what still does not:

| Capability | Status | Where |
| --- | --- | --- |
| JWT verification (ES256/HS256, `alg` allowlist, `iss`/`aud`/`exp`/`nbf`) | **Built + tested** | `identity-provider.ts` |
| Token → `Principal` from **server-controlled** directory | **Built + tested** | `identity-provider.ts` |
| Session revocation (closes the JWT-expiry window) | **Built + tested** | `SessionRevocationStore` |
| OTP throttling + **fail-closed daily spend ceiling** | **Built + tested** | `OtpSendLimiter` |
| Indian number normalisation (strict, 6-9 ranges only) | **Built + tested** | `normalizeIndianPhone` |
| Mock SMS sender (sends nothing, refuses when deployed) | **Test-only** — not selectable in product | `MockSmsSender` |
| Bearer **or** cookie → one `Principal` | **Built + tested** | `request-principal.ts` |
| OTP request/verify endpoints that **delegate** | **Built + live-tested (503 without provider)** | `/api/v1/auth/otp` |
| `ProviderOtpClient` seam | **Built + tested**; live Supabase body **not written** | `createProviderOtpClient` |
| **Real** SMS sending (MSG91 via Send SMS Hook) | **Refuses by design** | `Msg91SmsSender` |
| OTP **issuance / verification / refresh rotation** | **Supabase's responsibility** — we removed our versions | §6c |
| Supabase project / issuer keys | **Not configured** (owner action) | env only |
| Durable send-throttle storage | **Not built** — process-local only | gap |
| `expo-secure-store` in mobile | **Not built** | gap |
| Refresh-token storage on device | **Not built** | gap |

**Why the gap list matters more than the built list:** everything built is a *property* test (does
verification reject `alg:none`? does the ceiling stop sending?), not a *provider* test (does MSG91
deliver, and does the DLT template match?). The second kind cannot be tested without the owner's
account and an approved template, and passing the first kind proves nothing about the second.

**Deliberately preserved:** `authorizeAction()` and the `HttpOnly` cookie policy are unchanged. A test
asserts a provider-derived principal and a sandbox principal produce identical authorization results,
including identical denial reasons.

---

## 6c. Integration audit (Session 10) — what is plumbing vs. what wrongly duplicates the provider

Owner direction: Supabase must own OTP issuance, verification and refresh rotation; MSG91 is reached
through the **supported SMS hook**; our server verifies provider-issued credentials and maps them to a
`Principal`. This audit classifies what Session 9 built against that rule.

### Keep — provider-neutral plumbing (correct, and the reason to have written it)

| Code | Why it stays |
| --- | --- |
| `verifyJwt` (ES256/HS256, `alg` allowlist, `iss`/`aud`/`exp`/`nbf`) | Verifying a **provider-issued** credential is our job. This is the seam the owner asked for. |
| `buildJwtConfig` (JWKS parsing, EC P-256 only) | Provider public keys, never secrets. |
| `resolvePrincipal` + `PrincipalDirectory` | The `Supabase user → Principal` mapping. Must be ours; role never comes from a token. |
| `SessionRevocationStore` | Our policy for "sign out now", complementing provider revocation. Provider-neutral. |
| `verifyCredential` | Composes the above; no provider semantics. |
| `normalizeIndianPhone` | Input validation before any send. |
| `OtpSendLimiter` | **Our** spend guard (denial-of-wallet). Defence in depth, not OTP logic. |
| `SmsSender` port + `MockSmsSender` + `Msg91SmsSender` | The SMS hook's downstream. MSG91 call shape lives here. |
| `request-principal.ts` | Cookie **or** bearer → one `Principal`. |

### Remove or confine — custom logic that duplicates the provider

| Code | Problem | Corrected |
| --- | --- | --- |
| `randomInt(...)` OTP generation in the route | Supabase generates the code and hands it to the hook. We must never mint one. | **Removed** |
| `pendingCodes` map (store/compare codes, attempt counter) | Supabase verifies. Custom verification is a second, weaker code path. | **Removed** |
| `OTP_TTL_MS = 5 min`, `MAX_VERIFY_ATTEMPTS = 5` | Conflicting policy: Supabase uses a **60 s resend window** and **1 h expiry** with its own attempt limits. Two sources of truth is worse than one. | **Removed** |
| Mock identity provider in `describeProvider` | Made the *product* path look configurable when it was a test device. | **Confined to test mocks** |
| Custom verify endpoint (`PUT`) | Re-implemented what `/auth/v1/verify` does. | **Replaced** by delegating to Supabase |

### Not implemented anywhere, correctly

Refresh-token rotation and reuse detection are **Supabase's**, per its docs (single-use refresh, reuse
detection, 10 s grace). We do not build a parallel implementation; we consume the resulting session and
verify the access token.

---

## 7. Explicitly not done

- No provider selected, no account, no credential, no DLT registration.
- No OTP sending, no SMS/WhatsApp integration, no token endpoint.
- No `expo-secure-store` wiring, no mobile API connection.
- No Production auth change, no Production deploy.
- No claim that any provider "works" for us — nothing was contacted.
