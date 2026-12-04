import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SANDBOX_VENDOR_RESPONSE_POLICY } from '@catercube/core';
import { SESSION_COOKIE_NAME, verifySignedSessionToken } from '@/lib/session';
import { listEscalationsForPrincipal } from '@/lib/store';

/**
 * Vendor-response escalation queue.
 *
 * Admin-only by design: it aggregates across catering partners, so exposing it to a vendor, client
 * or field worker would leak the existence and timing of other parties' bookings.
 */
export async function GET() {
  const cookieStore = await cookies();
  const principal = verifySignedSessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!principal) {
    return NextResponse.json(
      { error: 'Authentication required.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  const result = listEscalationsForPrincipal(principal);

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error },
      { status: result.statusHttp, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    {
      escalations: result.escalations,
      policy: SANDBOX_VENDOR_RESPONSE_POLICY,
      /** Honest label so no consumer mistakes this window for an approved service promise. */
      isApprovedPolicy: false,
      checkedAt: new Date().toISOString()
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
