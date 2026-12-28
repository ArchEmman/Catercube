import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  createHmac,
  generateKeyPairSync,
  sign as cryptoSign,
  type KeyObject
} from 'node:crypto';
import {
  SessionRevocationStore,
  InMemoryPrincipalDirectory,
  describeProvider,
  resolvePrincipal,
  verifyCredential,
  type JwtVerificationConfig,
  type PrincipalRecord
} from './identity-provider.ts';
import {
  FIXTURE_DIRECTORY_RECORDS,
  FIXTURE_SUBJECTS,
  NON_PRODUCTION_DIRECTORY,
  buildUnassignedResponse,
  buildWhoAmIResponse,
  createDirectory,
  createNonProductionDirectory,
  isKnownRole,
  outcomeForVerification,
  resolveDirectoryForDeployment,
  validateFixtureDirectory
} from './principal-directory.ts';
import {
  authorizeAction,
  DEMO_PRINCIPALS,
  DEMO_VENDORS,
  projectBookingForPrincipal,
  createInitialDemoBookings
} from '@catercube/core';

/**
 * D-012 — subject → role/tenant mapping, and the `/me` outcome mapping.
 *
 * Mocks only: locally generated keys, synthetic subjects, fixture directory. No provider account, no
 * credential, no network. The `/me` *decision* is tested here; the route file only wraps it in a
 * `NextResponse`, which is the one part that needs a Next request scope.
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

/** A valid token for one of the fixture subjects. */
function tokenFor(subject: string, overrides: Record<string, unknown> = {}): string {
  return signHs256({ sub: subject, iss: ISSUER, aud: AUDIENCE, exp: NOW + 900, ...overrides });
}

/** Run the same chain the route runs. */
function verify(
  token: string,
  opts: {
    directory?: InMemoryPrincipalDirectory;
    revocations?: SessionRevocationStore;
    now?: number;
    config?: JwtVerificationConfig;
  } = {}
) {
  return verifyCredential(
    token,
    {
      config: opts.config ?? hsConfig(),
      directory: opts.directory ?? createNonProductionDirectory().directory,
      revocations: opts.revocations ?? new SessionRevocationStore()
    },
    opts.now ?? NOW
  );
}

/** The fixture directory as the route would see it (labelled, non-production). */
function fixtureDirectory(): InMemoryPrincipalDirectory {
  return createNonProductionDirectory().directory;
}

// -------------------------------------------------------------------------------------------------
// Fixture integrity — the fixtures must be meaningful before anything they prove means anything
// -------------------------------------------------------------------------------------------------

