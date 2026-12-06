import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { BOOKING_TERMS_VERSION, normalizeAllergenInput } from '@catercube/core';
import { SESSION_COOKIE_NAME, verifySignedSessionToken } from '@/lib/session';
import { resolveRequestPrincipal } from '@/lib/request-principal';
import { accessErrorResponse } from '@/lib/request-access';
import { handleBookingCreate } from '@/lib/booking-create';
import {
  getQuoteConfig,
  listScopedBookingsForPrincipal,
  listVendorsForPrincipal,
  type PreviewInput
} from '@/lib/store';

export async function GET(request: Request) {
  /**
   * D-012 — the smallest read-only booking endpoint a native client can call.
   *
   * Resolution goes through the shared `resolveRequestPrincipal()` seam: a valid bearer access
   * token and a valid sandbox cookie reach the **same** `Principal` here, and everything below —
   * the scoped projections, `authorizeAction()` on later writes — is unchanged by mechanism.
   *
   * The bearer path is authoritative: a supplied-but-invalid token is refused (401) and a
   * deployment that cannot verify tokens is a 503 — in both cases the session cookie is never
   * consulted, so a failed bearer can never ride in on a browser cookie. Unknown, unmapped and
   * suspended subjects receive no booking data at all (403). Only when no `Authorization` header
   * was sent does the pre-existing cookie flow run, byte-identical to before.
   */
  const access = await resolveRequestPrincipal(request);

  if (access.kind === 'authenticated') {
    const principal = access.principal;
    return NextResponse.json(
      {
        principal,
        bookings: listScopedBookingsForPrincipal(principal),
        vendors: listVendorsForPrincipal(principal),
        quoteConfig: getQuoteConfig(),
        bookingTermsVersion: BOOKING_TERMS_VERSION,
        // Which mechanism answered, and — for the bearer path — the labelled directory it used.
        // Informational only; authorization was already done by the projections above.
        access: {
          mechanism: access.mechanism,
          ...(access.directoryLabel ? { directory: access.directoryLabel } : {})
        }
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  // No Authorization header and no valid cookie: the pre-existing cookie-path 401, unchanged.
  if (access.kind === 'unauthenticated') {
    return NextResponse.json(
      { error: 'Authentication required. Sign in with a sandbox operator session.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  // refused → 401, unassigned → 403, unavailable → 503. All bearer-path outcomes; the cookie was
  // never consulted. Statuses and bodies come from the tested mapping, not from this file.
  const rejection = accessErrorResponse(access)!;
  return NextResponse.json(rejection.body, {
    status: rejection.status,
    headers: { 'Cache-Control': 'no-store' }
  });
}

/**
 * Two supported actions, both authenticated:
 * - `preview_safety`: deterministic safety review of the current draft (no persistence).
 * - `create`: creates a REQUESTED booking for the signed-in client.
 *
 * ## D-012 (Session 18): bearer-authoritative authentication
 *
 * The caller is resolved through the **shared** `resolveRequestPrincipal()` seam, like every other
 * migrated route:
 *
 *   - **Any `Authorization` header is authoritative.** An invalid, expired or revoked bearer is
 *     refused (401) and the session cookie is never read. A deployment that cannot verify tokens
 *     answers 503. A verified-but-unmapped/suspended subject gets 403 `UNASSIGNED` — before the body
 *     is even parsed.
 *   - **No header** → the pre-existing sandbox-cookie flow, byte-identical: same 401 body, same
 *     validation, same booking rules, same response contracts.
 *   - The principal and its scope are resolved **server-side**: `clientId` is the resolved
 *     principal's id and client-supplied role/tenant/actor/assignment/price fields are dropped by
 *     the parser or never read.
 *   - Booking rules, pricing, terms, safety acknowledgement, idempotency and audit behavior are
 *     untouched — they live in `createClientBookingRequest()` / `previewBookingSafety()`.
 *
 * The decision sequence lives in `@/lib/booking-create` (unit-tested); the verbatim parser lives in
 * `@/lib/booking-create-commands`. This file only extracts the request pieces and wraps responses.
 */
export async function POST(request: Request) {
  const access = await resolveRequestPrincipal(request);

  let bodyText: string | null = null;
  try {
    bodyText = await request.text();
  } catch {
    bodyText = null;
  }

  const result = handleBookingCreate({
    access,
    bodyText,
    contentLengthHeader: request.headers.get('content-length')
  });
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store' }
  });
}
