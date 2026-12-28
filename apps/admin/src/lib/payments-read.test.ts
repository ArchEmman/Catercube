import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, type KeyObject } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DEMO_PRINCIPALS, PAYMENT_SIMULATION_NOTICE } from '@catercube/core';
import { resolveRequestAccess, type RequestAccessOutcome } from './request-access.ts';
import { handlePaymentsRead, type PaymentsReadResponse } from './payments-read.ts';
import { SessionRevocationStore, type JwtVerificationConfig, type InMemoryPrincipalDirectory } from './identity-provider.ts';
import { createNonProductionDirectory, FIXTURE_DIRECTORY_RECORDS, FIXTURE_SUBJECTS } from './principal-directory.ts';
import { resetSandboxState, executePaymentCommand, listPaymentIntentsForPrincipal } from './store.ts';
import type { Principal } from '@catercube/core';

/**
 * D-012 — bearer authentication for `GET /api/v1/bookings/[id]/payments` (Session 19).
 *
 * Classification: **authenticated access to sensitive payment data** — the strictest acceptance
 * bar in this project: denials must expose no payment state at all. API-boundary tests only
 * (no UI in this slice), fixtures/mocks only, read-only (the code under test never executes a
 * payment command; seeding uses the store's own sandbox double as its owner principal).
 *
 * The composition under test is exactly what the route runs: `resolveRequestAccess()` →
 * `handlePaymentsRead()` → `NextResponse` no-store. The route file itself is a thin wrapper that
 * cannot be imported under `node --test`; the live HTTP matrix covers the real transport.
 *
 * Fixture facts (grep-verified): DEMO-BK-101 belongs to demo_client_1 under demo_vendor_spice
 * (OPERATIONS_ASSIGNED, demo_fw_1 assigned, demo_sup_1 supervising); DEMO-BK-102 belongs to
 * demo_client_2 under demo_vendor_spice (REQUESTED, no field workers) — the booking the sandbox
 * deposit seeds onto, per payments-store.test.ts.
 *
 * Acceptance checks (from security-and-privacy.md and the standing D-012 invariants):
 *   1. deny-by-default object authorization by role / tenant / assignment — unchanged
 *      (`booking:read` scope via `projectBookingForPrincipal()`, 404 masking, no existence leak);
 *   2. denied requests expose no payment data — denial bodies carry only `{ error [, code] }`,
 *      even when real intent data exists behind the denial;
 *   3. bearer-authoritative — invalid/expired/revoked/unknown denied with a valid cookie present,
 *      the cookie never consulted, the payment state untouched;
 *   4. cookie compatibility — no header + valid cookie is byte-identical to the pre-S19 flow;
 *   5. least privilege — the intents list is the store's unchanged payload (no fields added);
 *   6. read-only slice — no payment command reachable from the read core; no token in logs.
 */

// -------------------------------------------------------------------------------------------------
// Token helpers (local keys only)
// -------------------------------------------------------------------------------------------------

const HS_SECRET = 'test-hs256-secret-at-least-32-bytes-long!!!!';
const ISSUER = 'https://project-ref.supabase.co/auth/v1';
const AUDIENCE = 'authenticated';
const NOW = 1_796_400_000;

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
const COOKIE_VENDOR_A: Principal = {
  id: 'demo_vendor_user_1',
  name: 'Meera Joshi (Dakshin Hearth Kitchens)',
  role: 'vendor',
  vendorId: 'demo_vendor_spice'
};
const COOKIE_ADMIN: Principal = DEMO_PRINCIPALS.find((p) => p.id === 'demo_admin_1')!;
const COOKIE_FIELD_WORKER: Principal = DEMO_PRINCIPALS.find((p) => p.id === 'demo_fw_1')!;
const CLIENT_1: Principal = DEMO_PRINCIPALS.find((p) => p.id === 'demo_client_1')!;
const CLIENT_2: Principal = DEMO_PRINCIPALS.find((p) => p.id === 'demo_client_2')!;