describe('fixture directory is valid and explicitly non-production', () => {
  it('passes its own validation', () => {
    const problems = validateFixtureDirectory();
    assert.deepEqual(problems, [], `fixture problems: ${problems.join('; ')}`);
  });

  it('every resolvable principal is a real identity shared with the sandbox fixtures', () => {
    for (const record of FIXTURE_DIRECTORY_RECORDS) {
      if (record.disabled) {
        // A suspended record never yields a principal, so it must not be a second face of an active
        // account — that would make suspension and activity the same identity.
        const activeIds = FIXTURE_DIRECTORY_RECORDS.filter((r) => !r.disabled).map((r) => r.principalId);
        assert.equal(
          activeIds.includes(record.principalId),
          false,
          `${record.providerSubject} shares an id with an active account`
        );
        continue;
      }
      const demo = DEMO_PRINCIPALS.find((p) => p.id === record.principalId);
      assert.ok(demo, `${record.providerSubject} maps to an unknown identity`);
      assert.equal(demo!.role, record.role);
    }
  });

  it('vendor records point at real vendor fixtures (tenant scope is not invented)', () => {
    const vendors = FIXTURE_DIRECTORY_RECORDS.filter((r) => r.role === 'vendor');
    assert.ok(vendors.length >= 2, 'cross-tenant tests need at least two caterers');
    for (const record of vendors) {
      assert.ok(
        DEMO_VENDORS.some((v) => v.id === record.vendorId),
        `${record.providerSubject} points at unknown vendor ${record.vendorId}`
      );
    }
    const vendorIds = new Set(vendors.map((v) => v.vendorId));
    assert.equal(vendorIds.size, vendors.length, 'each vendor account must be its own tenant');
  });

  it('one account has exactly one provider subject', () => {
    const seen = new Map<string, string>();
    for (const record of FIXTURE_DIRECTORY_RECORDS) {
      assert.equal(seen.get(record.principalId), undefined, `${record.principalId} is mapped twice`);
      seen.set(record.principalId, record.providerSubject);
    }
  });

  it('is labelled as non-production, and the label says so in words', () => {
    assert.equal(NON_PRODUCTION_DIRECTORY.fixture, true);
    assert.match(NON_PRODUCTION_DIRECTORY.description, /non-production/i);
    assert.match(NON_PRODUCTION_DIRECTORY.description, /no real provider account/i);
  });

  it('the label is returned alongside the directory so a caller cannot ignore it', () => {
    const { directory, label } = createNonProductionDirectory();
    assert.ok(directory);
    assert.equal(label, NON_PRODUCTION_DIRECTORY);
  });

  it('validateFixtureDirectory catches a bad record rather than silently accepting it', () => {
    const broken: PrincipalRecord[] = [
      {
        principalId: 'not_a_fixture',
        providerSubject: 'sb-user-x',
        displayName: 'Ghost',
        role: 'client',
        disabled: false
      }
    ];
    assert.match(validateFixtureDirectory(broken).join(' '), /not a known fixture identity/);
  });

  it('validateFixtureDirectory rejects a vendor record without a tenant', () => {
    const broken: PrincipalRecord[] = [
      {
        principalId: 'demo_vendor_user_1',
        providerSubject: 'sb-user-x',
        displayName: 'No Tenant',
        role: 'vendor',
        disabled: false
      }
    ];
    assert.match(validateFixtureDirectory(broken).join(' '), /must carry a vendorId/);
  });
});

// -------------------------------------------------------------------------------------------------
// Directory deployment gate
// -------------------------------------------------------------------------------------------------

describe('the directory is never handed out for a production-looking deployment', () => {
  it('returns null when fixtures are not explicitly allowed', () => {
    assert.equal(resolveDirectoryForDeployment({}), null);
    assert.equal(resolveDirectoryForDeployment({ CATERCUBE_ALLOW_FIXTURE_DIRECTORY: 'false' }), null);
    assert.equal(resolveDirectoryForDeployment({ CATERCUBE_ALLOW_FIXTURE_DIRECTORY: '1' }), null);
  });

  it('returns the labelled fixture directory only when explicitly allowed off-production', () => {
    const resolved = resolveDirectoryForDeployment({
      CATERCUBE_ALLOW_FIXTURE_DIRECTORY: 'true',
      NODE_ENV: 'development'
    });
    assert.ok(resolved);
    assert.equal(resolved!.label?.fixture, true);
  });

  it('requires the explicit allow — production alone is not a way in', () => {
    // Without the flag, nothing is handed out anywhere. This is the deny-by-default property.
    for (const env of [
      { NODE_ENV: 'production' },
      { VERCEL_ENV: 'preview' },
      { NODE_ENV: 'development' }
    ]) {
      assert.equal(
        resolveDirectoryForDeployment(env),
        null,
        `must refuse without the flag: ${JSON.stringify(env)}`
      );
    }
  });

  it('refuses a declared production deployment even with the explicit allow', () => {
    // `VERCEL_ENV` / `EXPO_PUBLIC_DEPLOYMENT` are *declarations* of what the deployment is; those
    // are never overridable. `NODE_ENV` is not a declaration — `next start` forces it — so an
    // explicit allow is honoured there, exactly as the console does for sandbox sign-in.
    for (const env of [{ VERCEL_ENV: 'production' }, { EXPO_PUBLIC_DEPLOYMENT: 'production' }]) {
      assert.equal(
        resolveDirectoryForDeployment({ ...env, CATERCUBE_ALLOW_FIXTURE_DIRECTORY: 'true' }),
        null,
        `must refuse for ${JSON.stringify(env)}`
      );
    }
  });

  it('allows a Vercel preview to serve fixtures, matching the console', () => {
    const resolved = resolveDirectoryForDeployment({
      VERCEL_ENV: 'preview',
      NODE_ENV: 'production',
      CATERCUBE_ALLOW_FIXTURE_DIRECTORY: 'true'
    });
    assert.ok(resolved, 'a preview is a sandbox by definition, as it is for the console');
    assert.equal(resolved!.label?.fixture, true);
  });

  it('honours an explicit allow where NODE_ENV is production but nothing declares production', () => {
    // This is the local `next start` case, and the only way the bearer path can be exercised
    // outside a unit test. The directory stays labelled, so the response still says it is synthetic.
    const resolved = resolveDirectoryForDeployment({
      NODE_ENV: 'production',
      CATERCUBE_ALLOW_FIXTURE_DIRECTORY: 'true'
    });
    assert.ok(resolved);
    assert.equal(resolved!.label?.fixture, true);
  });
});

