import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, verifySignedSessionToken } from '@/lib/session';
import { listScopedBookingsForPrincipal, listVendorsForPrincipal, resetSandboxState } from '@/lib/store';

export async function GET() {
  const cookieStore = await cookies();
  const principal = verifySignedSessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!principal) {
    return NextResponse.json(
      { error: 'Authentication required. Sign in with a sandbox operator session.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  return NextResponse.json(
    {
      principal,
      bookings: listScopedBookingsForPrincipal(principal),
      vendors: listVendorsForPrincipal(principal)
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(request: Request) {
  const cookieStore = await cookies();
  const principal = verifySignedSessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!principal) {
    return NextResponse.json(
      { error: 'Authentication required.' },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const action =
    typeof body === 'object' && body !== null && 'action' in body
      ? (body as { action?: unknown }).action
      : undefined;

  if (action === 'reset_sandbox') {
    if (principal.role !== 'admin') {
      return NextResponse.json(
        { error: 'Denied: only internal admin may reset sandbox fixtures.' },
        { status: 403 }
      );
    }
    resetSandboxState();
    return NextResponse.json({
      ok: true,
      bookings: listScopedBookingsForPrincipal(principal),
      vendors: listVendorsForPrincipal(principal)
    });
  }

  return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
}
