import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createHmac,
  generateKeyPairSync,
  sign as cryptoSign,
  type KeyObject
} from 'node:crypto';
import {
  MockSmsSender,
  Msg91SmsSender,
  InMemoryPrincipalDirectory,
  OtpSendLimiter,
  SessionRevocationStore,
  credentialFingerprint,
  describeProvider,
  normalizeIndianPhone,
  resolvePrincipal,
  verifyCredential,
  buildJwtConfig,
  createProviderOtpClient,
  SupabaseOtpClient,
  type ProviderOtpClient,
  type FetchLike,
  verifyJwt,
  type JwtVerificationConfig,
  type PrincipalRecord
} from './identity-provider.ts';
import { authorizeAction, DEMO_PRINCIPALS } from '@catercube/core';

import {
  getRawBookingForReview,
  listScopedBookingsForPrincipal,
  resetSandboxState
} from './store.ts';

// -------------------------------------------------------------------------------------------------
// Helpers
// -------------------------------------------------------------------------------------------------

const HS_SECRET = 'test-hs256-secret-at-least-32-bytes-long!!!!';
const ISSUER = 'https://project-ref.supabase.co/auth/v1';
const AUDIENCE = 'authenticated';

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function signHs256(
  payload: Record<string, unknown>,
  opts: { secret?: string; kid?: string; alg?: string } = {}
): string {
  const header = { alg: opts.alg ?? 'HS256', typ: 'JWT', ...(opts.kid ? { kid: opts.kid } : {}) };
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

const NOW = 1_796_400_000; // fixed epoch seconds

function hsConfig(overrides: Partial<JwtVerificationConfig> = {}): JwtVerificationConfig {
  return {
    issuer: ISSUER,
    audience: AUDIENCE,
    keys: new Map<string, KeyObject | string>([['k1', HS_SECRET]]),
    ...overrides
  };
}

const DIRECTORY_RECORDS: PrincipalRecord[] = [
  {
    principalId: 'demo_client_1',
    providerSubject: 'sb-user-client-1',
    displayName: 'Priya Sharma (Event Host)',
    role: 'client',
    disabled: false
  },
  {
    principalId: 'demo_vendor_1',
    providerSubject: 'sb-user-vendor-1',
    displayName: 'Annapurna Caterers',
    role: 'vendor',
    vendorId: 'vendor_1',
    disabled: false
  },
  {
    principalId: 'demo_client_2',
    providerSubject: 'sb-user-client-2',
    displayName: 'Disabled Account',
    role: 'client',
    disabled: true
  }
];

function makeDirectory(): InMemoryPrincipalDirectory {
  return new InMemoryPrincipalDirectory(DIRECTORY_RECORDS);
}

// -------------------------------------------------------------------------------------------------
// JWT verification
// -------------------------------------------------------------------------------------------------

describe('D-012 credential verification: signature and claim checks', () => {
  it('accepts a correctly signed, in-date token and extracts the subject', () => {
    const token = signHs256({ sub: 'sb-user-client-1', iss: ISSUER, aud: AUDIENCE, exp: NOW + 900 });
    const result = verifyJwt(token, hsConfig(), NOW);
    assert.equal(result.ok, true);
    assert.equal(result.claims?.subject, 'sb-user-client-1');
  });

  it('verifies ES256 tokens (the algorithm Supabase issues with asymmetric keys)', () => {
    const token = signEs256({ sub: 'sb-user-client-1', iss: ISSUER, aud: AUDIENCE, exp: NOW + 900 });
    const config: JwtVerificationConfig = {
      issuer: ISSUER,
      audience: AUDIENCE,
      keys: new Map<string, KeyObject | string>([['k1', ES_PUBLIC]])
    };
    assert.equal(verifyJwt(token, config, NOW).ok, true);
  });

  it('rejects a tampered payload even though the signature is well-formed', () => {
    const token = signHs256({ sub: 'sb-user-client-1', exp: NOW + 900 });
    const [h, , s] = token.split('.');
    const forged = `${h}.${b64url(JSON.stringify({ sub: 'attacker', exp: NOW + 900 }))}.${s}`;
    const result = verifyJwt(forged, hsConfig(), NOW);
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'bad_signature');
  });

  it('rejects a token signed with the wrong secret', () => {
    const token = signHs256({ sub: 'sb-user-client-1', exp: NOW + 900 }, { secret: 'wrong-secret-wrong-secret-wrong-secret!!' });
    assert.equal(verifyJwt(token, hsConfig(), NOW).reason, 'bad_signature');
  });

  it('rejects an expired token', () => {
    const token = signHs256({ sub: 'sb-user-client-1', exp: NOW - 1 });
    assert.equal(verifyJwt(token, hsConfig(), NOW).reason, 'expired');
  });

  it('rejects a token with no expiry — a session credential must always expire', () => {
    const token = signHs256({ sub: 'sb-user-client-1', iss: ISSUER, aud: AUDIENCE });
    assert.equal(verifyJwt(token, hsConfig(), NOW).reason, 'expired');
  });

  it('rejects a not-yet-valid token', () => {
    const token = signHs256({ sub: 'sb-user-client-1', exp: NOW + 900, nbf: NOW + 600 });
    assert.equal(verifyJwt(token, hsConfig(), NOW).reason, 'not_yet_valid');
  });

  it('rejects the wrong issuer and the wrong audience', () => {
    assert.equal(
      verifyJwt(signHs256({ sub: 'u', iss: 'https://evil.example', exp: NOW + 900 }), hsConfig(), NOW).reason,
      'bad_issuer'
    );
    assert.equal(
      verifyJwt(signHs256({ sub: 'u', iss: ISSUER, aud: 'someone-else', exp: NOW + 900 }), hsConfig(), NOW).reason,
      'bad_audience'
    );
  });

  it('accepts an aud array containing the expected audience (RFC 7519 allows this)', () => {
    const token = signHs256({ sub: 'u', iss: ISSUER, aud: [AUDIENCE, 'other'], exp: NOW + 900 });
    assert.equal(verifyJwt(token, hsConfig(), NOW).ok, true);
  });

  it('rejects alg=none and unknown algorithms — the classic JWT bypass', () => {
    const header = b64url(JSON.stringify({ alg: 'none', typ: 'JWT' }));
    const payload = b64url(JSON.stringify({ sub: 'attacker', exp: NOW + 900 }));
    const unsigned = `${header}.${payload}.`;
    assert.equal(verifyJwt(unsigned, hsConfig(), NOW).ok, false);

    // Even a correctly-signed token is refused if the algorithm is not on the allowlist.
    const wrongAlg = signHs256({ sub: 'u', exp: NOW + 900 }, { alg: 'HS512' });
    assert.equal(verifyJwt(wrongAlg, hsConfig(), NOW).reason, 'disallowed_algorithm');
  });

  it('rejects malformed tokens without throwing', () => {
    for (const bad of ['', 'not-a-jwt', 'a.b', 'a.b.c', '....', 'x'.repeat(9000)]) {
      const result = verifyJwt(bad, hsConfig(), NOW);
      assert.equal(result.ok, false, `expected rejection for ${bad.slice(0, 12)}`);
    }
  });

  it('rejects a token whose kid has no configured key', () => {
    const token = signHs256({ sub: 'u', exp: NOW + 900 }, { kid: 'unknown-kid' });
    assert.equal(verifyJwt(token, hsConfig(), NOW).reason, 'bad_signature');
  });

  it('never includes the raw token in the returned reason', () => {
    const token = signHs256({ sub: 'u', exp: NOW - 1 });
    const result = verifyJwt(token, hsConfig(), NOW);
    assert.doesNotMatch(String(result.reason), /[A-Za-z0-9_-]{20,}/);
  });
});

