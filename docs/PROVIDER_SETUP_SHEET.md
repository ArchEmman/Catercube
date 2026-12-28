# D-012 provider setup sheet — Supabase Auth + MSG91 SMS hook

**Names and instructions only. Never commit, paste or share a value.**

This sheet is derived from the **actual implementation**, not from generic vendor docs: every variable
below is one the code reads today (verified by grepping the source). Variables that the code does *not*
read are marked so you do not waste time setting them.

**Status:** `D-012` is **OPEN**. Nothing here has been executed. Completing it makes the real flow
*possible*; it does not switch anything on.

> **Session 27 update (2026-12-06, owner decision — `D-024`):** **Superseded.** Preview sign-in now
> uses **Supabase email OTP**, not SMS. The MSG91/DLT steps below are **paused and no longer needed
> for this direction** (they remain recorded for a possible SMS revert). What the owner needs for a
> working email-OTP Preview:
> 1. Supabase project in **Mumbai `ap-south-1`** (unchanged) + publishable key/URL.
> 2. **Email templates:** the **Magic Link** template must contain **`{{ .Token }}`** so the email
>    carries a 6-digit code, not a link. Reconcile the exact text with the CaterCube brand.
> 3. **Built-in sender** (no setup): sends **only to the project team's addresses** at **2
>    emails/hour**, no SLA — enough to smoke-test sign-in with the owner's own address.
> 4. **Custom SMTP** (for any real Preview recipient): pick a provider (SES/Resend/Postmark/Brevo/
>    ZeptoMail), verify the sending domain (DKIM/SPF), then Authentication → Emails → **SMTP
>    Settings** (host, port, user, password, from) — **credentials live in Supabase only**, never in
>    this repo or the app. The email rate limit then starts at **30/hour** and is raised under
>    Authentication → Rate Limits (`rate_limit_email_sent`). The Send Email Hook remains the
>    alternative for full control (its secrets live in the hook environment, same rule).
> 5. Set the mobile/server variables exactly as in §2/§3 (the publishable key is still the only
>    thing the app receives).
> 6. Codes are 6 digits, expire after 1 h by default, 60 s per-user resend window, 30 req/5 min per
>    IP on /otp and /verify — the app's resend affordance already reflects this.
>
> **Session 26 update (2026-12-06, owner-delegated):** **MSG91 is now the working choice** for the
> initial Preview SMS provider (`D-022`); Gupshup is deferred. The verification below re-checked the
> Supabase Send SMS Hook path and India DLT requirements against current vendor docs (Supabase Auth
> Hooks page dated Nov 20, 2026; MSG91 help pages current June 2026) **before any account or
> credential exists**. Two deltas change the steps: **PE–TM chain binding is now an explicit step**
> (mandatory for OTP since TRAI's Dec 2024 rule — MSG91's Telemarketer is Walkover Web Solutions, TM ID
> `1302157225275643280`), and **the OTP template category is now answered: Service Implicit** (MSG91's
> own FAQ; Transactional is banks-only — confirm on the chosen portal and apply under both if unsure,
> then use the Service-Implicit id). Supabase Auth still generates and verifies the OTP; MSG91 is
> delivery only; no custom OTP/token logic is implemented.

---

## 1. What the owner must obtain (in order)

| # | Step | Where | Blocking |
| --- | --- | --- | --- |
| 1 | Supabase project in **South Asia (Mumbai) `ap-south-1`** | supabase.com dashboard → New project | **Yes** — region is permanent, cannot be changed later |
| 2 | Publishable (anon) key + project URL | Project Settings → API | **Yes** |
| 3 | TRAI **DLT Principal Entity** registration | Any operator portal (Jio / Airtel / Vi / BSNL) — the ledger is shared nationally | **Yes** — needs PAN, GSTIN, authorised signatory, ₹5,000 + GST per operator portal, days-to-weeks |
| 4 | DLT **PE–TM chain binding** — add MSG91's Telemarketer (Walkover Web Solutions, TM ID `1302157225275643280`) and bind it to the entity | Same DLT portal ("TeleMarketer Request") | **Yes** — mandatory for ALL message types incl. OTP since TRAI's Dec 2024 rule; without the chain, messages block |
| 5 | DLT **header** (6-alphabet sender ID, correlated with the company name) | Same DLT portal | **Yes** |
| 6 | DLT **content template** whose text matches the OTP message **exactly** — category **Service Implicit** (OTPs; Transactional is banks-only per MSG91), `{#var#}` variables (1–2 max, not the last token, **brand name mandatory in the body**) | Same DLT portal; approval ~2–4 business days | **Yes** — a mismatch blocks at the operator even when the API returns 200 |
| 7 | MSG91 account, wallet funded, entity/header/template mapped in the MSG91 panel, "Test DLT" passed on one number | msg91.com | **Yes** for real delivery |
| 8 | Supabase **Send SMS Hook** deployed and pointed at MSG91 | Supabase dashboard → Auth → Hooks (HTTP or Postgres function) | **Yes** |
| 9 | Legal: Supabase DPA + MSG91 DPA reviewed for **DPDP** | — | **Yes** (owner/legal) |

