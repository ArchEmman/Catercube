# Next session prompt

Paste this to start the next session.

---

You are continuing work on **Catercube** (repo `ArchEmman/Catercube`, branch
`arena/93c462e8-catercube`). Read `docs/PROJECT_BRAIN.md`, `docs/SESSION_HANDOFF.md` and
`docs/DECISIONS.md` first, then follow the standing playbooks (security-and-privacy, product-and-session
workflow, architecture, testing).

**State:** Sessions 15–16 connected the phone to the booking read path end-to-end. `GET
/api/v1/bookings` authenticates through the shared resolver (bearer authoritative, cookie never
consulted on failure); once `/me` assigns a principal, `App.tsx` fetches the bookings through the
shell and renders a read-only list — the server's list exactly (no synthesis, no widening, malformed
items dropped), honest loading/empty/unassigned/error-retry states, fixture data visibly labelled
synthetic, and **only the access token ever sent** (the refresh token is unreachable and
source-guarded). Accessibility is asserted on rendered DOM (`.rendercheck/render-bookings.mjs`).
**The real-provider flag is `false`**, no Supabase project has ever been contacted, and the directory
holds fixtures only. **`D-012` remains OPEN**: all three booking routes (list / actions / create+
preview) and both payment routes (GET + POST, strictly sandbox-simulation) accept bearer
credentials, and the mobile app has its first write affordance (S21: one guided action per booking,
refresh-first, single-flight); all three admin capabilities (escalations S20, vendor verify S23,
sandbox reset S24) were investigated and kept **fail-closed** (admin-only, no legitimate bearer
admin mapping — the same prerequisite: a production-gated staff/admin directory), the session and
OTP routes remain intentionally cookie-only by instruction, there is no mobile payment or create UI
by design, no live provider traffic, no credential, no real OTP, no Production auth change.
Payments stay sandbox-only. **Session 25 audited this whole contract (mock-only, end-to-end) and
found zero authorization defects** — the route inventory is machine-checked by
`src/lib/auth-contract-audit.test.ts` (route set must equal the classified inventory), and the
handoff carries the full route matrix with live evidence. **Session 26 locked the SMS delivery
choice (`D-022`) and the staff/admin working default (`D-023`: least privilege, no admin bearer
identities, owner-designated server-assigned admin roles, staff never cross-tenant admin).
`D-022` was then superseded by the owner (Session 27, `D-024`): Preview sign-in now uses
Supabase email OTP — the mobile flow is migrated and mock-only tested; the Supabase email setup
(built-in sender is team-only at 2/h; custom SMTP + `{{ .Token }}` template for real recipients)
is recorded in the setup sheet.**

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
7. **A supplied bearer is authoritative on every migrated route — reads and writes.** If an
   `Authorization` header is present, the session cookie is never read — not on failure, not on a
   misconfigured deployment, never. New route migrations must reuse
   `resolveRequestAccess()`/`resolveRequestPrincipal()`, keep `authorizeAction()` and the action
   semantics untouched, and reproduce the fallthrough-proof tests (valid cookie injected + bad bearer
   → 401, store untouched) and mutation checks before shipping.

**Known gaps:** no Supabase project has ever been contacted (flag off); **every booking route and both
payment routes accept bearer credentials, the mobile write affordance exists but is not yet verified
on a native device, all three admin capabilities (escalations, vendor verify, sandbox reset) are
bearer-recognized but fail-closed (no legitimate admin mapping — `D-023` makes that the recorded
working default), the mobile sign-in flow now does **Supabase email OTP (`D-024` — superseding the
MSG91/SMS choice, which is paused with findings recorded for a revert)** but has never run against
a real provider (the Supabase project + email setup are the owner's account-side steps), and no
custom OTP logic exists anywhere**; the S25 audit also recorded one
hygiene observation (dead unused credential imports in the bookings GET/POST route — no call sites,
no security impact, clean up in the next slice touching that file)
(`POST /api/v1/bookings/[id]/payments`, `/api/v1/vendors/[id]/verify`, `/api/v1/sandbox/reset`,
`/api/v1/session`, `/api/v1/auth/otp`); re-acknowledgement has no duplicate guard (pinned; dedup is
a semantics change needing a decision); there is no mobile create/write UI by design; the directory is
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
   **done (S14)**. ~~Bearer read access to `GET /api/v1/bookings`~~ — **done (S15)**. ~~Mobile
   bookings screen~~ — **done (S16)**. ~~Bearer on the booking-write route~~ — **done (S17)**.
   ~~Bearer on booking create/preview~~ — **done (S18)**. ~~Bearer on the payments read~~ — **done
   (S19)**. ~~Investigate escalations~~ — **done (S20): fail-closed, no bearer access, prerequisite
   recorded**. ~~Mobile write interaction~~ — **done (S21)**. ~~Payment POST~~ — **done (S22):
   simulation-only verified first; the apply_event denial-ordering defect was found and fixed**.
   ~~Investigate vendor verify~~ — **done (S23): fail-closed**. ~~Investigate sandbox reset~~ —
   **done (S24): fail-closed, sandbox-only verified, same prerequisite**. The D-012 route-migration
   programme is complete. ~~Mock-only end-to-end auth-contract audit~~ — **done (S25): zero
   confirmed authorization defects; route matrix in the handoff; no implementation change beyond the
   audit test**. ~~Verify the SMS provider path + DLT requirements~~ — **done (S26): MSG91 working
   choice, secret store pinned, DLT deltas recorded; no credentials, no OTP sent**. Still flag-off and
   mock-only. Remaining unblocked work: native-device pass
   for the mobile write affordance; an owner decision on `apply_event`'s effective scope (recorded
   in the threat model); decide the session-overflow strategy; move the send-spend limiter to
   durable storage; the D-012 production directory/OTP work itself (blocked on the owner).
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