// -------------------------------------------------------------------------------------------------
// Principal mapping — the security seam
// -------------------------------------------------------------------------------------------------

describe('D-012 Principal mapping comes from the server directory, never the token', () => {
  it('resolves a known subject to the directory principal', () => {
    const principal = resolvePrincipal(
      { subject: 'sb-user-client-1', expiresAt: NOW + 900 },
      makeDirectory()
    );
    assert.ok(principal);
    assert.equal(principal!.id, 'demo_client_1');
    assert.equal(principal!.role, 'client');
  });

  it('ignores a role claim in the token — a client cannot become an admin', () => {
    // An attacker who somehow obtains a valid token for their own subject must not be able to
    // escalate by adding claims. The directory decides the role.
    const principal = resolvePrincipal(
      {
        subject: 'sb-user-client-1',
        expiresAt: NOW + 900,
        // @ts-expect-error deliberately passing extra attacker-controlled claims
        role: 'admin',
        user_metadata: { role: 'admin' }
      },
      makeDirectory()
    );
    assert.equal(principal!.role, 'client');
  });

  it('denies an unknown subject', () => {
    assert.equal(
      resolvePrincipal({ subject: 'sb-user-nobody', expiresAt: NOW + 900 }, makeDirectory()),
      null
    );
  });

  it('denies a disabled account even with a perfectly valid token', () => {
    assert.equal(
      resolvePrincipal({ subject: 'sb-user-client-2', expiresAt: NOW + 900 }, makeDirectory()),
      null
    );
  });

  it('carries vendor scope from the directory so tenant scoping still works', () => {
    const principal = resolvePrincipal(
      { subject: 'sb-user-vendor-1', expiresAt: NOW + 900 },
      makeDirectory()
    );
    assert.equal(principal!.role, 'vendor');
    assert.equal(principal!.vendorId, 'vendor_1');
  });
});

