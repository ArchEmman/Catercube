import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  bearerHeader,
  bookingActionCopy,
  interpretBookingAction,
  submitBookingAction,
  type BookingActionOutcome,
  type BookingActionPayload,
  type FetchLike
} from './api-client.ts';
import { actionButtonState, candidateBookingAction, writeFlowOutcome } from './booking-action-flow.ts';
import { createSessionShell } from './session-shell.ts';
import type { SecureSessionManager, StoredSession } from './secure-session.ts';

/**
 * D-012 Session 21 — the mobile write interaction against `POST /api/v1/bookings/[id]/actions`.
 *
 * Mocked server responses only — no network, no provider, no credential. The acceptance checks
 * mirror the slice rules:
 *   1. only existing server-allowed actions are ever expressible (closed payload union, no
 *      identity/tenant/actor/assignment fields);
 *   2. only the access token is sent; the refresh token is unreachable; a refused bearer never
 *      falls back to cookies or demo identities (one request, no retry, no fallback);
 *   3. success is not claimed until the refetch — the flow copy is phrased around the refreshed
 *      server status, never around the button that was pressed;
 *   4. no auto-retry anywhere; ambiguous failures are a distinct outcome that demands a refresh and
 *      a clear statement that the result is unknown;
 *   5. every server outcome kind maps to one banner: loading/success/forbidden/invalid-transition/
 *      session-expired/retry-error — and the demo surface is untouched (source guard).
 */

const SESSION: StoredSession = {
  accessToken: 'access-token-abc123',
  refreshToken: 'refresh-token-SECRET-do-not-send',
  expiresAtMs: 1_700_000_000_000,
  subject: 'sb-user-vendor-1'
};

const BASE = 'https://console.example.com';
const ACK: BookingActionPayload = { command: 'acknowledge_vendor_allergy' };

interface Recorded {
  url: string;
  init: { method: string; headers: Record<string, string>; body?: string | undefined };
}

function fakeFetch(
  responder: (url: string, init: Recorded['init']) => { ok: boolean; status: number; body?: unknown }
): { fetchImpl: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (url, init) => {
    calls.push({ url, init: { method: init.method, headers: init.headers, body: init.body } });
    const result = responder(url, init);
    return {
      ok: result.ok,
      status: result.status,
      json: async () => result.body ?? {}
    };
  };
  return { fetchImpl, calls };
}

const ACKED_200 = {
  booking: {
    id: 'DEMO-BK-102',
    status: 'REQUESTED',
    safetyBrief: { vendorAcknowledgedAt: '2026-12-06T11:00:00.000Z', vendorAcknowledgedBy: 'demo_vendor_user_1' }
  }
};

// -------------------------------------------------------------------------------------------------
// 1. Request hygiene — one credential, one request, closed payload
// -------------------------------------------------------------------------------------------------

describe('the action request carries only the access token and the command', () => {
  it('sends exactly one POST to the actions route with the closed header set and exact payload', async () => {
    const { fetchImpl, calls } = fakeFetch(() => ({ ok: true, status: 200, body: ACKED_200 }));
    const outcome = await submitBookingAction(SESSION, 'DEMO-BK-102', ACK, { baseUrl: BASE, fetchImpl });
    assert.equal(outcome.kind, 'succeeded');
    assert.equal(calls.length, 1, 'one outcome, one request');
    const call = calls[0]!;
    assert.equal(call.url, `${BASE}/api/v1/bookings/DEMO-BK-102/actions`);
    assert.equal(call.init.method, 'POST');
    assert.deepEqual(Object.keys(call.init.headers).sort(), ['accept', 'authorization', 'content-type']);
    assert.equal(call.init.headers.authorization, bearerHeader(SESSION));
    assert.deepEqual(JSON.parse(call.init.body ?? ''), ACK);
  });

  it('never sends, encodes or logs the refresh token', async () => {
    const { fetchImpl, calls } = fakeFetch(() => ({ ok: true, status: 200, body: ACKED_200 }));
    await submitBookingAction(SESSION, 'DEMO-BK-102', ACK, { baseUrl: BASE, fetchImpl });
    const everything = JSON.stringify(calls);
    assert.equal(everything.includes('refresh-token-SECRET-do-not-send'), false);
    assert.equal(everything.includes('refresh'), false);
  });

  it('URL-encodes the booking id (a hostile id cannot change the path)', async () => {
    const { fetchImpl, calls } = fakeFetch(() => ({ ok: true, status: 404, body: { error: 'x' } }));
    await submitBookingAction(SESSION, '../payments', ACK, { baseUrl: BASE, fetchImpl });
    assert.equal(calls[0]!.url, `${BASE}/api/v1/bookings/..%2Fpayments/actions`);
    assert.equal(calls[0]!.url.includes('/payments'), false, 'the path cannot jump to another route');
  });
});

