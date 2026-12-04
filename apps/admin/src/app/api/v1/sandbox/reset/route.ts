import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SESSION_COOKIE_NAME, verifySignedSessionToken } from '@/lib/session';
import { listScopedBookingsForPrincipal, listVendorsForPrincipal, resetSandboxState } from '@/lib/store';

/**
 * Sandbox-only fixture reset. Admin only; deliberately separate from the booking creation route so
 * a client can never reach fixture state by choosing an "action" value.
 */
export async function POST() {
  const cookieStore = await cookies();
  const principal = verifySignedSessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!principal) {
    return NextResponse.json(
      { error: 'Authentication required.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  if (principal.role !== 'admin') {
    return NextResponse.json(
      { error: 'Denied: only internal admin may reset sandbox fixtures.' },
      { status: 403, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  resetSandboxState();
  return NextResponse.json(
    {
      ok: true,
      bookings: listScopedBookingsForPrincipal(principal),
      vendors: listVendorsForPrincipal(principal)
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
