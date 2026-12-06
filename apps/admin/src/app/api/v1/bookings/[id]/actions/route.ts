import { NextResponse } from 'next/server';
import { resolveRequestPrincipal } from '@/lib/request-principal';
import { handleBookingAction } from '@/lib/booking-actions';

/**
 * POST /api/v1/bookings/[id]/actions — vendor ack/decision, operations assignment, field stage,
 * closeout. Per-action `authorizeAction()` + invariants (unchanged).
 *
 * ## D-012 (Session 17): bearer-authoritative authentication
 *
 * The caller is resolved through the **shared** `resolveRequestPrincipal()` seam, exactly like
 * `GET /api/v1/bookings`:
 *
 *   - **Any `Authorization` header is authoritative.** An invalid, expired or revoked bearer is
 *     refused (401) and the session cookie is never read — not on failure, not ever. A deployment
 *     that cannot verify tokens answers 503, cookie untouched. A verified-but-unassigned subject
 *     gets 403 `UNASSIGNED` with no booking data.
 *   - **No header** → the pre-existing sandbox-cookie flow, byte-identical: same 401 body, same
 *     action semantics, same response shape (`{ booking }`, now plus an informational `access`
 *     block).
 *   - The principal — role, tenant, assignment — is resolved **server-side**. Client-supplied role,
 *     actor or tenant fields are dropped by the parser, and the audit actor always comes from the
 *     resolved principal.
 *   - Request validation, object-level authorization, state transitions, audit records and existing
 *     safeguards are untouched: they live in `executeBookingCommand()` / `authorizeAction()`, which
 *     this slice does not modify.
 *
 * The decision sequence lives in `@/lib/booking-actions` (unit-tested); this file only extracts the
 * request pieces and wraps the response.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const access = await resolveRequestPrincipal(request);
  const { id } = await context.params;

  let bodyText: string | null = null;
  try {
    bodyText = await request.text();
  } catch {
    bodyText = null;
  }

  const result = handleBookingAction({ bookingId: id, access, bodyText });
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store' }
  });
}
