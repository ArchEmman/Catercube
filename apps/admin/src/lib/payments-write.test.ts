import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, type KeyObject } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DEMO_PRINCIPALS, PAYMENT_SIMULATION_NOTICE } from '@catercube/core';
import { resolveRequestAccess, type RequestAccessOutcome } from './request-access.ts';
import { handlePaymentWrite, type PaymentWriteResponse } from './payments-write.ts';
import { SessionRevocationStore, type JwtVerificationConfig, type InMemoryPrincipalDirectory } from './identity-provider.ts';
import { createNonProductionDirectory, FIXTURE_DIRECTORY_RECORDS, FIXTURE_SUBJECTS } from './principal-directory.ts';
import { resetSandboxState, executePaymentCommand, listPaymentIntentsForPrincipal } from './store.ts';
import type { Principal } from '@catercube/core';

/**
 * D-012 — bearer authentication for `POST /api/v1/bookings/[id]/payments` (Session 22).
 *
 * Classification: **access to a sensitive payment write.** Simulation-only was verified
 * BEFORE any code change: the only provider implementation is the in-process synthetic double, the
 * core refuses any provider not branded `isSandboxOnly: true`, no network primitive is reachable
 * from the chain, and every outcome carries the simulation notice (pinned by the source guards
 * below). If any of that had been ambiguous, this slice would have stopped and kept the route
 * cookie-only.
 *
 * API-boundary tests only; mocks/fixtures only. The composition under test is exactly what the
 * route runs: `resolveRequestAccess()` → `handlePaymentWrite()` → `NextResponse` no-store.
 *
 * Fixture facts (grep-verified): DEMO-BK-102 belongs to demo_client_2 under demo_vendor_spice
 * (REQUESTED, QUOTE_ONLY_SANDBOX); the sandbox deposit seeds onto it at the server-computed
 * 1,283,250 paise; the intent id is the purpose-scoped `pi_DEMO-BK-102_DEPOSIT`.
 *
 * Acceptance checks (from security-and-privacy.md and the standing D-012 invariants):
 *   1. deny-by-default payment authorization — owning client deposits, admin events/refunds,
 *      nobody else; vendor/field/supervisor roles never touch payment state (unchanged texts);
 *   2. no state changes on ANY denial — including the Session-22 store fix: a cross-tenant
 *      `apply_event` 403 previously mutated the intent first (confirmed during investigation);
 *      the projection now precedes the mutation and the test pins the clean behaviour;
 *   3. server-side amount/idempotency rules authoritative — forged `claimedAmountPaise` is
 *      rejected by the store's tamper check, forged identity fields are dropped by the parser,
 *      and a replayed `initiate_deposit` returns the original intent (no double collect);
 *   4. bearer-authoritative — invalid/expired/revoked bearer with a valid cookie present → 401,
 *      the cookie never consulted, payment and booking state byte-unchanged;
 *   5. cookie compatibility — no header behaves byte-identically to the pre-S22 flow;
 *   6. simulation-only regression guards — no network primitive anywhere in the reachable source;
 *      the `isSandboxOnly` provider invariant is present in the core; the simulation notice is on
 *      every outcome path.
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
const OWNER: Principal = DEMO_PRINCIPALS.find((p) => p.id === 'demo_client_2')!; // owns DEMO-BK-102
const STRANGER: Principal = DEMO_PRINCIPALS.find((p) => p.id === 'demo_client_1')!;
const FIELD_WORKER: Principal = DEMO_PRINCIPALS.find((p) => p.id === 'demo_fw_1')!;

const BOOKING = 'DEMO-BK-102';
const MISSING_BOOKING = 'DEMO-BK-999';
const SERVER_DEPOSIT_PAISE = 1_283_250;

/** Payment-state fingerprint (each principal's view of both bookings), byte-compared on denials. */
function paymentStateSnapshot(): string {
  const intents = [COOKIE_ADMIN, COOKIE_VENDOR_A, OWNER, STRANGER].flatMap((p) =>
    [BOOKING, 'DEMO-BK-101'].map((b) => listPaymentIntentsForPrincipal(b, p))
  );
  return JSON.stringify({ intents });
}

