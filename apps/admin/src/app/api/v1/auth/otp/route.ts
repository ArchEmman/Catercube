/**
 * D-012 — OTP sign-in endpoints that **delegate** to the managed provider.
 *
 * ## What changed from Session 9, and why
 *
 * Session 9 generated OTPs (`randomInt`), stored them in a `Map`, compared them itself, and used a
 * 5-minute TTL. All of that duplicated Supabase and **conflicted with it**: Supabase issues the code,
 * enforces a 60-second resend window and a 1-hour expiry, and verifies the code itself. Two sources of
 * truth for OTP policy is worse than one, and ours was the weaker of the two.
 *
 * Now:
 *   - **Send** → throttle (our spend guard) → `provider.requestOtp(phone)` → provider issues + the SMS
 *     hook delivers via MSG91. We never see, mint or store the code.
 *   - **Verify** → `provider.verifyOtp(phone, code)` → provider returns a session → we return the
 *     tokens to the caller. Our server does not compare codes.
 *
 * Refresh rotation and reuse detection are the provider's; we do not implement them.
 *
 * ## Deliberate non-goals
 *
 * - The web console keeps its **own `HttpOnly` cookie** (see `session-cookie.ts`). These endpoints
 *   return provider tokens to the **native** client; they must not become a second web session path.
 * - No phone number, code or token is logged.
 */

import { NextResponse } from 'next/server';
import {
  OtpSendLimiter,
  createProviderOtpClient,
  describeProvider,
  normalizeIndianPhone
} from '@/lib/identity-provider';

const MAX_BODY_BYTES = 4 * 1024;

/**
 * Process-local send throttle.
 *
 * This is **our** denial-of-wallet guard, layered on top of the provider's own limits; it is not OTP
 * logic. It is process-local, so it resets on restart and is not shared across instances — acceptable
 * for development and recorded as a production gap (durable storage is required before launch).
 */
const limiter = new OtpSendLimiter();

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function clientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

async function readPhoneCode(
  request: Request
): Promise<{ phone: string } | { error: NextResponse } | { phone: string; code: string }> {
  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return { error: json({ error: 'Request body is too large.' }, 413) };
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { error: json({ error: 'Invalid JSON body.' }, 400) };
  }

  const obj = (body ?? {}) as Record<string, unknown>;
  const phoneRaw = typeof obj.phone === 'string' ? obj.phone : null;
  if (!phoneRaw) return { error: json({ error: 'A phone number is required.' }, 400) };

  const phone = normalizeIndianPhone(phoneRaw);
  if (!phone) {
    return { error: json({ error: 'Enter a valid 10-digit Indian mobile number.' }, 400) };
  }

  if (typeof obj.code === 'string') return { phone, code: obj.code };
  return { phone };
}

/** Test seam: reset the process-local throttle without a running server. */
export function __resetOtpStateForTests(): void {
  // The limiter holds internal maps; constructing state is the cheapest correct reset.
  Object.assign(limiter, new OtpSendLimiter());
}

/**
 * Request an OTP.
 *
 * `POST /api/v1/auth/otp` → provider sends the code (via the SMS hook) and we return a neutral
 * acknowledgement. No code is generated, stored or returned here.
 */
export async function POST(request: Request) {
  const providerStatus = describeProvider(process.env);
  if (!providerStatus.configured) {
    return json({ error: providerStatus.reason, code: 'IDENTITY_PROVIDER_NOT_CONFIGURED' }, 503);
  }

  const parsed = await readPhoneCode(request);
  if ('error' in parsed) return parsed.error;
  if ('code' in parsed) {
    return json({ error: 'This endpoint only requests a code.' }, 400);
  }
  const { phone } = parsed;

  const ip = clientIp(request);
  const decision = limiter.check(phone, ip, Date.now());
  if (!decision.allowed) {
    const headers: Record<string, string> = { 'Cache-Control': 'no-store' };
    if (decision.retryAfterSeconds !== undefined) {
      headers['Retry-After'] = String(decision.retryAfterSeconds);
    }
    const message =
      decision.reason === 'cooldown'
        ? 'Please wait before requesting another code.'
        : decision.reason === 'daily_spend_ceiling'
          ? 'Sign-in is temporarily unavailable. Please try again later.'
          : 'Too many code requests. Please try again later.';
    return NextResponse.json({ error: message }, { status: 429, headers });
  }

  const client = createProviderOtpClient(process.env);
  if (!client) {
    return json(
      { error: 'The identity provider is not fully configured.', code: 'IDENTITY_PROVIDER_INCOMPLETE' },
      503
    );
  }

  const result = await client.requestOtp(phone);
  if (!result.ok) {
    // Never surface provider internals to the caller.
    return json(
      {
        error: 'Could not send a verification code. Please try again later.',
        code: 'PROVIDER_SEND_FAILED'
      },
      502
    );
  }

  // Only count a send that succeeded, so a provider outage does not burn the daily budget.
  limiter.record(phone, ip, Date.now());

  // Neutral response: no code, and identical regardless of whether the number has an account.
  return json({ ok: true, expiresInSeconds: result.expiresInSeconds, channel: 'sms' });
}

/**
 * Verify an OTP.
 *
 * `PUT /api/v1/auth/otp` → the provider verifies the code and returns a session. We return the tokens
 * so the **native** client can use them. This is not a web sign-in path and never sets the console
 * cookie.
 */
export async function PUT(request: Request) {
  const providerStatus = describeProvider(process.env);
  if (!providerStatus.configured) {
    return json({ error: providerStatus.reason, code: 'IDENTITY_PROVIDER_NOT_CONFIGURED' }, 503);
  }

  const parsed = await readPhoneCode(request);
  if ('error' in parsed) return parsed.error;
  if (!('code' in parsed)) {
    return json({ error: 'Phone and code are required.' }, 400);
  }
  const { phone, code } = parsed;

  const client = createProviderOtpClient(process.env);
  if (!client) {
    return json(
      { error: 'The identity provider is not fully configured.', code: 'IDENTITY_PROVIDER_INCOMPLETE' },
      503
    );
  }

  const result = await client.verifyOtp(phone, code);
  if (!result.ok) {
    // One generic failure: a wrong code and an expired code are indistinguishable to the caller.
    return json({ error: 'That code is not valid or has expired.' }, 401);
  }

  // Tokens are provider-issued. The client stores them in secure storage; the server never persists
  // them. Access tokens stay short-lived; refresh rotation is the provider's responsibility.
  return json({
    ok: true,
    tokenType: 'bearer',
    accessToken: result.session.accessToken,
    refreshToken: result.session.refreshToken,
    expiresInSeconds: result.session.expiresInSeconds
  });
}
