/**
 * D-012 — the GET /api/v1/bookings/[id]/payments decision, as a pure core (Session 19).
 *
 * The route file cannot be imported by `node --test` (`next/server`, `cookies()`), so the decision
 * lives here and the route is a thin wrapper. The sequence is **exactly** what the route has always
 * done, with one change — *who* is resolved:
 *
 *   1. resolve the caller (shared `resolveRequestAccess()` — bearer-authoritative; the cookie is
 *      only read when no `Authorization` header was sent),
 *   2. map a non-authenticated outcome to its refusal (same table as every other bearer route),
 *   3. `listPaymentIntentsForPrincipal()` — the **unchanged** read path: object scope comes from
 *      `projectBookingForPrincipal()` / `booking:read` (owning client, owning vendor, assigned field
 *      worker, assigned supervisor, admin), out-of-scope and missing bookings are indistinguishable
 *      404s, and the payload is the store's raw intent list — no fields added, none removed.
 *
 * This file performs **no authorization of its own** and never touches a payment command: this
 * slice is read-only. `POST /api/v1/bookings/[id]/payments` (charge simulation) keeps its
 * cookie-only flow and is out of scope here.
 *
 * Classification: authenticated access to sensitive payment data — denials must expose no payment
 * state, and every refusal body carries only its error (and shared code), never intent data.
 */

import { PAYMENT_SIMULATION_NOTICE } from '@catercube/core';
import type { RequestAccessOutcome } from './request-access.ts';
import { accessErrorResponse } from './request-access.ts';
import { listPaymentIntentsForPrincipal } from './store.ts';

export interface PaymentsReadResponse {
  status: number;
  body: Record<string, unknown>;
}

export interface PaymentsReadRequest {
  bookingId: string;
  /** The outcome of the shared resolver for this request. */
  access: RequestAccessOutcome;
}

/**
 * Read the sandbox payment intents for one booking. Pure and synchronous; the route wraps the
 * result in a `NextResponse` with `no-store`.
 */
export function handlePaymentsRead(req: PaymentsReadRequest): PaymentsReadResponse {
  const { access, bookingId } = req;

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

  // ---- 2. The unchanged store read: object scope + 404 masking live there ----------------
  const result = listPaymentIntentsForPrincipal(bookingId, access.principal);
  if (!result.ok) {
    return { status: result.statusHttp, body: { error: result.error } };
  }

  // ---- 3. The unchanged 200 payload -------------------------------------------------------
  return {
    status: 200,
    body: {
      simulation: true,
      simulationNotice: PAYMENT_SIMULATION_NOTICE,
      intents: result.intents
    }
  };
}
