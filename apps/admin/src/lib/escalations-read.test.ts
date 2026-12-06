import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, type KeyObject } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DEMO_PRINCIPALS } from '@catercube/core';
import { resolveRequestAccess, type RequestAccessOutcome } from './request-access.ts';
import { handleEscalationsRead, type EscalationsReadResponse } from './escalations-read.ts';
import { SessionRevocationStore, type JwtVerificationConfig, type InMemoryPrincipalDirectory } from './identity-provider.ts';
import { createNonProductionDirectory, FIXTURE_DIRECTORY_RECORDS, FIXTURE_SUBJECTS } from './principal-directory.ts';
import { resetSandboxState, listScopedBookingsForPrincipal } from './store.ts';
import type { Principal } from '@catercube/core';

/**
 * D-012 — Session 20: investigation and fail-closed outcome for `GET /api/v1/escalations`.
 *
 * Classification (from the route's actual methods and effects): **admin-only, cross-tenant
 * operational aggregation** — GET-only, no body, no mutation, no audit records; the payload exposes
 * the existence and timing of every party's bookings. The store gate is defence in depth
 * (`role !== 'admin'` → 403) and stays untouched.
 *
 * Decision: the route is admin-only and no legitimate server-side bearer admin mapping exists
 * (the fixture directory deliberately maps no admin subject; supervisor/field-worker staff mappings
 * exist but are not admin, and elevating them would widen authorization). **Fail-closed:** this
 * slice adds bearer *recognition* (shared resolver, refusals authoritative, cookie never read on a
 * failed bearer) while granting no bearer access — authenticated bearer callers are denied by the
 * untouched store gate. No fixture admin, no trusted token role claims, no widened authorization.
 *
 * Acceptance checks (written before implementation; each pinned below):
 *   1. cookie compatibility — admin cookie 200 with the exact payload key set; no credential →
 *      byte-identical 401; non-admin cookie → 403 with the exact store text;
 *   2. bearer-authoritative — invalid/expired/revoked bearer + valid admin cookie → 401, cookie
 *      never read, booking state byte-unchanged;
 *   3. no widening — every mapped bearer subject, unmapped and suspended subjects, and a forged
 *      `role: admin` claim all get 403 with the exact store text; the directory maps no admin
 *      subject (property);
 *   4. mutation proofs — cookie fallback and trusted-claims resolutions would leak the queue
 *      (both caught by the tests above);
 *   5. read-only by construction — source guards.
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

function tokenFor(subject: string, overrides: Record<string, unknown> = {}, secret = HS_SECRET): string {
  return signHs256({ sub: subject, iss: ISSUER, aud: AUDIENCE, exp: NOW + 900, ...overrides }, { secret });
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
const COOKIE_ADMIN: Principal = DEMO_PRINCIPALS.find((p) => p.id === 'demo_admin_1')!;
const COOKIE_VENDOR_A: Principal = {
  id: 'demo_vendor_user_1',
  name: 'Meera Joshi (Dakshin Hearth Kitchens)',
  role: 'vendor',
  vendorId: 'demo_vendor_spice'
};

/** Booking-state fingerprint: the queue is derived from it, so denials must leave it untouched. */
function bookingsSnapshot(): string {
  return JSON.stringify(listScopedBookingsForPrincipal(COOKIE_ADMIN));
}

/**
 * Run the exact sequence the route runs: shared resolver → read core. `cookiePrincipal` mirrors
 * what `verifySignedSessionToken()` would return for the sandbox cookie (`null` = none).
 */
function run(opts: {
  authorizationHeader: string | null;
  cookiePrincipal?: Principal | null;
  revocations?: SessionRevocationStore;
}): EscalationsReadResponse {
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
  return handleEscalationsRead({ access, nowIso: NOW_ISO, checkedAtIso: NOW_ISO });
}

function bearer(subject: string, overrides: Record<string, unknown> = {}, secret = HS_SECRET): string {
  return `Bearer ${tokenFor(subject, overrides, secret)}`;
}

// -------------------------------------------------------------------------------------------------
// 1. Cookie compatibility — the pre-existing flow, byte-identical
// -------------------------------------------------------------------------------------------------