**Open questions to resolve with the providers (do not assume):**
- ~~Whether the OTP template belongs under Transactional (-T) or Service Implicit (-S)~~ — **answered
  (Session 26): Service Implicit, per MSG91's own current FAQ; Transactional is banks-only.** Apply
  under both if unsure and use the Service-Implicit id; still confirm on the chosen portal.
- Whether the entity fee is strictly one-time (current MSG91 FAQ: **₹5,000 + GST per operator portal**).
- Supabase's OTP message format must be reconciled with the approved template text. **Confirm the exact
  rendered string before registering the template.** (Brand name must appear in the template body.)

---

## 2. Server-side variables (admin console / API host)

Set these in the **deployment platform** (Vercel → Project → Settings → Environment Variables) or a local
`.env` that is never committed. Names only:

| Variable | Required? | What it is | Notes |
| --- | --- | --- | --- |
| `CATERCUBE_SUPABASE_URL` | Yes | Project base URL | Public. No trailing slash needed; the code strips it |
| `CATERCUBE_SUPABASE_PUBLISHABLE_KEY` | Yes | Publishable (anon) key | **Public by design.** Never `service_role` |
| `CATERCUBE_SUPABASE_OTP_ENABLED` | Yes to go live | Explicit gate for live sending | Must be the exact string `true`. **Absent/false ⇒ endpoints answer 503 and send nothing** |
| `CATERCUBE_SUPABASE_JWT_ISSUER` | Yes to verify bearer tokens | Issuer, e.g. the project's `/auth/v1` issuer URL | Public |
| `CATERCUBE_SUPABASE_JWKS` | Yes to verify bearer tokens | **Public** JWKS document (JSON) | Public keys only. The code accepts **EC P-256 / ES256** keys and ignores anything else |
| `CATERCUBE_SUPABASE_JWT_AUDIENCE` | Optional | Defaults to `authenticated` | Set only if the project uses a different audience |
| `CATERCUBE_IDENTITY_PROVIDER` | Yes to enable | Selects the provider | Must be `supabase`. **`mock` is refused in every environment** |
| `CATERCUBE_SMS_SENDER` | Optional | `mock` (default) or `msg91` | `msg91` refuses until prerequisites exist |
| `CATERCUBE_DLT_TEMPLATE_ID` | Yes for real SMS | DLT template id | Passed to the sender; must match the approved template |
| `CATERCUBE_ALLOW_MOCK_AUTH` | **Preview only** | Allows the mock sender on a deployed env | **Never set in Production** |
| `CATERCUBE_ALLOW_SANDBOX_AUTH` | **Preview only** | Allows sandbox sign-in on a deployed env | **Never set in Production** |
| `CATERCUBE_ALLOW_FIXTURE_DIRECTORY` | **Preview only** | Serves the non-production fixture subject→Principal directory to `/api/v1/auth/me` | Absent/false ⇒ `/me` answers 503 `DIRECTORY_NOT_CONFIGURED` and every bearer account stays unassigned. A declared-production deployment (`VERCEL_ENV` / `EXPO_PUBLIC_DEPLOYMENT=production`) refuses it **even when set**. **Never set in Production.** |
| `CATERCUBE_SESSION_SECRET` | Yes (already used) | HMAC secret for the web cookie, **≥32 chars** | Unrelated to Supabase; the console keeps its own cookie |

**Do not set anywhere:** the Supabase `service_role` key, the JWT signing secret, or any database
password. Nothing in this codebase reads them, and shipping them would bypass row-level security.

---

## 3. Mobile variables (Expo app)

Expo exposes only `EXPO_PUBLIC_*` to the app bundle. **Anything with this prefix is public** — that is why
only the publishable key goes here.