// -------------------------------------------------------------------------------------------------
// The whole point: authorization is unchanged
// -------------------------------------------------------------------------------------------------

describe('D-012 the authorization boundary is unaffected by how the principal was proven', () => {
  it('gives identical authorizeAction results for a provider-derived and a sandbox principal', () => {
    // The same identity, reached two ways: from the bearer-token directory, and from the sandbox
    // fixture list. authorizeAction must not be able to tell the difference.
    resetSandboxState();
    const providerPrincipal = resolvePrincipal(
      { subject: 'sb-user-client-1', expiresAt: NOW + 900 },
      makeDirectory()
    )!;
    const sandboxPrincipal = DEMO_PRINCIPALS.find((p) => p.id === 'demo_client_1')!;

    // Identical identity fields is the precondition; if this ever fails the comparison is meaningless.
    assert.equal(providerPrincipal.id, sandboxPrincipal.id);
    assert.equal(providerPrincipal.role, sandboxPrincipal.role);

    // Raw records (not the least-privilege projection) so authorizeAction receives BookingRecord.
    const allBookings = [
      ...listScopedBookingsForPrincipal(sandboxPrincipal),
      ...listScopedBookingsForPrincipal(DEMO_PRINCIPALS.find((p) => p.id === 'demo_client_2')!)
    ]
      .map((view) => getRawBookingForReview(view.id))
      .filter((b): b is NonNullable<typeof b> => Boolean(b));
    assert.ok(allBookings.length > 0, 'fixtures should contain bookings');

    let comparisons = 0;
    for (const booking of allBookings) {
      for (const action of [
        'booking:read',
        'booking:assign_operations',
        'booking:vendor_decide',
        'booking:cancel'
      ] as const) {
        const providerResult = authorizeAction(providerPrincipal, action, booking);
        const sandboxResult = authorizeAction(sandboxPrincipal, action, booking);
        assert.equal(
          providerResult.allowed,
          sandboxResult.allowed,
          `authorization diverged for ${action} on ${booking.id}`
        );
        assert.equal(providerResult.reason, sandboxResult.reason);
        comparisons += 1;
      }
    }
    assert.ok(comparisons >= 8, 'expected a meaningful number of comparisons');
  });

  it('does not let a provider-derived client read another client booking (cross-tenant denial)', () => {
    resetSandboxState();
    const providerPrincipal = resolvePrincipal(
      { subject: 'sb-user-client-1', expiresAt: NOW + 900 },
      makeDirectory()
    )!;
    const foreignView = listScopedBookingsForPrincipal(
      DEMO_PRINCIPALS.find((p) => p.id === 'demo_client_2')!
    )[0];
    assert.ok(foreignView, 'need a booking owned by a different client');
    const foreignBooking = getRawBookingForReview(foreignView!.id);
    assert.ok(foreignBooking, 'raw booking should exist for the foreign view');
    const result = authorizeAction(providerPrincipal, 'booking:read', foreignBooking!);
    assert.equal(result.allowed, false);
    assert.match(result.reason, /not associated/i);
  });
});

// -------------------------------------------------------------------------------------------------
// Revocation
// -------------------------------------------------------------------------------------------------

describe('D-012 session revocation closes the JWT-expiry window', () => {
  it('rejects a still-valid token whose session was revoked', () => {
    const revocations = new SessionRevocationStore();
    const token = signHs256({
      sub: 'sb-user-client-1',
      iss: ISSUER,
      aud: AUDIENCE,
      exp: NOW + 900,
      session_id: 'session-abc'
    });
    const deps = { config: hsConfig(), directory: makeDirectory(), revocations };

    // Before revocation it works.
    assert.equal(verifyCredential(token, deps, NOW).ok, true);

    // Sign-out revokes the session; the JWT itself is still valid for another 15 minutes.
    revocations.revoke('session-abc', NOW + 900);
    const after = verifyCredential(token, deps, NOW + 1);
    assert.equal(after.ok, false);
    assert.equal(after.reason, 'revoked_session');
  });

  it('does not revoke unrelated sessions', () => {
    const revocations = new SessionRevocationStore();
    const token = signHs256({
      sub: 'sb-user-client-1',
      iss: ISSUER,
      aud: AUDIENCE,
      exp: NOW + 900,
      session_id: 'session-other'
    });
    revocations.revoke('session-abc', NOW + 900);
    assert.equal(
      verifyCredential(token, { config: hsConfig(), directory: makeDirectory(), revocations }, NOW).ok,
      true
    );
  });

  it('self-sweeps so the store cannot grow without bound', () => {
    const revocations = new SessionRevocationStore();
    for (let i = 0; i < 100; i += 1) {
      revocations.revoke(`session-${i}`, NOW + 10, NOW);
    }
    assert.equal(revocations.size, 100);
    // Once those tokens would have expired anyway, the entries are dropped.
    assert.equal(revocations.isRevoked('session-0', NOW + 11), false);
    assert.equal(revocations.size, 0);
  });

  it('caps entry count rather than growing unbounded', () => {
    const revocations = new SessionRevocationStore(5);
    for (let i = 0; i < 20; i += 1) {
      revocations.revoke(`session-${i}`, NOW + 10_000 + i, NOW);
    }
    assert.ok(revocations.size <= 5, `expected <= 5 entries, got ${revocations.size}`);
  });
});

