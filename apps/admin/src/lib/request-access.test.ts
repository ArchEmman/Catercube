import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, sign as cryptoSign, generateKeyPairSync, type KeyObject } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  resolveRequestAccess,
  accessErrorResponse,
  type RequestAccessOutcome
} from './request-access.ts';
import { createNonProductionDirectory, FIXTURE_SUBJECTS } from './principal-directory.ts';
import {
  SessionRevocationStore,
  type InMemoryPrincipalDirectory,
  type JwtVerificationConfig
} from './identity-provider.ts';
import { resetSandboxState, listScopedBookingsForPrincipal } from './store.ts';
import type { Principal } from '@catercube/core';

/**
 * D-012 — bearer access to the smallest read-only booking endpoint (`GET /api/v1/bookings`).
 *
 * Mocks only: locally generated keys, the fixture directory, the in-memory sandbox store, and an
 * injected cookie principal (so no Next request scope is ever created). Every property the task
 * demands is asserted here:
 *
 *   1. a valid mapped bearer reads **only its permitted** bookings;
 *   2. the web cookie flow behaves exactly as before;
 *   3. an invalid/expired/revoked bearer is refused and **cannot fall through to a cookie**;
 *   4. unknown, suspended and cross-tenant callers receive **no booking data**.
 */

// -------------------------------------------------------------------------------------------------
// Token helpers (local keys only — nothing from a real project)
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

const { publicKey: ES_PUBLIC, privateKey: ES_PRIVATE } = generateKeyPairSync('ec', { namedCurve: 'P-256' });

function signEs256(payload: Record<string, unknown>, kid = 'k1'): string {
  const header = { alg: 'ES256', typ: 'JWT', kid };
  const signingInput = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  const sig = cryptoSign('sha256', Buffer.from(signingInput, 'utf8'), {
    key: ES_PRIVATE,
    dsaEncoding: 'ieee-p1363'
  });
  return `${signingInput}.${b64url(sig)}`;
}

function hsConfig(): JwtVerificationConfig {
  return {
    issuer: ISSUER,
    audience: AUDIENCE,
    keys: new Map<string, KeyObject | string>([['k1', HS_SECRET]])
  };
}

/** A valid HS256 token for one of the fixture subjects. */
function tokenFor(subject: string, overrides: Record<string, unknown> = {}): string {
  return signHs256({ sub: subject, iss: ISSUER, aud: AUDIENCE, exp: NOW + 900, ...overrides });
}

/** The env a configured deployment would have (HS256 keys injected via jwtConfig, not JWKS). */
function providerEnv(extra: Record<string, string | undefined> = {}): Record<string, string | undefined> {
  return {
    CATERCUBE_IDENTITY_PROVIDER: 'supabase',
    CATERCUBE_SUPABASE_JWT_ISSUER: ISSUER,
    ...extra
  };
}

const labelled = createNonProductionDirectory();
const DIRECTORY: InMemoryPrincipalDirectory = labelled.directory;
const LABEL = labelled.label;

/** The cookie principal a signed-in browser would present, for the same human the directory maps. */
const COOKIE_CLIENT: Principal = {
  id: 'demo_client_1',
  name: 'Priya Sharma (Event Host)',
  role: 'client'
};
const COOKIE_VENDOR_B: Principal = {
  id: 'demo_vendor_user_2',
  name: 'Imran Qureshi (Coastal Tiffin Co.)',
  role: 'vendor',
  vendorId: 'demo_vendor_coastal'
};

function resolve(opts: {
  authorizationHeader: string | null;
  cookiePrincipal?: Principal | null;
  env?: Record<string, string | undefined>;
  jwtConfig?: JwtVerificationConfig | null;
  directory?: InMemoryPrincipalDirectory | null;
  revocations?: SessionRevocationStore;
  now?: number;
}): RequestAccessOutcome {
  return resolveRequestAccess({
    authorizationHeader: opts.authorizationHeader,
    cookiePrincipal: opts.cookiePrincipal,
    env: opts.env ?? providerEnv(),
    jwtConfig: opts.jwtConfig !== undefined ? opts.jwtConfig : hsConfig(),
    directory: opts.directory !== undefined ? opts.directory : DIRECTORY,
    directoryLabel: LABEL,
    revocations: opts.revocations,
    nowEpochSeconds: opts.now ?? NOW
  });
}

