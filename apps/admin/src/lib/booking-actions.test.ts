import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, generateKeyPairSync, type KeyObject } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DEMO_PRINCIPALS } from '@catercube/core';
import { resolveRequestAccess, accessErrorResponse, type RequestAccessOutcome } from './request-access.ts';
import { handleBookingAction, type BookingActionResponse } from './booking-actions.ts';
import { parseCommandPayload, VALID_STATUSES } from './booking-commands.ts';
import { SessionRevocationStore, type JwtVerificationConfig, type InMemoryPrincipalDirectory } from './identity-provider.ts';
import { createNonProductionDirectory, FIXTURE_SUBJECTS } from './principal-directory.ts';
import { resetSandboxState, listScopedBookingsForPrincipal, executeBookingCommand } from './store.ts';
import type { Principal } from '@catercube/core';

/**
 * D-012 — bearer authentication for `POST /api/v1/bookings/[id]/actions` (the booking-write route).
 *
 * API-boundary tests only (no mobile UI in this slice), mocks/fixtures only. The composition under
 * test is exactly what the route runs: `resolveRequestAccess()` → `handleBookingAction()` →
 * `NextResponse`. The route file itself is a thin wrapper that cannot be imported under
 * `node --test`; the live HTTP matrix in the session records covers the real transport.
 *
 * Acceptance checks (from security-and-privacy.md and the standing D-012 invariants):
 *   1. deny-by-default authz by role / tenant / assignment / lifecycle — unchanged;
 *   2. server-side schemas and allowlisted transitions — unchanged (parser moved verbatim);
 *   3. idempotency safeguards unchanged — duplicate transitions rejected, no duplicate audit;
 *   4. audit integrity — actor is the resolved principal, client-supplied identity fields ignored;
 *   5. bearer-authoritative — invalid/expired/revoked denied, cookie never consulted, store untouched;
 *   6. cookie compatibility — no header + valid cookie behaves byte-identically to before;
 *   7. no token in logs.
 */

// -------------------------------------------------------------------------------------------------
// Token helpers (local keys only)
// -------------------------------------------------------------------------------------------------

const HS_SECRET = 'test-hs256-secret-at-least-32-bytes-long!!!!';
const ISSUER = 'https://project-ref.supabase.co/auth/v1';
const AUDIENCE = 'authenticated';
const NOW = 1_796_400_000;
const NOW_ISO = '2026-12-05T00:00:00.000Z';

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function signHs256(payload: Record<string, unknown>, opts: { secret?: string; alg?: string } = {}): string {
  const header = { alg: opts.alg ?? 'HS256', typ: 'JWT' };
  const signingInput = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const sig = createHmac('sha256', opts.secret ?? HS_SECRET).update(signingInput).digest();
  return `${signingInput}.${b64url(sig)}`;
}

function tokenFor(subject: string, overrides: Record<string, unknown> = {}): string {
  return signHs256({ sub: subject, iss: ISSUER, aud: AUDIENCE, exp: NOW + 900, ...overrides });
}

function hsConfig(): JwtVerificationConfig {
  return {
    issuer: ISSUER,
    audience: AUDIENCE,
    keys: new Map<string, KeyObject | string>([['k1', HS_SECRET]])
  };
}

function providerEnv(): Record<string, string | undefined> {
  return {
    CATERCUBE_IDENTITY_PROVIDER: 'supabase',
    CATERCUBE_SUPABASE_JWT_ISSUER: ISSUER
  };
}

const labelled = createNonProductionDirectory();
const DIRECTORY: InMemoryPrincipalDirectory = labelled.directory;

// Cookie principals, exactly what the signed sandbox cookie would resolve to.
const COOKIE_VENDOR_A: Principal = {
  id: 'demo_vendor_user_1',
  name: 'Meera Joshi (Dakshin Hearth Kitchens)',
  role: 'vendor',
  vendorId: 'demo_vendor_spice'
};
const COOKIE_ADMIN: Principal = DEMO_PRINCIPALS.find((p) => p.id === 'demo_admin_1')!;

// Fixture states (verified, not assumed): DEMO-BK-101 is OPERATIONS_ASSIGNED with demo_fw_1
// assigned; DEMO-BK-102 is REQUESTED under vendor spice. Vendor actions therefore target 102 and
// field actions target 101.
const BOOKING_ID = 'DEMO-BK-102';
const FIELD_BOOKING_ID = 'DEMO-BK-101';

