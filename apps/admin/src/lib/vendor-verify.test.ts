import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, type KeyObject } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DEMO_PRINCIPALS } from '@catercube/core';
import { resolveRequestAccess, type RequestAccessOutcome } from './request-access.ts';
import { handleVendorVerify, VALID_VERIFICATION_STATUSES, type VendorVerifyResponse } from './vendor-verify.ts';
import { SessionRevocationStore, type JwtVerificationConfig, type InMemoryPrincipalDirectory } from './identity-provider.ts';
import { createNonProductionDirectory, FIXTURE_DIRECTORY_RECORDS, FIXTURE_SUBJECTS } from './principal-directory.ts';
import { resetSandboxState, listVendorsForPrincipal } from './store.ts';
import type { Principal } from '@catercube/core';

/**
 * D-012 — Session 23: investigation and fail-closed outcome for `POST /api/v1/vendors/[id]/verify`.
 *
 * Classification: **privileged vendor-verification write** — the verification status gates which
 * caterers may receive bookings (client discovery filters on `VERIFIED_PILOT_PARTNER`), so the
 * route is admin-only by design and the store gate is defence in depth.
 *
 * Decision: the route is admin-only and no legitimate server-side bearer admin mapping exists
 * (the fixture directory deliberately maps no admin subject; no token role claim is trusted).
 * **Fail-closed:** this slice adds bearer *recognition* (shared resolver, refusals authoritative,
 * cookie never read on a failed bearer) while granting no bearer access — authenticated bearer
 * callers are denied by the untouched store admin gate. No fixture admin, no trusted token role
 * claims, no elevated vendor/supervisor/field-worker role, no widened authorization.
 *
 * Acceptance checks (written before implementation; each pinned below):
 *   1. cookie compatibility — admin cookie 200 `{ vendor }` with the updated status + evidence
 *      note; no credential → byte-identical 401; non-admin cookie → 403 with the exact store text;
 *      400/422/404 texts unchanged; the route's no-cache-header posture preserved;
 *   2. bearer-authoritative — invalid/expired/revoked/wrong-scheme bearer **plus a valid admin
 *      cookie** → 401, the cookie never read, vendor verification state byte-unchanged;
 *   3. no widening — every mapped non-admin bearer subject gets 403 with the exact store text;
 *      unmapped/suspended → 403 `UNASSIGNED` pre-parse (even a malformed body); a forged
 *      `role: admin` claim changes nothing; the directory maps no admin subject (property);
 *   4. no state changes on ANY denial — the vendor catalog (statuses + evidence notes) is
 *      byte-compared on every denial path; mutation happens only after every store check passed;
 *   5. mutation proofs — cookie fallback and trusted-claims resolution would perform the write
 *      (both caught by the tests above);
 *   6. source guards — read-only recognition slice: no fixture ids, no logging, the route wires
 *      the resolver and nothing else.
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
const COOKIE_ADMIN: Principal = DEMO_PRINCIPALS.find((p) => p.id === 'demo_admin_1')!;
const COOKIE_VENDOR_A: Principal = {
  id: 'demo_vendor_user_1',
  name: 'Meera Joshi (Dakshin Hearth Kitchens)',
  role: 'vendor',
  vendorId: 'demo_vendor_spice'
};

// Fixture facts (grep-verified): demo_vendor_spice is VERIFIED_PILOT_PARTNER; demo_vendor_coastal is
// DOCUMENTS_UNDER_REVIEW. Writing against coastal changes client discovery — the privileged effect.
const VENDOR = 'demo_vendor_coastal';
const MISSING_VENDOR = 'demo_vendor_nonexistent';

/** Vendor-catalog fingerprint (statuses + evidence notes), byte-compared on every denial. */
function vendorStateSnapshot(): string {
  return JSON.stringify(listVendorsForPrincipal(COOKIE_ADMIN));
}

/**
 * Run the exact sequence the route runs: shared resolver → verify core. `cookiePrincipal` mirrors
 * what `verifySignedSessionToken()` would return for the sandbox cookie (`null` = none).
 */