describe('the web cookie flow is preserved exactly', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('an admin cookie gets the unchanged 200 payload shape (no extra fields)', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: COOKIE_ADMIN });
    assert.equal(result.status, 200);
    assert.deepEqual(
      Object.keys(result.body).sort(),
      ['checkedAt', 'escalations', 'isApprovedPolicy', 'policy']
    );
    assert.equal(result.body.isApprovedPolicy, false, 'the honest no-promise label is preserved');
    assert.deepEqual(result.body.checkedAt, NOW_ISO);
    const escalations = result.body.escalations as Array<Record<string, unknown>>;
    assert.ok(Array.isArray(escalations));
    for (const escalation of escalations) {
      assert.notEqual(escalation.slaState, 'NOT_APPLICABLE');
      assert.ok(String(escalation.bookingId).length > 0);
      assert.ok(String(escalation.nextAction).length > 0);
    }
  });

  it('the seeded REQUESTED booking appears once its window has passed (queue still works)', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: COOKIE_ADMIN });
    const escalations = result.body.escalations as Array<Record<string, unknown>>;
    const seeded = escalations.find((e) => e.bookingId === 'DEMO-BK-102');
    assert.ok(seeded, 'DEMO-BK-102 is REQUESTED unanswered since 2026-12-04T09:30Z — overdue at NOW_ISO');
    assert.equal(seeded!.slaState, 'BREACHED');
  });

  it('the long-standing 401 body is byte-identical when no credential is present', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: null });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'Authentication required.' });
  });

  it('a non-admin cookie is denied by the unchanged store gate with its exact text', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: COOKIE_VENDOR_A });
    assert.equal(result.status, 403);
    assert.deepEqual(result.body, {
      error: 'Denied: only internal operations admin may view the escalation queue.'
    });
  });
});

// -------------------------------------------------------------------------------------------------
// 2. Bearer-authoritative, fail-closed — a failed bearer never falls back to a valid admin cookie
// -------------------------------------------------------------------------------------------------

describe('a failed bearer is refused even when a valid admin cookie is present', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('an expired bearer + valid admin cookie: 401, cookie never read, booking state untouched', () => {
    const before = bookingsSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client, { exp: NOW - 60 }),
      cookiePrincipal: COOKIE_ADMIN
    });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'That session is not valid.', code: 'INVALID_TOKEN' });
    assert.equal('escalations' in result.body, false, 'no queue data on denial');
    assert.equal(bookingsSnapshot(), before, 'the denial must not touch booking state');
  });

  it('a revoked-session bearer + valid admin cookie: 401, state untouched', () => {
    const revocations = new SessionRevocationStore();
    revocations.revoke('sess-revoked-escalations', NOW + 900, NOW);
    const before = bookingsSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client, { session_id: 'sess-revoked-escalations' }),
      cookiePrincipal: COOKIE_ADMIN,
      revocations
    });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body.code, 'INVALID_TOKEN');
    assert.equal('escalations' in result.body, false);
    assert.equal(bookingsSnapshot(), before);
  });

  it('a bad-signature bearer + valid admin cookie: 401, state untouched', () => {
    const before = bookingsSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client, {}, 'wrong-secret-entirely-32-bytes!!'),
      cookiePrincipal: COOKIE_ADMIN
    });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'That session is not valid.', code: 'INVALID_TOKEN' });
    assert.equal(bookingsSnapshot(), before);
  });

  it('a wrong-scheme credential + valid admin cookie: 401 BEARER_REQUIRED, no data', () => {
    const result = run({ authorizationHeader: 'Basic dXNlcjpwYXNz', cookiePrincipal: COOKIE_ADMIN });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'A bearer token is required.', code: 'BEARER_REQUIRED' });
    assert.equal('escalations' in result.body, false);
  });

  it('no credential at all: the route\u0027s long-standing 401 body, no data', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: null });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'Authentication required.' });
    assert.equal('escalations' in result.body, false);
  });
});

// -------------------------------------------------------------------------------------------------
// 3. No widening — every bearer caller is denied by the untouched store gate
// -------------------------------------------------------------------------------------------------

describe('no bearer caller can read the cross-tenant queue (fail-closed, no widening)', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('every directory-mapped role is 403-denied with the exact store text', () => {
    for (const subject of [
      FIXTURE_SUBJECTS.client,
      FIXTURE_SUBJECTS.secondClient,
      FIXTURE_SUBJECTS.vendorA,
      FIXTURE_SUBJECTS.vendorB,
      FIXTURE_SUBJECTS.supervisor,
      FIXTURE_SUBJECTS.fieldWorker
    ]) {
      const result = run({ authorizationHeader: bearer(subject) });
      assert.equal(result.status, 403, `subject ${subject} must not read the queue`);
      assert.deepEqual(result.body, {
        error: 'Denied: only internal operations admin may view the escalation queue.'
      });
      assert.equal('escalations' in result.body, false);
    }
  });

  it('unmapped and suspended subjects are 403 UNASSIGNED before any queue build', () => {
    for (const subject of [FIXTURE_SUBJECTS.suspended, 'subject-not-in-any-directory']) {
      const result = run({ authorizationHeader: bearer(subject), cookiePrincipal: COOKIE_ADMIN });
      assert.equal(result.status, 403);
      assert.deepEqual(result.body, {
        error: 'This account is not enrolled for any events yet.',
        code: 'UNASSIGNED'
      });
      assert.equal('escalations' in result.body, false);
    }
  });

  it('a forged role:admin token claim changes nothing — claims never decide', () => {
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client, { role: 'admin', user_metadata: { role: 'admin' } })
    });
    assert.equal(result.status, 403);
    assert.deepEqual(result.body, {
      error: 'Denied: only internal operations admin may view the escalation queue.'
    });
  });

  it('property: the directory maps no admin subject, so no token can resolve to admin', () => {
    const adminRecords = FIXTURE_DIRECTORY_RECORDS.filter((r) => r.role === 'admin');
    assert.equal(adminRecords.length, 0, 'adding an admin mapping would widen authorization — do not');
  });
});