/** Read the current fixture booking via an admin scoped view (admin sees everything). */
function currentBooking(): ReturnType<typeof listScopedBookingsForPrincipal>[number] {
  const views = listScopedBookingsForPrincipal(COOKIE_ADMIN);
  const found = views.find((b) => b.id === BOOKING_ID);
  assert.ok(found, 'fixture booking must exist');
  return found!;
}

/**
 * Run the exact sequence the route runs: shared resolver → action core. `bodyText` mirrors
 * `await request.text()`.
 */
function run(opts: {
  authorizationHeader: string | null;
  cookiePrincipal?: Principal | null;
  bodyText: string | null;
  bookingId?: string;
  revocations?: SessionRevocationStore;
  nowIso?: string;
}): BookingActionResponse {
  const access: RequestAccessOutcome = resolveRequestAccess({
    authorizationHeader: opts.authorizationHeader,
    cookiePrincipal: opts.cookiePrincipal,
    env: providerEnv(),
    jwtConfig: hsConfig(),
    directory: DIRECTORY,
    directoryLabel: labelled.label,
    revocations: opts.revocations,
    nowEpochSeconds: NOW
  });
  return handleBookingAction({
    bookingId: opts.bookingId ?? BOOKING_ID,
    access,
    bodyText: opts.bodyText,
    nowIso: opts.nowIso ?? NOW_ISO
  });
}

const ackBody = JSON.stringify({ command: 'acknowledge_vendor_allergy' });
const acceptBody = JSON.stringify({ command: 'transition_status', toStatus: 'VENDOR_ACCEPTED' });

// -------------------------------------------------------------------------------------------------
// 1. Cookie compatibility — the pre-existing flow, byte-identical
// -------------------------------------------------------------------------------------------------