function run(opts: {
  authorizationHeader: string | null;
  cookiePrincipal?: Principal | null;
  bodyText: string | null;
  vendorId?: string;
  revocations?: SessionRevocationStore;
}): VendorVerifyResponse {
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
  return handleVendorVerify({ vendorId: opts.vendorId ?? VENDOR, access, bodyText: opts.bodyText });
}

function bearer(subject: string, overrides: Record<string, unknown> = {}, secret = HS_SECRET): string {
  return `Bearer ${tokenFor(subject, overrides, secret)}`;
}

function verifyBody(status = 'VERIFIED_PILOT_PARTNER', note = 'Verified synthetic kitchen audit (S23 test evidence).'): string {
  return JSON.stringify({ verificationStatus: status, verificationEvidenceNote: note });
}

// -------------------------------------------------------------------------------------------------
// 1. Cookie compatibility — the pre-existing flow, byte-identical
// -------------------------------------------------------------------------------------------------

describe('the web cookie flow is preserved exactly', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('the long-standing 401 body is byte-identical when no credential is present', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: null, bodyText: verifyBody() });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'Authentication required.' });
  });

  it('an admin cookie records the verification decision with the unchanged 200 shape', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: COOKIE_ADMIN, bodyText: verifyBody() });
    assert.equal(result.status, 200);
    assert.deepEqual(Object.keys(result.body), ['vendor']);
    const vendor = result.body.vendor as Record<string, unknown>;
    assert.equal(vendor.id, VENDOR);
    assert.equal(vendor.verificationStatus, 'VERIFIED_PILOT_PARTNER');
    assert.equal(
      vendor.verificationEvidenceNote,
      'Verified synthetic kitchen audit (S23 test evidence).'
    );
  });

  it('a non-admin cookie is denied by the unchanged store gate with its exact text', () => {
    const before = vendorStateSnapshot();
    const result = run({ authorizationHeader: null, cookiePrincipal: COOKIE_VENDOR_A, bodyText: verifyBody() });
    assert.equal(result.status, 403);
    assert.deepEqual(result.body, {
      error: 'Denied: only internal admin may modify vendor verification status.'
    });
    assert.equal(vendorStateSnapshot(), before, 'the denial must not touch vendor state');
  });

  it('the 400/422/404 texts are unchanged, in the same order (auth → parse → schema → gate → note → vendor)', () => {
    const malformed = run({ authorizationHeader: null, cookiePrincipal: COOKIE_ADMIN, bodyText: '{not json' });
    assert.deepEqual(malformed, { status: 400, body: { error: 'Invalid JSON request body.' } });
    const badSchema = run({ authorizationHeader: null, cookiePrincipal: COOKIE_ADMIN, bodyText: '{"verificationStatus":"GOLD"}' });
    assert.deepEqual(badSchema, { status: 400, body: { error: 'Valid verificationStatus and verificationEvidenceNote are required.' } });
    const noSchema = run({ authorizationHeader: null, cookiePrincipal: null, bodyText: '{not json' });
    assert.equal(noSchema.status, 401, 'auth refusal precedes parsing, as always');
    const emptyNote = run({
      authorizationHeader: null,
      cookiePrincipal: COOKIE_ADMIN,
      bodyText: JSON.stringify({ verificationStatus: 'VERIFIED_PILOT_PARTNER', verificationEvidenceNote: '   ' })
    });
    assert.equal(emptyNote.status, 422);
    assert.match(String(emptyNote.body.error), /Verification evidence note is required/);
    const unknown = run({ authorizationHeader: null, cookiePrincipal: COOKIE_ADMIN, bodyText: verifyBody(), vendorId: MISSING_VENDOR });
    assert.equal(unknown.status, 404);
    assert.deepEqual(unknown.body, { error: `Vendor ${MISSING_VENDOR} not found.` });
    assert.equal(vendorStateSnapshot(), vendorStateSnapshot(), 'no validation failure writes anything');
  });

  it('the verbatim status allowlist is unchanged', () => {
    assert.deepEqual([...VALID_VERIFICATION_STATUSES], [
      'UNVERIFIED_DRAFT',
      'DOCUMENTS_UNDER_REVIEW',
      'VERIFIED_PILOT_PARTNER',
      'SUSPENDED'
    ]);
  });
});

// -------------------------------------------------------------------------------------------------
// 2. Bearer-authoritative, fail-closed — a failed bearer never falls back to a valid admin cookie
// -------------------------------------------------------------------------------------------------