// -------------------------------------------------------------------------------------------------
// OTP throttling and denial-of-wallet
// -------------------------------------------------------------------------------------------------

describe('D-012 OTP send throttling and spend ceiling', () => {
  it('normalises Indian numbers strictly and rejects everything else', () => {
    assert.equal(normalizeIndianPhone('9876543210'), '+919876543210');
    assert.equal(normalizeIndianPhone('+91 98765 43210'), '+919876543210');
    assert.equal(normalizeIndianPhone('09876543210'), '+919876543210');
    assert.equal(normalizeIndianPhone('919876543210'), '+919876543210');
    // Rejections: wrong country, wrong length, premium/service ranges, junk.
    for (const bad of ['1234567890', '5876543210', '+1 415 555 0100', '9876543', '+9198765432100', 'abc', '']) {
      assert.equal(normalizeIndianPhone(bad), null, `expected rejection: ${bad}`);
    }
  });

  it('enforces a per-number cooldown', () => {
    const limiter = new OtpSendLimiter({ perNumberCooldownSeconds: 60 });
    const t = 1_796_400_000_000;
    assert.equal(limiter.check('9876543210', '1.2.3.4', t).allowed, true);
    limiter.record('9876543210', '1.2.3.4', t);

    const second = limiter.check('9876543210', '1.2.3.4', t + 5_000);
    assert.equal(second.allowed, false);
    assert.equal(second.allowed === false && second.reason, 'cooldown');
    assert.equal(second.allowed === false && second.retryAfterSeconds, 55);

    assert.equal(limiter.check('9876543210', '1.2.3.4', t + 61_000).allowed, true);
  });

  it('caps sends per number per hour', () => {
    const limiter = new OtpSendLimiter({ perNumberCooldownSeconds: 1, perNumberHourlyCap: 3 });
    const t = 1_796_400_000_000;
    for (let i = 0; i < 3; i += 1) {
      assert.equal(limiter.check('9876543210', '1.2.3.4', t + i * 2_000).allowed, true);
      limiter.record('9876543210', '1.2.3.4', t + i * 2_000);
    }
    const blocked = limiter.check('9876543210', '1.2.3.4', t + 10_000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.allowed === false && blocked.reason, 'hourly_cap');
  });

  it('caps sends per IP per hour so one attacker cannot spray many numbers', () => {
    const limiter = new OtpSendLimiter({ perNumberCooldownSeconds: 0, perIpHourlyCap: 2 });
    const t = 1_796_400_000_000;
    limiter.record('9876543210', '9.9.9.9', t);
    limiter.record('9876543211', '9.9.9.9', t + 1_000);
    const blocked = limiter.check('9876543212', '9.9.9.9', t + 2_000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.allowed === false && blocked.reason, 'hourly_cap');
    // A different IP is unaffected.
    assert.equal(limiter.check('9876543212', '8.8.8.8', t + 2_000).allowed, true);
  });

  it('fails closed at the daily spend ceiling even when per-number and per-IP rules are evaded', () => {
    // The attack this defends against: many numbers, many IPs, all valid.
    const limiter = new OtpSendLimiter({
      perNumberCooldownSeconds: 0,
      perNumberHourlyCap: 100,
      perIpHourlyCap: 100,
      dailySendCap: 1000,
      paisePerOtp: 30,
      dailySpendCeilingPaise: 300 // => only 10 sends/day
    });
    assert.equal(limiter.dailyCeilingInSends, 10);

    const t = 1_796_400_000_000;
    let allowed = 0;
    for (let i = 0; i < 50; i += 1) {
      const phone = `98765432${String(i).padStart(2, '0')}`;
      const ip = `10.0.0.${i}`;
      if (limiter.check(phone, ip, t + i * 1000).allowed) {
        limiter.record(phone, ip, t + i * 1000);
        allowed += 1;
      }
    }
    assert.equal(allowed, 10, 'spend ceiling must stop sending after 10 OTPs');
    assert.equal(limiter.spendTodayPaise, 300);

    const blocked = limiter.check('9999999999', '1.1.1.1', t + 60_000);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.allowed === false && blocked.reason, 'daily_spend_ceiling');
  });

  it('resets the daily counter on a new day', () => {
    const limiter = new OtpSendLimiter({ dailySpendCeilingPaise: 60, paisePerOtp: 30 });
    const day1 = Date.UTC(2026, 11, 4, 10, 0, 0);
    limiter.record('9876543210', '1.2.3.4', day1);
    limiter.record('9876543211', '1.2.3.4', day1 + 1000);
    assert.equal(limiter.check('9876543212', '1.2.3.4', day1 + 2000).allowed, false);

    const day2 = day1 + 24 * 60 * 60 * 1000;
    assert.equal(limiter.check('9876543212', '1.2.3.4', day2).allowed, true);
  });
});