// -------------------------------------------------------------------------------------------------
// 1. A valid mapped bearer can read only its permitted bookings
// -------------------------------------------------------------------------------------------------

describe('a valid mapped bearer resolves to its server-side principal', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('authenticates a mapped client with the bearer mechanism', () => {
    const outcome = resolve({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}` });
    assert.equal(outcome.kind, 'authenticated');
    if (outcome.kind !== 'authenticated') return;
    assert.equal(outcome.principal.id, 'demo_client_1');
    assert.equal(outcome.principal.role, 'client');
    assert.equal(outcome.mechanism, 'bearer_token');
    assert.ok(outcome.directoryLabel?.fixture, 'the fixture directory must be labelled');
  });

  it('the client sees only its own bookings through the normal scoped projection', () => {
    const outcome = resolve({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}` });
    assert.equal(outcome.kind, 'authenticated');
    if (outcome.kind !== 'authenticated') return;
    const bookings = listScopedBookingsForPrincipal(outcome.principal).map((b) => b.id);
    assert.deepEqual(bookings, ['DEMO-BK-101'], 'client 1 owns only booking 101');
    // Positive control: the other client's booking exists in the store but is not in this list.
    const otherClient = resolve({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.secondClient)}` });
    assert.equal(otherClient.kind, 'authenticated');
    if (otherClient.kind !== 'authenticated') return;
    assert.deepEqual(
      listScopedBookingsForPrincipal(otherClient.principal).map((b) => b.id),
      ['DEMO-BK-102']
    );
  });

  it('a vendor sees only its own vendor account bookings — cross-tenant data is absent', () => {
    const vendorA = resolve({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorA)}` });
    assert.equal(vendorA.kind, 'authenticated');
    if (vendorA.kind !== 'authenticated') return;
    assert.equal(vendorA.principal.vendorId, 'demo_vendor_spice');
    const spiceBookings = listScopedBookingsForPrincipal(vendorA.principal).map((b) => b.id);
    assert.ok(spiceBookings.includes('DEMO-BK-101'), 'positive control: vendor A has data to see');

    // Vendor B is mapped and authenticated — but vendor A's bookings are simply not in its list.
    const vendorB = resolve({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.vendorB)}` });
    assert.equal(vendorB.kind, 'authenticated');
    if (vendorB.kind !== 'authenticated') return;
    const coastal = listScopedBookingsForPrincipal(vendorB.principal).map((b) => b.id);
    assert.equal(coastal.length, 0, 'vendor B must receive none of vendor A bookings');
  });

  it('a field worker sees only the bookings it is assigned to', () => {
    const fw = resolve({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.fieldWorker)}` });
    assert.equal(fw.kind, 'authenticated');
    if (fw.kind !== 'authenticated') return;
    assert.equal(fw.principal.id, 'demo_fw_1');
    assert.deepEqual(
      listScopedBookingsForPrincipal(fw.principal).map((b) => b.id),
      ['DEMO-BK-101']
    );
  });

  it('accepts a real ES256 token through the full env-derived chain (no injected config)', () => {
    const jwk = { ...(ES_PUBLIC.export({ format: 'jwk' }) as Record<string, unknown>), kid: 'k1' };
    const env = providerEnv({
      CATERCUBE_SUPABASE_JWKS: JSON.stringify({ keys: [jwk] }),
      CATERCUBE_ALLOW_FIXTURE_DIRECTORY: 'true'
    });
    const outcome = resolveRequestAccess({
      authorizationHeader: `Bearer ${signEs256({
        sub: FIXTURE_SUBJECTS.client,
        iss: ISSUER,
        aud: AUDIENCE,
        exp: NOW + 900
      })}`,
      env,
      nowEpochSeconds: NOW
      // no directory / jwtConfig injected: exactly what the route does in production
    });
    assert.equal(outcome.kind, 'authenticated');
    if (outcome.kind !== 'authenticated') return;
    assert.equal(outcome.principal.id, 'demo_client_1');
    assert.ok(outcome.directoryLabel?.fixture);
  });
});

