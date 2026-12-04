# CaterCube progress log

## Current snapshot — 2026-12-04 (Implementation Session 3)
- **Phase:** Gate 2/3 — client booking-creation vertical slice, completed end-to-end (domain → API → console UI → negative security tests → live HTTP evidence). Sandbox fixtures only; no live providers.
- **Task plan & acceptance criteria:** `docs/SESSION_PLAN_S3.md` (14 acceptance criteria, all met; out-of-scope items listed explicitly).
- **Completed this session:**
  - **New core domain file `packages/core/src/safety.ts` (deterministic dietary-safety engine):**
    - 12-label allergen lexicon with aliases (`groundnut` → Peanuts, `kaju` → Tree Nuts, `maida`/`atta` → Gluten, etc.).
    - `canonicalizeAllergenLabel()` now matches **qualified catalog labels** — `"Tree Nuts (optional garnish)"` and `"Dairy / may contain traces"` resolve correctly. This fixed a real safety defect found mid-session: exact-match-only comparison let a nut-containing dish pass a declared Tree Nuts allergy with **no conflict flag** (regression test added).
    - `evaluateDietarySafety()` returns explainable flags with stable ids: `ALLERGY_DECLARED_WITHOUT_ALLERGEN`, `ALLERGY_DENIED_IN_NOTES`, `ALLERGEN_MENTIONED_IN_NOTES_NOT_DECLARED`, `ALLERGENS_MENTIONED_WITH_NO_ALLERGY_DECLARED`, `SELECTED_DISH_DECLARES_CLIENT_ALLERGEN`, `DIETARY_TYPE_CONFLICT`, `PREVIOUSLY_DECLARED_ALLERGEN_OMITTED`, `NO_ALLERGEN_SAFETY_GUARANTEE`. Negation is clause-scoped, so "no peanuts, cashews allowed" does not mark cashews denied.
    - No flag message may assert food is safe; a test asserts `/\bis (safe|allergen[- ]free|guaranteed)\b/i` never matches.
  - **New core domain file `packages/core/src/booking-request.ts` (`createBookingRequest`):**
    - Server is the only source of truth: `clientId` must equal the authenticated principal, prices are recomputed from the vendor catalog + rate config, client-supplied price fields are ignored (test injects one).
    - Rejects unverified vendors, foreign menu items, unknown customizations, guest counts outside vendor min/max, events inside the vendor lead time, past dates, venue text bounds, missing/stale terms version, unknown allergen labels, `hasAllergies` without allergens, allergens without `hasAllergies`, unsupported dietary preferences, malformed idempotency keys.
    - Safety conflicts must be **acknowledged by flag id**; the acknowledgement is stored (`safetyConflictAcknowledgement`) and audited. Terms acceptance is versioned (`BOOKING_TERMS_VERSION = 'pilot-2026-12-draft'`) with the caveat that commercial/legal terms are not approved.
    - Idempotent per `(clientId, requestKey)`: replay returns the original booking with `created: false`.
    - Equipment counts are recorded as zero at request stage (operations plans them at assignment) instead of fabricating dispatch numbers.
  - **Least-privilege projection hardened (`packages/core/src/authz.ts`, `types.ts`):**
    - `PublicQuoteView` price fields are now **omitted** for field worker/supervisor roles (previously they were fully visible — a genuine over-exposure). Verified live: field `quoteView` is `{currency, isConfiguredRateNotice}` only.
    - `selectedCustomizations`, `termsAcceptance`, `safetyConflictAcknowledgement` carried through the scoped view.
  - **`apps/admin` server (`src/lib/store.ts`, `src/app/api/v1/bookings/route.ts`, new `src/app/api/v1/sandbox/reset/route.ts`):**
    - `createClientBookingRequest()` persists the booking, indexes the idempotency key, accumulates per-client declared allergens (sorted for stable flag ids) and applies a sandbox rate limit (10 submissions / 10 minutes → HTTP 429, per principal).
    - `previewBookingSafety()` runs the *same* engine server-side so the UI cannot drift from enforcement; it also knows allergies declared on earlier bookings, which the browser cannot see.
    - `POST /api/v1/bookings` split into `action: "create"` / `action: "preview_safety"` with strict schema parsing, 32 KB body cap (413), 401/403/404/422/429 responses. `GET` now also returns `quoteConfig` and `bookingTermsVersion`.
    - Sandbox fixture reset moved to `POST /api/v1/sandbox/reset` (admin only) so no client can reach fixture state by choosing an `action` value.
  - **`apps/admin` console UI (new `src/components/NewBookingRequest.tsx`, `src/app/page.tsx`, `src/app/globals.css`):**
    - New client-only "+ New event request" tab: 5-step form (event/caterer → menu + customizations → dietary safety → indicative quote → terms & submit), debounced authoritative server safety review with loading/error/retry, per-flag acknowledgement, field-level errors, submitting state, success screen, and preserved draft on failure.
    - All prices route through a `money()` helper so field roles see "Not shared with this role" rather than a blank or zero.
    - New tokens-only CSS for form, chips, safety flags and quote rows; 44px+ targets, visible focus, `aria-invalid`/`role="alert"` error association, `aria-busy` on the safety review.
  - **Testing (`packages/core/src/booking-request.test.ts`, `apps/admin/src/lib/admin-security.test.ts`, new `apps/admin/src/lib/ui/static-guards.test.ts`):**
    - Core: 25 tests (was 7). Admin: 15 tests (was 4). Mobile: 1. **41 total, all passing.**
    - Negative authorization: every non-client role denied (403), clientId spoofing denied, cross-client read/cross-vendor mutation denied, unassigned field crew cannot see the request, unverified vendor rejected.
    - Safety: conflict acknowledgement required and recorded, omission of a previously declared allergy is flagged *and* acknowledgeable (it was initially a dead-end hard block — corrected), allergen label qualifier regression, determinism/order-independence, no "safe/allergen-free" claims.
    - Static guards: a temporal-dead-zone tripwire for `useMemo` dependencies, an AbortController-in-timer tripwire, and a "no raw price formatting for field roles" check. Each guard was **deliberately re-broken to prove it fails**, then restored.