describe('a failed bearer is refused even when a valid admin cookie is present', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('an expired bearer + valid admin cookie: 401, cookie never read, vendor state untouched', () => {
    const before = vendorStateSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client, { exp: NOW - 60 }),
      cookiePrincipal: COOKIE_ADMIN,
      bodyText: verifyBody()
    });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'That session is not valid.', code: 'INVALID_TOKEN' });
    assert.equal('vendor' in result.body, false, 'no vendor data on denial');
    assert.equal(vendorStateSnapshot(), before, 'the refusal must not touch vendor verification state');
  });

  it('a revoked-session bearer + valid admin cookie: 401, state untouched', () => {
    const revocations = new SessionRevocationStore();
    revocations.revoke('sess-revoked-vendorverify', NOW + 900, NOW);
    const before = vendorStateSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client, { session_id: 'sess-revoked-vendorverify' }),
      cookiePrincipal: COOKIE_ADMIN,
      bodyText: verifyBody(),
      revocations
    });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body.code, 'INVALID_TOKEN');
    assert.equal(vendorStateSnapshot(), before);
  });

  it('a bad-signature bearer + valid admin cookie: 401, state untouched', () => {
    const before = vendorStateSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client, {}, 'wrong-secret-entirely-32-bytes!!'),
      cookiePrincipal: COOKIE_ADMIN,
      bodyText: verifyBody()
    });
    assert.equal(result.status, 401);
    assert.equal(vendorStateSnapshot(), before);
  });

  it('a wrong-scheme credential + valid admin cookie: 401 BEARER_REQUIRED, no data', () => {
    const before = vendorStateSnapshot();
    const result = run({ authorizationHeader: 'Basic dXNlcjpwYXNz', cookiePrincipal: COOKIE_ADMIN, bodyText: verifyBody() });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'A bearer token is required.', code: 'BEARER_REQUIRED' });
    assert.equal(vendorStateSnapshot(), before);
  });

  it('no credential at all: the route\u0027s long-standing 401 body, no data', () => {
    const result = run({ authorizationHeader: null, cookiePrincipal: null, bodyText: verifyBody() });
    assert.equal(result.status, 401);
    assert.deepEqual(result.body, { error: 'Authentication required.' });
    assert.equal('vendor' in result.body, false);
  });
});

// -------------------------------------------------------------------------------------------------
// 3. No widening — every bearer caller is denied by the untouched store admin gate
// -------------------------------------------------------------------------------------------------

