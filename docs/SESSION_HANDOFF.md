# CaterCube session handoff

**Updated:** 2026-12-04 (UTC — Implementation Session 2)
**Current branch:** `arena/fadb1e88-catercube` (stay on the active branch named in Arena's system message; commit & push intended changes to `origin <active-branch>` at the end of every session per `AGENTS.md` and `D-010`; do not open/merge a PR unless requested).
**State:** Monorepo foundation + server-authenticated sandbox vertical slice implemented and verified across `packages/core`, `apps/admin` (Next.js 16 App Router + API v1), `apps/mobile` (Expo Android/iOS role-separated app), `.github/workflows/ci.yml`, and `docs/SECURITY/THREAT_MODEL.md`.

## Read first (mandatory)
1. `AGENTS.md`
2. `docs/PROJECT_BRAIN.md`, `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md`, `docs/SECURITY/THREAT_MODEL.md`, `docs/TESTING_AND_RELEASE.md`, and this handoff.
3. `docs/skills/README.md` plus `product-and-session-workflow.md`, `security-and-privacy.md`, and relevant UI skills before editing code.

## Exact workspace map & verified commands
- `packages/core` (`@catercube/core`): domain types (`src/types.ts`), deny-by-default authz & least-privilege projection (`src/authz.ts`), booking/safety/equipment state machine (`src/booking.ts`), integer-paise hybrid quote calculator (`src/pricing.ts`), synthetic fixtures (`src/fixtures.ts`), 7 tests (`src/core.test.ts`).
- `apps/admin` (`@catercube/admin`): Next.js 16.5.0 Operations Console (`src/app/page.tsx`, `src/app/globals.css`), HMAC `HttpOnly` session auth (`src/lib/session.ts`), server store (`src/lib/store.ts`), API routes (`/api/v1/session`, `/api/v1/bookings`, `/api/v1/bookings/[id]/actions`, `/api/v1/vendors/[id]/verify`), 4 security test suites (`src/lib/admin-security.test.ts`).
- `apps/mobile` (`@catercube/mobile`): Expo / React Native cross-platform app (`App.tsx`, `src/tokens.ts`, `src/navigation.ts`, `src/navigation.test.ts`).
- Run all verification gates from repo root:
  - `npm audit` (currently `0 vulnerabilities`)
  - `npm run typecheck`
  - `npm test` (12 passing tests across all 3 workspaces)
  - `npm run build`
  - Preview server: `CATERCUBE_SESSION_SECRET='local-preview-sandbox-secret-32bytes-minimum!!' npm run start -w @catercube/admin` (binds `0.0.0.0:3000`).

## Immediate next actions (Session 3)
1. **Client booking creation vertical slice (Gate 2/3):**
   - Add `createBookingRequest` in `@catercube/core` + `POST /api/v1/bookings` creation command so an authenticated `client` can select a verified vendor, choose menu items/customizations, enter guest count + venue + structured allergy & dietary brief (with free-text conflict/ambiguity flag), lock an immutable `QuoteSnapshot`, and submit a `REQUESTED` booking.
   - Add UI in both `apps/admin` (client sandbox view) and `apps/mobile` (`discover` -> `Create Event Request`) wired to the API, with negative validation & authorization tests.
2. **Persistence & provider adapter ports (Gate 1/3/4):**
   - Introduce a repository/persistence interface (SQLite/Postgres migration-ready schema) replacing in-memory `globalThis` state so data survives server restarts cleanly.
   - Implement `PaymentProvider` sandbox adapter + signed webhook verification/idempotency/replay tests (strictly sandbox; no live capture) and `PrivateMediaStore` port for stage checklist photo metadata, Incident Reporting, and Post-Event Closeout/Reviews.

## Open owner blockers (do not guess or hardcode as settled policy)
- **D-004 / D-005:** Launch city/service radius in India, first languages, legal entity, launch vendor/fleet/staff/supervisor capacity, max guest count.
- **D-006:** Commercial rates, GST/tax treatment, advance/balance schedule, vendor commission/payout timing, cancellation/refund policy.
- **D-007 / D-008:** India OTP/auth, payment gateway, maps, messaging, masked-calling, and private media storage contracts; stage-photo consent and retention duration.
