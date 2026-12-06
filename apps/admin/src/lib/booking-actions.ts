/**
 * D-012 — the POST /api/v1/bookings/[id]/actions decision, as a pure core (Session 17).
 *
 * The route file cannot be imported by `node --test` (`next/server`, `cookies()`), so the decision
 * lives here and the route is a thin wrapper. The sequence is **exactly** what the route has always
 * done, with one change — *who* is resolved:
 *
 *   1. resolve the caller (shared `resolveRequestAccess()` — bearer-authoritative, cookie only when
 *      no `Authorization` header was sent),
 *   2. map a non-authenticated outcome to its refusal (same table as every other bearer route),
 *   3. parse the JSON body (same 400s, same texts, same parser as before — see `booking-commands.ts`),
 *   4. `executeBookingCommand()` — the **unchanged** action logic: `authorizeAction()` (role, tenant,
 *      assignment, lifecycle), the allowlisted transitions, the audit event, and the post-write
 *      projection.
 *
 * This file performs **no authorization of its own**. It never reads a role, actor or tenant from
 * the body — those fields do not exist in the parsed payload, and even if a client sends them they
 * are dropped by the parser and the audit actor always comes from the resolved `Principal`.
 */

import type { RequestAccessOutcome } from './request-access.ts';
import { accessErrorResponse } from './request-access.ts';
import { executeBookingCommand, type BookingCommandPayload } from './store.ts';
import { parseCommandPayload } from './booking-commands.ts';

export interface BookingActionResponse {
  status: number;
  body: Record<string, unknown>;
}

export interface BookingActionRequest {
  bookingId: string;
  /** The outcome of the shared resolver for this request. */
  access: RequestAccessOutcome;
  /**
   * The raw request body text, or `null` when the body is absent. JSON parsing happens here so the
   * 400 text and ordering (auth before parse) stay exactly as the route always behaved.
   */
  bodyText: string | null;
  /** Injectable clock for deterministic tests. Production uses the store's default. */
  nowIso?: string;
}

/**
 * Handle one booking action. Pure and synchronous; the route wraps the result in a `NextResponse`.
 */
export function handleBookingAction(req: BookingActionRequest): BookingActionResponse {
  const { access, bookingId } = req;

  // ---- 1. Refuse anything that is not an authenticated principal -------------------------
  if (access.kind !== 'authenticated') {
    // No header + no cookie is the route's own long-standing 401 body — byte-identical so the web
    // console sees precisely what it saw before this module existed. Every other refusal comes from
    // the shared, tested table (401 / 403 / 503) and never consults a cookie.
    if (access.kind === 'unauthenticated') {
      return { status: 401, body: { error: 'Authentication required.' } };
    }
    const rejection = accessErrorResponse(access)!;
    return { status: rejection.status, body: rejection.body };
  }

  // ---- 2. Parse the body exactly as before (auth still precedes parsing) ------------------
  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(req.bodyText ?? '');
  } catch {
    return { status: 400, body: { error: 'Invalid JSON request body.' } };
  }
  const parsed: BookingCommandPayload | null = parseCommandPayload(parsedRaw);
  if (!parsed) {
    return { status: 400, body: { error: 'Invalid booking command schema.' } };
  }

  // ---- 3. Execute the unchanged action logic with the server-resolved principal ------------
  //
  // `executeBookingCommand` owns everything security-relevant and is untouched:
  //   - `authorizeAction()` per command (role, tenant via `vendorId`, assignment ids, lifecycle),
  //   - allowlisted state transitions and their invariants,
  //   - the audit event (actor = the resolved principal — never anything from the body),
  //   - the post-write projection (a caller who cannot read the result gets a 403).
  const outcome = executeBookingCommand(bookingId, access.principal, parsed, req.nowIso);
  if (!outcome.ok) {
    return { status: outcome.statusHttp, body: { error: outcome.error } };
  }

  // The `access` block is informational only (which mechanism answered, and the labelled fixture
  // directory on the bearer path) — it is not an authorization input. Additive to the long-standing
  // `{ booking }` shape, which the console depends on.
  return {
    status: 200,
    body: {
      booking: outcome.booking,
      access: {
        mechanism: access.mechanism,
        ...(access.directoryLabel ? { directory: access.directoryLabel } : {})
      }
    }
  };
}