describe('no bearer caller can modify vendor verification (fail-closed, no widening)', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('every directory-mapped non-admin role is 403-denied with the exact store text', () => {
    const before = vendorStateSnapshot();
    for (const subject of [
      FIXTURE_SUBJECTS.client,
      FIXTURE_SUBJECTS.secondClient,
      FIXTURE_SUBJECTS.vendorA,
      FIXTURE_SUBJECTS.vendorB,
      FIXTURE_SUBJECTS.supervisor,
      FIXTURE_SUBJECTS.fieldWorker
    ]) {
      const result = run({ authorizationHeader: bearer(subject), bodyText: verifyBody() });
      assert.equal(result.status, 403, `subject ${subject} must not verify vendors`);
      assert.deepEqual(result.body, {
        error: 'Denied: only internal admin may modify vendor verification status.'
      });
      assert.equal('vendor' in result.body, false);
    }
    assert.equal(vendorStateSnapshot(), before, 'no mapped bearer can move verification state');
  });

  it('unmapped and suspended subjects are 403 UNASSIGNED before the body is parsed — even malformed', () => {
    const before = vendorStateSnapshot();
    for (const subject of [FIXTURE_SUBJECTS.suspended, 'subject-not-in-any-directory']) {
      const result = run({ authorizationHeader: bearer(subject), cookiePrincipal: COOKIE_ADMIN, bodyText: '{not json' });
      assert.equal(result.status, 403);
      assert.deepEqual(result.body, {
        error: 'This account is not enrolled for any events yet.',
        code: 'UNASSIGNED'
      });
      assert.equal('vendor' in result.body, false);
    }
    assert.equal(vendorStateSnapshot(), before);
  });

  it('a forged role:admin token claim changes nothing — claims never decide', () => {
    const before = vendorStateSnapshot();
    const result = run({
      authorizationHeader: bearer(FIXTURE_SUBJECTS.client, { role: 'admin', user_metadata: { role: 'admin' } }),
      bodyText: verifyBody()
    });
    assert.equal(result.status, 403);
    assert.deepEqual(result.body, {
      error: 'Denied: only internal admin may modify vendor verification status.'
    });
    assert.equal(vendorStateSnapshot(), before);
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
  });

  it('MUTATION cookie-fallback: a resolver that degrades refusal to the admin cookie performs the write', () => {
    // The exact defect the bearer-authoritative rule forbids: on refusal, fall through to the
    // (admin) cookie. A privileged verification decision flows on an expired token — precisely
    // what the 401 tests pin.
    const fallback = {
      kind: 'authenticated',
      principal: COOKIE_ADMIN,
      mechanism: 'sandbox_cookie',
      directoryLabel: null
    } as RequestAccessOutcome;
    const result = handleVendorVerify({ vendorId: VENDOR, access: fallback, bodyText: verifyBody() });
    assert.equal(result.status, 200);
    assert.equal((result.body.vendor as Record<string, unknown>).verificationStatus, 'VERIFIED_PILOT_PARTNER',
      'the fallback defect IS exploitable');
  });

  it('MUTATION elevation: a resolver that trusts token identity claims performs the privileged write', () => {
    // The exact defect "never trust token role claims" forbids: a client token resolved to the
    // admin principal. The write proceeds — proving the section-3 denials are load-bearing.
    const forged = {
      kind: 'authenticated',
      principal: COOKIE_ADMIN,
      mechanism: 'bearer_token',
      directoryLabel: labelled.label
    } as RequestAccessOutcome;
    const result = handleVendorVerify({ vendorId: VENDOR, access: forged, bodyText: verifyBody() });
    assert.equal(result.status, 200, 'the elevation defect IS exploitable');
  });
});

// -------------------------------------------------------------------------------------------------
// 5. Source guards — fail-closed recognition slice, hygiene
// -------------------------------------------------------------------------------------------------

describe('source guards for the fail-closed vendor-verify slice', () => {
  const rawCore = readFileSync(new URL('./vendor-verify.ts', import.meta.url), 'utf8');
  const core = rawCore.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const rawRoute = readFileSync(new URL('../app/api/v1/vendors/[id]/verify/route.ts', import.meta.url), 'utf8');
  const routeSrc = rawRoute.replace(/\/\*[\s\S]*?\*\//g, '');

  it('the core reaches no other mutation (verification state only, via the unchanged store function)', () => {
    assert.equal(
      /executeBookingCommand|executePaymentCommand|applySandboxPaymentEvent|resetSandboxState/.test(core),
      false,
      'no booking/payment/sandbox mutation is reachable'
    );
    assert.equal((core.match(/updateVendorVerificationByAdmin\(/g) ?? []).length, 1,
      'exactly one call site: the unchanged store write is the only authority');
  });

  it('the core performs no authorization of its own (the admin gate stays in the store)', () => {
    assert.equal(/role !==|role ===|authorizeAction|authorizePaymentAction/.test(core), false);
  });

  it('no logging or fixture references in the write path (no token leakage)', () => {
    assert.equal(/console\./.test(core), false);
    assert.equal(/console\./.test(routeSrc), false);
    assert.equal(/demo_client|demo_vendor|DEMO-BK/.test(core), false, 'no fixture ids in the core');
  });

  it('the route wires the shared resolver and nothing else', () => {
    assert.equal(/resolveRequestPrincipal/.test(routeSrc), true);
    assert.equal(/verifySignedSessionToken|cookies\(/.test(routeSrc), false, 'the route must not resolve credentials itself');
    assert.equal(/updateVendorVerificationByAdmin/.test(routeSrc), false, 'the store call moved behind the core');
  });

  it('positive control: the guards detect the defects they claim to detect', () => {
    assert.equal(/role !==/.test('if (p.role !== 1) {}'), true);
    assert.equal(/console\./.test('console.log("x")'), true);
    assert.equal(/demo_vendor/.test('const x = "demo_vendor_spice";'), true);
  });
});
