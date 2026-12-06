import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  PAYMENT_SIMULATION_NOTICE,
  type SandboxPaymentEvent,
  type SandboxPaymentEventType
} from '@catercube/core';
import { SESSION_COOKIE_NAME, verifySignedSessionToken } from '@/lib/session';
import { resolveRequestPrincipal } from '@/lib/request-principal';
import { handlePaymentsRead } from '@/lib/payments-read';
import {
  executePaymentCommand,
  type PaymentCommandPayload
} from '@/lib/store';

const EVENT_TYPES: readonly SandboxPaymentEventType[] = [
  'payment.authorized',
  'payment.captured',
  'payment.failed',
  'refund.processed',
  'refund.failed'
];

function noStore(body: unknown, status: number): NextResponse {
  return NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

/** Strict parse: an unknown field shape is a 400, never a best-effort coercion. */
function parsePaymentEvent(raw: unknown): SandboxPaymentEvent | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const e = raw as Record<string, unknown>;
  if (
    typeof e.providerEventId !== 'string' ||
    !e.providerEventId.trim() ||
    typeof e.providerReference !== 'string' ||
    typeof e.paymentIntentId !== 'string' ||
    typeof e.bookingId !== 'string' ||
    typeof e.amountPaise !== 'number' ||
    !Number.isInteger(e.amountPaise) ||
    typeof e.currency !== 'string' ||
    typeof e.occurredAtIso !== 'string' ||
    typeof e.type !== 'string' ||
    !EVENT_TYPES.includes(e.type as SandboxPaymentEventType)
  ) {
    return null;
  }
  return {
    providerEventId: e.providerEventId.trim().slice(0, 200),
    providerReference: e.providerReference.trim().slice(0, 200),
    paymentIntentId: e.paymentIntentId,
    bookingId: e.bookingId,
    amountPaise: e.amountPaise,
    currency: e.currency as 'INR',
    occurredAtIso: e.occurredAtIso,
    type: e.type as SandboxPaymentEventType
  };
}

function parseCommandPayload(raw: unknown): PaymentCommandPayload | null {
  if (typeof raw !== 'object' || raw === null || !('command' in raw)) return null;
  const obj = raw as Record<string, unknown>;

  switch (obj.command) {
    case 'initiate_deposit': {
      const amountOk =
        obj.claimedAmountPaise === undefined ||
        (typeof obj.claimedAmountPaise === 'number' && Number.isInteger(obj.claimedAmountPaise));
      const currencyOk = obj.claimedCurrency === undefined || typeof obj.claimedCurrency === 'string';
      if (!amountOk || !currencyOk) return null;
      return {
        command: 'initiate_deposit',
        ...(typeof obj.claimedAmountPaise === 'number' ? { claimedAmountPaise: obj.claimedAmountPaise } : {}),
        ...(typeof obj.claimedCurrency === 'string' ? { claimedCurrency: obj.claimedCurrency } : {})
      };
    }
    case 'initiate_refund':
      return { command: 'initiate_refund' };
    case 'apply_event': {
      const event = parsePaymentEvent(obj.event);
      return event ? { command: 'apply_event', event } : null;
    }
    default:
      return null;
  }
}

/**
 * GET /api/v1/bookings/[id]/payments — the sandbox payment intents for one booking.
 *
 * ## D-012 (Session 19): bearer-authoritative authentication (read-only slice)
 *
 * The caller is resolved through the **shared** `resolveRequestPrincipal()` seam, exactly like the
 * other bearer routes:
 *
 *   - **Any `Authorization` header is authoritative.** An invalid, expired or revoked bearer is
 *     refused (401) and the session cookie is never read — not on failure, not ever. A deployment
 *     that cannot verify tokens answers 503, cookie untouched. A verified-but-unassigned subject
 *     gets 403 `UNASSIGNED` with no booking or payment data.
 *   - **No header** → the pre-existing sandbox-cookie flow, byte-identical: same 401 body, same
 *     404 masking, same response shape (`{ simulation, simulationNotice, intents }`).
 *   - The principal — role, tenant, assignment — is resolved **server-side**; object scope stays in
 *     the untouched store (`projectBookingForPrincipal()` / `booking:read`), so cross-tenant and
 *     unassociated callers get the same 404 as a missing booking — no existence leak, no payment
 *     data on any denial.
 *
 * This slice is **read-only**: the GET decision lives in `@/lib/payments-read` (unit-tested) and
 * never touches a payment command. `POST` on this route (charge simulation) keeps its cookie-only
 * flow and is deliberately unchanged.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const access = await resolveRequestPrincipal(request);
  const { id } = await context.params;

  const result = handlePaymentsRead({ bookingId: id, access });
  return NextResponse.json(result.body, {
    status: result.status,
    headers: { 'Cache-Control': 'no-store' }
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const principal = verifySignedSessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (!principal) return noStore({ error: 'Authentication required.' }, 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return noStore({ error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = parseCommandPayload(body);
  if (!parsed) return noStore({ error: 'Invalid payment command schema.' }, 400);

  const { id } = await context.params;
  const outcome = executePaymentCommand(id, principal, parsed);
  if (!outcome.ok) {
    return noStore(
      {
        error: outcome.error,
        simulation: true,
        simulationNotice: outcome.simulationNotice ?? PAYMENT_SIMULATION_NOTICE
      },
      outcome.statusHttp
    );
  }

  return noStore(
    {
      simulation: true,
      simulationNotice: PAYMENT_SIMULATION_NOTICE,
      outcome: outcome.outcome,
      booking: outcome.booking,
      intent: outcome.intent
    },
    200
  );
}