// Fixture bookings: CLIENT1_BOOKING has no intents (nothing seedable there in these tests);
// CLIENT2_BOOKING is the sandbox deposit target proven by payments-store.test.ts.
const CLIENT1_BOOKING = 'DEMO-BK-101';
const CLIENT2_BOOKING = 'DEMO-BK-102';
const MISSING_BOOKING = 'DEMO-BK-999';

/** Payment-state fingerprint across both fixture bookings, byte-compared on denial paths. */
function paymentsSnapshot(): string {
  const views = [COOKIE_ADMIN, COOKIE_VENDOR_A, CLIENT_1, CLIENT_2].map((p) =>
    [CLIENT1_BOOKING, CLIENT2_BOOKING].map((b) => listPaymentIntentsForPrincipal(b, p))
  );
  return JSON.stringify(views);
}

/**
 * Run the exact sequence the route runs: shared resolver → read core. `cookiePrincipal` mirrors
 * what `verifySignedSessionToken()` would return for the sandbox cookie (`null` = none).
 */
function run(opts: {
  authorizationHeader: string | null;
  cookiePrincipal?: Principal | null;
  bookingId?: string;
  revocations?: SessionRevocationStore;
}): PaymentsReadResponse {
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
  return handlePaymentsRead({ bookingId: opts.bookingId ?? CLIENT1_BOOKING, access });
}

function bearer(subject: string, overrides: Record<string, unknown> = {}, secret = HS_SECRET): string {
  return `Bearer ${tokenFor(subject, overrides, secret)}`;
}

/** Seed one sandbox deposit intent on the client-2 booking (the store's own double — fixtures only). */
function seedDeposit(): void {
  const out = executePaymentCommand(CLIENT2_BOOKING, CLIENT_2, { command: 'initiate_deposit' });
  assert.equal(out.ok, true, out.error);
}

// -------------------------------------------------------------------------------------------------
// 1. Cookie compatibility — the pre-existing flow, byte-identical
// -------------------------------------------------------------------------------------------------

describe('the web cookie flow is preserved exactly', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('a valid cookie returns the unchanged 200 payload shape with no extra fields', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: COOKIE_VENDOR_A });
    assert.equal(result.status, 200);
    assert.deepEqual(Object.keys(result.body).sort(), ['intents', 'simulation', 'simulationNotice']);
    assert.equal(result.body.simulation, true);
    assert.equal(result.body.simulationNotice, PAYMENT_SIMULATION_NOTICE);
    assert.deepEqual(result.body.intents, [], 'fixtures seed no payment intents');
  });

  it('the long-standing 401 body is byte-identical when no credential is present', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: null });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'Authentication required.' });
  });

  it('a missing booking 404s with the unchanged masking text', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: COOKIE_VENDOR_A, bookingId: MISSING_BOOKING });
    assert.equal(result.status, 404);
    assert.deepEqual(result.body, { error: `Booking ${MISSING_BOOKING} not found.` });
  });

  it('an unassociated cookie caller gets the same 404 as a missing booking (no existence leak)', () => {
    // demo_client_2 has no association with DEMO-BK-101 (owned by demo_client_1).
    for (const bookingId of [CLIENT1_BOOKING, MISSING_BOOKING]) {
      const result = run({ authorizationHeader: null, cookiePrincipal: CLIENT_2, bookingId });
      assert.equal(result.status, 404);
      assert.deepEqual(result.body, { error: `Booking ${bookingId} not found.` });
      assert.equal('intents' in result.body, false, 'no payment data on denial');
    }
  });
});

// -------------------------------------------------------------------------------------------------
// 2. Bearer read — permitted roles get the same payload
// -------------------------------------------------------------------------------------------------