- **Two runtime defects found by review (no browser available) and fixed:**
  1. `NewBookingRequest` read `normalizedAllergenCount` inside a `useMemo` declared **above** its `const` — a temporal-dead-zone `ReferenceError` that would blank the form for clients. Moved the declaration above; the new static guard now catches this class.
  2. The server-preview `AbortController` was created inside `setTimeout`, so effect cleanup could never abort the in-flight request (leaked request + late `setState`). Moved construction into the effect body.
- **Checks & verification evidence:**
  - `npm run typecheck`: passed — `0` `error TS` lines across all three workspaces.
  - `npm test`: passed — `# tests 25 / # pass 25`, `# tests 15 / # pass 15`, `# tests 1 / # pass 1`.
  - `npm run build`: passed (`@catercube/core` tsc + `@catercube/admin` Next.js 16.5.0, `✓ Compiled successfully`).
  - `npm audit --audit-level=high`: `found 0 vulnerabilities`.
  - Live server (`CATERCUBE_SESSION_SECRET=… npm run start -w @catercube/admin`, `0.0.0.0:3000`) HTTP evidence:
    - unauthenticated create → `401`; vendor create → `403`; client fixture reset → `403`; malformed JSON → `400`; 40 KB body → `413`.
    - create without acknowledgement → `422` with `fieldErrors.safetyAcknowledgement`; replay of the same `requestKey` → `200` `created:false` same booking id; fresh create → `201` with server-computed subtotal matching `(22000+24000)×45 = 2070000` paise.
    - Full controlled loop executed **on a client-created booking** `BK-1001`: vendor ack → accept → admin assign → pickup → arrive → field safety read → serving → equipment return (blocked `422` without counts, `200` with) → field close `403` → supervisor close `200`. Final audit trail: 11 events, 5 checkpoints.
    - Vendor view of that booking shows `Pilot City — India (TBD) (CaterCube pickup — exact client venue hidden from vendor)`; unassigned field crew cannot see it at all; field-role `quoteView` contains no price fields.
- **Blocked on owner account action:** Vercel deployment. `validate_credential` succeeds and the corrected `create_project` payload (`type: "encrypted"`, root directory `apps/admin`) was tried both before and after pushing the branch, but Vercel returns `400 You need admin or write access to the repository "Catercube" to link it.` The Vercel GitHub App therefore has no access to `ArchEmman/Catercube`. No Vercel project or URL exists; review is via the Arena live preview on port 3000. Steps for the owner are in `docs/TESTING_AND_RELEASE.md`.
- **Not available / skipped in this environment (reported honestly):**
  - **No headless browser.** `npx playwright install chromium` failed: the sandbox allowlist permits only github.com/codeload/api.github.com/registry.npmjs.org/pypi.org/files.pythonhosted.org, and `--with-deps` also lacks apt font packages. Visual rendering was therefore **not** screenshot-verified this session; review was code-level + live HTML/JSON inspection + the static guards above. `playwright` was installed with `--no-save` for the attempt and removed; `package.json`/`package-lock.json` are unchanged.
  - iOS Simulator / Android Emulator remain unavailable; `apps/mobile` is still not wired to the HTTP API.