/**
 * Run the exact sequence the route runs: shared resolver → write core. `cookiePrincipal` mirrors
 * what `verifySignedSessionToken()` would return for the sandbox cookie (`null` = none).
 */
function run(opts: {
  authorizationHeader: string | null;
  cookiePrincipal?: Principal | null;
  bodyText: string | null;
  bookingId?: string;
  revocations?: SessionRevocationStore;
}): PaymentWriteResponse {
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
  return handlePaymentWrite({ bookingId: opts.bookingId ?? BOOKING, access, bodyText: opts.bodyText, nowIso: NOW_ISO });
}

function bearer(subject: string, overrides: Record<string, unknown> = {}, secret = HS_SECRET): string {
  return `Bearer ${tokenFor(subject, overrides, secret)}`;
}

function depositBody(extra: Record<string, unknown> = {}): string {
  return JSON.stringify({ command: 'initiate_deposit', ...extra });
}

/** Seed the sandbox deposit through the store as its owner (fixtures only, not under test). */
function seedDeposit(): string {
  const out = executePaymentCommand(BOOKING, OWNER, { command: 'initiate_deposit' }, NOW_ISO);
  assert.equal(out.ok, true, out.error);
  return out.intent!.id;
}

function capturedEvent(intentId: string, amountPaise: number, overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    command: 'apply_event',
    event: {
      providerEventId: 'evt_test_0001',
      providerReference: 'sbx_catercube-synthetic-sandbox_x',
      paymentIntentId: intentId,
      bookingId: BOOKING,
      amountPaise,
      currency: 'INR',
      occurredAtIso: '2026-12-05T01:00:00.000Z',
      type: 'payment.captured',
      ...overrides
    }
  });
}

// -------------------------------------------------------------------------------------------------
// 1. Cookie compatibility — the pre-existing flow, byte-identical
// -------------------------------------------------------------------------------------------------

describe('the web cookie flow is preserved exactly', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('the long-standing 401 body is byte-identical when no credential is present', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: null, bodyText: depositBody() });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'Authentication required.' });
  });

  it('the owning client cookie opens a deposit with the unchanged success shape', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: OWNER, bodyText: depositBody() });
    assert.equal(result.status, 200);
    // The raw body keeps the pre-existing construct's `outcome` key (undefined-valued for a
    // deposit; JSON serialization drops it) — byte-identical to the route this core replaced.
    assert.deepEqual(
      Object.keys(result.body).sort(),
      ['booking', 'intent', 'outcome', 'simulation', 'simulationNotice']
    );
    assert.equal(result.body.simulation, true);
    assert.equal(result.body.simulationNotice, PAYMENT_SIMULATION_NOTICE);
    const intent = result.body.intent as Record<string, unknown>;
    assert.equal(intent.amountPaise, SERVER_DEPOSIT_PAISE, 'the amount is the server-computed one');
    assert.equal(intent.currency, 'INR');
    assert.equal(intent.purpose, 'DEPOSIT');
    assert.equal(intent.status, 'PENDING');
    assert.match(String(intent.providerReference), /^sbx_/, 'the reference is the synthetic sandbox brand');
  });

  it('a client cookie cannot initiate a refund: 403 with the exact store text and notice', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: OWNER, bodyText: '{"command":"initiate_refund"}' });
    assert.equal(result.status, 403);
    assert.deepEqual(Object.keys(result.body).sort(), ['error', 'simulation', 'simulationNotice']);
    assert.equal(result.body.error, 'Denied: only internal operations may initiate a refund.');
    assert.equal(result.body.simulation, true);
    assert.equal(result.body.simulationNotice, PAYMENT_SIMULATION_NOTICE);
  });

  it('malformed JSON and bad schemas 400 with the unchanged texts (auth still precedes parsing)', () => {
    const malformed = run({ authorizationHeader: null, cookiePrincipal: OWNER, bodyText: '{not json' });
    assert.deepEqual(malformed, { status: 400, body: { error: 'Invalid JSON request body.' } });
    const badSchema = run({ authorizationHeader: null, cookiePrincipal: OWNER, bodyText: '{"command":"self_pay"}' });
    assert.deepEqual(badSchema, { status: 400, body: { error: 'Invalid payment command schema.' } });
    const unauthenticatedParse = run({ authorizationHeader: null, cookiePrincipal: null, bodyText: '{not json' });
    assert.equal(unauthenticatedParse.status, 401, 'auth refusal precedes parsing, as always');
  });

  it('a missing booking 404s with the unchanged masking text and simulation branding', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: OWNER, bodyText: depositBody(), bookingId: MISSING_BOOKING });
    assert.equal(result.status, 404);
    assert.deepEqual(result.body, {
      error: `Booking ${MISSING_BOOKING} not found.`,
      simulation: true,
      simulationNotice: PAYMENT_SIMULATION_NOTICE
    });
  });
});