// -------------------------------------------------------------------------------------------------
// 2. The web cookie flow still works, and both mechanisms land on the same authorization inputs
// -------------------------------------------------------------------------------------------------

describe('the web cookie flow is preserved and equivalent', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('authenticates a cookie session exactly as before', () => {
    const outcome = resolve({ authorizationHeader: null, cookiePrincipal: COOKIE_CLIENT });
    assert.equal(outcome.kind, 'authenticated');
    if (outcome.kind !== 'authenticated') return;
    assert.equal(outcome.principal.id, 'demo_client_1');
    assert.equal(outcome.mechanism, 'sandbox_cookie');
    assert.equal(outcome.directoryLabel, null, 'the cookie path does not involve the directory');
  });

  it('no header and no cookie is unauthenticated — the caller keeps its own 401 body', () => {
    assert.equal(resolve({ authorizationHeader: null, cookiePrincipal: null }).kind, 'unauthenticated');
    assert.equal(resolve({ authorizationHeader: null }).kind, 'unauthenticated');
  });

  it('the same human gets the same bookings whether the cookie or the bearer authenticated them', () => {
    const byCookie = resolve({ authorizationHeader: null, cookiePrincipal: COOKIE_CLIENT });
    const byBearer = resolve({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}` });
    assert.equal(byCookie.kind, 'authenticated');
    assert.equal(byBearer.kind, 'authenticated');
    if (byCookie.kind !== 'authenticated' || byBearer.kind !== 'authenticated') return;
    assert.deepEqual(
      listScopedBookingsForPrincipal(byCookie.principal).map((b) => b.id),
      listScopedBookingsForPrincipal(byBearer.principal).map((b) => b.id)
    );
  });
});

// -------------------------------------------------------------------------------------------------
// 3. Invalid / expired / revoked bearers are denied and cannot fall through to a cookie
// -------------------------------------------------------------------------------------------------

describe('a supplied bearer is authoritative — failures never reach the cookie', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('an expired token is refused even though a valid cookie is present', () => {
    const expired = tokenFor(FIXTURE_SUBJECTS.client, { exp: NOW - 60 });
    const outcome = resolve({ authorizationHeader: `Bearer ${expired}`, cookiePrincipal: COOKIE_CLIENT });
    assert.equal(outcome.kind, 'refused');
    if (outcome.kind !== 'refused') return;
    assert.equal(outcome.code, 'INVALID_TOKEN');
  });

  it('a bad signature is refused even though a valid cookie is present', () => {
    const forged = signHs256(
      { sub: FIXTURE_SUBJECTS.client, iss: ISSUER, aud: AUDIENCE, exp: NOW + 900 },
      { secret: 'wrong-secret-entirely-32-bytes-or-more!!!' }
    );
    const outcome = resolve({ authorizationHeader: `Bearer ${forged}`, cookiePrincipal: COOKIE_CLIENT });
    assert.equal(outcome.kind, 'refused');
  });

  it('a disallowed algorithm is refused even though a valid cookie is present', () => {
    // A token "signed" with the HMAC of a symmetric key: no key in the config matches, and the
    // algorithm must not be accepted by a config built for provider JWKS keys.
    const outcome = resolve({
      authorizationHeader: `Bearer ${signHs256(
        { sub: FIXTURE_SUBJECTS.client, iss: ISSUER, aud: AUDIENCE, exp: NOW + 900 },
        { alg: 'HS512' }
      )}`,
      cookiePrincipal: COOKIE_CLIENT
    });
    assert.equal(outcome.kind, 'refused');
  });

  it('a revoked session id is refused even though a valid cookie is present', () => {
    const revocations = new SessionRevocationStore();
    revocations.revoke('sess-abc-123', NOW + 900, NOW);
    const outcome = resolve({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client, { session_id: 'sess-abc-123' })}`,
      cookiePrincipal: COOKIE_CLIENT,
      revocations
    });
    assert.equal(outcome.kind, 'refused');
    if (outcome.kind !== 'refused') return;
    assert.equal(outcome.code, 'INVALID_TOKEN');
    // Positive control: the same token with a different (non-revoked) session id authenticates.
    const clean = resolve({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client, { session_id: 'sess-other' })}`,
      revocations
    });
    assert.equal(clean.kind, 'authenticated');
  });

  it('a wrong scheme (Basic) counts as a supplied credential and is refused, cookie ignored', () => {
    const outcome = resolve({
      authorizationHeader: `Basic ${tokenFor(FIXTURE_SUBJECTS.client)}`,
      cookiePrincipal: COOKIE_CLIENT
    });
    assert.equal(outcome.kind, 'refused');
    if (outcome.kind !== 'refused') return;
    assert.equal(outcome.code, 'BEARER_REQUIRED');
  });

  it('an empty bearer value is refused, cookie ignored', () => {
    const outcome = resolve({ authorizationHeader: 'Bearer ', cookiePrincipal: COOKIE_CLIENT });
    assert.equal(outcome.kind, 'refused');
    if (outcome.kind !== 'refused') return;
    assert.equal(outcome.code, 'BEARER_REQUIRED');
  });

  it('a deployment that cannot verify tokens answers 503-unavailable, cookie ignored', () => {
    const outcome = resolve({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`,
      cookiePrincipal: COOKIE_CLIENT,
      env: {} // no provider configured at all
    });
    assert.equal(outcome.kind, 'unavailable');
    if (outcome.kind !== 'unavailable') return;
    assert.equal(outcome.code, 'IDENTITY_PROVIDER_NOT_CONFIGURED');
  });

  it('a provider named but without usable keys is refused, cookie ignored', () => {
    // With the keys unusable the provider cannot be stood up at all, so this is the same
    // fail-closed answer /me gives in production: NOT_CONFIGURED. (IDENTITY_PROVIDER_INCOMPLETE
    // remains a defensive branch for callers that inject their own config, unreachable from env.)
    const outcome = resolve({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`,
      cookiePrincipal: COOKIE_CLIENT,
      env: providerEnv(), // issuer set, JWKS absent, no injected config
      jwtConfig: null
    });
    assert.equal(outcome.kind, 'unavailable');
    if (outcome.kind !== 'unavailable') return;
    assert.equal(outcome.code, 'IDENTITY_PROVIDER_NOT_CONFIGURED');
  });

  it('a missing directory (gate closed) answers 503, cookie ignored', () => {
    const outcome = resolve({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`,
      cookiePrincipal: COOKIE_CLIENT,
      directory: null,
      env: providerEnv({ CATERCUBE_ALLOW_FIXTURE_DIRECTORY: undefined })
    });
    assert.equal(outcome.kind, 'unavailable');
    if (outcome.kind !== 'unavailable') return;
    assert.equal(outcome.code, 'DIRECTORY_NOT_CONFIGURED');
  });
});