// -------------------------------------------------------------------------------------------------
// Providers and senders
// -------------------------------------------------------------------------------------------------

describe('D-012 provider selection fails closed', () => {
  it('reports unconfigured when nothing is set — no silent fallback', () => {
    const status = describeProvider({});
    assert.equal(status.mode, 'unconfigured');
    assert.equal(status.configured, false);
    assert.match(status.reason, /D-012/);
  });

  it('refuses "mock" as a product mode — a test double is never selectable by env var', () => {
    // Session 9 allowed CATERCUBE_IDENTITY_PROVIDER=mock to authenticate users. That made a test
    // double reachable in production by a typo, so it is now refused outright.
    for (const env of [
      { CATERCUBE_IDENTITY_PROVIDER: 'mock', NODE_ENV: 'development' },
      { CATERCUBE_IDENTITY_PROVIDER: 'mock', NODE_ENV: 'production' },
      { CATERCUBE_IDENTITY_PROVIDER: 'mock', CATERCUBE_ALLOW_MOCK_AUTH: 'true' },
      { CATERCUBE_IDENTITY_PROVIDER: 'mock', VERCEL_ENV: 'preview' }
    ]) {
      const status = describeProvider(env);
      assert.equal(status.mode, 'unconfigured');
      assert.equal(status.configured, false);
      assert.match(status.reason, /not a product mode/i);
    }
  });

  it('refuses supabase mode when keys are missing rather than degrading to sandbox', () => {
    const status = describeProvider({ CATERCUBE_IDENTITY_PROVIDER: 'supabase' });
    assert.equal(status.mode, 'unconfigured');
    assert.equal(status.configured, false);
    assert.match(status.reason, /Refusing to authenticate/i);
  });

  it('accepts supabase mode only when issuer and keys are supplied', () => {
    const status = describeProvider(
      { CATERCUBE_IDENTITY_PROVIDER: 'supabase' },
      { supabaseJwtIssuer: ISSUER, signingKeys: new Map([['k1', ES_PUBLIC]]) }
    );
    assert.equal(status.mode, 'supabase_jwt');
    assert.equal(status.configured, true);
  });

  it('derives the JWT config from env alone — the shape every route call site uses', () => {
    // Regression (Session 14): `describeProvider(env)` used to consult only an *injected* config,
    // which no production call site passes, so the provider was reported unconfigured even when the
    // environment held a valid issuer + JWKS. Proven against a running server: `buildJwtConfig(env)`
    // succeeded while `describeProvider(env)` refused, leaving bearer auth permanently impossible.
    // The injected-config form above must keep working (tests rely on it), but env-only must too.
    const env = {
      CATERCUBE_IDENTITY_PROVIDER: 'supabase',
      CATERCUBE_SUPABASE_JWT_ISSUER: ISSUER,
      CATERCUBE_SUPABASE_JWKS: JSON.stringify({
        keys: [{ ...(ES_PUBLIC.export({ format: 'jwk' }) as Record<string, unknown>), kid: 'k1' }]
      })
    };
    assert.ok(buildJwtConfig(env), 'precondition: the same env builds a JWT config');
    const status = describeProvider(env);
    assert.equal(status.mode, 'supabase_jwt');
    assert.equal(status.configured, true);

    // Incomplete env (issuer but no keys) must still refuse — the fix must not loosen the check.
    const incomplete = describeProvider({
      CATERCUBE_IDENTITY_PROVIDER: 'supabase',
      CATERCUBE_SUPABASE_JWT_ISSUER: ISSUER
    });
    assert.equal(incomplete.configured, false);
  });

  it('the mock sender records sends locally but refuses on a deployed environment', async () => {
    const local = new MockSmsSender({ NODE_ENV: 'development' });
    const result = await local.send({ phone: '+919876543210', code: '123456', dltTemplateId: 'tpl-1' });
    assert.equal(result.ok, true);
    assert.equal(local.sentCount, 1);

    const deployed = new MockSmsSender({ NODE_ENV: 'production', VERCEL_ENV: 'production' });
    const refused = await deployed.send({ phone: '+919876543210', code: '123456', dltTemplateId: 'tpl-1' });
    assert.equal(refused.ok, false);
    assert.equal(deployed.sentCount, 0);
  });

  it('the MSG91 sender refuses until real provider prerequisites exist', async () => {
    const sender = new Msg91SmsSender();
    const result = await sender.send({ phone: '+919876543210', code: '123456', dltTemplateId: 'tpl-1' });
    assert.equal(result.ok, false);
    assert.match(result.error!, /DLT|not enabled/i);
  });
});