// -------------------------------------------------------------------------------------------------
// 2. Bearer write — the owning client deposits through the unchanged store rules
// -------------------------------------------------------------------------------------------------

describe('a valid bearer writes through the unchanged amount, idempotency and scope rules', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('the owning client bearer opens the same server-computed deposit', () => {
    const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.secondClient), bodyText: depositBody() });
    assert.equal(result.status, 200);
    const intent = result.body.intent as Record<string, unknown>;
    assert.equal(intent.amountPaise, SERVER_DEPOSIT_PAISE);
    assert.equal(intent.currency, 'INR');
    assert.equal(intent.id, `pi_${BOOKING}_DEPOSIT`);
  });

  it('a replayed deposit is idempotent: the original intent is returned, never a second one', () => {
    const first = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.secondClient), bodyText: depositBody() });
    const second = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.secondClient), bodyText: depositBody() });
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    assert.equal((first.body.intent as Record<string, unknown>).id, (second.body.intent as Record<string, unknown>).id);
    const listed = listPaymentIntentsForPrincipal(BOOKING, COOKIE_ADMIN);
    assert.equal(listed.ok && listed.intents?.length, 1, 'exactly one deposit intent exists');
  });

  it('a forged amount claim is rejected by the store tamper check (server value wins or nothing)', () => {
    const before = paymentStateSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.secondClient),
      bodyText: depositBody({ claimedAmountPaise: 1 })
    });
    assert.equal(result.status, 422);
    assert.match(String(result.body.error), /Amount mismatch/i);
    assert.equal(paymentStateSnapshot(), before, 'the tampering attempt writes nothing');
  });

  it('forged identity and price fields are dropped by the verbatim parser and the write stays scoped', () => {
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.secondClient),
      bodyText: depositBody({
        clientId: 'demo_client_1',
        role: 'admin',
        actorId: 'demo_admin_1',
        tenantId: 'demo_vendor_coastal',
        totalPaise: 1,
        assignment: { fieldWorkerIds: ['x'], supervisorId: 'x', vehicleLabel: 'x', equipment: {} }
      })
    });
    assert.equal(result.status, 200, 'the extra fields are simply not read');
    const intent = result.body.intent as Record<string, unknown>;
    assert.equal(intent.amountPaise, SERVER_DEPOSIT_PAISE, 'the amount is the server-computed one, not the claimed one');
    const booking = result.body.booking as Record<string, unknown>;
    assert.equal(booking.clientId, 'demo_client_2', 'the booking scope is the server-resolved one');
  });

  it('the cookie flow and the bearer flow return byte-identical bodies for the same principal', () => {
    const viaBearer = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.secondClient), bodyText: depositBody() });
    const viaCookie = run({ authorizationHeader: null, cookiePrincipal: OWNER, bodyText: depositBody() });
    assert.equal(viaBearer.status, viaCookie.status);
    assert.deepEqual(JSON.parse(JSON.stringify(viaBearer.body)), JSON.parse(JSON.stringify(viaCookie.body)));
  });

  it('an admin applies a bound sandbox event; duplicate delivery is ignored, not re-applied', () => {
    const intentId = seedDeposit();
    const first = run({ authorizationHeader: null, cookiePrincipal: COOKIE_ADMIN, bodyText: capturedEvent(intentId, SERVER_DEPOSIT_PAISE) });
    assert.equal(first.status, 200);
    assert.equal(first.body.outcome, 'applied');
    assert.equal((first.body.intent as Record<string, unknown>).status, 'SUCCEEDED');
    const duplicate = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.secondClient), bodyText: capturedEvent(intentId, SERVER_DEPOSIT_PAISE) });
    // The owning client can also apply bound events (the existing apply_event scope — the
    // booking-read projection — is unchanged by this slice); the duplicate itself is inert by
    // idempotency, which is what this asserts.
    assert.equal(duplicate.status, 200);
    assert.equal(duplicate.body.outcome, 'duplicate_ignored');
  });
});

