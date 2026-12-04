import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  PAYMENT_SIMULATION_NOTICE,
  type SandboxPaymentEvent,
  type SandboxPaymentEventType
} from '@catercube/core';
import { SESSION_COOKIE_NAME, verifySignedSessionToken } from '@/lib/session';
import {
  executePaymentCommand,
  listPaymentIntentsForPrincipal,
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

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const principal = verifySignedSessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  if (!principal) return noStore({ error: 'Authentication required.' }, 401);

  const { id } = await context.params;
  const result = listPaymentIntentsForPrincipal(id, principal);
  if (!result.ok) return noStore({ error: result.error }, result.statusHttp);

  return noStore(
    {
      simulation: true,
      simulationNotice: PAYMENT_SIMULATION_NOTICE,
      intents: result.intents
    },
    200
  );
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
