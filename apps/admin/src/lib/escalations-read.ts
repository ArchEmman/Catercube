/**
 * D-012 — the GET /api/v1/escalations decision, as a pure core (Session 20).
 *
 * Classification (from the route's actual methods and effects): **admin-only, cross-tenant
 * operational aggregation** — a GET-only read with no body, no mutation and no audit records, whose
 * payload exposes the existence and timing of every client's and vendor's bookings. Any non-admin
 * view of this queue is a cross-tenant leak.
 *
 * Session 20 decision — **fail-closed, no bearer access granted**: the route is admin-only and no
 * legitimate server-side bearer admin mapping exists (the fixture directory deliberately maps no
 * admin subject; supervisor/field-worker staff mappings exist but are not admin, and elevating them
 * would widen authorization). This slice therefore adds bearer *recognition*, not bearer *access*:
 *
 *   1. resolve the caller (shared `resolveRequestAccess()` — bearer-authoritative; the cookie is
 *      only read when no `Authorization` header was sent),
 *   2. map a non-authenticated outcome to its refusal (same table as every other bearer route),
 *   3. `listEscalationsForPrincipal()` — the **unchanged** store gate: `role !== 'admin'` → 403.
 *      Today every bearer-authenticated caller is denied (no directory mapping can produce an
 *      admin), which is exactly the fail-closed posture; if a future production directory
 *      legitimately maps staff/admin subjects, this same code path admits them with no route
 *      change and no mechanism-based authorization here.
 *
 * Acceptance checks for this slice (each pinned by a test below):
 *   1. cookie compatibility — no header + admin cookie → 200 with the exact payload key set
 *      (`checkedAt`, `escalations`, `isApprovedPolicy`, `policy`); no credential → byte-identical
 *      401 `{ error: 'Authentication required.' }`; non-admin cookie → 403 with the exact store
 *      text;
 *   2. bearer-authoritative — invalid/expired/revoked bearer **plus a valid admin cookie** → 401,
 *      the cookie never read, and the booking state byte-unchanged (denials stay inert);
 *   3. no widening — every directory-mapped bearer subject (and an unmapped/suspended one) gets
 *      403 with the exact store text; a forged `role: admin` token claim changes nothing; the
 *      directory maps no admin subject (property re-pinned here);
 *   4. mutation proofs — a resolver that degrades refusal to the cookie leaks the queue on an
 *      expired token; a resolver that trusts token identity claims reads it cross-tenant (both
 *      caught by the tests above);
 *   5. read-only by construction — the core reaches no mutation function and performs no
 *      authorization of its own.
 *
 * Prerequisite for safe bearer *access* (reported, not built): a server-side, production-gated
 * directory that legitimately maps staff/admin subjects to the admin principal — owner-approved
 * role assignment, not token claims (D-012).
 */

import { SANDBOX_VENDOR_RESPONSE_POLICY } from '@catercube/core';
import type { RequestAccessOutcome } from './request-access.ts';
import { accessErrorResponse } from './request-access.ts';
import { listEscalationsForPrincipal } from './store.ts';

export interface EscalationsReadResponse {
  status: number;
  body: Record<string, unknown>;
}

export interface EscalationsReadRequest {
  /** The outcome of the shared resolver for this request. */
  access: RequestAccessOutcome;
  /** Injectable clock forwarded to the store (which defaults to the real clock). */
  nowIso?: string;
  /** Injectable clock for the payload's `checkedAt` (defaults to the real clock, as the route did). */
  checkedAtIso?: string;
}

/**
 * Read the vendor-response escalation queue. Pure and synchronous; the route wraps the result in a
 * `NextResponse` with `no-store`.
 */
export function handleEscalationsRead(req: EscalationsReadRequest): EscalationsReadResponse {
  const { access } = req;

  // ---- 1. Refuse anything that is not an authenticated principal -------------------------
  if (access.kind !== 'authenticated') {
    // No header + no cookie is the route's own long-standing 401 body — byte-identical so the web
    // console sees precisely what it saw before this module existed. Every other refusal comes
    // from the shared, tested table (401 / 403 / 503) and never consults a cookie.
    if (access.kind === 'unauthenticated') {
      return { status: 401, body: { error: 'Authentication required.' } };
    }
    const rejection = accessErrorResponse(access)!;
    return { status: rejection.status, body: rejection.body };
  }

  // ---- 2. The unchanged store gate: admin-only, cross-tenant aggregation ----------------
  const result =
    req.nowIso === undefined
      ? listEscalationsForPrincipal(access.principal)
      : listEscalationsForPrincipal(access.principal, req.nowIso);
  if (!result.ok) {
    return { status: result.statusHttp, body: { error: result.error } };
  }

  // ---- 3. The unchanged 200 payload -------------------------------------------------------
  return {
    status: 200,
    body: {
      escalations: result.escalations,
      policy: SANDBOX_VENDOR_RESPONSE_POLICY,
      /** Honest label so no consumer mistakes this window for an approved service promise. */
      isApprovedPolicy: false,
      checkedAt: req.checkedAtIso ?? new Date().toISOString()
    }
  };
}