// -------------------------------------------------------------------------------------------------
// End-to-end credential → principal
// -------------------------------------------------------------------------------------------------

describe('D-012 verifyCredential end-to-end', () => {
  it('returns a principal for a valid token from a known, enabled subject', () => {
    const token = signHs256({
      sub: 'sb-user-client-1',
      iss: ISSUER,
      aud: AUDIENCE,
      exp: NOW + 900,
      session_id: 's1'
    });
    const result = verifyCredential(
      token,
      { config: hsConfig(), directory: makeDirectory(), revocations: new SessionRevocationStore() },
      NOW
    );
    assert.equal(result.ok, true);
    assert.equal(result.principal?.id, 'demo_client_1');
  });

  it('returns no principal for a disabled account', () => {
    const token = signHs256({ sub: 'sb-user-client-2', iss: ISSUER, aud: AUDIENCE, exp: NOW + 900 });
    const result = verifyCredential(
      token,
      { config: hsConfig(), directory: makeDirectory(), revocations: new SessionRevocationStore() },
      NOW
    );
    assert.equal(result.ok, false);
    assert.equal(result.reason, 'unknown_principal');
    assert.equal(result.principal, undefined);
  });

  it('fingerprints a credential without storing it', () => {
    const token = signHs256({ sub: 'u', exp: NOW + 900 });
    const fp = credentialFingerprint(token);
    assert.equal(fp.length, 12);
    assert.equal(credentialFingerprint(token), fp, 'must be stable');
    assert.equal(token.includes(fp), false, 'must not leak the token');
  });
});


// -------------------------------------------------------------------------------------------------
// JWKS configuration parsing
// -------------------------------------------------------------------------------------------------

describe('D-012 JWKS configuration is parsed strictly', () => {
  const jwk = { ...(ES_PUBLIC.export({ format: 'jwk' }) as Record<string, unknown>), kid: 'k1' };

  it('builds a config from a valid JWKS document', () => {
    const config = buildJwtConfig({
      CATERCUBE_SUPABASE_JWT_ISSUER: ISSUER,
      CATERCUBE_SUPABASE_JWKS: JSON.stringify({ keys: [jwk] })
    });
    assert.ok(config);
    assert.equal(config!.issuer, ISSUER);
    assert.equal(config!.audience, 'authenticated');
    assert.deepEqual(config!.allowedAlgorithms, ['ES256']);
    // And the key actually verifies a real token.
    const token = signEs256({ sub: 'sb-user-client-1', iss: ISSUER, aud: AUDIENCE, exp: NOW + 900 });
    assert.equal(verifyJwt(token, config!, NOW).ok, true);
  });

  it('returns null when the issuer or keys are missing', () => {
    assert.equal(buildJwtConfig({}), null);
    assert.equal(buildJwtConfig({ CATERCUBE_SUPABASE_JWT_ISSUER: ISSUER }), null);
    assert.equal(
      buildJwtConfig({ CATERCUBE_SUPABASE_JWKS: JSON.stringify({ keys: [jwk] }) }),
      null
    );
  });

  it('returns null for malformed or empty key sets rather than authenticating anyone', () => {
    const base = { CATERCUBE_SUPABASE_JWT_ISSUER: ISSUER };
    assert.equal(buildJwtConfig({ ...base, CATERCUBE_SUPABASE_JWKS: 'not-json' }), null);
    assert.equal(buildJwtConfig({ ...base, CATERCUBE_SUPABASE_JWKS: '{"keys":[]}' }), null);
    assert.equal(buildJwtConfig({ ...base, CATERCUBE_SUPABASE_JWKS: '{"keys":[{"kid":"x"}]}' }), null);
  });

  it('ignores non-EC-P256 keys so an unexpected key type cannot weaken verification', () => {
    const rsa = generateKeyPairSync('rsa', { modulusLength: 2048 });
    const rsaJwk = { ...(rsa.publicKey.export({ format: 'jwk' }) as Record<string, unknown>), kid: 'r1' };
    const config = buildJwtConfig({
      CATERCUBE_SUPABASE_JWT_ISSUER: ISSUER,
      CATERCUBE_SUPABASE_JWKS: JSON.stringify({ keys: [rsaJwk] })
    });
    assert.equal(config, null, 'an RSA-only key set must not produce a verifier');
  });
});


// -------------------------------------------------------------------------------------------------
// Provider OTP client — delegation, not reimplementation
// -------------------------------------------------------------------------------------------------