describe('a valid bearer reads payments through the unchanged scope rules', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('the owning client reads the (empty) intents of their own booking', () => {
    const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.client) });
    assert.equal(result.status, 200);
    assert.equal(result.body.simulation, true);
    assert.deepEqual(result.body.intents, []);
  });

  it('the owning client of the seeded booking sees the sandbox deposit with server-computed fields', () => {
    seedDeposit();
    const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.secondClient), bookingId: CLIENT2_BOOKING });
    assert.equal(result.status, 200);
    const intents = result.body.intents as Array<Record<string, unknown>>;
    assert.equal(intents.length, 1);
    const intent = intents[0]!;
    assert.equal(intent.bookingId, CLIENT2_BOOKING);
    assert.equal(intent.purpose, 'DEPOSIT');
    assert.equal(intent.currency, 'INR');
    assert.equal(intent.status, 'PENDING');
    assert.equal(typeof intent.amountPaise, 'number');
    assert.ok((intent.amountPaise as number) > 0, 'the amount comes from the server quote snapshot');
  });

  it('the owning vendor reads the seeded intents', () => {
    seedDeposit();
    const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.vendorA), bookingId: CLIENT2_BOOKING });
    assert.equal(result.status, 200);
    const intents = result.body.intents as Array<Record<string, unknown>>;
    assert.equal(intents.length, 1);
    assert.equal(intents[0]!.bookingId, CLIENT2_BOOKING);
  });

  it('no directory subject can elevate to admin through a token (the app cannot ask to be an admin)', () => {
    // The fixture directory deliberately contains no admin mapping — a bearer caller can never
    // resolve to the admin principal, so no token alone can read arbitrary payments as admin.
    // Admin access stays cookie-only (sandbox console) in this slice.
    const adminSubjects = FIXTURE_DIRECTORY_RECORDS.filter((r) => r.role === 'admin');
    assert.equal(adminSubjects.length, 0, 'the directory must not map any admin subject');
  });

  it('an assigned field worker reads the intents (existing booking:read semantics, unchanged)', () => {
    const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.fieldWorker), bookingId: CLIENT1_BOOKING });
    assert.equal(result.status, 200);
    assert.deepEqual(result.body.intents, []);
  });

  it('the cookie flow and the bearer flow return byte-identical payloads for the same principal', () => {
    seedDeposit();
    const viaCookie = run({ authorizationHeader: null, cookiePrincipal: COOKIE_VENDOR_A, bookingId: CLIENT2_BOOKING });
    const viaBearer = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.vendorA), bookingId: CLIENT2_BOOKING });
    assert.equal(viaCookie.status, viaBearer.status);
    assert.deepEqual(viaCookie.body, viaBearer.body);
  });
});

// -------------------------------------------------------------------------------------------------
// 3. Denials — cross-principal, cross-tenant, unassigned: no payment data on any denial
// -------------------------------------------------------------------------------------------------