// -------------------------------------------------------------------------------------------------
// 3. Denials — wrong role, wrong tenant, unassigned: no state change on ANY denial
// -------------------------------------------------------------------------------------------------

describe('denied roles and tenants expose no payment data and change no state', () => {
  beforeEach(() => {
    resetSandboxState();
    seedDeposit(); // real payment state exists behind every denial in this section
  });

  it('a vendor bearer cannot initiate a deposit: 403 with the exact store text', () => {
    const before = paymentStateSnapshot();
    const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.vendorA), bodyText: depositBody() });
    assert.equal(result.status, 403);
    assert.equal(
      result.body.error,
      'Denied: only the client who owns the booking may start a deposit; field and vendor roles never do.'
    );
    assert.equal('intent' in result.body, false, 'no intent data on denial');
    assert.equal(paymentStateSnapshot(), before);
  });

  it('a field worker bearer is denied the same way', () => {
    const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.fieldWorker), bodyText: depositBody() });
    assert.equal(result.status, 403);
    assert.equal(
      result.body.error,
      'Denied: only the client who owns the booking may start a deposit; field and vendor roles never do.'
    );
  });

  it('a cross-principal client bearer is denied and writes nothing', () => {
    const before = paymentStateSnapshot();
    const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.client), bodyText: depositBody() });
    assert.equal(result.status, 403);
    assert.equal(result.body.error, 'Denied: principal may not initiate payment for this booking.');
    assert.equal(paymentStateSnapshot(), before);
  });

  it('REGRESSION: a cross-principal apply_event is 403 with the payment state byte-unchanged', () => {
    // Confirmed pre-S22 defect: the intent was applied BEFORE the projection, so a stranger with a
    // guessable intent id and a bound event mutated real payment state behind a 403. The store now
    // projects before mutating; this test fails if that ordering ever regresses.
    const intentId = `pi_${BOOKING}_DEPOSIT`;
    const before = paymentStateSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client),
      bodyText: capturedEvent(intentId, SERVER_DEPOSIT_PAISE)
    });
    assert.equal(result.status, 403);
    assert.equal(result.body.error, 'Denied: cannot read updated booking.');
    assert.equal(paymentStateSnapshot(), before, 'a denial must not mutate payment state');
  });

  it('unassigned and suspended bearers are 403 UNASSIGNED before the body is parsed', () => {
    const before = paymentStateSnapshot();
    for (const subject of [FIXTURE_SUBJECTS.suspended, 'subject-not-in-any-directory']) {
      const result = run({ authorizationHeader: bearer(subject), cookiePrincipal: OWNER, bodyText: '{not json' });
      assert.equal(result.status, 403);
      assert.deepEqual(result.body, {
        error: 'This account is not enrolled for any events yet.',
        code: 'UNASSIGNED'
      });
      assert.equal('intent' in result.body, false);
    }
    assert.equal(paymentStateSnapshot(), before);
  });

  it('a nonexistent booking 404s with no intent data (unchanged masking + branding)', () => {
    const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.secondClient), bodyText: depositBody(), bookingId: MISSING_BOOKING });
    assert.equal(result.status, 404);
    assert.deepEqual(result.body, {
      error: `Booking ${MISSING_BOOKING} not found.`,
      simulation: true,
      simulationNotice: PAYMENT_SIMULATION_NOTICE
    });
    assert.equal('intent' in result.body, false);
  });
});

// -------------------------------------------------------------------------------------------------
// 4. Bearer-authoritative — a failed bearer never falls back to a valid cookie
// -------------------------------------------------------------------------------------------------

