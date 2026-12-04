import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { DEMO_PRINCIPALS } from '@catercube/core';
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
  const principal = verifySignedSessionToken(token);

  return NextResponse.json(
    {
      authenticated: Boolean(principal),
      principal,
      availableSandboxPrincipals: DEMO_PRINCIPALS,
      environmentMode: 'SANDBOX_FIXTURES_ONLY'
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