// -------------------------------------------------------------------------------------------------
// 4. Unknown, suspended and cross-tenant callers receive no booking data
// -------------------------------------------------------------------------------------------------

describe('unassigned callers receive no booking data', () => {
  it('an unknown subject is unassigned, not refused and not authenticated', () => {
    const outcome = resolve({ authorizationHeader: `Bearer ${tokenFor('sb-user-nobody')}` });
    assert.equal(outcome.kind, 'unassigned');
    if (outcome.kind !== 'unassigned') return;
    assert.equal(outcome.reason, 'unknown_or_suspended');
    assert.equal('principal' in outcome, false, 'no principal may exist for an unassigned caller');
  });

  it('a suspended (disabled) subject is unassigned — suspension denies, absence does not', () => {
    const outcome = resolve({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.suspended)}` });
    assert.equal(outcome.kind, 'unassigned');
  });

  it('unassigned and refused map to different statuses — the credential state is not blurred', () => {
    const unassigned = accessErrorResponse({ kind: 'unassigned', reason: 'unknown_or_suspended' });
    const refused = accessErrorResponse({ kind: 'refused', code: 'INVALID_TOKEN' });
    assert.equal(unassigned!.status, 403);
    assert.equal(refused!.status, 401);
  });

  it('a bearer for one identity cannot be mixed with a cookie for another', () => {
    const outcome = resolve({
      authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}`,
      cookiePrincipal: COOKIE_VENDOR_B
    });
    assert.equal(outcome.kind, 'authenticated');
    if (outcome.kind !== 'authenticated') return;
    assert.equal(outcome.principal.id, 'demo_client_1', 'the bearer identity wins');
    assert.equal(outcome.mechanism, 'bearer_token');
    assert.equal(outcome.principal.vendorId, undefined, 'the cookie identity must not leak in');
  });
});