describe('a failed bearer is refused even when a valid owner cookie is present', () => {
  beforeEach(() => {
    resetSandboxState();
    seedDeposit(); // payment state a fallback would let the caller mutate
  });

  it('an expired bearer + valid owner cookie: 401, cookie never read, payment state untouched', () => {
    const before = paymentStateSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.secondClient, { exp: NOW - 60 }),
      cookiePrincipal: OWNER,
      bodyText: depositBody()
    });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'That session is not valid.', code: 'INVALID_TOKEN' });
    assert.equal('intent' in result.body, false);
    assert.equal(paymentStateSnapshot(), before, 'the refusal must not touch payment state');
  });

  it('a revoked-session bearer + valid cookie: 401, payment state untouched', () => {
    const revocations = new SessionRevocationStore();
    revocations.revoke('sess-revoked-paywrite', NOW + 900, NOW);
    const before = paymentStateSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.secondClient, { session_id: 'sess-revoked-paywrite' }),
      cookiePrincipal: OWNER,
      bodyText: depositBody(),
      revocations
    });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body.code, 'INVALID_TOKEN');
    assert.equal(paymentStateSnapshot(), before);
  });

  it('a bad-signature bearer + valid cookie: 401, payment state untouched', () => {
    const before = paymentStateSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.secondClient, {}, 'wrong-secret-entirely-32-bytes!!'),
      cookiePrincipal: OWNER,
      bodyText: depositBody()
    });
    assert.equal(result.status, 401);
    assert.equal(paymentStateSnapshot(), before);
  });

  it('a wrong-scheme credential + valid cookie: 401 BEARER_REQUIRED, no data', () => {
    const result = run({ authorizationHeader: 'Basic dXNlcjpwYXNz', cookiePrincipal: OWNER, bodyText: depositBody() });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'A bearer token is required.', code: 'BEARER_REQUIRED' });
    assert.equal('intent' in result.body, false);
  });

  it('a vendor bearer + valid owner-client cookie: the bearer identity wins and is denied', () => {
    const before = paymentStateSnapshot();
    const result = run({ authorizationHeader: bearer(FIXTURE_SUBJECTS.vendorA), cookiePrincipal: OWNER, bodyText: depositBody() });
    assert.equal(result.status, 403);
    assert.equal(
      result.body.error,
      'Denied: only the client who owns the booking may start a deposit; field and vendor roles never do.'
    );
    assert.equal(paymentStateSnapshot(), before, 'the cookie did not rescue the vendor and nothing was written');
  });
});

// -------------------------------------------------------------------------------------------------
// 5. Mutation proofs — the denial tests catch fallback and elevation
// -------------------------------------------------------------------------------------------------

describe('mutation checks: the denial tests would catch fallback and elevation', () => {
  beforeEach(() => {
    resetSandboxState();
    seedDeposit();
  });

  it('MUTATION cookie-fallback: a resolver that degrades refusal to the owner cookie lets a deposit proceed', () => {
    const fallback = {
      kind: 'authenticated',
      principal: OWNER,
      mechanism: 'sandbox_cookie',
      directoryLabel: null
    } as RequestAccessOutcome;
    const result = handlePaymentWrite({ bookingId: BOOKING, access: fallback, bodyText: depositBody(), nowIso: NOW_ISO });
    assert.equal(result.status, 200, 'the fallback defect IS exploitable — the denial tests pin this');
    assert.equal((result.body.intent as Record<string, unknown>).id, `pi_${BOOKING}_DEPOSIT`);
  });

  it('MUTATION elevation: a resolver that trusts token identity enables the cross-principal write', () => {
    const forged = {
      kind: 'authenticated',
      principal: OWNER,
      mechanism: 'bearer_token',
      directoryLabel: labelled.label
    } as RequestAccessOutcome;
    const result = handlePaymentWrite({ bookingId: BOOKING, access: forged, bodyText: depositBody(), nowIso: NOW_ISO });
    assert.equal(result.status, 200, 'the elevation defect IS exploitable — the denial tests pin this');
  });
});

// -------------------------------------------------------------------------------------------------
// 6. Source guards — simulation-only regression checks
// -------------------------------------------------------------------------------------------------