// -------------------------------------------------------------------------------------------------
// Mapped, unmapped, suspended
// -------------------------------------------------------------------------------------------------

describe('mapped subjects resolve to a role and tenant', () => {
  it('a client subject resolves to the client principal', () => {
    const result = verify(tokenFor(FIXTURE_SUBJECTS.client));
    assert.equal(result.ok, true);
    assert.equal(result.principal!.role, 'client');
    assert.equal(result.principal!.vendorId, undefined);
  });

  it('a vendor subject resolves with its tenant', () => {
    const result = verify(tokenFor(FIXTURE_SUBJECTS.vendorA));
    assert.equal(result.principal!.role, 'vendor');
    assert.equal(result.principal!.vendorId, 'demo_vendor_spice');
  });

  it('each vendor subject resolves to a different tenant', () => {
    const a = verify(tokenFor(FIXTURE_SUBJECTS.vendorA)).principal!;
    const b = verify(tokenFor(FIXTURE_SUBJECTS.vendorB)).principal!;
    assert.notEqual(a.vendorId, b.vendorId);
    assert.notEqual(a.id, b.id);
  });
});

describe('unmapped subjects stay unassigned', () => {
  it('a valid token for an unknown subject yields no principal', () => {
    const result = verify(tokenFor('sb-user-never-enrolled'));
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'unknown_principal');
    assert.equal(result.principal, undefined);
  });

  it('an unknown subject cannot be enrolled by sending a role in the token', () => {
    // The attack this blocks: mint/present a token with role=admin for a subject we do not know.
    // Verification ignores the claim entirely, so the subject is still unknown.
    for (const claim of [{ role: 'admin' }, { user_metadata: { role: 'admin' } }, { app_metadata: { role: 'admin' } }]) {
      const result = verify(tokenFor('sb-user-never-enrolled', claim));
      assert.equal(result.ok, false, `role claim ${JSON.stringify(claim)} must not enroll a user`);
      assert.equal(result.reason, 'unknown_principal');
    }
  });

  it('a mapped subject cannot elevate itself with a role claim', () => {
    // Same subject that legitimately resolves as a client, now claiming admin.
    const elevated = verify(tokenFor(FIXTURE_SUBJECTS.client, { role: 'admin' }));
    assert.equal(elevated.principal!.role, 'client', 'the directory decides, not the token');
  });

  it('a phone number in the token is not an identity input', () => {
    const result = verify(tokenFor('sb-user-not-in-directory', { phone: '+919876543210' }));
    assert.equal(result.ok, false, 'a phone number must not enrol an unknown subject');
    assert.equal(result.reason, 'unknown_principal');
  });
});

describe('suspended subjects stay unassigned', () => {
  it('a suspended account resolves to no principal', () => {
    const result = verify(tokenFor(FIXTURE_SUBJECTS.suspended));
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'unknown_principal');
  });

  it('suspension is what denies, not absence', () => {
    // The record exists; only `disabled` stops it. Proves an operator can revoke without deleting.
    const record = FIXTURE_DIRECTORY_RECORDS.find((r) => r.providerSubject === FIXTURE_SUBJECTS.suspended);
    assert.ok(record, 'the suspended record must exist in the directory');
    assert.equal(record!.disabled, true);

    const unsuspended: PrincipalRecord = { ...record!, disabled: false };
    const directory = new InMemoryPrincipalDirectory([unsuspended]);
    const result = resolvePrincipal({ subject: FIXTURE_SUBJECTS.suspended, expiresAt: NOW + 900 }, directory);
    assert.equal(result?.role, 'client', 'with the flag cleared the same record resolves');
    assert.equal(result?.id, 'suspended_client_account');
  });

  it('disabling an account takes effect on the next request, not the next token', () => {
    const directory = new InMemoryPrincipalDirectory(
      FIXTURE_DIRECTORY_RECORDS.map((r) =>
        r.providerSubject === FIXTURE_SUBJECTS.client ? { ...r, disabled: true } : r
      )
    );
    const token = tokenFor(FIXTURE_SUBJECTS.client);
    const result = verify(token, { directory });
    assert.equal(result.ok, false, 'the same still-valid token must stop working immediately');
  });
});

