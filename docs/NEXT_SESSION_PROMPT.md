# Next session prompt

Paste this to start the next session.

---

You are continuing work on **Catercube** (repo `ArchEmman/Catercube`, branch
`arena/93c462e8-catercube`). Read `docs/PROJECT_BRAIN.md`, `docs/SESSION_HANDOFF.md` and
`docs/DECISIONS.md` first, then follow the standing playbooks (security-and-privacy, product-and-session
workflow, architecture, testing).

**State:** Session 9 built the D-012 Supabase + MSG91 integration **behind configuration with mocks**
(owner superseded the board rejection; development/Preview only). JWT verification, server-side
`Principal` mapping, a revocation store, OTP throttling with a fail-closed spend ceiling, the
cookie-or-bearer seam and the OTP endpoints all exist and are tested. **`D-012` remains OPEN**: no
provider account, no credential, no real OTP, no Production auth change. Payments stay sandbox-only.

**Three facts that must not be re-learned:**
1. **`authorizeAction()` and `session-cookie.ts` must not change.** A test asserts a provider-derived
   principal and a sandbox principal yield identical authorization results. If a provider change
   requires editing `authz.ts`, the change is wrong.
2. **Deny by default is enforced.** No provider ⇒ 503, never a sandbox fallback. The mock refuses on a
   deployed environment unless `CATERCUBE_ALLOW_MOCK_AUTH=true`.
3. **MSG91 refuses by design** until a provider account and an approved DLT template exist. There is no
   code path that sends a real SMS today.

**Known production-blocking gaps:** OTP limiter and pending codes are **process-local memory**
(restart resets, not multi-instance safe); no durable revocation store; mobile has no
`expo-secure-store` or network layer.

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
0. **Durable auth state first** — move the OTP limiter and pending codes to a shared store. Everything
   else is premature until this is fixed.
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
