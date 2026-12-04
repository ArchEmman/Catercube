# CaterCube session handoff

**Updated:** 2026-12-04 (UTC — Implementation Session 3)
**Current branch:** `arena/93c462e8-catercube` (stay on the active branch named in Arena's system message; commit & push intended changes to `origin <active-branch>` at the end of every session per `AGENTS.md` and `D-010`; do not open/merge a PR unless requested).
**State:** Monorepo foundation + server-authenticated sandbox vertical slice. **Session 3 made the primary client journey reachable end-to-end**: a client creates an allergy-aware booking request in the console, and that request can be carried by the existing vendor → operations → field → supervisor flow to `CLOSED` with a full audit trail.

## Read first (mandatory)
1. `AGENTS.md`
2. `docs/PROJECT_BRAIN.md`, `docs/PRODUCT_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/ROADMAP.md`, `docs/PROGRESS.md`, `docs/DECISIONS.md`, `docs/SECURITY/THREAT_MODEL.md`, `docs/TESTING_AND_RELEASE.md`, and this handoff.
3. `docs/skills/README.md` plus `product-and-session-workflow.md`, `security-and-privacy.md`, and relevant UI skills before editing code.

## Exact workspace map & verified commands
- `packages/core` (`@catercube/core`): `src/types.ts`, `src/authz.ts` (deny-by-default authz + least-privilege projection), `src/booking.ts` (lifecycle/safety/equipment state machine), **`src/safety.ts` (NEW: deterministic dietary-safety rule engine)**, **`src/booking-request.ts` (NEW: `createBookingRequest`, `BOOKING_TERMS_VERSION`)**, `src/pricing.ts`, `src/fixtures.ts`, tests in `src/core.test.ts` + `src/booking-request.test.ts` (25 tests).
- `apps/admin` (`@catercube/admin`): Next.js 16.5.0 console. Pages `src/app/page.tsx`, **`src/components/NewBookingRequest.tsx` (NEW: 5-step client request form)**, `src/app/globals.css`. Server: `src/lib/session.ts`, `src/lib/store.ts`, API routes `/api/v1/session`, `/api/v1/bookings` (GET + POST `create`/`preview_safety`), `/api/v1/bookings/[id]/actions`, `/api/v1/vendors/[id]/verify`, **`/api/v1/sandbox/reset` (NEW, admin-only fixture reset)**. Tests: `src/lib/admin-security.test.ts` (11) + **`src/lib/ui/static-guards.test.ts` (NEW, 4)**.
- `apps/mobile` (`@catercube/mobile`): Expo app on local fixtures only. **Not yet connected to the API — blocked on `D-012`.**
- Run all verification gates from repo root:
  - `npm audit --audit-level=high` (currently `found 0 vulnerabilities`)
  - `npm run typecheck` (currently 0 errors)
  - `npm test` (currently 41 passing: 25 core + 15 admin + 1 mobile)
  - `npm run build`
  - Preview server: `CATERCUBE_SESSION_SECRET='local-preview-sandbox-secret-32bytes-minimum!!' npm run start -w @catercube/admin` (binds `0.0.0.0:3000`)
  - Sign in as a client over HTTP: `curl -c /tmp/cj -X POST localhost:3000/api/v1/session -H 'Content-Type: application/json' -d '{"principalId":"demo_client_1"}'`

## What Session 3 verified (do not redo)
- Creation contract: `POST /api/v1/bookings` with `action: "create" | "preview_safety"`. Required body fields and semantics are in `apps/admin/src/app/api/v1/bookings/route.ts` (`parseCreateBody`) and `packages/core/src/booking-request.ts`.
- Safety flag ids are stable strings of the form `CODE` or `CODE:discriminator` (e.g. `SELECTED_DISH_DECLARES_CLIENT_ALLERGEN:item_elaneer_payasam`, `PREVIOUSLY_DECLARED_ALLERGEN_OMITTED:Peanuts|Tree Nuts` — the discriminator is **sorted**). `ClientDeclaredAllergens` accumulation is sorted for exactly this reason; keep it that way or acknowledgement ids will drift.
- `demo_client_1` has seeded allergies **Peanuts, Tree Nuts**; `demo_client_2` has **Shellfish, Peanuts**. Any request that omits them correctly requires `PREVIOUSLY_DECLARED_ALLERGEN_OMITTED` acknowledgement. Factor that into new tests rather than deleting the assertion.
- Full loop on a client-created booking was executed over HTTP to `CLOSED` (11 audit events, 5 checkpoints).

## Immediate next actions (Session 4)
1. **Mobile API wiring (`D-012` is the blocker — ask the owner, do not guess).**
   - Ask one batched question: approve bearer-token pilot sessions (`/api/v1/auth/*`, short TTL, `expo-secure-store`) vs. keep mobile fixture-only until an India OTP provider is contracted (`D-007`).
   - If approved: add the token endpoint + tests, then wire `apps/mobile` with explicit offline/retry/expired-session states. Do not reuse the browser cookie.
2. **If the owner has not answered `D-012`, continue unblocked Gate 3 work instead:**
   - Vendor response timeout + operations escalation (`VENDOR_RESPONSE_TIMEOUT` → ops queue) with deterministic clock injection and tests.
   - Cancellation path using the existing `booking:cancel` authorization, with an explicit "policy not yet approved" notice instead of inventing refund rules.
3. **When `DATABASE_URL` is provisioned:** replace the `globalThis` sandbox state in `apps/admin/src/lib/store.ts` with a repository interface (the store boundary is already narrow: `createClientBookingRequest`, `previewBookingSafety`, `executeBookingCommand`, `listScoped*`, `updateVendorVerificationByAdmin`, `resetSandboxState`). Keep the in-memory implementation as the test double.

## Blocked on owner account action
- **Vercel deployment:** `create_project` is rejected with `You need admin or write access to the repository "Catercube" to link it.` — the Vercel GitHub App has no access to `ArchEmman/Catercube`. Owner must grant it in Vercel → Git Integrations, then create project `catercube` with Root Directory `apps/admin` and an encrypted `CATERCUBE_SESSION_SECRET`. Until then, review via the Arena live preview (`npm run start -w @catercube/admin` on `0.0.0.0:3000`). Do not claim a Vercel URL exists.

## Known limitations / honest gaps
- **No headless browser in this sandbox** (`npx playwright install chromium` fails; only GitHub/npm/PyPI hosts are allowlisted). Visual/rendering verification is code-level plus static guards only. Do not claim screenshot review.
- No iOS Simulator / Android Emulator. Native gestures, VoiceOver/TalkBack, safe areas and offline behaviour remain untested.
- Sandbox state is in-memory: a server restart resets bookings (fixtures are re-seeded). Not a persistence bug to "fix" without a database.
- Safety lexicon covers 12 common allergens with Indian-menu aliases; it is explicitly **not exhaustive** and needs advisor review before production.
- No rates, GST, deposit, refund or cancellation policy is approved; all commercial text states this plainly.

## Open owner blockers (do not guess or hardcode as settled policy)
- **D-004 / D-005:** launch city/service radius in India, first languages, legal entity, launch vendor/fleet/staff/supervisor capacity, max guest count.
- **D-006:** commercial rates, GST/tax treatment, advance/balance schedule, vendor commission/payout timing, cancellation/refund policy.
- **D-007 / D-008:** India OTP/auth, payment gateway, maps, messaging, masked-calling, private media storage contracts; stage-photo consent/retention; **review of the client-facing allergy safety wording**.
- **D-012:** mobile API authentication approach (see above).