describe('denied roles and tenants expose no payment data', () => {
  beforeEach(() => {
    resetSandboxState();
    seedDeposit(); // real payment data exists behind every denial in this section
  });

  it('client 1 cannot read client 2\u0027s seeded booking payments (cross-principal 404, no leak)', () => {
    const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.client), bookingId: CLIENT2_BOOKING });
    assert.equal(result.status, 404);
    assert.deepEqual(result.body, { error: `Booking ${CLIENT2_BOOKING} not found.` });
    assert.equal('intents' in result.body, false);
  });

  it('client 2 cannot read client 1\u0027s booking payments (the reverse direction)', () => {
    const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.secondClient), bookingId: CLIENT1_BOOKING });
    assert.equal(result.status, 404);
    assert.deepEqual(result.body, { error: `Booking ${CLIENT1_BOOKING} not found.` });
    assert.equal('intents' in result.body, false);
  });

  it('a vendor from another tenant gets the masking 404 on both fixture bookings', () => {
    for (const bookingId of [CLIENT1_BOOKING, CLIENT2_BOOKING]) {
      const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.vendorB), bookingId });
      assert.equal(result.status, 404);
      assert.deepEqual(result.body, { error: `Booking ${bookingId} not found.` });
      assert.equal('intents' in result.body, false);
    }
  });

  it('a field worker not assigned to the booking gets the masking 404', () => {
    // DEMO-BK-102 has no field-worker assignment in the fixtures.
    const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.fieldWorker), bookingId: CLIENT2_BOOKING });
    assert.equal(result.status, 404);
    assert.deepEqual(result.body, { error: `Booking ${CLIENT2_BOOKING} not found.` });
    assert.equal('intents' in result.body, false);
  });

  it('a bearer for an unknown subject is 403 UNASSIGNED before any booking lookup — cookie not consulted', () => {
    const before = paymentsSnapshot();
    for (const bookingId of [CLIENT2_BOOKING, MISSING_BOOKING]) {
      const result = run({
        authorizationHeader: bearer('subject-not-in-any-directory'),
        cookiePrincipal: COOKIE_ADMIN, // a valid cookie that a fallback would happily use
        bookingId
      });
      assert.equal(result.status, 403);
      assert.deepEqual(result.body, {
        error: 'This account is not enrolled for any events yet.',
        code: 'UNASSIGNED'
      });
      assert.equal('intents' in result.body, false);
    }
    assert.equal(paymentsSnapshot(), before);
  });

  it('a suspended directory subject gets 403 UNASSIGNED with no payment data', () => {
    const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.suspended), cookiePrincipal: COOKIE_ADMIN });
    assert.equal(result.status, 403);
    assert.deepEqual(result.body.code, 'UNASSIGNED');
    assert.equal('intents' in result.body, false);
  });

  it('a nonexistent booking for an authorized caller 404s with no data (unchanged masking)', () => {
    const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.client), bookingId: MISSING_BOOKING });
    assert.equal(result.status, 404);
    assert.deepEqual(result.body, { error: `Booking ${MISSING_BOOKING} not found.` });
  });
});

// -------------------------------------------------------------------------------------------------
// 4. Bearer-authoritative — a failed bearer never falls back to a valid cookie
// -------------------------------------------------------------------------------------------------

describe('a failed bearer is refused even when a valid cookie is present', () => {
  beforeEach(() => {
    resetSandboxState();
    seedDeposit(); // sensitive data that a cookie fallback would leak
  });

  it('an expired bearer + valid cookie: 401, cookie never read, payment state untouched', () => {
    const before = paymentsSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client, { exp: NOW - 60 }),
      cookiePrincipal: COOKIE_ADMIN
    });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'That session is not valid.', code: 'INVALID_TOKEN' });
    assert.equal('intents' in result.body, false);
    assert.equal(paymentsSnapshot(), before, 'the denial must not touch payment state');
  });

  it('a revoked-session bearer + valid cookie: 401, payment state untouched', () => {
    const revocations = new SessionRevocationStore();
    revocations.revoke('sess-revoked-payments', NOW + 900, NOW);
    const before = paymentsSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client, { session_id: 'sess-revoked-payments' }),
      cookiePrincipal: COOKIE_ADMIN,
      revocations
    });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body.code, 'INVALID_TOKEN');
    assert.equal('intents' in result.body, false);
    assert.equal(paymentsSnapshot(), before);
  });

  it('a bad-signature bearer + valid cookie: 401, payment state untouched', () => {
    const before = paymentsSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client, {}, 'wrong-secret-entirely-32-bytes!!'),
      cookiePrincipal: COOKIE_ADMIN
    });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'That session is not valid.', code: 'INVALID_TOKEN' });
    assert.equal(paymentsSnapshot(), before);
  });

  it('a wrong-scheme credential + valid cookie: 401 BEARER_REQUIRED, no data', () => {
    const result = run({ authorizationHeader: 'Basic dXNlcjpwYXNz', cookiePrincipal: COOKIE_ADMIN });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'A bearer token is required.', code: 'BEARER_REQUIRED' });
    assert.equal('intents' in result.body, false);
  });

  it('no credential at all: the route\u0027s long-standing 401 body, no data', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: null });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'Authentication required.' });
    assert.equal('intents' in result.body, false);
  });
});

// -------------------------------------------------------------------------------------------------
// 5. Regression proofs (mutations) — the denial tests catch real defects
// -------------------------------------------------------------------------------------------------

