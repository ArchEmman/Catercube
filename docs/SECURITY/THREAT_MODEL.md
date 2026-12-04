# CaterCube initial threat model & security review ledger

**Last updated:** 2026-12-04 (Implementation Session 2)
**Scope:** `@catercube/core`, `@catercube/admin` (Next.js App Router API + Operations Console), `@catercube/mobile` (Expo Android/iOS role-separated client/vendor/field/supervisor app).
**Important disclaimer:** Passing automated tests and `npm audit` checks does **not** constitute a formal security certification, legal compliance sign-off, or production readiness.

## 1. Assets & safety-critical data
- **Dietary & allergy briefs (`DietarySafetyBrief`):** Safety-critical medical allergens vs preferences, vendor acknowledgment timestamps, and field-team read-confirmations.
- **Booking lifecycle & equipment ledger (`BookingRecord`, `AuditEvent`):** Immutable quote snapshots in integer paise, stage transitions, CaterCube plates/chafing/utensil counts, and supervisor sign-off.
- **Tenant & role isolation (`Principal`):** Clients, partner caterers (`vendorId`), assigned field crew (`assignedFieldWorkerIds`), assigned supervisors (`assignedSupervisorId`), and internal operations admins.
- **Session credentials:** HMAC-SHA256 signed `HttpOnly` session cookies (`cc_sandbox_session`) in `apps/admin`.

## 2. Trust boundary coverage ledger

| Boundary / Surface | Source Files | Controls Implemented | Automated Verification | Residual / Open Risks |
|---|---|---|---|---|
| **Server-side authorization & IDOR/BOLA** | `packages/core/src/authz.ts`, `apps/admin/src/lib/store.ts`, `apps/admin/src/app/api/v1/bookings/**` | Deny-by-default `authorizeAction` + `projectBookingForPrincipal`: clients see only own bookings; vendors see only own `vendorId` orders with exact client venue hidden; field staff see only assigned jobs; internal vendor settlement redacted from client & field views. | `packages/core/src/core.test.ts` + `apps/admin/src/lib/admin-security.test.ts` + live HTTP 401/403 smoke tests. | Persistent database row-level / query-level enforcement pending database provisioning (`DATABASE_URL`). |
| **Allergy & serving safety invariants** | `packages/core/src/booking.ts` | `VENDOR_ACCEPTED` blocked without `vendorAcknowledgedAt`; `SERVING_STARTED` blocked without `fieldTeamReadConfirmedAt`; `EQUIPMENT_RETURNED` blocked without returned plate/chafing/utensil counts; `CLOSED` restricted to assigned supervisor or admin. | `packages/core/src/core.test.ts` + live HTTP 422 test. | Real operational SOP, escalation phone tree, and legal disclaimer wording require owner/advisor review (`D-008`). |
| **Session authentication (`apps/admin`)** | `apps/admin/src/lib/session.ts`, `apps/admin/src/app/api/v1/session/route.ts` | HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax` cookie, `timingSafeEqual` verification, 8h expiry, fail-closed in production when `CATERCUBE_SESSION_SECRET` (<32 chars) is missing. | `apps/admin/src/lib/admin-security.test.ts` (valid, tampered, expired tokens) + production-mode fail-closed check verified on `next start`. | Sandbox role selector is strictly for non-production pilot review; real OTP/SSO + MFA + rate limiting required before production (`D-007`). |
| **Vendor verification integrity** | `apps/admin/src/lib/store.ts`, `apps/admin/src/app/api/v1/vendors/[id]/verify/route.ts` | Unverified vendors (`DOCUMENTS_UNDER_REVIEW`) excluded from client discovery; non-admin self-verification rejected (`403`); admin status changes require non-empty `verificationEvidenceNote` (`422`). | `apps/admin/src/lib/admin-security.test.ts`. | Actual India FSSAI/hygiene document storage and verification SOP open (`D-001`, `D-008`). |
| **Search-engine indexing & telemetry** | `apps/admin/next.config.ts`, `apps/admin/src/app/layout.tsx`, `apps/admin/src/app/robots.ts` | `robots.txt` (`Disallow: /`), `X-Robots-Tag: noindex, nofollow, noarchive`, `X-Content-Type-Options: nosniff`, `NEXT_TELEMETRY_DISABLED=1`. | Live HTTP header check on `http://127.0.0.1:3000/robots.txt`. | Ensure authentication gate precedes all admin views before any public URL exposure. |
| **Supply chain & dependencies** | `package.json`, `.github/workflows/ci.yml` | Upgraded `next` to `^16.5.0` (resolving `postcss` advisory) and pinned `minimatch` override `^11.0.10`; CI runs `npm audit --audit-level=high`. | `npm audit` → `found 0 vulnerabilities`. | Re-run dependency & lockfile audits on every dependency change. |

## 3. Untested / out-of-sandbox scope (reported honestly)
- **Physical iOS/Android runtime & screen readers:** TypeScript compilation and navigation unit tests pass for `apps/mobile`, but neither iOS Simulator nor Android Emulator is installed in this Linux container. VoiceOver/TalkBack, native safe-area insets, and offline retries must be tested on simulators and physical devices in Gate 5.
- **External providers:** Payment webhooks, OTP throttling, masked calling, and signed private media object storage are not yet wired to external providers (`D-006`, `D-007`). No live capture, recording, or continuous GPS is enabled.