// -------------------------------------------------------------------------------------------------
// Invalid and expired tokens
// -------------------------------------------------------------------------------------------------

describe('invalid and expired credentials are refused', () => {
  it('refuses a malformed token', () => {
    const result = verify('not.a.jwt');
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'malformed_token');
  });

  it('refuses a token signed with the wrong key', () => {
    const forged = signHs256(
      { sub: FIXTURE_SUBJECTS.client, iss: ISSUER, aud: AUDIENCE, exp: NOW + 900 },
      { secret: 'a-different-secret-long-enough-to-sign!!' }
    );
    assert.equal(verify(forged).reason, 'bad_signature');
  });

  it('refuses a token whose payload was edited to a mapped subject', () => {
    const token = tokenFor(FIXTURE_SUBJECTS.client);
    const [header, , signature] = token.split('.');
    const swapped = `${header}.${b64url(
      JSON.stringify({ sub: FIXTURE_SUBJECTS.supervisor, iss: ISSUER, aud: AUDIENCE, exp: NOW + 900 })
    )}.${signature}`;
    assert.equal(verify(swapped).reason, 'bad_signature');
  });

  it('refuses an expired token even though the subject is mapped', () => {
    const expired = signHs256({
      sub: FIXTURE_SUBJECTS.client,
      iss: ISSUER,
      aud: AUDIENCE,
      exp: NOW - 1
    });
    assert.equal(verify(expired).reason, 'expired');
  });

  it('refuses a token for another project (wrong issuer)', () => {
    const foreign = signHs256({
      sub: FIXTURE_SUBJECTS.client,
      iss: 'https://someone-elses-project.supabase.co/auth/v1',
      aud: AUDIENCE,
      exp: NOW + 900
    });
    assert.equal(verify(foreign).reason, 'bad_issuer');
  });

  it('refuses a token minted for a different audience', () => {
    const wrongAud = signHs256({
      sub: FIXTURE_SUBJECTS.client,
      iss: ISSUER,
      aud: 'anon',
      exp: NOW + 900
    });
    assert.equal(verify(wrongAud).reason, 'bad_audience');
  });

  it('refuses an unsigned token (alg none)', () => {
    // With no signature segment the decoder rejects it as malformed before the algorithm allowlist
    // is consulted. Either reason is a refusal; what matters is that it never verifies.
    const unsigned = `${b64url(JSON.stringify({ alg: 'none', typ: 'JWT' }))}.${b64url(
      JSON.stringify({ sub: FIXTURE_SUBJECTS.client, iss: ISSUER, aud: AUDIENCE, exp: NOW + 900 })
    )}.`;
    const result = verify(unsigned);
    assert.equal(result.ok, false);
    assert.ok(
      ['malformed_token', 'disallowed_algorithm'].includes(result.reason!),
      `unsigned token refused as ${result.reason}`
    );
  });

  it('refuses an algorithm outside the allowlist even when a signature is present', () => {
    // A well-formed token claiming HS512 against an HS256 config must not be accepted on the basis
    // of its signature segment existing.
    const header = { alg: 'HS512', typ: 'JWT' };
    const signingInput = `${b64url(JSON.stringify(header))}.${b64url(
      JSON.stringify({ sub: FIXTURE_SUBJECTS.client, iss: ISSUER, aud: AUDIENCE, exp: NOW + 900 })
    )}`;
    const sig = createHmac('sha512', HS_SECRET).update(signingInput).digest();
    const result = verify(`${signingInput}.${b64url(sig)}`);
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'disallowed_algorithm');
  });

  it('refuses a revoked session on the next request', () => {
    const revocations = new SessionRevocationStore();
    const token = signHs256({
      sub: FIXTURE_SUBJECTS.client,
      iss: ISSUER,
      aud: AUDIENCE,
      exp: NOW + 900,
      session_id: 'session-abc'
    });
    assert.equal(verify(token, { revocations }).ok, true, 'valid before revocation');
    revocations.revoke('session-abc', NOW + 900, NOW);
    assert.equal(verify(token, { revocations }).reason, 'revoked_session');
  });

  it('accepts a real-shaped ES256 token, which is what Supabase actually issues', () => {
    const config: JwtVerificationConfig = {
      issuer: ISSUER,
      audience: AUDIENCE,
      keys: new Map<string, KeyObject | string>([['k1', ES_PUBLIC]])
    };
    const token = signEs256({ sub: FIXTURE_SUBJECTS.client, iss: ISSUER, aud: AUDIENCE, exp: NOW + 900 });
    const result = verify(token, { config });
    assert.equal(result.ok, true);
    assert.equal(result.principal!.role, 'client');
  });
});