// -------------------------------------------------------------------------------------------------
// 2. Outcome mapping — every server authorization/lifecycle answer has one closed kind
// -------------------------------------------------------------------------------------------------

describe('server outcomes map onto the closed client outcome set', () => {
  const run = (status: number, body?: unknown) =>
    submitBookingAction(SESSION, 'DEMO-BK-102', ACK, {
      baseUrl: BASE,
      fetchImpl: fakeFetch(() => ({ ok: status >= 200 && status < 300, status, body })).fetchImpl
    });

  it('200 with a usable booking -> succeeded (and the ack timestamp is carried through)', async () => {
    const outcome = await run(200, ACKED_200);
    assert.equal(outcome.kind, 'succeeded');
    if (outcome.kind === 'succeeded') {
      assert.equal(outcome.booking.id, 'DEMO-BK-102');
      assert.equal(outcome.booking.status, 'REQUESTED');
      assert.equal(outcome.booking.vendorAllergyAckedAtIso, '2026-12-06T11:00:00.000Z');
    }
  });

  it('200 without a usable booking -> unavailable, never a claimed success', async () => {
    assert.equal((await run(200, { booking: { id: 'DEMO-BK-102' } })).kind, 'unavailable');
    assert.equal((await run(200, { unexpected: true })).kind, 'unavailable');
    assert.equal((await run(200, null)).kind, 'unavailable');
    assert.equal(interpretBookingAction('nope').kind, 'unavailable');
  });

  it('403 Denied -> forbidden with the server text verbatim (no interpretation)', async () => {
    const outcome = await run(403, { error: 'Denied: only the assigned vendor may acknowledge.' });
    assert.equal(outcome.kind, 'forbidden');
    if (outcome.kind === 'forbidden') {
      assert.equal(outcome.message, 'Denied: only the assigned vendor may acknowledge.');
    }
  });

  it('403 UNASSIGNED -> unassigned (no booking data exists in this outcome)', async () => {
    const outcome = await run(403, { error: 'This account is not enrolled for any events yet.', code: 'UNASSIGNED' });
    assert.equal(outcome.kind, 'unassigned');
    assert.equal(JSON.stringify(outcome).includes('booking'), false);
  });

  it('422 -> invalidTransition with the server invariant text verbatim', async () => {
    const outcome = await run(422, {
      error: 'Safety invariant: vendor must acknowledge dietary/allergy brief before accepting.'
    });
    assert.equal(outcome.kind, 'invalidTransition');
    if (outcome.kind === 'invalidTransition') {
      assert.match(outcome.message, /Safety invariant/);
    }
  });

  it('400 -> rejected; 404 -> notFound; 503/500 -> unavailable retryable', async () => {
    assert.equal((await run(400, { error: 'Invalid booking command schema.' })).kind, 'rejected');
    const notFound = await run(404, { error: 'Booking DEMO-BK-102 not found.' });
    assert.equal(notFound.kind, 'notFound');
    const unavailable503 = await run(503, {});
    assert.equal(unavailable503.kind, 'unavailable');
    if (unavailable503.kind === 'unavailable') assert.equal(unavailable503.retryable, true);
    const unavailable500 = await run(500, {});
    if (unavailable500.kind === 'unavailable') assert.equal(unavailable500.retryable, true);
  });

  it('401 -> unauthorized, and nothing else happens', async () => {
    const outcome = await run(401, { error: 'That session is not valid.' });
    assert.deepEqual(outcome, { kind: 'unauthorized', code: 'INVALID_TOKEN' });
  });
});

// -------------------------------------------------------------------------------------------------
// 3. Invalid bearer / no fallback — refused, single request, no cookie, no demo identity
// -------------------------------------------------------------------------------------------------

