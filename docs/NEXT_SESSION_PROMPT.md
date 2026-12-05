# Next session prompt

Paste this to start the next session.

---

You are continuing work on **Catercube** (repo `ArchEmman/Catercube`, branch
`arena/93c462e8-catercube`). Read `docs/PROJECT_BRAIN.md`, `docs/SESSION_HANDOFF.md` and
`docs/DECISIONS.md` first, then follow the standing playbooks (security-and-privacy, product-and-session
workflow, architecture, testing).

**State:** Session 14 connected the mobile session to the server API. `GET /api/v1/auth/me` verifies
the bearer **access token** (existing verifier, ES256 JWKS) and resolves the subject through a
**server-side, explicitly non-production fixture directory** gated by
`CATERCUBE_ALLOW_FIXTURE_DIRECTORY` (declared-production deployments refuse it; every response carries
the fixture label). The mobile client (`src/api-client.ts`) sends **only the access token**, maps
responses to a closed outcome set, and keeps unknown/unmapped/suspended users on the pending-role
screen with an explicit "not yet enrolled" answer. Token `role`/tenant claims are ignored — the
directory is the only source of roles (tested, including over live HTTP). A pre-existing defect was
found and fixed: `describeProvider(env)` consulted only an injected config no call site passes, so
bearer authentication was permanently impossible; it now derives the config from env (regression test
pins it). **The real-provider flag is `false`**, no Supabase project has ever been contacted, and the
directory holds fixtures only. **`D-012` remains OPEN**: booking routes are still cookie-only
(`resolveRequestPrincipal()` has zero callers), no live provider client traffic, no credential, no
real OTP, no Production auth change. Payments stay sandbox-only.

**Six facts that must not be re-learned:**
1. **Never mint, store or compare an OTP code.** Supabase does that. A source-level test fails if
   `randomInt`/`pendingCodes`/`OTP_TTL_MS` reappear in the OTP route.
2. **Never move session credentials out of SecureStore.** No AsyncStorage, no plain preferences, no
   token logging — source guards enforce all three. An oversized session is **refused**, not downgraded.
3. **Do not build a second token system.** Refresh calls the provider and persists its pair; rotation and
   reuse detection are Supabase's. Keep `persistSession: false` **and** the seed-before-refresh call in
   `SupabaseSessionProvider` — removing either silently breaks every cold start.
4. **`mock` is not a product mode** and missing config must never reach demo identities. A provider
   failure returns to the sign-in form; it must never fall through to the chooser. A configured
   provider outranks the sandbox flag, and a `production` deployment refuses demo identities outright.
5. **`authorizeAction()` and `session-cookie.ts` must not change.** Tests assert identical authorization
   results across credential mechanisms and pin the `HttpOnly` policy.
6. **Roles and tenants live server-side.** The app sends only the access token (never the refresh
   token — it is unreachable from the request path and source-guarded) and never derives a role from
   the token, the phone number or token metadata. Unmapped/suspended ⇒ unassigned + pending-role
   screen. The fixture directory is gated by `CATERCUBE_ALLOW_FIXTURE_DIRECTORY` and must never be
   served to a declared-production deployment. An unexpected `/me` body is `unavailable`, never an
   assignment.

**Known gaps:** no Supabase project has ever been contacted (flag off); **booking routes still accept
cookies only** — a phone cannot read or act on bookings with its access token yet; the directory is
fixture-only (no production mappings, no persistence, no admin enrol path); the `/me` check runs on
session entry only (no mid-session re-check; expiry while open surfaces as `unauthorized` without
refresh-then-retry on this path); native rendering, gestures, safe areas and screen readers are
**untested** (no emulator/device — the render evidence is react-native-web DOM only); the SDK's
`setSession` seeding path has only run against a fake; session-overflow strategy (~2,048-byte refusal
stands); send-spend limiter is process-local memory; the Send SMS hook is not deployed.

**Do not, under any circumstances, in this session:**
- select or activate an identity provider, send a real OTP, or register a domain with an SMS provider;
- create a Supabase project, DLT registration, MSG91 account, or handle any secret/API key;
- change Production authentication or deploy to Production;
- add an automatic review-timeout refund or invent a review SLA;
- imply a paid order is a confirmed booking, or auto-confirm capacity/availability;
- move money or present sandbox results as real.

## The one thing to check first

**Has the owner made any of the blocking decisions?** They are listed in
`docs/SESSION_HANDOFF.md` → "Decisions only the owner can make". If **none** are made, do **not** start
building auth — there is nothing approved to build. Instead pick up a task that does not depend on them,
or stop and ask.

The provider path is **already approved**. The order for new work is:
0. ~~Implement `SessionProvider` against Supabase~~ — **done (S12/S13)**. ~~Mobile "who am I?"~~ —
   **done (S14)**: `/api/v1/auth/me` + gated fixture directory + access-token-only client. Still
   flag-off and mock-only. Remaining unblocked work: wire `resolveRequestPrincipal()` into the
   booking routes (next slice), decide the session-overflow strategy, move the send-spend limiter to
   durable storage.
1. **Phase 0** — confirm token lifetimes and who owns DLT registration.
2. **Phase 1** — the `CredentialVerifier` port exists and `/api/v1/auth/me` proves the pattern; **wire
   it into the booking routes** so `resolveRequestPrincipal()` (bearer + cookie) is the single entry
   point. Prove **authorization results are unchanged** for both mechanisms (the existing
   negative-authz tests are the harness). Map `Supabase user → Principal` from **server-controlled**
   stores only.
3. **Phase 2** — web: server-side session store + revocation + session listing. Keep the cookie
   `HttpOnly` (see fact 2) and never authorize from `getSession()` — use `getClaims()`/`getUser()`.
4. **Phase 3** — native: OTP flow + SecureStore AES-key storage (2,048-byte limit) + single-flight refresh.
5. **Phase 3b** — Send SMS hook with a **fail-closed daily spend ceiling**; DLT template must match
   Supabase's OTP text **exactly**; prove with one test OTP before bulk traffic.
6. **Phase 4** — remove sandbox auth for Production (verifiably, not just env-gated).

`D-012` closes **only** when: implemented + tests pass (expiry, rotation, reuse revokes family, disabled
account, role change, cross-tenant denial, secure storage) + sandbox auth removed for Production + the
owner confirms in writing. **A plan is not evidence.**

## If auth is still blocked

Good candidates that need no owner decision:
- close remaining sandbox gaps in booking/ops flows with tests;
- strengthen the existing authorization test suite (more cross-tenant / privilege-escalation cases);
- improve mobile sandbox UX (still fixtures-only, **do not** wire network calls);
- documentation/consistency audits.

## Required at the end of every session
- Gates: `npm audit --audit-level=high` → `npm run typecheck` → `npm test` → `npm run build`, all green.
- Prove behaviour-changing tests by **temporarily breaking the code** and showing the failure, then revert.
- Update `docs/PROGRESS.md`, `docs/SESSION_HANDOFF.md`, `docs/PROJECT_BRAIN.md`, and this file.
- Commit and push to `arena/93c462e8-catercube` only. Never force-push. Never open/merge a PR unless asked.
- Report honestly: what is verified, what is assumed, what is still blocked, and what needs the owner.
