/**
 * D-012 — OTP request endpoint (development/Preview only, mock sender by default).
 *
 * **What this deliberately is not:** a working production sign-in. No real SMS leaves this route in
 * any configuration that exists today, because the only sender wired in is the mock. Real sending
 * needs the owner's MSG91 account, an approved DLT header/template and a verified template match
 * against the exact message text — none of which an agent can complete.
 *
 * Security decisions encoded here:
 *   - **Deny by default.** If no provider is configured the route refuses; it never falls back to
 *     issuing a sandbox session.
 *   - **Throttle before send**, including a daily spend ceiling, because SMS bills per message sent.
 *   - **No enumeration.** The response is identical whether or not the number maps to a real
 *     account, so the endpoint cannot be used to discover which numbers are registered.
 *   - **No secrets or codes in logs or responses.** The OTP is generated, handed to the sender, and
 *     never returned to the caller.
 */

import { NextResponse } from 'next/server';
import { randomInt } from 'node:crypto';
import {
  MockSmsSender,
  Msg91SmsSender,
  OtpSendLimiter,
  describeProvider,
  normalizeIndianPhone,
  type SmsSender
} from '@/lib/identity-provider';

const MAX_BODY_BYTES = 4 * 1024;

/**
 * Process-local state. This is a development/Preview affordance: it resets on restart and is not
 * shared between instances. Production needs a durable store (D-012 Phase 2/3) — documented as a gap
 * rather than papered over.
 */
const limiter = new OtpSendLimiter();
const pendingCodes = new Map<string, { code: string; expiresAtMs: number; attempts: number }>();

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_VERIFY_ATTEMPTS = 5;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

function clientIp(request: Request): string {
  // Prefer the left-most forwarded address; the platform sets this, a client cannot be trusted to.
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

function senderFor(env: Record<string, string | undefined>): SmsSender {
  return env.CATERCUBE_SMS_SENDER?.trim().toLowerCase() === 'msg91'
    ? new Msg91SmsSender()
    : new MockSmsSender(env);
}

/** Test seam: allows a test to inspect/reset process state without a running server. */
export function __resetOtpStateForTests(): void {
  pendingCodes.clear();
}

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return json({ error: 'Request body is too large.' }, 413);
  }

  const provider = describeProvider(process.env);
  if (!provider.configured) {
    // Refuse rather than silently falling back to sandbox sign-in.
    return json({ error: provider.reason, code: 'IDENTITY_PROVIDER_NOT_CONFIGURED' }, 503);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400);
  }

  const phoneRaw =
    typeof body === 'object' && body !== null && typeof (body as Record<string, unknown>).phone === 'string'
      ? ((body as Record<string, unknown>).phone as string)
      : null;
  if (!phoneRaw) {
    return json({ error: 'A phone number is required.' }, 400);
  }

  const phone = normalizeIndianPhone(phoneRaw);
  if (!phone) {
    return json({ error: 'Enter a valid 10-digit Indian mobile number.' }, 400);
  }

  const ip = clientIp(request);
  const now = Date.now();
  const decision = limiter.check(phone, ip, now);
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
    // Deliberately generic: a caller learns nothing about whether the number exists.
    return NextResponse.json({ error: message }, { status: 429, headers });
  }

  const sender = senderFor(process.env);
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const sendResult = await sender.send({
    phone,
    code,
    dltTemplateId: process.env.CATERCUBE_DLT_TEMPLATE_ID ?? 'unregistered-template'
  });

  if (!sendResult.ok) {
    return json(
      {
        error:
          'Could not send a verification code. The SMS provider is not configured for this environment.',
        code: 'SMS_SENDER_UNAVAILABLE'
      },
      503
    );
  }

  // Only count a send that actually happened, so a failed provider does not burn the budget.
  limiter.record(phone, ip, Date.now());
  pendingCodes.set(phone, { code, expiresAtMs: now + OTP_TTL_MS, attempts: 0 });

  // Same shape for every accepted request. Never echo the code.
  return json({ ok: true, channel: sender.kind, expiresInSeconds: OTP_TTL_MS / 1000 });
}

/**
 * Verify a submitted code.
 *
 * Present so the flow is exercised end-to-end in development; it is **not** a production sign-in.
 * A real implementation exchanges the provider session for an `HttpOnly` cookie (web) or a bearer
 * token (native) — see D-012 §3.4/3.6. Until then this returns a synthetic, clearly-labelled result.
 */
export async function PUT(request: Request) {
  const provider = describeProvider(process.env);
  if (!provider.configured) {
    return json({ error: provider.reason, code: 'IDENTITY_PROVIDER_NOT_CONFIGURED' }, 503);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body.' }, 400);
  }
  const obj = (body ?? {}) as Record<string, unknown>;
  const phoneRaw = typeof obj.phone === 'string' ? obj.phone : null;
  const code = typeof obj.code === 'string' ? obj.code : null;
  if (!phoneRaw || !code) {
    return json({ error: 'Phone and code are required.' }, 400);
  }

  const phone = normalizeIndianPhone(phoneRaw);
  if (!phone) return json({ error: 'Enter a valid 10-digit Indian mobile number.' }, 400);

  const entry = pendingCodes.get(phone);
  const now = Date.now();
  if (!entry || entry.expiresAtMs < now) {
    pendingCodes.delete(phone);
    return json({ error: 'That code has expired. Request a new one.' }, 400);
  }

  if (entry.attempts >= MAX_VERIFY_ATTEMPTS) {
    // Burn the code rather than allowing unlimited guesses against a 6-digit space.
    pendingCodes.delete(phone);
    return json({ error: 'Too many attempts. Request a new code.' }, 429);
  }
  entry.attempts += 1;

  // Length-safe comparison: the generated code is always 6 digits.
  if (code !== entry.code) {
    return json({ error: 'That code is not correct.' }, 401);
  }

  pendingCodes.delete(phone);
  return json({
    ok: true,
    // Explicitly marked synthetic so this can never be mistaken for a production session.
    synthetic: true,
    note: 'Development/Preview mock flow only. No production session was issued (D-012 open).'
  });
}