describe('a refused bearer is refused: one request, no fallback, no retry', () => {
  it('an invalid bearer yields unauthorized after exactly one request (no cookie/demo fallback)', async () => {
    const { fetchImpl, calls } = fakeFetch(() => ({ ok: false, status: 401, body: {} }));
    const outcome = await submitBookingAction(SESSION, 'DEMO-BK-102', ACK, { baseUrl: BASE, fetchImpl });
    assert.equal(outcome.kind, 'unauthorized');
    assert.equal(calls.length, 1, 'no retry, no fallback request of any kind');
    const headers = calls[0]!.init.headers;
    assert.equal('cookie' in headers, false, 'no cookie is ever sent');
    assert.equal(JSON.stringify(headers).toLowerCase().includes('demo'), false, 'no demo identity header');
    assert.equal(calls[0]!.url.includes('demo'), false, 'no demo endpoint is contacted');
  });

  it('a transport failure on a WRITE is ambiguous — explicitly not a retryable read failure', async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error('network dropped');
    };
    const outcome = await submitBookingAction(SESSION, 'DEMO-BK-102', ACK, { baseUrl: BASE, fetchImpl });
    assert.equal(outcome.kind, 'ambiguous');
    assert.equal(/confirm the result|may or may not/i.test(
      outcome.kind === 'ambiguous' ? outcome.message : ''), true,
      'the client itself states the result is unconfirmed');
  });

  it('the client has no retry loop for writes (source guard)', () => {
    const src = readFileSync(new URL('./api-client.ts', import.meta.url), 'utf8');
    const submit = src.split('export async function submitBookingAction')[1]!.split('export function interpretBookingAction')[0]!;
    assert.equal(/\bfor\s*\(|\bwhile\s*\(/.test(submit), false, 'no auto-retry loop in the write path');
    assert.equal(/submitBookingAction\(.*submitBookingAction/.test(submit), false,
      'the write path never re-invokes itself');
  });
});

// -------------------------------------------------------------------------------------------------
// 4. Guidance — one candidate per (server role, server status), nothing invented
// -------------------------------------------------------------------------------------------------

describe('candidateBookingAction guides with existing server actions only', () => {
  it('vendor: unacknowledged REQUESTED -> acknowledge; acknowledged REQUESTED -> record accept', () => {
    const ack = candidateBookingAction('vendor', 'REQUESTED', null);
    assert.equal(ack?.payload.command, 'acknowledge_vendor_allergy');
    const accept = candidateBookingAction('vendor', 'REQUESTED', '2026-12-06T11:00:00.000Z');
    assert.deepEqual(accept?.payload, { command: 'transition_status', toStatus: 'VENDOR_ACCEPTED' });
  });

  it('field worker: active stages -> confirm safety brief; other statuses -> nothing', () => {
    for (const status of ['OPERATIONS_ASSIGNED', 'PICKUP_COMPLETED', 'ARRIVED_AT_VENUE']) {
      assert.equal(candidateBookingAction('field_worker', status, null)?.payload.command, 'confirm_field_safety_brief');
    }
    assert.equal(candidateBookingAction('field_worker', 'REQUESTED', null), null);
    assert.equal(candidateBookingAction('field_worker', 'SERVING_STARTED', null), null);
  });

  it('every other role/status combination offers no write affordance at all', () => {
    for (const role of ['client', 'supervisor', 'admin', 'unassigned', '']) {
      for (const status of ['REQUESTED', 'VENDOR_ACCEPTED', 'OPERATIONS_ASSIGNED', 'CLOSED', 'CANCELLED']) {
        assert.equal(candidateBookingAction(role, status, null), null, `${role}/${status} must not offer a write`);
      }
    }
    assert.equal(candidateBookingAction('vendor', 'VENDOR_ACCEPTED', 'x'), null);
    assert.equal(candidateBookingAction('vendor', 'SERVING_STARTED', 'x'), null);
  });

  it('the payload union cannot express assignment, payments, cancellation or identity fields (source guard)', () => {
    const src = readFileSync(new URL('./api-client.ts', import.meta.url), 'utf8');
    const union = src.split('export type BookingActionPayload =')[1]!
      .split("confirm_field_safety_brief' };")[0]! + "confirm_field_safety_brief' };";
    assert.equal(/assign_operations/.test(union), false);
    assert.equal(/initiate_deposit|initiate_refund|apply_event/.test(union), false);
    assert.equal(/CANCELLED/.test(union), false);
    assert.equal(/clientId|actorId|tenantId|vendorId:|fieldWorkerIds/.test(union), false);
    // The only transition the client can express is the vendor accept decision.
    assert.deepEqual(union.match(/toStatus: '[A-Z_]+'/g), ["toStatus: 'VENDOR_ACCEPTED'"]);
  });
});

// -------------------------------------------------------------------------------------------------
// 5. The flow — refresh-first copy, no optimistic claims, no auto-retry
// -------------------------------------------------------------------------------------------------

describe('writeFlowOutcome phrases every banner around the refreshed server state', () => {
  const SUCCEEDED: BookingActionOutcome = {
    kind: 'succeeded',
    booking: { id: 'DEMO-BK-102', status: 'REQUESTED', vendorAllergyAckedAtIso: 'x' }
  };

  it('success names the refreshed status and offers no retry (no confirmation/capacity claims)', () => {
    const flow = writeFlowOutcome(SUCCEEDED, 'REQUESTED', false);
    assert.equal(flow.tone, 'success');
    assert.match(flow.message, /now shows this booking as REQUESTED/);
    assert.equal(flow.offerRetry, false);
    assert.equal(/confirm|confirmed|capacity|delivery/i.test(flow.message), false,
      'the banner must not imply confirmation or capacity');
  });

  it('success with a failed refresh says the status could not be loaded — never a claimed state', () => {
    const flow = writeFlowOutcome(SUCCEEDED, null, true);
    assert.equal(flow.tone, 'warning');
    assert.match(flow.message, /recorded that action/);
    assert.match(flow.message, /could not be loaded/);
    assert.equal(flow.offerRetry, false);
  });

  it('denials show the server text verbatim and offer no retry', () => {
    const denied: BookingActionOutcome = { kind: 'forbidden', message: 'Denied: cannot read booking.' };
    const invalid: BookingActionOutcome = {
      kind: 'invalidTransition',
      message: 'Invalid state transition from CLOSED to REQUESTED.'
    };
    for (const outcome of [denied, invalid]) {
      const flow = writeFlowOutcome(outcome, 'REQUESTED', false);
      assert.equal(flow.tone, 'error');
      assert.equal(flow.message, outcome.kind === 'forbidden' ? denied.message : invalid.message);
      assert.equal(flow.offerRetry, false);
    }
  });

  it('ambiguous says the result is unknown, points at the refreshed status, and offers a manual retry', () => {
    const flow = writeFlowOutcome({ kind: 'ambiguous', message: 'x' }, 'REQUESTED', false);
    assert.equal(flow.tone, 'warning');
    assert.match(flow.message, /may or may not/);
    assert.match(flow.message, /REQUESTED/);
    assert.equal(flow.offerRetry, true);
    const noRefresh = writeFlowOutcome({ kind: 'ambiguous', message: 'x' }, null, true);
    assert.match(noRefresh.message, /could not be loaded/);
  });

  it('unauthorized requires sign-in; unavailable offers a retry only when retryable', () => {
    const flow = writeFlowOutcome({ kind: 'unauthorized', code: 'INVALID_TOKEN' }, null, false);
    assert.equal(flow.requiresSignIn, true);
    assert.equal(flow.offerRetry, false);
    const retryable = writeFlowOutcome(
      { kind: 'unavailable', retryable: true, code: 'X', message: 'Please try again.' }, null, false);
    assert.equal(retryable.offerRetry, true);
    const fatal = writeFlowOutcome(
      { kind: 'unavailable', retryable: false, code: 'X', message: 'Broken.' }, null, false);
    assert.equal(fatal.offerRetry, false);
  });

  it('no copy anywhere claims completion of delivery or operational capacity (guard over all copy)', () => {
    const src = readFileSync(new URL('./booking-action-flow.ts', import.meta.url), 'utf8');
    assert.equal(/delivery is confirm|capacity confirm|we have confirmed|successfully confirmed/i.test(src), false);
  });
});

// -------------------------------------------------------------------------------------------------
// 6. Shell wiring — the session is read fresh; no token passes through the UI layer
// -------------------------------------------------------------------------------------------------

describe('the shell submits the action with a freshly loaded session', () => {
  /** Minimal manager double; `load` is spied so the test proves the fresh-read discipline. */
  function makeManager(session: StoredSession | null) {
    let loads = 0;
    const manager = {
      async restore() { return null; },
      async save() {},
      async signOut() { return { cleared: true as const, revoked: false }; },
      async load() {
        loads += 1;
        return session;
      }
    };
    return { manager: manager as unknown as SecureSessionManager, loads: () => loads };
  }

  it('reads the stored session itself and forwards exactly the closed payload', async () => {
    const { manager, loads } = makeManager(SESSION);
    const seen: Array<{ session: StoredSession; payload: BookingActionPayload }> = [];
    const shell = createSessionShell({
      manager,
      provider: null,
      now: () => 0,
      api: {
        baseUrl: BASE,
        fetchImpl: (async (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => {
          const authorization = init.headers.authorization ?? '';
          seen.push({
            session: {
              accessToken: authorization.replace('Bearer ', ''),
              refreshToken: 'unused-here',
              expiresAtMs: 0,
              subject: 'x'
            },
            payload: JSON.parse(init.body ?? '{}')
          });
          return { ok: true, status: 200, json: async () => ACKED_200 };
        }) as unknown as FetchLike
      }
    });
    const outcome = await shell.submitBookingAction('DEMO-BK-102', ACK);
    assert.ok(outcome, 'an API is configured and a session exists, so the outcome is not null');
    assert.equal(outcome.kind, 'succeeded');
    assert.equal(loads(), 1, 'the session is read fresh inside the shell');
    assert.equal(seen[0]!.session.accessToken, 'access-token-abc123');
    assert.deepEqual(seen[0]!.payload, ACK);
  });

  it('no configured API -> null (stay where you are, invent nothing); no session -> unauthorized', async () => {
    const { manager } = makeManager(null);
    const noApi = createSessionShell({ manager, provider: null, now: () => 0, api: null });
    assert.equal(await noApi.submitBookingAction('DEMO-BK-102', ACK), null);
    const noSession = createSessionShell({ manager, provider: null, now: () => 0, api: { baseUrl: BASE } });
    const outcome = await noSession.submitBookingAction('DEMO-BK-102', ACK);
    assert.deepEqual(outcome, { kind: 'unauthorized', code: 'NO_SESSION' });
  });
});

// -------------------------------------------------------------------------------------------------
// 7. Button state + source guards — single-flight, demo separation untouched
// -------------------------------------------------------------------------------------------------

describe('single-flight button state and the demo/provider separation', () => {
  it('every write affordance is disabled while a write or a refresh is in flight', () => {
    assert.deepEqual(actionButtonState(false, false), { disabled: false, busy: false });
    assert.deepEqual(actionButtonState(true, false), { disabled: true, busy: true });
    assert.deepEqual(actionButtonState(false, true), { disabled: true, busy: false });
    assert.deepEqual(actionButtonState(true, true), { disabled: true, busy: true });
  });

  it('the demo surface still owns its local mutations; the provider surface never reaches it (source guard)', () => {
    const app = readFileSync(new URL('../App.tsx', import.meta.url), 'utf8');
    const submit = app.split('const submitAction = useCallback')[1]!.split('const assigned =')[0]!;
    assert.equal(/applyMutation|createInitialDemoBookings|DEMO_VENDORS|demoIdentity/.test(submit), false,
      'the provider write path must not touch the demo surface');
    const screen = readFileSync(new URL('./signin-screens.tsx', import.meta.url), 'utf8');
    assert.equal(/verifySignedSessionToken|cookie|AsyncStorage/.test(screen.split('export function AssignedBookings')[1] ?? ''), false,
      'the provider screen has no cookie or storage fallback');
  });

  it('outcome copy is honest on every branch (guard over the closed copy function)', () => {
    for (const outcome of [
      { kind: 'succeeded', booking: { id: 'x', status: 'REQUESTED', vendorAllergyAckedAtIso: null } },
      { kind: 'forbidden', message: 'Denied: x.' },
      { kind: 'unassigned' },
      { kind: 'invalidTransition', message: 'Invalid state transition.' },
      { kind: 'rejected', message: 'Invalid booking command schema.' },
      { kind: 'notFound', message: 'Booking x not found.' },
      { kind: 'unauthorized', code: 'INVALID_TOKEN' },
      { kind: 'ambiguous', message: 'dropped' },
      { kind: 'unavailable', retryable: true, code: 'X', message: 'Try again.' }
    ] as Array<BookingActionOutcome>) {
      const copy = bookingActionCopy(outcome);
      assert.equal(typeof copy, 'string');
      assert.ok(copy.length > 0, `${outcome.kind} must have copy`);
      assert.equal(/will be confirm|has been confirm|successfully deliver/i.test(copy), false,
        'no branch claims completion or delivery');
    }
  });
});
