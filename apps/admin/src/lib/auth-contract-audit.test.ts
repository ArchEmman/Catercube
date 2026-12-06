import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHmac, type KeyObject } from 'node:crypto';
import { DEMO_PRINCIPALS } from '@catercube/core';
import { resolveRequestAccess, type RequestAccessOutcome } from './request-access.ts';
import {
  SessionRevocationStore,
  describeProvider,
  type JwtVerificationConfig,
  type InMemoryPrincipalDirectory
} from './identity-provider.ts';
import { resolveDirectoryForDeployment, createNonProductionDirectory, FIXTURE_SUBJECTS } from './principal-directory.ts';
import type { Principal } from '@catercube/core';

/**
 * Session 25 — mock-only end-to-end AUTH CONTRACT AUDIT.
 *
 * Classification: **security / readiness audit** (no implementation change unless a narrowly
 * demonstrated defect appears). This file is the machine-readable half of the audit: it pins the
 * complete route inventory so no route can appear, disappear, or change credential mode without a
 * test failing, and it re-asserts the standing cross-route contract in one consolidated matrix.
 *
 * Acceptance checks (derived from the standing playbooks before any work):
 *   - security-and-privacy.md: deny-by-default server authorization on every operation; negative
 *     cross-user/cross-tenant authorization tests; static reconnaissance first; findings separated
 *     into confirmed / needs-validation / rejected; no claim of complete security.
 *   - TESTING_AND_RELEASE.md: API authorization tests for allowed and denied actors; sandbox-only,
 *     synthetic principals, never a live system or paid quota; exact commands and results recorded.
 *   - product-and-session-workflow.md: evidence kinds named honestly; handoff synchronized.
 *
 * Route contract under audit (D-012, unchanged this session):
 *   bearer-accepted user routes   : /api/v1/auth/me (bearer-only), /api/v1/bookings (GET + POST),
 *                                   /api/v1/bookings/[id]/actions (POST),
 *                                   /api/v1/bookings/[id]/payments (GET + POST)
 *   fail-closed admin routes      : /api/v1/escalations (GET), /api/v1/vendors/[id]/verify (POST),
 *                                   /api/v1/sandbox/reset (POST) — bearer RECOGNIZED, access DENIED
 *   intentionally cookie-only     : /api/v1/session, /api/v1/auth/otp (provider boundary)
 *
 * Everything below uses fixtures and local cryptographic doubles only — no provider, no OTP, no
 * secret, no live charge, no network egress, no deployed state.
 */

// -------------------------------------------------------------------------------------------------
// Local cryptographic doubles (HS256; the route accepts any configured verifier)
// -------------------------------------------------------------------------------------------------

const HS_SECRET = 'audit-hs256-secret-at-least-32-bytes-long!!';
const ISSUER = 'https://project-ref.supabase.co/auth/v1';
const AUDIENCE = 'authenticated';
const NOW = 1_796_400_000;

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function signHs256(payload: Record<string, unknown>, secret = HS_SECRET): string {
  const header = { alg: 'HS256', typ: 'JWT' };
  const signingInput = `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(payload))}`;
  return `${signingInput}.${b64url(createHmac('sha256', secret).update(signingInput).digest())}`;
}

function tokenFor(subject: string, overrides: Record<string, unknown> = {}, secret = HS_SECRET): string {
  return signHs256({ sub: subject, iss: ISSUER, aud: AUDIENCE, exp: NOW + 900, ...overrides }, secret);
}

function hsConfig(): JwtVerificationConfig {
  return { issuer: ISSUER, audience: AUDIENCE, keys: new Map<string, KeyObject | string>([['k1', HS_SECRET]]) };
}

function providerEnv(): Record<string, string | undefined> {
  return { CATERCUBE_IDENTITY_PROVIDER: 'supabase', CATERCUBE_SUPABASE_JWT_ISSUER: ISSUER };
}

const labelled = createNonProductionDirectory();
const DIRECTORY: InMemoryPrincipalDirectory = labelled.directory;

/** The valid admin cookie the denial matrix waves at every failed bearer. */
const COOKIE_ADMIN: Principal = DEMO_PRINCIPALS.find((p) => p.id === 'demo_admin_1')!;