// -------------------------------------------------------------------------------------------------
// 5. The outcome → HTTP mapping is a single tested table
// -------------------------------------------------------------------------------------------------

describe('the HTTP mapping for non-authenticated outcomes', () => {
  it('maps every refusal to its status and body, with texts identical to /api/v1/auth/me', () => {
    const cases: Array<[RequestAccessOutcome, number, string]> = [
      [{ kind: 'refused', code: 'BEARER_REQUIRED' }, 401, 'BEARER_REQUIRED'],
      [{ kind: 'refused', code: 'INVALID_TOKEN' }, 401, 'INVALID_TOKEN'],
      [{ kind: 'unassigned', reason: 'unknown_or_suspended' }, 403, 'UNASSIGNED'],
      [{ kind: 'unavailable', code: 'IDENTITY_PROVIDER_NOT_CONFIGURED' }, 503, 'IDENTITY_PROVIDER_NOT_CONFIGURED'],
      [{ kind: 'unavailable', code: 'IDENTITY_PROVIDER_INCOMPLETE' }, 503, 'IDENTITY_PROVIDER_INCOMPLETE'],
      [{ kind: 'unavailable', code: 'DIRECTORY_NOT_CONFIGURED' }, 503, 'DIRECTORY_NOT_CONFIGURED']
    ];
    for (const [outcome, status, code] of cases) {
      const response = accessErrorResponse(outcome);
      assert.ok(response, `${code} must map to a response`);
      assert.equal(response!.status, status, code);
      assert.equal(response!.body.code, code);
      const message: unknown = response!.body.error;
      assert.equal(typeof message, 'string');
      assert.ok((message as string).length > 0);
    }
  });

  it('returns null for the outcomes the caller handles itself', () => {
    assert.equal(accessErrorResponse({ kind: 'unauthenticated' }), null);
    const authenticated: RequestAccessOutcome = {
      kind: 'authenticated',
      principal: COOKIE_CLIENT,
      mechanism: 'sandbox_cookie',
      directoryLabel: null
    };
    assert.equal(accessErrorResponse(authenticated), null);
  });
});

// -------------------------------------------------------------------------------------------------
// 6. Source guards — the module must not grow a fallback or a role
// -------------------------------------------------------------------------------------------------