// -------------------------------------------------------------------------------------------------
// 4. Mutation proofs — the denial tests catch fallback and trusted-claims resolution
// -------------------------------------------------------------------------------------------------

describe('mutation checks: the denial tests would catch real defects', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('MUTATION cookie-fallback: a resolver that degrades refusal to the admin cookie leaks the queue', () => {
    // The exact defect the bearer-authoritative rule forbids: on refusal, fall through to the
    // (admin) cookie. The cross-tenant queue flows on an expired token — precisely what the 401
    // tests pin.
    const fallback = {
      kind: 'authenticated',
      principal: COOKIE_ADMIN,
      mechanism: 'sandbox_cookie',
      directoryLabel: null
    } as RequestAccessOutcome;
    const leaked = handleEscalationsRead({ access: fallback, nowIso: NOW_ISO, checkedAtIso: NOW_ISO });
    assert.equal(leaked.status, 200);
    assert.ok((leaked.body.escalations as unknown[]).length >= 1, 'the fallback defect IS exploitable');
  });

  it('MUTATION trusted-claims: a resolver that maps token identity to admin enables the cross-tenant read', () => {
    // The exact defect "never trust token role claims" forbids: a client token resolved to the
    // admin principal. The queue flows — proving the section-3 denials are load-bearing.
    const forged = {
      kind: 'authenticated',
      principal: COOKIE_ADMIN,
      mechanism: 'bearer_token',
      directoryLabel: labelled.label
    } as RequestAccessOutcome;
    const leaked = handleEscalationsRead({ access: forged, nowIso: NOW_ISO, checkedAtIso: NOW_ISO });
    assert.equal(leaked.status, 200);
    assert.ok((leaked.body.escalations as unknown[]).length >= 1, 'the elevation defect IS exploitable');
  });
});

// -------------------------------------------------------------------------------------------------
// 5. Source guards — read-only recognition slice, hygiene
// -------------------------------------------------------------------------------------------------

describe('source guards for the fail-closed escalations slice', () => {
  const rawCore = readFileSync(new URL('./escalations-read.ts', import.meta.url), 'utf8');
  const core = rawCore.replace(/\/\*[\s\S]*?\*\//g, '');
  const routeSrc = readFileSync(new URL('../app/api/v1/escalations/route.ts', import.meta.url), 'utf8');
  const routeCode = routeSrc.replace(/\/\*[\s\S]*?\*\//g, '');

  it('the core reaches no mutation function (read-only by construction)', () => {
    assert.equal(/executeBookingCommand|executePaymentCommand|applySandboxPaymentEvent|resetSandboxState/.test(core),
      false, 'the read core must not reach any mutation');
    assert.equal(/verifyVendor|verifySandboxVendor|setVendorVerification/.test(core), false);
  });

  it('the core performs no authorization of its own (the admin gate stays in the store)', () => {
    assert.equal(/authorizeAction|projectBookingForPrincipal|role !==|role ===/.test(core), false);
    assert.equal(/listEscalationsForPrincipal/.test(core), true, 'the unchanged store gate is the only authority');
  });

  it('no logging or fixture references in the read path (no token leakage)', () => {
    assert.equal(/console\./.test(core), false);
    assert.equal(/console\./.test(routeSrc), false);
    assert.equal(/demo_client|demo_vendor|DEMO-BK|PAYMENT_SIMULATION_NOTICE/.test(core), false,
      'no fixture ids or foreign constants in the core');
  });

  it('the route wires the shared resolver and nothing else', () => {
    assert.equal(/resolveRequestPrincipal/.test(routeCode), true);
    assert.equal(/verifySignedSessionToken|cookies\(/.test(routeCode), false,
      'the route must not resolve credentials itself any more');
    assert.equal(/listEscalationsForPrincipal/.test(routeCode), false, 'the store call moved behind the core');
  });

  it('positive control: the guards detect the defects they claim to detect', () => {
    assert.equal(/role !==/.test('if (p.role !== 1) {}'), true);
    assert.equal(/console\./.test('console.log("x")'), true);
    assert.equal(/demo_client/.test('const x = "demo_client_1";'), true);
  });
});