- **Still open (owner decisions):** `D-004` launch city/coverage, `D-005` capacity, `D-006` commercial rates/taxes/deposits/refunds, `D-007` India providers, `D-008` photo consent/retention, `D-012` mobile API authentication approach.
- **Next:** mobile API wiring (`D-012`), then the vendor accept/reject timeout + escalation path, then persistent storage and the `PaymentProvider` sandbox adapter.

---

## Snapshot — 2026-12-04 (Implementation Session 2)
- **Phase:** Gate 1 completion + Gate 2/3/4 server-authenticated vertical slice across `@catercube/core`, `@catercube/admin`, and `@catercube/mobile` (sandbox fixtures, no live providers).
- **Completed this session:**
  - **Core domain & least-privilege engine (`packages/core`):**
    - Expanded `src/types.ts`, `src/authz.ts`, `src/booking.ts`, and `src/fixtures.ts`:
      - Added `projectBookingForPrincipal` enforcing server-side IDOR/BOLA filtering, redacting internal vendor commission/payout from clients & field staff, and hiding exact client venue details from vendors (`CaterCube pickup`).
      - Added `acknowledgeVendorAllergyBrief`, `assignOperationsTeam`, `confirmFieldSafetyBriefRead`, and equipment-return count invariant (`platesReturned`, `chafingDishesReturned`, `servingUtensilsReturned` required before `EQUIPMENT_RETURNED`) plus supervisor-only `CLOSED` sign-off.
      - Added `VendorCatalogRecord` with explicit verification status (`VERIFIED_PILOT_PARTNER` vs `DOCUMENTS_UNDER_REVIEW`) and required `verificationEvidenceNote`.
    - Expanded `packages/core/src/core.test.ts` to 7 unit & lifecycle tests covering full `REQUESTED -> CLOSED` loop and negative safety/authorization checks.
  - **Authenticated Operations Console & Server API (`apps/admin`):**
    - Implemented HMAC-SHA256 signed `HttpOnly` session cookies (`src/lib/session.ts`) with `timingSafeEqual`, 8-hour TTL, `SameSite=Lax`, proxy-aware `Secure` attribute, and fail-closed startup guard in production if `CATERCUBE_SESSION_SECRET` (<32 chars) is missing.
    - Implemented versioned server API routes:
      - `src/app/api/v1/session/route.ts` (`GET`, `POST`, `DELETE`)
      - `src/app/api/v1/bookings/route.ts` (`GET` least-privilege bookings & vendors, `POST` admin-only fixture reset)
      - `src/app/api/v1/bookings/[id]/actions/route.ts` (`POST` schema-validated commands enforcing `authorizeAction` and safety invariants)
      - `src/app/api/v1/vendors/[id]/verify/route.ts` (`POST` admin-only vendor verification requiring evidence notes)
    - Rebuilt `src/app/page.tsx` and `src/app/globals.css`: responsive sign-in gate, role switcher, status filter, vendor verification directory, live booking stage transitions, equipment return counter, and loading/empty/error/retry banners. Configured `X-Robots-Tag: noindex, nofollow, noarchive`, `allowedDevOrigins` for preview proxying, and `NEXT_TELEMETRY_DISABLED=1`.
    - Added `src/lib/admin-security.test.ts` (4 test suites covering session tampering/expiry, cross-tenant `403`, unacknowledged allergy `422`, and unverified vendor filtering).
  - **Cross-platform Android/iOS Mobile App (`apps/mobile`):**
    - Scaffolded Expo / React Native workspace (`apps/mobile/package.json`, `app.json`, `tsconfig.json`, `App.tsx`, `src/tokens.ts`, `src/navigation.ts`, `src/navigation.test.ts`) using supplied brand assets (`assets/brand/catercube-icon.png`, `catercube-logo.png`).
    - Implemented 3-tab role-separated mobile navigation for Client, Partner Caterer, Field Crew, and Supervisor consuming `@catercube/core` directly, with >=44px touch targets and explicit pilot privacy/payment notices.
  - **Security, dependency remediation & CI:**
    - Upgraded `next` to `^16.5.0` and added `minimatch` override `^11.0.10` in root `package.json`, bringing `npm audit` from high/moderate advisories to `0 vulnerabilities`.
    - Added `.github/workflows/ci.yml` running `npm ci`, `npm audit --audit-level=high`, `npm run typecheck`, `npm test`, and `npm run build`.
    - Recorded initial threat model and coverage ledger in `docs/SECURITY/THREAT_MODEL.md`.
    - Updated `AGENTS.md`, `docs/NEXT_SESSION_PROMPT.md`, and `D-010` in `docs/DECISIONS.md` per owner instruction so every session automatically commits and pushes verified work (or an honest `WIP:` commit if checks fail) to the active Arena branch without opening/merging a PR.
