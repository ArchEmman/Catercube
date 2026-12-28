import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, type KeyObject } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DEMO_PRINCIPALS } from '@catercube/core';
import { resolveRequestAccess, type RequestAccessOutcome } from './request-access.ts';
import { handleSandboxReset, type SandboxResetResponse } from './sandbox-reset.ts';
import { SessionRevocationStore, type JwtVerificationConfig, type InMemoryPrincipalDirectory } from './identity-provider.ts';
import { createNonProductionDirectory, FIXTURE_DIRECTORY_RECORDS, FIXTURE_SUBJECTS } from './principal-directory.ts';
import {
  resetSandboxState,
  listScopedBookingsForPrincipal,
  listVendorsForPrincipal,
  listPaymentIntentsForPrincipal,
  executePaymentCommand
} from './store.ts';
import type { Principal } from '@catercube/core';

/**
 * D-012 — Session 24: investigation and fail-closed outcome for `POST /api/v1/sandbox/reset`.
 *
 * Classification: **destructive privileged operation** — it swaps the process-memory fixture store
 * for a freshly built one. Sandbox-only by construction (verified before any change): the store
 * touches no filesystem, no network, no environment reads, and no shared or Production backing
 * store exists — the per-process fixture store is the only state the system has. The admin gate is
 * route-owned and moved verbatim into the core, still running before any destructive effect.
 *
 * Decision: fail-closed, no bearer access granted — the Session-20/23 pattern, third application.
 * No fixture admin, no trusted token role claims, no elevated role.
 *
 * Acceptance checks (written before implementation; each pinned below):
 *   1. cookie compatibility — admin cookie 200 `{ ok, bookings, vendors }` with fixtures restored
 *      to pristine; no credential → byte-identical 401; non-admin cookie → 403 with the exact
 *      route text and NO reset;
 *   2. bearer-authoritative — invalid/expired/revoked/wrong-scheme bearer **plus a valid admin
 *      cookie** → 401, the cookie never read, and the MUTATED state byte-unchanged (the strongest
 *      no-reset proof: the destructive effect demonstrably did not run);
 *   3. no widening — every mapped non-admin bearer subject gets 403 with the exact route text
 *      (and no reset); unmapped/suspended → 403 `UNASSIGNED`; a forged `role: admin` claim changes
 *      nothing; the directory maps no admin subject (property);
 *   4. the destructive effect itself is pinned — an admin reset restores pristine fixtures after
 *      mutations (deposit + booking), so every denial test below is meaningful against real drift;
 *   5. mutation proofs — cookie fallback and trusted-claims resolution would trigger the reset
 *      (both caught by the tests above);
 *   6. sandbox-only reach guards — the reset chain contains no network/fs primitive; the core has
 *      exactly one reset call; no logging; the route wires the resolver and nothing else.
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

/**
 * Full sandbox fingerprint: the admin's scoped bookings, the vendor catalog, and every intent view.
 * This is EVERYTHING a reset would change, so byte-equality here proves no reset happened.
 */
function sandboxSnapshot(): string {
  return JSON.stringify({
    bookings: listScopedBookingsForPrincipal(COOKIE_ADMIN),
    vendors: listVendorsForPrincipal(COOKIE_ADMIN),
    intents: [OWNER, COOKIE_ADMIN].flatMap((p) =>
      ['DEMO-BK-101', 'DEMO-BK-102'].map((b) => listPaymentIntentsForPrincipal(b, p))
    )
  });
}

/** Pristine fixture snapshot, captured at module load right after a real reset. */
resetSandboxState();
const PRISTINE = sandboxSnapshot();

/**
 * Run the exact sequence the route runs: shared resolver → reset core.
 */
function run(opts: {
  authorizationHeader: string | null;
  cookiePrincipal?: Principal | null;
  revocations?: SessionRevocationStore;
}): SandboxResetResponse {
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
  return handleSandboxReset({ access });
}

function bearer(subject: string, overrides: Record<string, unknown> = {}, secret = HS_SECRET): string {
  return `Bearer ${tokenFor(subject, overrides, secret)}`;
}