function resolve(opts: { authorizationHeader: string | null; cookiePrincipal?: Principal | null; revocations?: SessionRevocationStore }): RequestAccessOutcome {
  return resolveRequestAccess({
    authorizationHeader: opts.authorizationHeader,
    cookiePrincipal: opts.cookiePrincipal ?? null,
    env: providerEnv(),
    jwtConfig: hsConfig(),
    directory: DIRECTORY,
    directoryLabel: labelled.label,
    revocations: opts.revocations,
    nowEpochSeconds: NOW
  });
}

// -------------------------------------------------------------------------------------------------
// 1. Route inventory — every API route is enumerated, classified, and wired as classified
// -------------------------------------------------------------------------------------------------

/** The classified inventory. A route added, removed, or re-wired without reclassification fails here. */
const INVENTORY: Record<string, { mode: string; wiring: 'seam' | 'bearer-only' | 'cookie' | 'provider' }> = {
  'auth/me/route.ts': { mode: 'bearer-accepted user route (bearer token ONLY; cookies refused)', wiring: 'bearer-only' },
  'auth/otp/route.ts': { mode: 'intentionally cookie-less provider boundary (503 without a real provider)', wiring: 'provider' },
  'session/route.ts': { mode: 'intentionally cookie-only web session route (unchanged by instruction)', wiring: 'cookie' },
  'bookings/route.ts': { mode: 'bearer-accepted user route (GET list + POST preview/create)', wiring: 'seam' },
  'bookings/[id]/actions/route.ts': { mode: 'bearer-accepted user route (per-action authorizeAction)', wiring: 'seam' },
  'bookings/[id]/payments/route.ts': { mode: 'bearer-accepted user route (GET read + POST sandbox commands)', wiring: 'seam' },
  'escalations/route.ts': { mode: 'fail-closed admin route (bearer recognized, access denied)', wiring: 'seam' },
  'vendors/[id]/verify/route.ts': { mode: 'fail-closed admin route (bearer recognized, access denied)', wiring: 'seam' },
  'sandbox/reset/route.ts': { mode: 'fail-closed admin route (bearer recognized, access denied)', wiring: 'seam' }
};

/** Strip block and line comments so documentation cannot satisfy a wiring assertion. */
function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

function walkRoutes(dir: URL, prefix = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) found.push(...walkRoutes(new URL(`${entry.name}/`, dir), `${prefix}${entry.name}/`));
    else if (entry.isFile() && entry.name === 'route.ts') found.push(`${prefix}${entry.name}`);
  }
  return found;
}