- **Checks & verification evidence:**
  - `npm audit`: passed (`found 0 vulnerabilities`).
  - `npm run typecheck`: passed across `@catercube/core`, `@catercube/admin`, and `@catercube/mobile` (`tsc --noEmit`).
  - `npm test`: passed — 12/12 tests across 3 workspaces (`7` in `@catercube/core`, `4` in `@catercube/admin`, `1` in `@catercube/mobile`).
  - `npm run build`: passed (`@catercube/core` `tsc` + `@catercube/admin` Next.js 16.5.0 production build).
  - Live server & HTTP verification (`start_process` on `0.0.0.0:3000`):
    - Verified fail-closed behavior when `CATERCUBE_SESSION_SECRET` was unset in `NODE_ENV=production`, then verified clean startup with a 32+ char sandbox secret.
    - Verified `GET /robots.txt` returns `Disallow: /` and `X-Robots-Tag: noindex, nofollow, noarchive`.
    - Verified unauthenticated `GET /api/v1/bookings` returns `HTTP 401`.
    - Verified cross-tenant vendor mutation returns `HTTP 403`.
    - Verified premature `VENDOR_ACCEPTED` before allergy acknowledgment returns `HTTP 422`, and succeeds (`HTTP 200`) once acknowledged.
  - **Blocked on owner account action:** Vercel deployment. `validate_credential` succeeds and the corrected `create_project` payload (`type: "encrypted"`, root directory `apps/admin`) was tried both before and after pushing the branch, but Vercel returns `400 You need admin or write access to the repository "Catercube" to link it.` The Vercel GitHub App therefore has no access to `ArchEmman/Catercube`. No Vercel project or URL exists; review is via the Arena live preview on port 3000. Steps for the owner are in `docs/TESTING_AND_RELEASE.md`.
- **Not available / skipped in this environment (reported honestly):**
    - Headless browser (Playwright/Chromium) and iOS Simulator / Android Emulator binaries are not installed in this Linux container, so visual inspection was performed via code/CSS responsive audit + live HTTP/HTML verification + Arena live preview server on port `3000`, rather than automated screenshots or native simulator gestures.
- **Still open (owner decisions):** India launch city/service area (`D-004`), capacity (`D-005`), commercial rates/taxes/deposits/refunds (`D-006`), India provider selection (`D-007`), and photo consent/retention policy (`D-008`).
- **Next:** Implement client booking creation flow (`POST /api/v1/bookings` with menu selection, structured allergy capture + free-text conflict detection, and immutable quote snapshot), introduce persistent relational storage + migrations + provider-neutral `PaymentProvider` / `PrivateMediaStore` sandbox adapters, and connect `apps/mobile` to the versioned HTTP API.

---

## Snapshot — 2026-12-04 (Implementation Session 1)
- **Phase:** Gate 1 (Product foundation & core domain engine) + initial `apps/admin` Operations Console slice.
- **Completed:** Recorded `ADR-001`, created root workspace config, initial `@catercube/core` (6 tests), and initial static-demo `@catercube/admin`.

## Snapshot — 2026-12-04 (Discovery & Bootstrap Session 0)
- **Phase:** Gate 0, discovery and cross-session bootstrap. Extracted product brief & skills, copied brand assets into `assets/brand/`, and established `AGENTS.md` and `docs/` records.

## Update policy
Each session appends a dated snapshot with changes and evidence. Never state a feature is complete unless it is implemented and acceptance checks pass. Distinguish not-run, blocked, failed, passed, and skipped checks.