/**
 * Mutate the sandbox away from pristine: seed a sandbox deposit (a real payment-intent record that
 * no pristine fixture contains). The denial tests snapshot AFTER this, so "state unchanged" can
 * only mean "the reset did not run" — a reset would wipe the intent and restore PRISTINE.
 */
function mutateAwayFromPristine(): void {
  const deposit = executePaymentCommand('DEMO-BK-102', OWNER, { command: 'initiate_deposit' }, NOW_ISO);
  assert.equal(deposit.ok, true, deposit.error);
}

// -------------------------------------------------------------------------------------------------
// 1. Cookie compatibility — the pre-existing flow, byte-identical
// -------------------------------------------------------------------------------------------------

describe('the web cookie flow is preserved exactly', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('the long-standing 401 body is byte-identical when no credential is present', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: null });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'Authentication required.' });
    assert.equal(sandboxSnapshot(), PRISTINE, 'a refusal must not trigger the destructive effect');
  });

  it('an admin cookie resets and returns the unchanged 200 shape with pristine fixtures', () => {
    mutateAwayFromPristine();
    const drifted = sandboxSnapshot();
    assert.notEqual(drifted, PRISTINE, 'precondition: the sandbox really drifted');

    const result = run({ authorizationHeader: null, cookiePrincipal: COOKIE_ADMIN });
    assert.equal(result.status, 200);
    assert.deepEqual(Object.keys(result.body).sort(), ['bookings', 'ok', 'vendors']);
    assert.equal(result.body.ok, true);
    assert.ok((result.body.bookings as unknown[]).length >= 2);
    assert.ok((result.body.vendors as unknown[]).length >= 2);
    assert.equal(sandboxSnapshot(), PRISTINE, 'the reset restored the pristine fixtures');
  });

  it('a non-admin cookie is denied with the exact route text and NO reset', () => {
    mutateAwayFromPristine();
    const drifted = sandboxSnapshot();
    const result = run({ authorizationHeader: null, cookiePrincipal: COOKIE_VENDOR_A });
    assert.equal(result.status, 403);
    assert.deepEqual(result.body, { error: 'Denied: only internal admin may reset sandbox fixtures.' });
    assert.equal('ok' in result.body, false, 'no reset payload on denial');
    assert.equal(sandboxSnapshot(), drifted, 'the destructive effect must not run behind a denial');
  });

  it('the store helper itself remains an unguarded fixture operation exactly as before', () => {
    // resetSandboxState has always been authorization-free; the gate lives above it (route, now
    // core). This is recorded, not changed: the core still gates before the call.
    resetSandboxState();
    assert.equal(sandboxSnapshot(), PRISTINE);
  });
});

// -------------------------------------------------------------------------------------------------
// 2. Bearer-authoritative, fail-closed — a failed bearer never falls back to a valid admin cookie
// -------------------------------------------------------------------------------------------------

describe('a failed bearer is refused even when a valid admin cookie is present — and nothing resets', () => {
  beforeEach(() => {
    resetSandboxState();
    mutateAwayFromPristine();
  });

  it('an expired bearer + valid admin cookie: 401, cookie never read, mutated state untouched', () => {
    const drifted = sandboxSnapshot();
    assert.notEqual(drifted, PRISTINE, 'precondition: the sandbox really drifted');
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client, { exp: NOW - 60 }),
      cookiePrincipal: COOKIE_ADMIN
    });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'That session is not valid.', code: 'INVALID_TOKEN' });
    assert.equal('ok' in result.body, false, 'no reset payload on denial');
    assert.equal(sandboxSnapshot(), drifted, 'the destructive effect must not run behind a refusal');
  });

  it('a revoked-session bearer + valid admin cookie: 401, mutated state untouched', () => {
    const revocations = new SessionRevocationStore();
    revocations.revoke('sess-revoked-sandboxreset', NOW + 900, NOW);
    const drifted = sandboxSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client, { session_id: 'sess-revoked-sandboxreset' }),
      cookiePrincipal: COOKIE_ADMIN,
      revocations
    });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body.code, 'INVALID_TOKEN');
    assert.equal(sandboxSnapshot(), drifted);
  });

  it('a bad-signature bearer + valid admin cookie: 401, mutated state untouched', () => {
    const drifted = sandboxSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client, {}, 'wrong-secret-entirely-32-bytes!!'),
      cookiePrincipal: COOKIE_ADMIN
    });
    assert.equal(result.status, 401);
    assert.equal(sandboxSnapshot(), drifted);
  });

  it('a wrong-scheme credential + valid admin cookie: 401 BEARER_REQUIRED, nothing resets', () => {
    const drifted = sandboxSnapshot();
    const result = run({ authorizationHeader: 'Basic dXNlcjpwYXNz', cookiePrincipal: COOKIE_ADMIN });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'A bearer token is required.', code: 'BEARER_REQUIRED' });
    assert.equal(sandboxSnapshot(), drifted);
  });

  it('no credential at all: the route\u0027s long-standing 401 body, nothing resets', () => {
    const drifted = sandboxSnapshot();
    const result = run({ authorizationHeader: null, cookiePrincipal: null });
    assert.equal(result.status, 401);
    assert.equal(sandboxSnapshot(), drifted);
  });
});

