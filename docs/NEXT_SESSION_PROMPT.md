# Next session prompt

Paste this to start the next session.

---

You are continuing work on **Catercube** (repo `ArchEmman/Catercube`, branch
`arena/93c462e8-catercube`). Read `docs/PROJECT_BRAIN.md`, `docs/SESSION_HANDOFF.md` and
`docs/DECISIONS.md` first, then follow the standing playbooks (security-and-privacy, product-and-session
workflow, architecture, testing).

**State:** Session 13 wired the sign-in flow into `apps/mobile` — phone entry, OTP entry, resend,
loading/error states, session restore, logout and account switching, all driven by the Session 12
adapter and the Session 11 manager. Provider mode, demo mode and "not configured" are **separate
branches**; a configured provider outranks the sandbox flag, and a verified session shows a
**pending-role** screen because `Principal` is server-resolved and the app is not yet connected to the
API. **The real-provider flag is `false`** and no Supabase project has ever been contacted.
**`D-012` remains OPEN**: no live provider client
in the app, no credential, no real OTP, no Production auth change. Payments stay sandbox-only.

**Five facts that must not be re-learned:**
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

**Known gaps:** no Supabase project has ever been contacted (flag off); **the app is not connected to
the server API**, so a verified session cannot obtain a server-resolved `Principal` and stops at the
pending-role screen; native rendering, gestures, safe areas and screen readers are **untested** (no
emulator/device — the render evidence is react-native-web DOM only); the SDK's `setSession` seeding path
has only run against a fake; session-overflow strategy (~2,048-byte refusal stands); send-spend limiter
is process-local memory; the Send SMS hook is not deployed.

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
0. **Implement `SessionProvider` against Supabase** and wire it into `App.tsx` behind config. The port
   and its tests already exist; do not build an OTP issuer or token system. Then decide the
   session-overflow strategy and move the send-spend limiter to durable storage.
1. **Phase 0** — confirm token lifetimes and who owns DLT registration.
2. **Phase 1** — introduce a `CredentialVerifier` port returning `Principal | null`; make routes call it.
   Prove **authorization results are unchanged** for both mechanisms (the existing negative-authz tests
   are the harness). Map `Supabase user → Principal` from **server-controlled** stores only.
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
