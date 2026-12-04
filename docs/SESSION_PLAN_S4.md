# Session 4 task plan — vendor response SLA, operations escalation, and D-012 auth boundary

**Owner instruction this session:** record D-012 as a tracked decision + production blocker, keep the
preview/sandbox on synthetic identities, and continue other unblocked work if Vercel access is missing.

## Baseline verified before changes
- Branch `arena/93c462e8-catercube`, tree clean, in sync with `origin` at `367683a`.
- `npm run typecheck` → 0 `error TS`; `npm test` → 25 core + 15 admin + 1 mobile = **41 pass, 0 fail**;
  `npm audit --audit-level=high` → **0 vulnerabilities**.
- Vercel: `list_projects(search: "catercube")` → `[]`. No project, no repo link. Owner action outstanding
  (exact steps recorded in `docs/TESTING_AND_RELEASE.md`).

## Slice A — Vendor response timeout + operations escalation (Gate 3, unblocked)
Today a `REQUESTED` booking sits forever if a caterer never responds. Nothing surfaces overdue requests.
**Acceptance criteria**
1. `packages/core/src/sla.ts` computes SLA state **purely** from `(requestedAt, nowIso, policy)` — no
   clock reads inside the rule, so it is deterministic and testable.
2. Policy is **configurable, not hardcoded as approved commercial policy**: `VENDOR_RESPONSE_POLICY`
   with a clearly-labelled sandbox default, referencing `D-005`/`D-006` as the open approvals.
3. Buckets: `ON_TRACK` → `DUE_SOON` → `OVERDUE` → `BREACHED`, with vendor-side and operations-side
   messaging that never blames a party or invents a refund/cancellation consequence.
4. Escalation is an operations-visible queue (`listEscalationsForPrincipal`), admin-only, derived
   server-side — a client or vendor cannot see another party's escalation list.
5. `requestedAt` is recorded on creation and persists across transitions (audited). Missing
   `requestedAt` on legacy/fixture bookings must **not** crash or silently look healthy — it is
   reported as `UNKNOWN` with an explicit note.
6. Tests: boundary conditions (exactly at due/overdue edges), status changes that stop the clock,
   non-admin denial, and no-escalation-for-decided-bookings.

## Slice B — D-012 authentication boundary (recorded + safe scaffolding)
Owner direction: sandbox uses synthetic identities only; **no permanent token in the app, no production
OTP**. Long-term: managed India OTP provider → native login flow → short-lived bearer access tokens +
SecureStore refresh credentials, revocation, rotation; web keeps HttpOnly cookies; backend validates
both and applies identical authorization.
**Acceptance criteria this session (scaffolding only, NOT the production solution):**
1. D-012 recorded as an explicit **production-release blocker** in DECISIONS/ROADMAP/PROGRESS/HANDOFF.
2. `apps/admin/src/lib/auth-strategy.ts` documents the two mechanisms and enforces "sandbox mode"
   explicitly, so a future token path cannot be switched on by accident.
3. A test proves auth still fails closed when no mechanism is configured.
4. Explicitly **not** implemented: OTP sending, real tokens, SecureStore wiring. Recorded as blocked.

## Out of scope / blocked
- Vercel preview (owner must grant the Vercel GitHub app access to `ArchEmman/Catercube`).
- Production OTP/payment/media providers (`D-007`), real rates (`D-006`), launch city (`D-004`).
- Browser/device visual verification (no Chromium download in sandbox; no iOS/Android simulators).

---

## Outcome (end of session)

| # | Acceptance criterion | Result |
| --- | --- | --- |
| A1 | SLA engine is pure and clock-injected | Met — `computeVendorResponseSla(booking, nowIso, policy)`; no `Date.now()` inside |
| A2 | All boundary states tested | Met — 89/90/91 min, deadline, 360 min, decided statuses, missing/invalid `requestedAt` |
| A3 | Missing clock never reads healthy | Met — `UNKNOWN` + `requiresOperationsAttention: true`; also for misconfigured policy |
| A4 | Escalation queue is admin-only | Met — 403 for client/vendor/field worker/supervisor, verified live over HTTP |
| A5 | Queue is prioritised sensibly | Met — BREACHED → OVERDUE → UNKNOWN → DUE_SOON, then earliest deadline |
| A6 | Allergy bookings escalate as critical | Met — severity `critical`, next action references the allergy plan |
| A7 | No invented commercial consequences | Met — copy guard test; API returns `isApprovedPolicy: false` |
| A8 | UI has loading/empty/error/retry | Met — `EscalationQueue.tsx`, guarded by static tests |
| A9 | Status not conveyed by colour alone | Met — text state label + left rule |
| B1 | D-012 recorded as a production blocker | Met — D-013 added; D-012 blocker restated in handoff and `productionAuthReady: false` |
| B2 | Sandbox auth fails closed in production | Met — live `next start` returned `403 SANDBOX_AUTH_DISABLED` |
| B3 | No bearer/OTP/SecureStore implementation | Met — deliberately not written; `native_bearer_token` is `enabled: false` |
| — | Typecheck / tests / build / audit | Met — 0 errors; 70/70; build OK; 0 vulnerabilities |
| — | Browser or native-device visual verification | **Not possible** — no headless Chromium, no emulator. Not claimed. |

Final test count: **70 passing** (42 core, 27 admin, 1 mobile), up from 41 at session start.