// -------------------------------------------------------------------------------------------------
// 3. No widening — every bearer caller is denied by the verbatim admin gate
// -------------------------------------------------------------------------------------------------

describe('no bearer caller can trigger the destructive reset (fail-closed, no widening)', () => {
  beforeEach(() => {
    resetSandboxState();
    mutateAwayFromPristine();
  });

  it('every directory-mapped non-admin role is 403-denied with the exact route text — and nothing resets', () => {
    const drifted = sandboxSnapshot();
    for (const subject of [
      FIXTURE_SUBJECTS.client,
      FIXTURE_SUBJECTS.secondClient,
      FIXTURE_SUBJECTS.vendorA,
      FIXTURE_SUBJECTS.vendorB,
      FIXTURE_SUBJECTS.supervisor,
      FIXTURE_SUBJECTS.fieldWorker
    ]) {
      const result = run({ authorizationHeader: bearer(subject) });
      assert.equal(result.status, 403, `subject ${subject} must not reset the sandbox`);
      assert.deepEqual(result.body, { error: 'Denied: only internal admin may reset sandbox fixtures.' });
      assert.equal('ok' in result.body, false);
    }
    assert.equal(sandboxSnapshot(), drifted, 'no mapped bearer may trigger the destructive effect');
  });

  it('unmapped and suspended subjects are 403 UNASSIGNED before any gate or effect', () => {
    const drifted = sandboxSnapshot();
    for (const subject of [FIXTURE_SUBJECTS.suspended, 'subject-not-in-any-directory']) {
      const result = run({ authorizationHeader: bearer(subject), cookiePrincipal: COOKIE_ADMIN });
      assert.equal(result.status, 403);
      assert.deepEqual(result.body, {
        error: 'This account is not enrolled for any events yet.',
        code: 'UNASSIGNED'
      });
      assert.equal('ok' in result.body, false);
    }
    assert.equal(sandboxSnapshot(), drifted);
  });

  it('a forged role:admin token claim changes nothing — claims never decide', () => {
    const drifted = sandboxSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client, { role: 'admin', user_metadata: { role: 'admin' } })
    });
    assert.equal(result.status, 403);
    assert.deepEqual(result.body, { error: 'Denied: only internal admin may reset sandbox fixtures.' });
    assert.equal(sandboxSnapshot(), drifted);
  });

  it('property: the directory maps no admin subject, so no token can resolve to admin', () => {
    const adminRecords = FIXTURE_DIRECTORY_RECORDS.filter((r) => r.role === 'admin');
    assert.equal(adminRecords.length, 0, 'adding an admin mapping would widen authorization — do not');
  });
});

// -------------------------------------------------------------------------------------------------
// 4. Mutation proofs — the denial tests catch fallback and elevation
// -------------------------------------------------------------------------------------------------

