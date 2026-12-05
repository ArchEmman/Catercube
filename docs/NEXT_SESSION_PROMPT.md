# Next session prompt

Paste this to start the next session.

---

You are continuing work on **Catercube** (repo `ArchEmman/Catercube`, branch
`arena/93c462e8-catercube`). Read `docs/PROJECT_BRAIN.md`, `docs/SESSION_HANDOFF.md` and
`docs/DECISIONS.md` first, then follow the standing playbooks (security-and-privacy, product-and-session
workflow, architecture, testing).

**State:** Session 10 **reconciled** the D-012 integration with the preferred path. Supabase owns **OTP
issuance, verification and refresh rotation**; MSG91 is reached only via the **Send SMS Hook**; our server
verifies a provider-issued credential and maps it to a `Principal`. Session 9's custom OTP generation,
storage and comparison — plus `mock` as a selectable provider mode — have been **removed**. **`D-012`
remains OPEN**: no provider credential, no real OTP, no Production auth change. Payments stay sandbox-only.

**Four facts that must not be re-learned:**
1. **Never mint, store or compare an OTP code.** Supabase does that (60 s resend, 1 h expiry, its own
   attempt limits). Session 9 did it with a 5-minute TTL and it was wrong. A source-level test now fails
   if `randomInt`/`pendingCodes`/`OTP_TTL_MS` reappear in the route.
2. **`mock` is not a product mode.** Setting `CATERCUBE_IDENTITY_PROVIDER=mock` is refused everywhere,
   even with `CATERCUBE_ALLOW_MOCK_AUTH=true`. Test doubles live only in tests.
3. **`createProviderOtpClient()` returns `null` by design** even when URL + key are set. Writing the live
   body is an architecture decision requiring the owner's prerequisites.
4. **`authorizeAction()` and `session-cookie.ts` must not change.** Tests assert identical authorization
   results across both credential mechanisms and pin the `HttpOnly` policy.

**Known gaps:** send-spend limiter is process-local memory; live provider client unimplemented; mobile has
no `expo-secure-store` or network layer.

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
0. **Implement the live `ProviderOtpClient` body** against a **mocked HTTP layer** (`/auth/v1/otp`,
   `/auth/v1/verify`). Return the provider session as-is; do not invent a token exchange. Then move the
   send-spend limiter to durable storage.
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
