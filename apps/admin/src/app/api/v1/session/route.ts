import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { DEMO_PRINCIPALS } from '@catercube/core';
import { describeAuthBoundary } from '@/lib/auth-strategy';
import {
  createSignedSessionToken,
  SESSION_COOKIE_NAME,
  verifySignedSessionToken
} from '@/lib/session';

function shouldRequireSecureCookie(request: Request): boolean {
  const proto = request.headers.get('x-forwarded-proto');
  if (proto) {
    return proto.split(',')[0]?.trim() === 'https';
  }
  return request.url.startsWith('https://');
}

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const boundary = describeAuthBoundary();
  // If the boundary refuses sandbox auth, an existing cookie must not keep granting access.
  const principal = boundary.sandboxAuthAllowed ? verifySignedSessionToken(token) : null;

  return NextResponse.json(
    {
      authenticated: Boolean(principal),
      principal,
      availableSandboxPrincipals: boundary.sandboxAuthAllowed ? DEMO_PRINCIPALS : [],
      environmentMode: boundary.sandboxAuthAllowed
        ? 'SANDBOX_FIXTURES_ONLY'
        : 'SANDBOX_AUTH_DISABLED',
      authBoundary: boundary
    },
    {
      headers: {
        'Cache-Control': 'no-store'
      }
    }
  );
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const principalId =
    typeof body === 'object' && body !== null && 'principalId' in body
      ? (body as { principalId?: unknown }).principalId
      : undefined;

  const boundary = describeAuthBoundary();
  if (!boundary.sandboxAuthAllowed) {
    // Fail closed: never mint a synthetic session on a production-looking deployment.
    return NextResponse.json(
      { error: boundary.refusalReason ?? 'Sandbox sign-in is disabled.', code: 'SANDBOX_AUTH_DISABLED' },
      { status: 403 }
    );
  }

  if (typeof principalId !== 'string' || !principalId.trim()) {
    return NextResponse.json({ error: 'principalId is required.' }, { status: 400 });
  }

  const target = DEMO_PRINCIPALS.find((p) => p.id === principalId);
  if (!target) {
    return NextResponse.json({ error: 'Unknown sandbox principal.' }, { status: 404 });
  }

  const token = createSignedSessionToken(target.id);
  const response = NextResponse.json({
    authenticated: true,
    principal: target
  });

  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldRequireSecureCookie(request),
    path: '/',
    maxAge: 8 * 60 * 60
  });

  return response;
}

export async function DELETE(request: Request) {
  const response = NextResponse.json({ authenticated: false, principal: null });
  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldRequireSecureCookie(request),
    path: '/',
    maxAge: 0
  });
  return response;
}