describe('mutation checks: the denial tests would catch fallback and elevation', () => {
  beforeEach(() => {
    resetSandboxState();
    mutateAwayFromPristine();
  });

  it('MUTATION cookie-fallback: a resolver that degrades refusal to the admin cookie triggers the reset', () => {
    const fallback = {
      kind: 'authenticated',
      principal: COOKIE_ADMIN,
      mechanism: 'sandbox_cookie',
      directoryLabel: null
    } as RequestAccessOutcome;
    const result = handleSandboxReset({ access: fallback });
    assert.equal(result.status, 200);
    assert.equal(result.body.ok, true, 'the fallback defect IS exploitable');
    assert.equal(sandboxSnapshot(), PRISTINE, 'the fallback actually destroyed the drifted state');
  });

  it('MUTATION elevation: a resolver that trusts token identity triggers the reset', () => {
    const forged = {
      kind: 'authenticated',
      principal: COOKIE_ADMIN,
      mechanism: 'bearer_token',
      directoryLabel: labelled.label
    } as RequestAccessOutcome;
    const result = handleSandboxReset({ access: forged });
    assert.equal(result.status, 200, 'the elevation defect IS exploitable');
    assert.equal(sandboxSnapshot(), PRISTINE);
  });
});

// -------------------------------------------------------------------------------------------------
// 5. Source guards — sandbox-only reach, fail-closed recognition slice
// -------------------------------------------------------------------------------------------------

describe('source guards: the reset stays sandbox-only and the slice stays fail-closed', () => {
  const rawCore = readFileSync(new URL('./sandbox-reset.ts', import.meta.url), 'utf8');
  const core = rawCore.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const rawRoute = readFileSync(new URL('../app/api/v1/sandbox/reset/route.ts', import.meta.url), 'utf8');
  const routeSrc = rawRoute.replace(/\/\*[\s\S]*?\*\//g, '');
  const storeSrc = readFileSync(new URL('./store.ts', import.meta.url), 'utf8');

  it('the reset chain contains no network or filesystem primitive (sandbox-only by construction)', () => {
    assert.equal(
      /fetch\(|XMLHttpRequest|WebSocket|axios|https?\.request|from ['"]fs['"]|require\(['"]fs['"]|writeFile|readFile/.test(storeSrc),
      false,
      'store.ts must reach no network or filesystem from anywhere'
    );
    const resetFn = storeSrc.split('export function resetSandboxState')[1]!.split('function requestKeyIndex')[0]!;
    assert.match(resetFn, /createFreshState\(\)/, 'the reset is the in-process fixture swap, unchanged');
    assert.equal(/process\.env/.test(resetFn), false, 'the reset reads no environment');
  });

  it('the core has exactly one reset call and no other mutation', () => {
    assert.equal((core.match(/resetSandboxState\(/g) ?? []).length, 1);
    assert.equal(/executeBookingCommand|executePaymentCommand|applySandboxPaymentEvent|updateVendorVerificationByAdmin/.test(core), false);
    assert.equal(/resetSandboxState/.test(core), true, 'the unchanged destructive effect is the only mutation');
  });

  it('no logging or fixture references in the core (no token leakage)', () => {
    assert.equal(/console\./.test(core), false);
    assert.equal(/console\./.test(routeSrc), false);
    assert.equal(/demo_client|demo_vendor|DEMO-BK/.test(core), false, 'no fixture ids in the core');
  });

  it('the route wires the shared resolver and nothing else', () => {
    assert.equal(/resolveRequestPrincipal/.test(routeSrc), true);
    assert.equal(/verifySignedSessionToken|cookies\(/.test(routeSrc), false, 'the route must not resolve credentials itself');
    assert.equal(/resetSandboxState/.test(routeSrc), false, 'the destructive effect moved behind the core');
    assert.equal(/no-store/.test(routeSrc), true, 'the no-store header posture is preserved');
  });

  it('positive control: the guards detect the defects they claim to detect', () => {
    assert.equal(/fetch\(/.test('const x = fetch("https://x")'), true);
    assert.equal(/process\.env/.test('const x = process.env.Y'), true);
    assert.equal(/console\./.test('console.log("x")'), true);
    assert.equal(/demo_vendor/.test('const x = "demo_vendor_spice";'), true);
  });
});