describe('route inventory: every API route exists and is classified', () => {
  const apiRoot = new URL('../app/api/v1/', import.meta.url);

  it('the enumerated route files are exactly the classified inventory (no unclassified route)', () => {
    const found = walkRoutes(apiRoot).sort();
    const expected = Object.keys(INVENTORY).sort();
    assert.deepEqual(found, expected, 'a route appeared, disappeared, or was renamed without reclassification');
  });

  it('every bearer-recognized route resolves its caller through the shared seam and nothing else', () => {
    for (const [rel, spec] of Object.entries(INVENTORY)) {
      if (spec.wiring !== 'seam') continue;
      const src = stripComments(readFileSync(new URL(`../app/api/v1/${rel}`, import.meta.url), 'utf8'));
      assert.match(src, /resolveRequestPrincipal\(/, `${rel} must resolve credentials via the shared seam`);
      // Call sites only: a stale unused import (recorded as an audit observation) is hygiene, not
      // self-resolution — the guard must fire on resolution, not on a mention.
      assert.doesNotMatch(src, /verifySignedSessionToken\(|cookies\(/, `${rel} must not resolve credentials itself`);
    }
  });

  it('the session route stays cookie-only and imports no principal seam', () => {
    const src = stripComments(readFileSync(new URL('../app/api/v1/session/route.ts', import.meta.url), 'utf8'));
    assert.match(src, /cookies\(/, 'the session route is the cookie boundary');
    assert.doesNotMatch(src, /resolveRequestPrincipal|verifyCredential/, 'the session route must not gain bearer recognition');
  });

  it('auth/me stays bearer-token-only and never reads a cookie', () => {
    const src = stripComments(readFileSync(new URL('../app/api/v1/auth/me/route.ts', import.meta.url), 'utf8'));
    assert.match(src, /verifyCredential\(/, 'auth/me verifies the access token itself');
    assert.doesNotMatch(src, /cookies\(|resolveRequestPrincipal/, 'auth/me must refuse cookies and skip the cookie seam');
  });

  it('the OTP route talks only to the provider seam and resolves no principal and no cookie', () => {
    const src = stripComments(readFileSync(new URL('../app/api/v1/auth/otp/route.ts', import.meta.url), 'utf8'));
    assert.match(src, /createProviderOtpClient|requestOtp/, 'the OTP route delegates to the provider');
    assert.doesNotMatch(src, /resolveRequestPrincipal|cookies\(|Math\.random|randomInt/, 'no self-issued codes, no principal resolution');
    assert.match(src, /503/, 'an unconfigured provider must refuse with 503');
  });

  it('positive control: the wiring detectors actually detect violations', () => {
    const planted = 'const c = cookies(); verifySignedSessionToken(c);';
    assert.match(planted, /verifySignedSessionToken|cookies\(/, 'the seam-route cookie detector must fire on a violation');
    assert.match(stripComments('/* resolveRequestPrincipal( only in a comment */ const x = 1;'), /x = 1/);
    assert.doesNotMatch(stripComments('/* resolveRequestPrincipal( only in a comment */ const x = 1;'), /resolveRequestPrincipal/, 'comments must not satisfy the seam detector');
  });
});

// -------------------------------------------------------------------------------------------------
// 2. Consolidated resolver contract — the standing rule, asserted once for every bearer class
// -------------------------------------------------------------------------------------------------

describe('consolidated contract: bearer authority and no fall-through, for every bearer class', () => {
  it('every failed bearer class plus a valid admin cookie is refused with no principal attached', () => {
    const expired = `Bearer ${tokenFor(FIXTURE_SUBJECTS.client, { exp: NOW - 1 })}`;
    const badSig = `Bearer ${tokenFor(FIXTURE_SUBJECTS.client, {}, 'not-the-verification-secret')}`;
    const garbage = 'Bearer not-a-jwt';
    const revokedToken = tokenFor(FIXTURE_SUBJECTS.client, { session_id: 'sess-audit-revoked' });
    const revocations = new SessionRevocationStore();
    revocations.revoke('sess-audit-revoked', NOW + 900, NOW);
    for (const [name, header] of Object.entries({ expired, badSig, garbage, revoked: `Bearer ${revokedToken}` })) {
      const outcome = resolve({ authorizationHeader: header, cookiePrincipal: COOKIE_ADMIN, revocations });
      assert.equal(outcome.kind, 'refused', `${name} bearer must never fall through to the admin cookie`);
      assert.equal(outcome.kind === 'refused' && outcome.code, 'INVALID_TOKEN', `${name}: the documented verification-failure code`);
      assert.equal('principal' in outcome, false, `${name}: no principal is attached, so the admin cookie was not read`);
    }
  });

  it('a wrong credential scheme is refused with BEARER_REQUIRED, again with the admin cookie unread', () => {
    const outcome = resolve({ authorizationHeader: 'Basic dXNlcjpwYXNz', cookiePrincipal: COOKIE_ADMIN });
    assert.equal(outcome.kind, 'refused');
    assert.equal(outcome.kind === 'refused' && outcome.code, 'BEARER_REQUIRED');
  });

  it('with no header the admin cookie still works exactly as before (web flow preserved)', () => {
    const outcome = resolve({ authorizationHeader: null, cookiePrincipal: COOKIE_ADMIN });
    assert.equal(outcome.kind, 'authenticated');
    if (outcome.kind === 'authenticated') {
      assert.equal(outcome.mechanism, 'sandbox_cookie');
      assert.equal(outcome.principal.id, 'demo_admin_1');
    }
  });

  it('every mapped bearer subject resolves to its server-side principal and none is an admin', () => {
    const subjects = [FIXTURE_SUBJECTS.client, FIXTURE_SUBJECTS.secondClient, FIXTURE_SUBJECTS.vendorA, FIXTURE_SUBJECTS.vendorB, FIXTURE_SUBJECTS.supervisor, FIXTURE_SUBJECTS.fieldWorker];
    for (const sub of subjects) {
      const outcome = resolve({ authorizationHeader: `Bearer ${tokenFor(sub)}` });
      assert.equal(outcome.kind, 'authenticated', `${sub} must resolve through the directory`);
      if (outcome.kind === 'authenticated') {
        assert.equal(outcome.mechanism, 'bearer_token');
        assert.notEqual(outcome.principal.role, 'admin', 'the directory maps no admin subject (D-012 property)');
        assert.equal(DEMO_PRINCIPALS.some((p) => p.id === outcome.principal.id), true, 'the principal is a server-side fixture identity, not a token claim');
      }
    }
  });

  it('a forged admin role claim in the token changes nothing', () => {
    const legit = resolve({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client)}` });
    const forged = resolve({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.client, { role: 'admin', admin: true })}` });
    assert.equal(legit.kind, 'authenticated');
    assert.equal(forged.kind, 'authenticated');
    if (legit.kind === 'authenticated' && forged.kind === 'authenticated') {
      assert.equal(forged.principal.id, legit.principal.id);
      assert.equal(forged.principal.role, legit.principal.role);
      assert.notEqual(forged.principal.role, 'admin');
    }
  });

  it('unknown and suspended mapped subjects are unassigned even with an admin cookie present', () => {
    // A structurally VALID token whose subject the directory does not (or no longer) serves:
    // the bearer is authoritative, so the mapping decision replaces any cookie.
    const unknown = resolve({ authorizationHeader: `Bearer ${tokenFor('sb-user-not-in-directory')}`, cookiePrincipal: COOKIE_ADMIN });
    const suspended = resolve({ authorizationHeader: `Bearer ${tokenFor(FIXTURE_SUBJECTS.suspended)}`, cookiePrincipal: COOKIE_ADMIN });
    assert.equal(unknown.kind, 'unassigned');
    assert.equal(suspended.kind, 'unassigned');
  });

  it('with no Authorization header at all the request is unauthenticated even without a cookie', () => {
    assert.equal(resolve({ authorizationHeader: null }).kind, 'unauthenticated');
  });
});

// -------------------------------------------------------------------------------------------------
// 3. Production refusal — every fixture/mock path refuses to run where production is declared
// -------------------------------------------------------------------------------------------------

describe('production refusal: fixtures and mocks refuse production deployments', () => {
  it('the fixture directory refuses every production declaration even with the allow flag set', () => {
    const allow = { CATERCUBE_ALLOW_FIXTURE_DIRECTORY: 'true' };
    for (const env of [{ ...allow, VERCEL_ENV: 'production' }, { ...allow, EXPO_PUBLIC_DEPLOYMENT: 'production' }]) {
      assert.equal(resolveDirectoryForDeployment(env), null, 'a production-declared deployment must never serve fixtures to the bearer path');
    }
  });

  it('a declared preview or an undeclared local start may serve fixtures only via the explicit allow flag', () => {
    assert.equal(resolveDirectoryForDeployment({ VERCEL_ENV: 'preview' }), null, 'without the allow flag the directory is closed everywhere');
    assert.equal(resolveDirectoryForDeployment({ NODE_ENV: 'production' }), null, 'NODE_ENV alone is not an allow');
    const preview = resolveDirectoryForDeployment({ CATERCUBE_ALLOW_FIXTURE_DIRECTORY: 'true', VERCEL_ENV: 'preview' });
    assert.notEqual(preview, null, 'a deliberately synthetic preview is the documented sandbox use');
    const local = resolveDirectoryForDeployment({ CATERCUBE_ALLOW_FIXTURE_DIRECTORY: 'true', NODE_ENV: 'production' });
    assert.notEqual(local, null, 'next start forces NODE_ENV=production; the explicit allow is the documented local escape');
  });

  it('the session secret refuses every deployed environment without a real secret (fail-closed, D-015)', () => {
    const src = stripComments(readFileSync(new URL('./session.ts', import.meta.url), 'utf8'));
    assert.match(src, /VERCEL_ENV/, 'the deployed-environment check must exist');
    assert.match(src, /must be configured for any deployed environment/, 'the refusal message must exist');
    assert.doesNotMatch(src, /return DEFAULT_DEV_SECRET;\s*\}\s*return DEFAULT_DEV_SECRET;/, 'no unconditional dev-secret fallback');
  });

  it('with no provider configured the OTP boundary is closed (describeProvider says so, route returns 503)', () => {
    const provider = describeProvider({});
    assert.equal(provider.configured, false, 'no env means no provider');
  });

  it('payments can never leave the sandbox: the provider type is sandbox-only and the store uses the synthetic double', () => {
    const core = stripComments(readFileSync(new URL('../../../../packages/core/src/payments.ts', import.meta.url), 'utf8'));
    assert.match(core, /readonly isSandboxOnly: true/, 'the provider interface pins sandbox-only at the type level');
    assert.match(core, /Refusing to run: only a sandbox-only provider is permitted in this build\./, 'the runtime refusal exists');
    const store = stripComments(readFileSync(new URL('./store.ts', import.meta.url), 'utf8'));
    assert.equal(/process\.env\.(PAYMENT|STRIPE|RAZORPAY)|PAYMENT_WEBHOOK|STRIPE_|RAZORPAY_/.test(store), false, 'the store reads no payment-provider configuration');
    assert.match(store, /createSyntheticSandboxProvider\(\)/, 'payments run only against the in-process synthetic double');
  });

  it('positive control: the payment-provider leak detector actually detects violations', () => {
    assert.equal(/PAYMENT_|STRIPE|RAZORPAY/.test('const key = process.env.PAYMENT_WEBHOOK_SECRET;'), true);
  });
});

// -------------------------------------------------------------------------------------------------
// 4. Repository hygiene — no secret, no live path, no unintended egress surface
// -------------------------------------------------------------------------------------------------

describe('repository hygiene: nothing real is committed or reachable', () => {
  it('no .env file and no private key material is tracked in git', () => {
    const repoRoot = fileURLToPath(new URL('../../../../', import.meta.url));
    const tracked = execSync('git ls-files', { encoding: 'utf8', cwd: repoRoot }).split('\n').filter(Boolean);
    assert.equal(tracked.some((f) => /(^|\/)\.env$/.test(f)), false, '.env must never be committed');
    assert.equal(tracked.some((f) => /\.(pem|key)$/.test(f) && !/test|fixture|example/.test(f)), false, 'no private key material committed');
    assert.equal(tracked.some((f) => /(^|\/)\.env\.example$/.test(f)), true, 'the placeholder-only env template is the documented surface');
  });

  it('the committed env template carries placeholders only, never real values', () => {
    const src = readFileSync(new URL('../../../../.env.example', import.meta.url), 'utf8');
    for (const line of src.split('\n')) {
      if (/^[A-Z_]+=/.test(line)) {
        assert.doesNotMatch(line, /(sk_live|pk_live|service_role|ey[J ABCdefGHijklMNopQRstUVwxyz])/i, `suspicious value in .env.example: ${line}`);
      }
    }
  });

  it('the sandbox store reaches no network, filesystem, or environment from anywhere', () => {
    const store = readFileSync(new URL('./store.ts', import.meta.url), 'utf8');
    assert.equal(/fetch\(|XMLHttpRequest|WebSocket|axios|https?\.request|from ['"]fs['"]|require\(['"]fs['"]|writeFile|readFile/.test(store), false, 'no network or filesystem primitive in the store');
    assert.equal(/process\.env/.test(store), false, 'the store reads no environment');
    assert.equal(/SUPABASE|supabase/.test(store), false, 'the store holds no provider reference');
  });

  it('positive control: the reach detector actually detects violations', () => {
    const planted = 'const r = await fetch("https://provider.example");';
    assert.equal(/fetch\(|XMLHttpRequest|WebSocket|axios|https?\.request/.test(planted), true);
    assert.equal(/process\.env/.test('const s = process.env.SECRET;'), true);
  });
});