// -------------------------------------------------------------------------------------------------
// Cross-tenant
// -------------------------------------------------------------------------------------------------

describe('cross-tenant access is denied by the existing authorization boundary', () => {
  const bookings = createInitialDemoBookings();

  function bookingsForVendor(vendorId: string) {
    return bookings.filter((b) => b.vendorId === vendorId);
  }

  it('the fixtures contain a booking owned by vendor A (so denial below is meaningful)', () => {
    // Known fixture gap: only vendor A has bookings, so cross-tenant denial is proven by vendor B
    // being refused vendor A's booking. The reverse direction has no data and is NOT claimed.
    assert.ok(bookingsForVendor('demo_vendor_spice').length > 0);
  });

  it('a vendor principal cannot read or decide another tenant’s booking', () => {
    // Vendor B attacks vendor A's booking: a genuinely different tenant, from a genuinely different
    // provider subject, resolved through the real directory.
    const principal = verify(tokenFor(FIXTURE_SUBJECTS.vendorB)).principal!;
    const otherTenantBookings = bookingsForVendor('demo_vendor_spice');
    assert.ok(otherTenantBookings.length > 0, 'the other tenant must have a booking to attempt');
    assert.notEqual(principal.vendorId, 'demo_vendor_spice');

    for (const booking of otherTenantBookings) {
      assert.equal(authorizeAction(principal, 'booking:read', booking).allowed, false);
      assert.equal(authorizeAction(principal, 'booking:vendor_decide', booking).allowed, false);
      assert.equal(
        projectBookingForPrincipal(principal, booking),
        null,
        'the booking must not even be projected, let alone mutated'
      );
    }
  });

  it('a vendor principal can act on its own tenant’s booking', () => {
    // The positive control: denial above must come from tenant scope, not from a blanket refusal.
    const principal = verify(tokenFor(FIXTURE_SUBJECTS.vendorA)).principal!;
    const own = bookingsForVendor(principal.vendorId!);
    assert.ok(own.length > 0);
    assert.equal(authorizeAction(principal, 'booking:read', own[0]!).allowed, true);
    assert.ok(projectBookingForPrincipal(principal, own[0]!));
  });

  it('a client cannot reach another client’s booking', () => {
    const principal = verify(tokenFor(FIXTURE_SUBJECTS.client)).principal!;
    const others = bookings.filter((b) => b.clientId !== principal.id);
    assert.ok(others.length > 0);
    for (const booking of others) {
      assert.equal(authorizeAction(principal, 'booking:read', booking).allowed, false);
      assert.equal(projectBookingForPrincipal(principal, booking), null);
    }
  });

  it('a field worker cannot reach an unassigned job, but can reach an assigned one', () => {
    const principal = verify(tokenFor(FIXTURE_SUBJECTS.fieldWorker)).principal!;
    // `authorizeAction` keys field access on the *booking's* `assignedFieldWorkerIds`, not on any
    // list carried by the principal — so the assignment lives with the booking and cannot be
    // influenced by the caller.
    const unassigned = bookings.filter((b) => !b.assignedFieldWorkerIds.includes(principal.id));
    const assigned = bookings.filter((b) => b.assignedFieldWorkerIds.includes(principal.id));
    assert.ok(unassigned.length > 0, 'there must be a job this worker is not on');
    assert.ok(assigned.length > 0, 'and one they are, or the denial proves nothing');

    for (const booking of unassigned) {
      assert.equal(authorizeAction(principal, 'booking:read', booking).allowed, false);
      assert.equal(authorizeAction(principal, 'booking:update_field_stage', booking).allowed, false);
    }
    // Positive control against the same action, so the denial is about assignment.
    assert.equal(authorizeAction(principal, 'booking:read', assigned[0]!).allowed, true);
  });
});