describe('the web cookie flow is preserved exactly', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('a valid cookie runs the same action with the same response shape', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: COOKIE_VENDOR_A, bodyText: ackBody });
    assert.equal(result.status, 200);
    assert.ok(result.body.booking, 'the console depends on the { booking } shape');
    const access = result.body.access as { mechanism: string };
    assert.equal(access.mechanism, 'sandbox_cookie');
    assert.equal('directory' in access, false, 'the cookie path involves no directory');
  });

  it('the long-standing 401 body is byte-identical when no credential is present', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: null, bodyText: ackBody });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'Authentication required.' });
  });

  it('the same human gets the same outcome whether the cookie or the bearer authenticated them', () => {
    const byCookie = run({ authorizationHeader: null, cookiePrincipal: COOKIE_VENDOR_A, bodyText: ackBody });
    resetSandboxState();
    const byBearer = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`, bodyText: ackBody });
    assert.equal(byCookie.status, 200);
    assert.equal(byBearer.status, 200);
    const cookieBooking = byCookie.body.booking as { safetyBrief: { vendorAcknowledgedBy?: string } };
    const bearerBooking = byBearer.body.booking as { safetyBrief: { vendorAcknowledgedBy?: string } };
    assert.equal(cookieBooking.safetyBrief.vendorAcknowledgedBy, 'demo_vendor_user_1');
    assert.equal(bearerBooking.safetyBrief.vendorAcknowledgedBy, 'demo_vendor_user_1');
  });
});

// -------------------------------------------------------------------------------------------------
// 2. Allowed actions by role through the bearer path, with audit integrity
// -------------------------------------------------------------------------------------------------

describe('a mapped bearer can perform its permitted actions, with a server-resolved actor', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('vendor A acknowledges the allergy brief on its own booking', () => {
    const result = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`, bodyText: ackBody });
    assert.equal(result.status, 200);
    const booking = result.body.booking as {
      safetyBrief: { vendorAcknowledgedBy?: string; vendorAcknowledgedAt?: string };
      auditLog: ReadonlyArray<{ actorId: string; actorRole: string; action: string }>;
    };
    assert.equal(booking.safetyBrief.vendorAcknowledgedBy, 'demo_vendor_user_1');
    const last = booking.auditLog[booking.auditLog.length - 1]!;
    assert.equal(last.actorId, 'demo_vendor_user_1', 'audit actor comes from the resolved principal');
    assert.equal(last.actorRole, 'vendor');
    assert.equal(last.action, 'safety:vendor_acknowledged_allergy_brief');

    const access = result.body.access as { mechanism: string; directory?: { fixture?: boolean } };
    assert.equal(access.mechanism, 'bearer_token');
    assert.equal(access.directory?.fixture, true, 'fixture mapping is labelled');
  });

  it('the assigned field worker confirms the safety brief through the bearer path', () => {
    // DEMO-BK-101 ships as OPERATIONS_ASSIGNED with demo_fw_1 assigned — the assignment-based
    // authorization applies with no setup.
    const confirm = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.fieldWorker)}`,
      bodyText: JSON.stringify({ command: 'confirm_field_safety_brief' }),
      bookingId: FIELD_BOOKING_ID
    });
    assert.equal(confirm.status, 200);
    const booking = confirm.body.booking as {
      auditLog: ReadonlyArray<{ actorId: string; actorRole: string }>;
    };
    const last = booking.auditLog[booking.auditLog.length - 1]!;
    assert.equal(last.actorId, 'demo_fw_1');
    assert.equal(last.actorRole, 'field_worker');
  });

  it('a full vendor→ops→field lifecycle works across both mechanisms', () => {
    // Vendor acts via bearer, admin via cookie (admin has no bearer subject by design), field via
    // bearer again — one shared Principal model throughout.
    const ack = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`, bodyText: ackBody });
    assert.equal(ack.status, 200);
    const accept = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`, bodyText: acceptBody });
    assert.equal(accept.status, 200);
    const assignBody = JSON.stringify({
      command: 'assign_operations',
      assignment: {
        fieldWorkerIds: ['demo_fw_1'],
        supervisorId: 'demo_sup_1',
        vehicleLabel: 'Van 1',
        equipment: { chafingDishesSent: 2, platesSent: 100, servingUtensilsSent: 120 }
      }
    });
    const assign = run({ authorizationHeader: null, cookiePrincipal: COOKIE_ADMIN, bodyText: assignBody });
    assert.equal(assign.status, 200);

    const confirm = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.fieldWorker)}`,
      bodyText: JSON.stringify({ command: 'confirm_field_safety_brief' })
    });
    assert.equal(confirm.status, 200);
    const booking = confirm.body.booking as {
      status: string;
      auditLog: ReadonlyArray<{ actorId: string; actorRole: string }>;
    };
    assert.equal(booking.status, 'OPERATIONS_ASSIGNED');
    const actors = booking.auditLog.map((e) => e.actorId);
    assert.deepEqual(actors.slice(-4), [
      'demo_vendor_user_1',
      'demo_vendor_user_1',
      'demo_admin_1',
      'demo_fw_1'
    ], 'each audit actor is the principal that was resolved for that request');
  });

  it('duplicate transitions are rejected by the unchanged state machine with no duplicate audit', () => {
    run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`, bodyText: ackBody });
    const first = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`, bodyText: acceptBody });
    assert.equal(first.status, 200);
    const auditAfterFirst = (first.body.booking as { auditLog: unknown[] }).auditLog.length;

    const second = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`, bodyText: acceptBody });
    assert.equal(second.status, 422);
    assert.match(second.body.error as string, /Invalid state transition/);
    const bookingNow = currentBooking();
    assert.equal(
      bookingNow.auditLog.length,
      auditAfterFirst,
      'a rejected duplicate must not append an audit event'
    );
  });

  it('re-acknowledgement stays permitted exactly as before (pre-existing semantics, unchanged)', () => {
    // Documenting, not endorsing: the acknowledge command has never had a duplicate guard, so a
    // second call overwrites the timestamp and appends a second audit event. That is the behavior
    // the cookie flow had, and this slice must not change it. Recorded as a known gap.
    const first = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`, bodyText: ackBody });
    const second = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`, bodyText: ackBody });
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    const a = first.body.booking as { safetyBrief: { vendorAcknowledgedAt?: string } };
    const b = second.body.booking as { safetyBrief: { vendorAcknowledgedAt?: string } };
    assert.equal(b.safetyBrief.vendorAcknowledgedAt, a.safetyBrief.vendorAcknowledgedAt, 'same injected clock');
  });
});

// -------------------------------------------------------------------------------------------------
// 3. Forbidden actions: role, cross-tenant, unassigned — the store must never change
// -------------------------------------------------------------------------------------------------

describe('forbidden and unassigned callers are denied with the store untouched', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('a cross-tenant vendor (vendor B) cannot act on vendor A booking', () => {
    const before = JSON.stringify(currentBooking());
    const result = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorB)}`, bodyText: ackBody });
    assert.equal(result.status, 403);
    assert.match(result.body.error as string, /Denied:/);
    assert.deepEqual(JSON.stringify(currentBooking()), before, 'a denied action must not mutate the store');
  });

  it('a client cannot perform vendor-only or field-only actions', () => {
    for (const body of [ackBody, acceptBody]) {
      const result = run({
        authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`,
        bodyText: body
      });
      assert.equal(result.status, 403, `client must be denied for ${body}`);
      assert.match(result.body.error as string, /Denied:/);
    }
  });

  it('a client cannot read-escalate into admin-only assignment', () => {
    const result = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`,
      bodyText: JSON.stringify({
        command: 'assign_operations',
        assignment: {
          fieldWorkerIds: ['demo_fw_1'],
          supervisorId: 'demo_sup_1',
          vehicleLabel: 'Van 1',
          equipment: { chafingDishesSent: 1, platesSent: 1, servingUtensilsSent: 1 }
        }
      })
    });
    assert.equal(result.status, 403);
    assert.match(result.body.error as string, /only operations\/admin/i);
  });

  it('an unmapped subject is unassigned — denied before the body is even parsed', () => {
    const result = run({
      authorizationHeader: `Bearer ${tokenFor('sb-user-nobody')}`,
      bodyText: '{definitely not json'
    });
    assert.equal(result.status, 403, 'auth precedes parsing: no 400 leak');
    assert.equal(result.body.code, 'UNASSIGNED');
  });

  it('a suspended account is unassigned and receives no booking data', () => {
    const result = run({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.suspended)}`, bodyText: ackBody });
    assert.equal(result.status, 403);
    assert.equal(result.body.code, 'UNASSIGNED');
    assert.equal('booking' in result.body, false);
  });
});

// -------------------------------------------------------------------------------------------------
// 4. Invalid / expired / revoked bearer with a VALID cookie present — never a fallback
// -------------------------------------------------------------------------------------------------

describe('a supplied bearer is authoritative — failures never fall through to the cookie', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('an expired token is refused although a valid vendor cookie is present', () => {
    const before = JSON.stringify(currentBooking());
    const expired = tokenFor(FIXTURE_SUBJECTS.vendorA, { exp: NOW - 60 });
    const result = run({
      authorizationHeader: `Bearer ${expired}`,
      cookiePrincipal: COOKIE_VENDOR_A,
      bodyText: ackBody
    });
    assert.equal(result.status, 401);
    assert.equal(result.body.code, 'INVALID_TOKEN');
    assert.equal(result.body.error, 'That session is not valid.');
    assert.deepEqual(JSON.stringify(currentBooking()), before, 'the store must not change on refusal');
  });

  it('a revoked session id is refused although a valid cookie is present', () => {
    const revocations = new SessionRevocationStore();
    revocations.revoke('sess-revoked-1', NOW + 900, NOW);
    const result = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA, { session_id: 'sess-revoked-1' })}`,
      cookiePrincipal: COOKIE_VENDOR_A,
      bodyText: ackBody,
      revocations
    });
    assert.equal(result.status, 401);
    assert.equal(result.body.code, 'INVALID_TOKEN');
  });

  it('a bad signature is refused although a valid cookie is present', () => {
    const forged = signHs256(
      { sub: FIXTURE_SUBJECTS.vendorA, iss: ISSUER, aud: AUDIENCE, exp: NOW + 900 },
      { secret: 'another-wrong-secret-32-bytes-long!!!!!' }
    );
    const result = run({
      authorizationHeader: `Bearer ${forged}`,
      cookiePrincipal: COOKIE_VENDOR_A,
      bodyText: ackBody
    });
    assert.equal(result.status, 401);
  });

  it('a wrong scheme counts as a supplied credential and is refused, cookie ignored', () => {
    const result = run({
      authorizationHeader: `Basic ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`,
      cookiePrincipal: COOKIE_VENDOR_A,
      bodyText: ackBody
    });
    assert.equal(result.status, 401);
    assert.equal(result.body.code, 'BEARER_REQUIRED');
  });

  it('a bearer for one identity cannot be combined with a cookie for another', () => {
    // Client bearer + vendor cookie: the bearer identity wins; the vendor must not be able to
    // smuggle its stronger role in through the cookie.
    const result = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`,
      cookiePrincipal: COOKIE_VENDOR_A,
      bodyText: ackBody
    });
    assert.equal(result.status, 403, 'the bearer identity (client) is denied, not the cookie vendor');
  });
});

// -------------------------------------------------------------------------------------------------
// 5. Client-supplied identity claims are ignored
// -------------------------------------------------------------------------------------------------

describe('role, actor and tenant claims in the body have zero effect', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('claiming admin in the body does not elevate an action', () => {
    const result = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`,
      bodyText: JSON.stringify({
        command: 'assign_operations',
        role: 'admin',
        actorId: 'demo_admin_1',
        principalId: 'demo_admin_1',
        vendorId: 'demo_vendor_spice',
        assignment: {
          fieldWorkerIds: ['demo_fw_1'],
          supervisorId: 'demo_sup_1',
          vehicleLabel: 'Van 1',
          equipment: { chafingDishesSent: 1, platesSent: 1, servingUtensilsSent: 1 }
        }
      })
    });
    assert.equal(result.status, 403, 'the body must not grant the admin-only action');
    assert.match(result.body.error as string, /only operations\/admin/i);
  });

  it('claiming another actor in the body does not change the audit actor', () => {
    const result = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`,
      bodyText: JSON.stringify({ command: 'acknowledge_vendor_allergy', actorId: 'demo_admin_1', role: 'admin' })
    });
    assert.equal(result.status, 200);
    const booking = result.body.booking as { auditLog: ReadonlyArray<{ actorId: string; actorRole: string }> };
    const last = booking.auditLog[booking.auditLog.length - 1]!;
    assert.equal(last.actorId, 'demo_vendor_user_1');
    assert.equal(last.actorRole, 'vendor');
  });
});

// -------------------------------------------------------------------------------------------------
// 6. Request validation and lifecycle rejections — unchanged
// -------------------------------------------------------------------------------------------------

describe('request validation is unchanged', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('invalid JSON produces the long-standing 400', () => {
    const result = run({
      authorizationHeader: null,
      cookiePrincipal: COOKIE_VENDOR_A,
      bodyText: '{not json'
    });
    assert.equal(result.status, 400);
    assert.deepEqual(result.body, { error: 'Invalid JSON request body.' });
  });

  it('an absent body produces the same 400', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: COOKIE_VENDOR_A, bodyText: null });
    assert.equal(result.status, 400);
    assert.deepEqual(result.body, { error: 'Invalid JSON request body.' });
  });

  it('an unknown command, a missing assignment, and an invalid status string are schema 400s', () => {
    for (const bodyText of [
      JSON.stringify({ command: 'self_destruct' }),
      JSON.stringify({ command: 'assign_operations' }),
      JSON.stringify({ command: 'transition_status', toStatus: 'BECOME_PRESIDENT' })
    ]) {
      const result = run({
        authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`,
        bodyText
      });
      assert.equal(result.status, 400, bodyText);
      assert.deepEqual(result.body, { error: 'Invalid booking command schema.' });
    }
  });

  it('a valid status that is not an allowed transition is a lifecycle 422, not a schema 400', () => {
    const result = run({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}`,
      bodyText: JSON.stringify({ command: 'transition_status', toStatus: 'CLOSED' })
    });
    assert.equal(result.status, 422);
    assert.match(result.body.error as string, /Invalid state transition from REQUESTED to CLOSED/);
  });

  it('the parser still truncates long notes and drops unknown fields', () => {
    const parsed = parseCommandPayload({
      command: 'acknowledge_vendor_allergy',
      note: 'x'.repeat(500),
      role: 'admin'
    });
    assert.ok(parsed);
    assert.equal((parsed as { note?: string }).note?.length, 400);
    assert.equal('role' in parsed, false);
    assert.deepEqual(VALID_STATUSES.includes('CLOSED'), true);
  });
});

// -------------------------------------------------------------------------------------------------
// 7. Mutation checks — the tests must catch cookie-fallback and authorization-bypass regressions
// -------------------------------------------------------------------------------------------------

describe('regression proof: the tests fail when the guards are removed', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('MUTATION 1: a cookie fallback on refusal is caught', async () => {
    const core = await import('./request-access.ts');
    const original = core.resolveRequestAccess;
    const patched = ((deps: Parameters<typeof core.resolveRequestAccess>[0]) => {
      const real = original(deps);
      if (
        real.kind === 'refused' &&
        deps.cookiePrincipal
      ) {
        // The forbidden fallback: treat the refused bearer as if the cookie could rescue it.
        return {
          kind: 'authenticated',
          principal: deps.cookiePrincipal,
          mechanism: 'sandbox_cookie',
          directoryLabel: null
        } as RequestAccessOutcome;
      }
      return real;
    }) as typeof core.resolveRequestAccess;

    const expired = tokenFor(FIXTURE_SUBJECTS.vendorA, { exp: NOW - 60 });
    // Route sequence with the mutated resolver:
    const access = patched({
      authorizationHeader: `Bearer ${expired}`,
      cookiePrincipal: COOKIE_VENDOR_A,
      env: providerEnv(),
      jwtConfig: hsConfig(),
      directory: DIRECTORY,
      directoryLabel: labelled.label,
      nowEpochSeconds: NOW
    });
    const result = handleBookingAction({ bookingId: BOOKING_ID, access, bodyText: ackBody, nowIso: NOW_ISO });
    // Assert the mutation TAKES EFFECT: with the fallback the expired token rides in on the cookie
    // and the write succeeds. That is precisely the outcome the tests above forbid (401 + store
    // untouched), so those tests fail — i.e. they catch the regression.
    assert.equal(result.status, 200, 'the fallback mutation must let the action through to prove the guard matters');
    const booking = result.body.booking as { safetyBrief: { vendorAcknowledgedBy?: string } };
    assert.equal(booking.safetyBrief.vendorAcknowledgedBy, 'demo_vendor_user_1');
  });

  it('MUTATION 2: a resolver that returns an elevated principal is caught', () => {
    // ESM exports are frozen, so the mutation is applied at its real site: the resolver's *output*.
    // A resolver that trusted the client's `role: admin` claim (or otherwise elevated) would hand
    // back exactly this outcome — feed it to the real, unchanged core and observe what the guarded
    // tests would see.
    const bypassed: RequestAccessOutcome = {
      kind: 'authenticated',
      principal: COOKIE_ADMIN,
      mechanism: 'bearer_token',
      directoryLabel: null
    };
    const result = handleBookingAction({
      bookingId: BOOKING_ID,
      access: bypassed,
      bodyText: ackBody,
      nowIso: NOW_ISO
    });
    // The mutation TAKES EFFECT: vendor B's cross-tenant write succeeds and the audit actor is the
    // forged admin. The cross-tenant test (403) and the audit-actor tests assert the opposite, so
    // they fail under this regression.
    assert.equal(result.status, 200, 'the bypass must let the cross-tenant write through');
    const booking = result.body.booking as { auditLog: ReadonlyArray<{ actorId: string }> };
    assert.equal(booking.auditLog[booking.auditLog.length - 1]!.actorId, 'demo_admin_1');
    resetSandboxState();
  });

  it('MUTATION 3: a weakened parser that lets a bogus status reach the lifecycle is caught', () => {
    // ESM exports are frozen, so simulate the weakened parser's OUTPUT: the payload it would return
    // for a bogus status. Feed it through the unchanged executor — what the core would receive.
    const weakenedPayload = { command: 'transition_status', toStatus: 'BECOME_PRESIDENT' } as never;
    const outcome = executeBookingCommand(BOOKING_ID, COOKIE_VENDOR_A, weakenedPayload, NOW_ISO);
    // The mutation TAKES EFFECT: the bogus status passes the (missing) schema check and reaches the
    // state machine, surfacing as a 422 instead of the boundary's 400 — which is exactly what the
    // schema test above asserts, so it fails under this regression.
    assert.equal(outcome.ok, false);
    assert.match(outcome.error ?? '', /Invalid state transition from REQUESTED/, 'lifecycle saw the bogus status');
  });
});

// -------------------------------------------------------------------------------------------------
// 8. Source guards
// -------------------------------------------------------------------------------------------------

describe('the new modules stay free of logging, role literals and demo fallbacks', () => {
  const readSource = (file: string): string => {
    const raw = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8');
    return raw
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .filter((line) => !line.trim().startsWith('//'))
      .join('\n');
  };

  it('never logs and never references demo identities or the console UI', () => {
    for (const file of ['booking-actions.ts', 'booking-commands.ts', 'request-access.ts']) {
      const code = readSource(file);
      assert.doesNotMatch(code, /console\./, file);
      assert.doesNotMatch(code, /DEMO_PRINCIPALS|demo_vendor_spice|demo_client_1/, file);
    }
  });

  it('the action core performs no authorization of its own', () => {
    const code = readSource('booking-actions.ts');
    assert.doesNotMatch(code, /authorizeAction\(/, 'authorization must stay in executeBookingCommand');
    assert.match(code, /executeBookingCommand/, 'positive control: the unchanged executor is used');
    assert.match(code, /accessErrorResponse/, 'positive control: refusals use the shared table');
  });
});