describe('D-012 OTP is delegated to the provider, not reimplemented', () => {
  it('does not mint a client until the deployment is fully configured', () => {
    // This is the guard that keeps the endpoints at 503 instead of pretending to work.
    assert.equal(createProviderOtpClient({}), null);
    assert.equal(createProviderOtpClient({ CATERCUBE_SUPABASE_URL: 'https://x.supabase.co' }), null);
    assert.equal(
      createProviderOtpClient({ CATERCUBE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' }),
      null
    );
  });

  it('STILL returns null when both values are present but the explicit enable flag is absent', () => {
    // Enabling live sending is an owner decision requiring the project, an approved DLT template and
    // legal terms. A configured URL alone must not start sending billed SMS.
    const client = createProviderOtpClient({
      CATERCUBE_SUPABASE_URL: 'https://project-ref.supabase.co',
      CATERCUBE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_placeholder'
    });
    assert.equal(client, null);
  });

  it('constructs the client only with both values AND the explicit enable flag', () => {
    const client = createProviderOtpClient({
      CATERCUBE_SUPABASE_URL: 'https://project-ref.supabase.co',
      CATERCUBE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_placeholder',
      CATERCUBE_SUPABASE_OTP_ENABLED: 'true'
    });
    assert.ok(client instanceof SupabaseOtpClient);
  });

  it('a mock client can satisfy the port, proving the seam has no hidden provider coupling', async () => {
    // The whole point of the interface: a test double implements it and the route logic needs no
    // knowledge of Supabase.
    const calls: Array<{ kind: 'send' | 'verify'; phone: string; code?: string }> = [];
    const mock: ProviderOtpClient = {
      async requestOtp(phone) {
        calls.push({ kind: 'send', phone });
        return { ok: true, expiresInSeconds: 3600 }; // provider's 1h expiry, not our old 5 min
      },
      async verifyOtp(phone, code) {
        calls.push({ kind: 'verify', phone, code });
        // The mock provider — not our server — decides whether the code is right.
        if (code !== '424242') return { ok: false, session: { accessToken: '', refreshToken: '', expiresInSeconds: 0 } };
        return {
          ok: true,
          session: { accessToken: 'provider-access-token', refreshToken: 'provider-refresh-token', expiresInSeconds: 900 }
        };
      }
    };

    const sent = await mock.requestOtp('+919876543210');
    assert.equal(sent.ok, true);
    assert.equal(sent.expiresInSeconds, 3600);
    assert.deepEqual(calls[0], { kind: 'send', phone: '+919876543210' });

    const wrong = await mock.verifyOtp('+919876543210', '000000');
    assert.equal(wrong.ok, false);

    const right = await mock.verifyOtp('+919876543210', '424242');
    assert.equal(right.ok, true);
    assert.equal(right.session.accessToken, 'provider-access-token');
    // The refresh token is the provider's; we pass it through and never inspect or rotate it.
    assert.equal(right.session.refreshToken, 'provider-refresh-token');
  });

  it('the route source contains no OTP generation, code storage or code comparison', async () => {
    // Regression guard for the exact mistake Session 9 made. If someone reintroduces custom OTP
    // logic, this fails before it can become a second source of truth.
    const { readFileSync } = await import('node:fs');
    const rawSource = readFileSync(new URL('../app/api/v1/auth/otp/route.ts', import.meta.url), 'utf8');

    // Strip block comments first: the file legitimately *describes* the removed Session 9 logic in
    // prose, and a guard that cannot tell code from a comment is a guard nobody will trust.
    const source = rawSource.replace(/\/\*[\s\S]*?\*\//g, '');

    // No minting.
    assert.doesNotMatch(source, /randomInt|randomBytes|generateOtp|crypto\.randomUUID/);
    // No stored codes or attempt counters.
    assert.doesNotMatch(source, /pendingCodes|attempts\s*\+=|expiresAtMs/);
    // No TTL policy that would conflict with the provider's.
    assert.doesNotMatch(source, /OTP_TTL_MS|MAX_VERIFY_ATTEMPTS/);
    // No home-made comparison of a submitted code against a stored one.
    assert.doesNotMatch(source, /code\s*===\s*entry|entry\.code/);
    // And it must actually delegate.
    assert.match(source, /createProviderOtpClient/);
  });
});


// -------------------------------------------------------------------------------------------------
// Supabase client — provider-specific seam, mocked HTTP only
// -------------------------------------------------------------------------------------------------

describe('D-012 SupabaseOtpClient calls the provider endpoints (mocked HTTP, no network)', () => {
  /** Records calls and returns a canned response, so nothing leaves the process. */
  function mockFetch(
    respond: (url: string, body: Record<string, unknown>) => { status: number; payload: unknown }
  ): { fetchImpl: FetchLike; calls: Array<{ url: string; body: Record<string, unknown>; headers: Record<string, string> }> } {
    const calls: Array<{ url: string; body: Record<string, unknown>; headers: Record<string, string> }> = [];
    const fetchImpl: FetchLike = async (url, init) => {
      const body = JSON.parse(init?.body ?? '{}') as Record<string, unknown>;
      calls.push({ url, body, headers: init?.headers ?? {} });
      const { status, payload } = respond(url, body);
      return {
        ok: status >= 200 && status < 300,
        status,
        json: async () => payload
      };
    };
    return { fetchImpl, calls };
  }

  const base = { projectUrl: 'https://project-ref.supabase.co/', publishableKey: 'sb_publishable_test' };

  it('requests an OTP from /auth/v1/otp with the phone and no code of our own', async () => {
    const { fetchImpl, calls } = mockFetch(() => ({ status: 200, payload: {} }));
    const client = new SupabaseOtpClient({ ...base, fetchImpl });

    const result = await client.requestOtp('+919876543210');
    assert.equal(result.ok, true);
    // Provider's 1-hour guidance, not our old 5-minute TTL.
    assert.equal(result.expiresInSeconds, 3600);

    assert.equal(calls.length, 1);
    assert.equal(calls[0]!.url, 'https://project-ref.supabase.co/auth/v1/otp');
    assert.deepEqual(calls[0]!.body, { phone: '+919876543210' });
    // We must not send a code — the provider generates it.
    assert.equal('code' in calls[0]!.body, false);
    assert.equal('token' in calls[0]!.body, false);
  });

  it('sends the publishable key as apikey and bearer, never a service_role key', async () => {
    const { fetchImpl, calls } = mockFetch(() => ({ status: 200, payload: {} }));
    const client = new SupabaseOtpClient({ ...base, fetchImpl });
    await client.requestOtp('+919876543210');
    const headers = calls[0]!.headers;
    assert.equal(headers.apikey, 'sb_publishable_test');
    assert.equal(headers.authorization, 'Bearer sb_publishable_test');
    assert.doesNotMatch(JSON.stringify(headers), /service_role|sb_secret/);
  });

  it('verifies through /auth/v1/verify and returns the provider session unchanged', async () => {
    const { fetchImpl, calls } = mockFetch(() => ({
      status: 200,
      payload: {
        access_token: 'provider-access',
        refresh_token: 'provider-refresh',
        expires_in: 900,
        token_type: 'bearer'
      }
    }));
    const client = new SupabaseOtpClient({ ...base, fetchImpl });

    const result = await client.verifyOtp('+919876543210', '424242');
    assert.equal(result.ok, true);
    assert.equal(result.session.accessToken, 'provider-access');
    // Passed through, never rotated or exchanged by us.
    assert.equal(result.session.refreshToken, 'provider-refresh');
    assert.equal(result.session.expiresInSeconds, 900);

    assert.equal(calls[0]!.url, 'https://project-ref.supabase.co/auth/v1/verify');
    assert.deepEqual(calls[0]!.body, { phone: '+919876543210', token: '424242', type: 'sms' });
  });

  it('treats a rejected code as a plain failure, with an empty session', async () => {
    const { fetchImpl } = mockFetch(() => ({ status: 401, payload: { error: 'invalid' } }));
    const client = new SupabaseOtpClient({ ...base, fetchImpl });
    const result = await client.verifyOtp('+919876543210', '000000');
    assert.equal(result.ok, false);
    assert.equal(result.session.accessToken, '');
    assert.equal(result.session.refreshToken, '');
  });

  it('rejects a malformed or partial provider response rather than handing out half a session', async () => {
    for (const payload of [{}, { access_token: 'a' }, { refresh_token: 'r' }, null, 'nonsense']) {
      const { fetchImpl } = mockFetch(() => ({ status: 200, payload }));
      const client = new SupabaseOtpClient({ ...base, fetchImpl });
      const result = await client.verifyOtp('+919876543210', '424242');
      assert.equal(result.ok, false, `expected rejection for ${JSON.stringify(payload)}`);
      assert.equal(result.session.accessToken, '');
    }
  });

  it('fails closed on network errors instead of throwing at the route', async () => {
    const throwing: FetchLike = async () => {
      throw new Error('connection reset');
    };
    const client = new SupabaseOtpClient({ ...base, fetchImpl: throwing });
    assert.equal((await client.requestOtp('+919876543210')).ok, false);
    assert.equal((await client.verifyOtp('+919876543210', '424242')).ok, false);
  });

  it('does not retry a failed send — a retry loop can double-send billed SMS', async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      return { ok: false, status: 500, json: async () => ({}) };
    };
    const client = new SupabaseOtpClient({ ...base, fetchImpl });
    await client.requestOtp('+919876543210');
    assert.equal(attempts, 1, 'exactly one attempt, no automatic retry');
  });

  it('times out a hung provider rather than pinning the request open', async () => {
    const hanging: FetchLike = () => new Promise(() => {});
    const client = new SupabaseOtpClient({ ...base, fetchImpl: hanging, timeoutMs: 20 });
    const result = await client.requestOtp('+919876543210');
    assert.equal(result.ok, false);
  });
});