describe('mutation checks: the denial tests would catch fallback and scope bypass', () => {
  beforeEach(() => {
    resetSandboxState();
    seedDeposit();
  });

  it('MUTATION cookie-fallback: a resolver that degrades refusal to the cookie leaks payments', () => {
    // The exact defect the bearer-authoritative rule forbids: on refusal, fall through to the
    // cookie principal. The seeded intent becomes readable on an expired token — precisely what
    // the 401 tests pin.
    const fallback = {
      kind: 'authenticated',
      principal: COOKIE_ADMIN,
      mechanism: 'sandbox_cookie',
      directoryLabel: null
    } as RequestAccessOutcome;
    const leaked = handlePaymentsRead({ bookingId: CLIENT2_BOOKING, access: fallback });
    assert.equal(leaked.status, 200);
    assert.equal((leaked.body.intents as unknown[]).length, 1, 'the fallback defect IS exploitable');
  });

  it('MUTATION scope-bypass: a resolver that trusts token identity claims enables cross-principal reads', () => {
    // The exact defect "never trust client-supplied identity" forbids: client 1\u0027s token resolved
    // to an elevated principal (e.g. trusting a token role claim instead of the server directory).
    // The cross-principal read succeeds — proving the section-3 404s are load-bearing.
    const forged = {
      kind: 'authenticated',
      principal: CLIENT_2,
      mechanism: 'bearer_token',
      directoryLabel: labelled.label
    } as RequestAccessOutcome;
    const leaked = handlePaymentsRead({ bookingId: CLIENT2_BOOKING, access: forged });
    assert.equal(leaked.status, 200);
    assert.equal((leaked.body.intents as unknown[]).length, 1, 'the elevation defect IS exploitable');
  });
});

// -------------------------------------------------------------------------------------------------
// 6. Source guards — read-only slice, hygiene
// -------------------------------------------------------------------------------------------------

describe('source guards for the read-only payments slice', () => {
  const rawReadCore = readFileSync(new URL('./payments-read.ts', import.meta.url), 'utf8');
  const readCore = rawReadCore.replace(/\/\*[\s\S]*?\*\//g, '');
  const routeSrc = readFileSync(
    new URL('../app/api/v1/bookings/[id]/payments/route.ts', import.meta.url),
    'utf8'
  );
  const getSection = (routeSrc.split('export async function GET')[1]?.split('export async function POST')[0] ?? '')
    .replace(/\/\*[\s\S]*?\*\//g, '');

  it('the read core cannot execute a payment command (read-only by construction)', () => {
    assert.equal(/executePaymentCommand/.test(readCore), false, 'the read core must not reach payment commands');
    assert.equal(/applySandboxPaymentEvent|createDepositIntent|createRefundIntent/.test(readCore), false);
  });

  it('the GET path performs no authorization of its own (scope stays in the store layer)', () => {
    assert.equal(/authorizeAction|projectBookingForPrincipal/.test(readCore), false);
    assert.equal(/authorizeAction|projectBookingForPrincipal/.test(getSection), false,
      'the GET section must not re-implement scope checks');
  });

  it('no logging or fixture references in the read path (no token leakage)', () => {
    assert.equal(/console\./.test(readCore), false);
    assert.equal(/console\./.test(routeSrc), false);
    assert.equal(/demo_client|demo_vendor|DEMO-BK/.test(readCore), false, 'no fixture ids in the core');
  });

  it('positive control: the guards detect the defects they claim to detect', () => {
    // Session 22 moved the POST decision behind `payments-write.ts`, so the route no longer names
    // the command function; the positive control follows the current composition.
    const writeCore = readFileSync(new URL('./payments-write.ts', import.meta.url), 'utf8');
    assert.equal(/executePaymentCommand/.test(writeCore), true, 'the write core legitimately executes commands');
    assert.equal(/console\./.test('console.log("x")'), true);
    assert.equal(/demo_client/.test('const x = "demo_client_1";'), true);
  });
});