// -------------------------------------------------------------------------------------------------
// The /me outcome mapping
// -------------------------------------------------------------------------------------------------

describe('/me outcome mapping', () => {
  const label = NON_PRODUCTION_DIRECTORY;

  it('a mapped principal produces a 200 carrying the principal', () => {
    const principal = verify(tokenFor(FIXTURE_SUBJECTS.client)).principal!;
    const outcome = outcomeForVerification({ ok: true, principal }, label);

    assert.equal(outcome.status, 200);
    assert.ok('principal' in outcome.body);
    assert.equal(outcome.body.authenticated, true);
    if ('principal' in outcome.body) {
      assert.deepEqual(outcome.body.principal, principal);
      assert.equal(outcome.body.mechanism, 'bearer_token');
      assert.equal(outcome.body.directory.fixture, true);
    }
  });

  it('an unmapped subject produces a principal-free 200 marked unassigned', () => {
    const outcome = outcomeForVerification({ ok: false, reason: 'unknown_principal' }, label);

    assert.equal(outcome.status, 200);
    assert.equal(outcome.body.authenticated, true);
    assert.ok('unassigned' in outcome.body);
    if ('unassigned' in outcome.body) {
      assert.equal(outcome.body.principal, null);
      assert.equal(outcome.body.reason, 'unknown_or_suspended');
    }
    // The critical property: no privileged data leaks into the unassigned body.
    const serialised = JSON.stringify(outcome.body);
    assert.doesNotMatch(serialised, /admin|vendor|supervisor|field_worker/);
  });

  it('every credential failure produces the same generic 401', () => {
    const reasons = [
      'malformed_token',
      'bad_signature',
      'expired',
      'not_yet_valid',
      'bad_issuer',
      'bad_audience',
      'disallowed_algorithm',
      'revoked_session'
    ];
    const bodies = reasons.map((reason) => {
      const outcome = outcomeForVerification({ ok: false, reason }, label);
      assert.equal(outcome.status, 401, `${reason} must be 401`);
      return JSON.stringify(outcome.body);
    });
    assert.equal(new Set(bodies).size, 1, 'failures must be indistinguishable to the caller');
  });

  it('a 401 body carries no principal, role or tenant', () => {
    const outcome = outcomeForVerification({ ok: false, reason: 'bad_signature' }, label);
    const serialised = JSON.stringify(outcome.body);
    assert.doesNotMatch(serialised, /principal|role|vendorId|admin/);
  });

  it('marks a labelled fixture directory so the app can say the mapping is synthetic', () => {
    const principal = verify(tokenFor(FIXTURE_SUBJECTS.client)).principal!;
    const outcome = outcomeForVerification({ ok: true, principal }, label);
    assert.ok('principal' in outcome.body);
    if ('principal' in outcome.body) {
      assert.equal(outcome.body.directory.fixture, true);
      assert.match(outcome.body.directory.description, /non-production/i);
    }
  });

  it('does not claim fixtures when a real directory supplied the record', () => {
    const real = createDirectory([
      {
        principalId: 'demo_client_1',
        providerSubject: FIXTURE_SUBJECTS.client,
        displayName: 'Priya Sharma',
        role: 'client',
        disabled: false
      }
    ]);
    const outcome = outcomeForVerification(
      { ok: true, principal: { id: 'demo_client_1', name: 'Priya Sharma', role: 'client' } },
      real.label
    );
    assert.ok('principal' in outcome.body);
    if ('principal' in outcome.body) {
      assert.equal(outcome.body.directory.fixture, false);
    }
  });

  it('buildWhoAmIResponse passes the principal through unchanged', () => {
    const principal = verify(tokenFor(FIXTURE_SUBJECTS.vendorA)).principal!;
    const response = buildWhoAmIResponse(principal, label);
    assert.deepEqual(response.principal, principal, 'this layer must not reinterpret a role');
    assert.equal(response.principal.vendorId, 'demo_vendor_spice');
  });

  it('buildUnassignedResponse never includes a principal field with a value', () => {
    for (const l of [label, null]) {
      const response = buildUnassignedResponse(l);
      assert.equal(response.principal, null);
      assert.equal(response.unassigned, true);
    }
  });
});