| Variable | Required? | What it is |
| --- | --- | --- |
| `EXPO_PUBLIC_SUPABASE_URL` | Yes | Project base URL; must start `https://` or config resolution fails closed |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Publishable (anon) key |
| `EXPO_PUBLIC_SUPABASE_AUTH_ENABLED` | Yes | Master switch for real provider auth in the app. Only the exact string `true` enables it; absent, empty, `false` or anything else keeps the app failing closed |
| `EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED` | No | Sandbox gate for the app (the native equivalent of `CATERCUBE_ALLOW_SANDBOX_AUTH`). Only the exact string `true` enables demo identities, and never on a `production` deployment or when a real provider is configured |
| `EXPO_PUBLIC_DEPLOYMENT` | No | `development` \| `preview` \| `production`. `production` refuses demo identities unconditionally, even if the flag above is set |

The mobile app **never** receives a secret. `resolveProviderConfig()` returns `null` if the URL or key is
missing or the URL is not https, and `createSupabaseSessionProvider()` additionally requires
`EXPO_PUBLIC_SUPABASE_AUTH_ENABLED` to be exactly `true`. If any of the three is wrong the factory returns
`null`, no Supabase client is constructed, and the app shows sign-in rather than falling back to demo
identities. The flag is deliberately **off in this repository** — turning it on is the owner's step after
the D-012 review.

If real auth is ever enabled, keep `persistSession: false` on the SDK client (see
`apps/mobile/src/supabase-client-factory.ts`): the SDK's default React Native storage is unencrypted, so
its own copy of the session would sit outside the keychain. `SecureSessionManager` stays the only store.

---

## 4. Supabase Send SMS Hook requirements

The hook is how MSG91 is reached; Supabase does not support MSG91 natively (built-in support is Twilio,
MessageBird, Vonage, TextLocal only).

| Requirement | Detail |
| --- | --- |
| Hook type | HTTP hook (Supabase Edge Function) or Postgres function. HTTP hooks have a total budget of **5 s including up to 3 retries (2 s backoff) on retryable 429/503**; Postgres hooks **2 s**; payload limit **20 KB**; the hook fires only when phone auth is enabled **and** SMS autoconfirm is OFF (autoconfirm-on silently means the hook never runs) |
| Payload | Contains the user and `sms.otp` **which Supabase generated** — we never mint a code |
| Verification | The hook must verify the Standard Webhooks signature using `SEND_SMS_HOOK_SECRET` (`v1,whsec_…`) |
| Downstream | Calls MSG91 with **`PE_ID`**, **`DLT_TE_ID`** and the approved **sender/header** on every request |
| Message text | Must match the DLT-approved template **exactly** — same wording, spacing and variable positions |
| Failure behaviour | A non-2xx response makes Supabase treat the send as failed. Return an error rather than silently dropping |
| Secrets | `SEND_SMS_HOOK_SECRET` and the MSG91 auth key live **in the hook's environment only** (Supabase Edge Function secrets — dashboard / `supabase secrets set`, owner-configured) — never in this repo, never in `EXPO_PUBLIC_*`, never in chat. **Verified in-session:** nothing in this repo reads any MSG91 credential (grep evidence), and the mobile bundle receives only the publishable key |

**Validation gate:** use MSG91's "Test DLT" on **one** number before any bulk traffic. Confirm the message
arrives and the template is accepted. Until that passes, real delivery is unproven.

---

## 5. Order of operations (to avoid a half-live state)

1. Create the project in **Mumbai** and record the URL + publishable key in the deploy platform.
2. Complete DLT entity → header → template. Confirm the template text against Supabase's OTP wording.
3. Configure MSG91 and pass "Test DLT" on one number.
4. Deploy the Send SMS Hook with MSG91 credentials in the hook environment.
5. Set the server variables **except** `CATERCUBE_SUPABASE_OTP_ENABLED`.
6. Verify the app reports "provider not configured" ⇒ still 503. This proves fail-closed before live send.
7. Only then set `CATERCUBE_SUPABASE_OTP_ENABLED=true` in a **Preview** environment and test the real flow.
8. Production requires: real flow tested, sandbox auth disabled for Production, evidence reported, and
   the owner's explicit confirmation. **`D-012` closes only then.**

## 6. What is still mock even after all of the above

- `apps/mobile` ships a **real** adapter (`supabase-session-provider.ts`) and a real client factory
  (`supabase-client-factory.ts`), but the factory is gated off and every test drives a hand-written fake
  of the SDK. **No request has ever been made to a real Supabase project from this app.**
- The session payload is held entirely in SecureStore and is **refused if it exceeds ~2,048 bytes**;
  a ciphertext overflow store (AES key in SecureStore + ciphertext elsewhere) is **not** wired.
- Refresh rotation and reuse detection have **never run against the real provider**.