describe('the access decision stays free of fallbacks and role logic', () => {
  const readSource = (file: string): string => {
    const raw = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8');
    return raw
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('\n')
      .filter((line) => !line.trim().startsWith('//'))
      .join('\n');
  };

  it('never references demo identities or the sandbox store as a fallback', () => {
    for (const file of ['request-access.ts', 'request-principal.ts']) {
      const code = readSource(file);
      assert.doesNotMatch(code, /DEMO_PRINCIPALS|createClientBookingRequest|resetSandboxState/, file);
      assert.match(code, /resolveRequestAccess|authorizationHeader/, `${file}: positive control`);
    }
  });

  it('never derives or hardcodes a role', () => {
    for (const file of ['request-access.ts', 'request-principal.ts']) {
      const code = readSource(file);
      assert.doesNotMatch(code, /['"](admin|client|vendor|supervisor|field_worker)['"]/, file);
    }
  });

  it('never logs', () => {
    for (const file of ['request-access.ts', 'request-principal.ts']) {
      assert.doesNotMatch(readSource(file), /console\./, file);
    }
  });

  it('the wrapper reads the cookie only when no authorization header was sent', () => {
    const code = readSource('request-principal.ts');
    // The cookie read must sit behind a header-absence guard, in that order.
    const cookieIndex = code.indexOf('await cookies()');
    const guardIndex = code.indexOf("if (!authHeader && cookiePrincipal === undefined)");
    assert.ok(guardIndex !== -1, 'the bearer-authoritative guard must exist');
    assert.ok(cookieIndex > guardIndex, 'the cookie read must come after the guard');
  });
});

// -------------------------------------------------------------------------------------------------
// 7. The Next wrapper — same decision, real request extraction (no cookie scope is ever entered)
// -------------------------------------------------------------------------------------------------

describe('the request-principal wrapper delegates without touching cookies when a header is present', () => {
  it('resolves a bearer request without ever calling cookies() — this would throw outside a request scope', async () => {
    const { resolveRequestPrincipal } = await import('./request-principal.ts');
    // No request scope exists here. If the wrapper read the cookie despite the header, cookies()
    // would throw and this test would fail.
    const request = new Request('https://console.example.com/api/v1/bookings', {
      headers: { authorization: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}` }
    });
    const outcome = await resolveRequestPrincipal(request, {
      directory: DIRECTORY,
      directoryLabel: LABEL,
      jwtConfig: hsConfig(),
      revocations: new SessionRevocationStore(),
      nowEpochSeconds: NOW,
      env: providerEnv()
    });
    assert.equal(outcome.kind, 'authenticated');
    if (outcome.kind !== 'authenticated') return;
    assert.equal(outcome.principal.id, 'demo_client_1');
    assert.equal(outcome.mechanism, 'bearer_token');
  });

  it('with no header it uses the injected cookie principal', async () => {
    const { resolveRequestPrincipal } = await import('./request-principal.ts');
    const request = new Request('https://console.example.com/api/v1/bookings');
    const outcome = await resolveRequestPrincipal(request, {
      cookiePrincipal: COOKIE_CLIENT,
      directory: DIRECTORY,
      directoryLabel: LABEL,
      jwtConfig: hsConfig(),
      revocations: new SessionRevocationStore(),
      nowEpochSeconds: NOW,
      env: providerEnv()
    });
    assert.equal(outcome.kind, 'authenticated');
    if (outcome.kind !== 'authenticated') return;
    assert.equal(outcome.mechanism, 'sandbox_cookie');
  });

  it('with no header and no injected cookie it really does try to read the cookie scope', async () => {
    const { resolveRequestPrincipal } = await import('./request-principal.ts');
    const request = new Request('https://console.example.com/api/v1/bookings');
    // Positive control for the two tests above: outside a request scope this throws, proving the
    // cookie path is genuinely reached when no header and no injected principal exist.
    await assert.rejects(() => resolveRequestPrincipal(request, { env: providerEnv() }));
  });

  it('an invalid bearer is refused without consulting the cookie scope (which would throw)', async () => {
    const { resolveRequestPrincipal } = await import('./request-principal.ts');
    const request = new Request('https://console.example.com/api/v1/bookings', {
      headers: { authorization: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client, { exp: NOW - 60 })}` }
    });
    // If the wrapper fell through to cookies() on the failed bearer, this would throw rather than
    // return the refusal — the throw itself would be the bug.
    const outcome = await resolveRequestPrincipal(request, {
      directory: DIRECTORY,
      directoryLabel: LABEL,
      jwtConfig: hsConfig(),
      revocations: new SessionRevocationStore(),
      nowEpochSeconds: NOW,
      env: providerEnv()
    });
    assert.equal(outcome.kind, 'refused');
    if (outcome.kind !== 'refused') return;
    assert.equal(outcome.code, 'INVALID_TOKEN');
  });
});