// -------------------------------------------------------------------------------------------------
// Provider availability — the API-unavailable cases
// -------------------------------------------------------------------------------------------------

describe('an unavailable provider yields 503, never a fallback identity', () => {
  it('is unconfigured with no provider named', () => {
    const status = describeProvider({});
    assert.equal(status.configured, false);
  });

  it('refuses CATERCUBE_IDENTITY_PROVIDER=mock as a product mode', () => {
    const status = describeProvider({ CATERCUBE_IDENTITY_PROVIDER: 'mock' });
    assert.equal(status.configured, false);
    assert.match(status.reason ?? '', /not a product mode/i);
  });

  it('is incomplete with a provider named but no keys', () => {
    assert.equal(describeProvider({ CATERCUBE_IDENTITY_PROVIDER: 'supabase' }).configured, false);
  });

  it('no directory means the bearer path is closed', () => {
    // A deployment with a provider but no directory cannot map a subject, so it must not authenticate.
    assert.equal(resolveDirectoryForDeployment({ NODE_ENV: 'production' }), null);
  });

  it('a failed verification never produces a sandbox principal', () => {
    // The exact regression this file exists to prevent, asserted directly.
    const result = verify(tokenFor('sb-user-never-enrolled'));
    assert.equal(result.principal, undefined);
    assert.equal(result.ok, false);
    // And nothing in the refusal resembles a fixture identity.
    assert.doesNotMatch(JSON.stringify(result), /demo_/);
  });
});

// -------------------------------------------------------------------------------------------------
// Authorization is unchanged by how the principal was proven
// -------------------------------------------------------------------------------------------------

describe('the provider path produces a principal the existing boundary treats identically', () => {
  beforeEach(() => {
    // No global state is mutated here; the hook exists to make that explicit if it ever changes.
  });

  it('a bearer-resolved principal and the matching sandbox principal authorize identically', () => {
    const bookings = createInitialDemoBookings();
    for (const subject of [
      FIXTURE_SUBJECTS.client,
      FIXTURE_SUBJECTS.vendorA,
      FIXTURE_SUBJECTS.supervisor,
      FIXTURE_SUBJECTS.fieldWorker
    ]) {
      const providerPrincipal = verify(tokenFor(subject)).principal!;
      const sandboxPrincipal = DEMO_PRINCIPALS.find((p) => p.id === providerPrincipal.id);
      assert.ok(sandboxPrincipal, `${subject} must correspond to a sandbox identity`);
      assert.equal(sandboxPrincipal!.role, providerPrincipal.role);
      assert.equal(sandboxPrincipal!.vendorId, providerPrincipal.vendorId);

      for (const booking of bookings) {
        for (const action of [
          'booking:read',
          'booking:vendor_decide',
          'booking:update_field_stage',
          'booking:cancel'
        ] as const) {
          const a = authorizeAction(providerPrincipal, action, booking);
          const b = authorizeAction(sandboxPrincipal!, action, booking);
          assert.equal(a.allowed, b.allowed, `${subject} ${action} allowed must match`);
          assert.equal(a.reason, b.reason, `${subject} ${action} reason must match`);
        }
      }
    }
  });

  it('isKnownRole accepts exactly the closed set', () => {
    for (const role of ['client', 'vendor', 'field_worker', 'supervisor', 'admin']) {
      assert.equal(isKnownRole(role), true);
    }
    for (const notRole of ['root', 'Admin', '', 'superuser']) {
      assert.equal(isKnownRole(notRole), false);
    }
  });
});