describe('source guards: the payment write stays simulation-only and gateway-free', () => {
  const writeCore = readFileSync(new URL('./payments-write.ts', import.meta.url), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  const commands = readFileSync(new URL('./payments-commands.ts', import.meta.url), 'utf8');
  const routeSrc = readFileSync(new URL('../app/api/v1/bookings/[id]/payments/route.ts', import.meta.url), 'utf8');
  const corePayments = readFileSync(new URL('../../../../packages/core/src/payments.ts', import.meta.url), 'utf8');
  const storeSrc = readFileSync(new URL('./store.ts', import.meta.url), 'utf8');

  it('no network primitive is reachable from the write surface (client, parsers, route)', () => {
    for (const [name, src] of [
      ['payments-write.ts', writeCore],
      ['payments-commands.ts', commands],
      ['route.ts', routeSrc]
    ] as Array<[string, string]>) {
      assert.equal(
        /fetch\(|XMLHttpRequest|WebSocket|axios|https?\.request|require\(['"]http|import\s+.*['"]http['"]/.test(src),
        false,
        `${name} must contain no network primitive`
      );
    }
  });

  it('the core refuses any provider that is not branded sandbox-only (positive guard)', () => {
    assert.equal(/isSandboxOnly/.test(corePayments), true);
    const depositFn = corePayments.split('export function createDepositIntent')[1]!.split('export function createRefundIntent')[0]!;
    const refundFn = corePayments.split('export function createRefundIntent')[1]!;
    assert.match(depositFn, /isSandboxOnly/, 'createDepositIntent must enforce the sandbox brand');
    assert.match(refundFn, /isSandboxOnly/, 'createRefundIntent must enforce the sandbox brand');
    assert.equal(/createSyntheticSandboxProvider/.test(storeSrc), true, 'the store injects only the synthetic double');
    assert.equal(/providerName = 'catercube-synthetic-sandbox'/.test(corePayments), true,
      'the only implementation is the synthetic sandbox double');
  });

  it('every outcome path of the write core carries the simulation notice', () => {
    const noticeCount = (writeCore.match(/PAYMENT_SIMULATION_NOTICE/g) ?? []).length;
    assert.equal(noticeCount, 3, 'denial body, success body, and the import constitute exactly three references');
    assert.equal(/simulation: true/.test(writeCore), true);
  });

  it('no logging or fixture references in the write path (no token leakage)', () => {
    assert.equal(/console\./.test(writeCore), false);
    assert.equal(/console\./.test(routeSrc), false);
    assert.equal(/demo_client|demo_vendor|DEMO-BK/.test(writeCore), false, 'no fixture ids in the core');
  });

  it('the write core performs no authorization or pricing of its own', () => {
    assert.equal(/authorizePaymentAction|authorizeAction|projectBookingForPrincipal|amountPaise\s*=\s*\d/.test(writeCore), false);
    assert.equal(/executePaymentCommand/.test(writeCore), true, 'the unchanged store command is the only authority');
  });

  it('the route wires the shared resolver and nothing else', () => {
    assert.equal(/resolveRequestPrincipal/.test(routeSrc), true);
    assert.equal(/verifySignedSessionToken|cookies\(/.test(routeSrc), false, 'the route must not resolve credentials itself');
    assert.equal(/parseCommandPayload|parsePaymentEvent/.test(routeSrc), false, 'the parsers moved behind the core');
  });

  it('the fixture directory maps no admin subject (no bearer admin writes)', () => {
    const adminRecords = FIXTURE_DIRECTORY_RECORDS.filter((r) => r.role === 'admin');
    assert.equal(adminRecords.length, 0, 'bearer admins do not exist in this slice; admin writes stay cookie-only');
  });

  it('positive control: the guards detect the defects they claim to detect', () => {
    assert.equal(/fetch\(/.test('const x = fetch("https://x")'), true);
    assert.equal(/console\./.test('console.log("x")'), true);
    assert.equal(/demo_client/.test('const x = "demo_client_1";'), true);
    assert.equal(FIELD_WORKER.id, 'demo_fw_1');
    void COOKIE_VENDOR_A;
    void STRANGER;
  });
});
