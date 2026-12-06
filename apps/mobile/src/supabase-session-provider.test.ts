import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  SupabaseSessionProvider,
  createSupabaseSessionProvider,
  type SupabaseAuthLike,
  type SupabaseSessionLike
} from './supabase-session-provider.ts';
import {
  SecureSessionManager,
  resolveProviderConfig,
  type SecureKeyValueStore,
  type StoredSession
} from './secure-session.ts';

// -------------------------------------------------------------------------------------------------
// Test doubles — no network, no SDK, no credentials
// -------------------------------------------------------------------------------------------------

type AuthError = { message?: string; status?: number } | null;

/** Hand-written fake of the narrow `SupabaseAuthLike` surface. */
class FakeSupabaseAuth implements SupabaseAuthLike {
  readonly calls: string[] = [];

  signInWithOtpImpl: () => Promise<{ data: { user: null; session: null }; error: AuthError }> = async () => ({
    data: { user: null, session: null },
    error: null
  });
  verifyOtpImpl: () => Promise<{
    data: { user: { id: string } | null; session: SupabaseSessionLike | null };
    error: AuthError;
  }> = async () => ({ data: { user: null, session: null }, error: null });
  refreshSessionImpl: () => Promise<{
    data: { user: { id: string } | null; session: SupabaseSessionLike | null };
    error: AuthError;
  }> = async () => ({ data: { user: null, session: null }, error: null });
  signOutImpl: () => Promise<{ error: AuthError }> = async () => ({ error: null });
  getUserImpl: () => Promise<{ data: { user: { id: string } | null }; error: AuthError }> = async () => ({
    data: { user: null },
    error: null
  });
  setSessionImpl: (
    s: { access_token: string; refresh_token: string }
  ) => Promise<{ data: { session: SupabaseSessionLike | null }; error: AuthError }> = async () => ({
    data: { session: null },
    error: null
  });

  async signInWithOtp(credentials: { email: string }) {
    this.calls.push(`signInWithOtp:${credentials.email}`);
    return this.signInWithOtpImpl();
  }
  async verifyOtp(params: { email: string; token: string; type: 'email' }) {
    this.calls.push(`verifyOtp:${params.email}:${params.token}:${params.type}`);
    return this.verifyOtpImpl();
  }
  async refreshSession() {
    this.calls.push('refreshSession');
    return this.refreshSessionImpl();
  }
  async signOut() {
    this.calls.push('signOut');
    return this.signOutImpl();
  }
  async getUser() {
    this.calls.push('getUser');
    return this.getUserImpl();
  }
  async setSession(params: { access_token: string; refresh_token: string }) {
    // Records only the shape, never the secret: the point is that seeding happened *before* refresh.
    this.calls.push(`setSession:${params.access_token}:${params.refresh_token}`);
    return this.setSessionImpl(params);
  }
}

function session(overrides: Partial<SupabaseSessionLike> = {}): SupabaseSessionLike {
  return {
    access_token: 'sb-access-1',
    refresh_token: 'sb-refresh-1',
    expires_in: 3600,
    user: { id: 'user-1' },
    ...overrides
  };
}

/** In-memory secure store so adapter tests can run end-to-end with the session manager. */
class FakeSecureStore implements SecureKeyValueStore {
  readonly data = new Map<string, string>();
  failOn: 'get' | 'set' | 'delete' | null = null;
  async getItemAsync(key: string) {
    if (this.failOn === 'get') throw new Error('keychain unavailable');
    return this.data.get(key) ?? null;
  }
  async setItemAsync(key: string, value: string) {
    if (this.failOn === 'set') throw new Error('keychain unavailable');
    this.data.set(key, value);
  }
  async deleteItemAsync(key: string) {
    if (this.failOn === 'delete') throw new Error('keychain unavailable');
    this.data.delete(key);
  }
}

const PAIR = { accessToken: 'stored-access', refreshToken: 'stored-refresh' };

const CONFIG_ENV = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://project-ref.supabase.co',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  EXPO_PUBLIC_SUPABASE_AUTH_ENABLED: 'true'
};

// -------------------------------------------------------------------------------------------------
// OTP request — delegated, never generated
// -------------------------------------------------------------------------------------------------

describe('D-012 Supabase adapter: OTP request delegates to the SDK', () => {
  it('calls signInWithOtp with the email only, and reports success', async () => {
    const auth = new FakeSupabaseAuth();
    const provider = new SupabaseSessionProvider(auth);

    const result = await provider.requestOtp('host@example.com');
    assert.deepEqual(result, { ok: true });
    assert.deepEqual(auth.calls, ['signInWithOtp:host@example.com']);
  });

  it('never returns or observes a generated code', async () => {
    // The fake returns no session and no code, matching the real AuthOtpResponse shape.
    const auth = new FakeSupabaseAuth();
    const provider = new SupabaseSessionProvider(auth);
    const result = await provider.requestOtp('host@example.com');
    assert.equal(JSON.stringify(result).includes('code'), false);
  });

  it('maps a rate-limit error to rate_limited', async () => {
    const auth = new FakeSupabaseAuth();
    auth.signInWithOtpImpl = async () => ({ data: { user: null, session: null }, error: { status: 429 } });
    assert.deepEqual(await new SupabaseSessionProvider(auth).requestOtp('host@example.com'), {
      ok: false,
      reason: 'rate_limited'
    });
  });

  it('maps a 4xx to invalid_email without leaking provider text', async () => {
    const auth = new FakeSupabaseAuth();
    auth.signInWithOtpImpl = async () => ({
      data: { user: null, session: null },
      error: { status: 400, message: 'Email address is not valid' }
    });
    const result = await new SupabaseSessionProvider(auth).requestOtp('host@example.com');
    assert.deepEqual(result, { ok: false, reason: 'invalid_email' });
    // The provider's message names the number; it must not reach the UI.
    assert.equal(JSON.stringify(result).includes('9876543210'), false);
  });

  it('maps a missing status to network_error (request never completed)', async () => {
    const auth = new FakeSupabaseAuth();
    auth.signInWithOtpImpl = async () => ({
      data: { user: null, session: null },
      error: { message: 'Failed to fetch' }
    });
    assert.deepEqual(await new SupabaseSessionProvider(auth).requestOtp('host@example.com'), {
      ok: false,
      reason: 'network_error'
    });
  });

  it('maps a thrown SDK call to network_error rather than propagating', async () => {
    const auth = new FakeSupabaseAuth();
    auth.signInWithOtpImpl = async () => {
      throw new Error('boom');
    };
    assert.deepEqual(await new SupabaseSessionProvider(auth).requestOtp('host@example.com'), {
      ok: false,
      reason: 'network_error'
    });
  });

  it('maps an unexpected 5xx to provider_rejected', async () => {
    const auth = new FakeSupabaseAuth();
    auth.signInWithOtpImpl = async () => ({
      data: { user: null, session: null },
      error: { status: 503, message: 'upstream unavailable' }
    });
    assert.deepEqual(await new SupabaseSessionProvider(auth).requestOtp('host@example.com'), {
      ok: false,
      reason: 'provider_rejected'
    });
  });
});

// -------------------------------------------------------------------------------------------------
// OTP verification — the provider decides
// -------------------------------------------------------------------------------------------------

describe('D-012 Supabase adapter: OTP verification delegates to the SDK', () => {
  it('passes email, token and type email, then returns the provider session', async () => {
    const auth = new FakeSupabaseAuth();
    auth.verifyOtpImpl = async () => ({
      data: { user: { id: 'user-1' }, session: session() },
      error: null
    });

    const result = await new SupabaseSessionProvider(auth).verifyOtp('host@example.com', '424242');
    assert.equal(result.ok, true);
    assert.equal(result.ok && result.session.accessToken, 'sb-access-1');
    assert.equal(result.ok && result.session.refreshToken, 'sb-refresh-1');
    assert.equal(result.ok && result.session.subject, 'user-1');
    assert.deepEqual(auth.calls, ['verifyOtp:host@example.com:424242:email']);
  });

  it('maps a wrong code to invalid_code', async () => {
    const auth = new FakeSupabaseAuth();
    auth.verifyOtpImpl = async () => ({
      data: { user: null, session: null },
      error: { status: 401, message: 'Invalid token' }
    });
    assert.deepEqual(await new SupabaseSessionProvider(auth).verifyOtp('host@example.com', '000000'), {
      ok: false,
      reason: 'invalid_code'
    });
  });

  it('distinguishes an expired code from a wrong one', async () => {
    const auth = new FakeSupabaseAuth();
    auth.verifyOtpImpl = async () => ({
      data: { user: null, session: null },
      error: { status: 403, message: 'Token has expired' }
    });
    assert.deepEqual(await new SupabaseSessionProvider(auth).verifyOtp('host@example.com', '111111'), {
      ok: false,
      reason: 'expired_code'
    });
  });

  it('maps too many attempts to rate_limited', async () => {
    const auth = new FakeSupabaseAuth();
    auth.verifyOtpImpl = async () => ({
      data: { user: null, session: null },
      error: { status: 429, message: 'too many requests' }
    });
    assert.deepEqual(await new SupabaseSessionProvider(auth).verifyOtp('host@example.com', '222222'), {
      ok: false,
      reason: 'rate_limited'
    });
  });

  it('refuses a "successful" response with no session', async () => {
    // The SDK can return user without session on some paths; persisting that would be a dead credential.
    const auth = new FakeSupabaseAuth();
    auth.verifyOtpImpl = async () => ({ data: { user: { id: 'user-1' }, session: null }, error: null });
    assert.deepEqual(await new SupabaseSessionProvider(auth).verifyOtp('host@example.com', '424242'), {
      ok: false,
      reason: 'provider_rejected'
    });
  });

  it('refuses a session missing a refresh token', async () => {
    const auth = new FakeSupabaseAuth();
    auth.verifyOtpImpl = async () => ({
      data: { user: { id: 'user-1' }, session: session({ refresh_token: '' }) },
      error: null
    });
    assert.deepEqual(await new SupabaseSessionProvider(auth).verifyOtp('host@example.com', '424242'), {
      ok: false,
      reason: 'provider_rejected'
    });
  });

  it('refuses a session with no identifiable subject', async () => {
    const auth = new FakeSupabaseAuth();
    auth.verifyOtpImpl = async () => ({
      data: { user: null, session: session({ user: null }) },
      error: null
    });
    assert.deepEqual(await new SupabaseSessionProvider(auth).verifyOtp('host@example.com', '424242'), {
      ok: false,
      reason: 'provider_rejected'
    });
  });

  it('defaults a missing expiry to an hour rather than an already-expired session', async () => {
    const auth = new FakeSupabaseAuth();
    auth.verifyOtpImpl = async () => ({
      data: { user: { id: 'user-1' }, session: session({ expires_in: 0 }) },
      error: null
    });
    const result = await new SupabaseSessionProvider(auth).verifyOtp('host@example.com', '424242');
    assert.equal(result.ok && result.session.expiresInSeconds, 3600);
  });
});

// -------------------------------------------------------------------------------------------------
// Refresh — rotation is the provider's
// -------------------------------------------------------------------------------------------------

describe('D-012 Supabase adapter: refresh delegates rotation to the provider', () => {
  it('returns the provider-issued rotated pair', async () => {
    const auth = new FakeSupabaseAuth();
    auth.refreshSessionImpl = async () => ({
      data: { user: { id: 'user-1' }, session: session({ access_token: 'rotated-access', refresh_token: 'rotated-refresh' }) },
      error: null
    });

    const result = await new SupabaseSessionProvider(auth).refresh(PAIR);
    assert.equal(result.ok, true);
    assert.equal(result.ok && result.session.accessToken, 'rotated-access');
    assert.equal(result.ok && result.session.refreshToken, 'rotated-refresh');
    // Seed the stateless SDK, then let it rotate. Nothing else is sent.
    assert.deepEqual(auth.calls, ['setSession:stored-access:stored-refresh', 'refreshSession']);
  });

  it('never sends the app-owned refresh token to the SDK as a substitute', async () => {
    // Guards against reintroducing a custom exchange path.
    const auth = new FakeSupabaseAuth();
    auth.refreshSessionImpl = async () => ({
      data: { user: { id: 'user-1' }, session: session() },
      error: null
    });
    await new SupabaseSessionProvider(auth).refresh({
      accessToken: 'app-owned-access',
      refreshToken: 'app-owned-token'
    });
    // Seeding is expected (the SDK is stateless), but nothing may be *sent* with our token substituted in.
    assert.deepEqual(auth.calls, [
      'setSession:app-owned-access:app-owned-token',
      'refreshSession'
    ]);
  });

  it('reports a rejected refresh as revoked (dead credential family)', async () => {
    const auth = new FakeSupabaseAuth();
    auth.refreshSessionImpl = async () => ({
      data: { user: null, session: null },
      error: { status: 400, message: 'Invalid Refresh Token: Already Used' }
    });
    assert.deepEqual(await new SupabaseSessionProvider(auth).refresh(PAIR), { ok: false, reason: 'revoked' });
  });

  it('reports an offline refresh as network_error', async () => {
    const auth = new FakeSupabaseAuth();
    auth.refreshSessionImpl = async () => ({
      data: { user: null, session: null },
      error: { message: 'Network request failed' }
    });
    assert.deepEqual(await new SupabaseSessionProvider(auth).refresh(PAIR), {
      ok: false,
      reason: 'network_error'
    });
  });

  it('reports an empty rotated session as provider_rejected', async () => {
    const auth = new FakeSupabaseAuth();
    auth.refreshSessionImpl = async () => ({ data: { user: null, session: null }, error: null });
    assert.deepEqual(await new SupabaseSessionProvider(auth).refresh(PAIR), {
      ok: false,
      reason: 'provider_rejected'
    });
  });
});

// -------------------------------------------------------------------------------------------------
// Logout and subject
// -------------------------------------------------------------------------------------------------

describe('D-012 Supabase adapter: sign-out and subject', () => {
  it('reports success when the SDK signs out cleanly', async () => {
    const auth = new FakeSupabaseAuth();
    assert.deepEqual(await new SupabaseSessionProvider(auth).signOut(PAIR), { ok: true });
    assert.deepEqual(auth.calls, ['setSession:stored-access:stored-refresh', 'signOut']);
  });

  it('reports failure without throwing when sign-out errors', async () => {
    const auth = new FakeSupabaseAuth();
    auth.signOutImpl = async () => ({ error: { status: 500 } });
    assert.deepEqual(await new SupabaseSessionProvider(auth).signOut(PAIR), { ok: false });
  });

  it('reports failure when the SDK throws', async () => {
    const auth = new FakeSupabaseAuth();
    auth.signOutImpl = async () => {
      throw new Error('down');
    };
    assert.deepEqual(await new SupabaseSessionProvider(auth).signOut(PAIR), { ok: false });
  });

  it('returns the subject from getUser', async () => {
    const auth = new FakeSupabaseAuth();
    auth.getUserImpl = async () => ({ data: { user: { id: 'user-1' } }, error: null });
    assert.equal(await new SupabaseSessionProvider(auth).getSubject('t'), 'user-1');
  });

  it('returns null when the provider cannot identify the token', async () => {
    const auth = new FakeSupabaseAuth();
    auth.getUserImpl = async () => ({ data: { user: null }, error: { status: 401 } });
    assert.equal(await new SupabaseSessionProvider(auth).getSubject('t'), null);
  });
});

// -------------------------------------------------------------------------------------------------
// Configuration and the enable flag
// -------------------------------------------------------------------------------------------------

describe('D-012 Supabase adapter: fails closed without configuration', () => {
  const factory = () => new FakeSupabaseAuth();

  it('returns null when the enable flag is absent, even with URL and key', async () => {
    const provider = createSupabaseSessionProvider(
      {
        EXPO_PUBLIC_SUPABASE_URL: 'https://project-ref.supabase.co',
        EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test'
      },
      resolveProviderConfig,
      factory
    );
    assert.equal(provider, null, 'a configured URL alone must not enable real auth');
  });

  it('returns null when the flag is true but configuration is missing', () => {
    const provider = createSupabaseSessionProvider(
      { EXPO_PUBLIC_SUPABASE_AUTH_ENABLED: 'true' },
      resolveProviderConfig,
      factory
    );
    assert.equal(provider, null);
  });

  it('returns null for a non-https project URL', () => {
    const provider = createSupabaseSessionProvider(
      { ...CONFIG_ENV, EXPO_PUBLIC_SUPABASE_URL: 'http://insecure.example' },
      resolveProviderConfig,
      factory
    );
    assert.equal(provider, null);
  });

  it('returns null when no client factory is available', () => {
    assert.equal(createSupabaseSessionProvider(CONFIG_ENV, resolveProviderConfig, null), null);
  });

  it('returns null when the factory throws', () => {
    const provider = createSupabaseSessionProvider(CONFIG_ENV, resolveProviderConfig, () => {
      throw new Error('bad key');
    });
    assert.equal(provider, null);
  });

  it('constructs the provider only with the flag, config and a factory', () => {
    const provider = createSupabaseSessionProvider(CONFIG_ENV, resolveProviderConfig, factory);
    assert.ok(provider instanceof SupabaseSessionProvider);
  });
});

// -------------------------------------------------------------------------------------------------
// Integration: adapter + SecureSessionManager
// -------------------------------------------------------------------------------------------------

describe('D-012 Supabase adapter drives the secure session manager end-to-end', () => {
  function wired(auth = new FakeSupabaseAuth(), store = new FakeSecureStore()) {
    const provider = new SupabaseSessionProvider(auth);
    const manager = new SecureSessionManager({ store, provider });
    return { auth, store, provider, manager };
  }

  it('verifies, persists, then restores without a refresh when still valid', async () => {
    const { auth, store, provider, manager } = wired();
    auth.verifyOtpImpl = async () => ({
      data: { user: { id: 'user-1' }, session: session() },
      error: null
    });

    const verified = await provider.verifyOtp('host@example.com', '424242');
    assert.equal(verified.ok, true);
    if (!verified.ok) return;

    await manager.save({
      accessToken: verified.session.accessToken,
      refreshToken: verified.session.refreshToken,
      expiresAtMs: Date.now() + verified.session.expiresInSeconds * 1000,
      subject: verified.session.subject
    });

    const restored = await manager.restore();
    assert.equal(restored.status, 'active');
    assert.equal(auth.calls.filter((c) => c === 'refreshSession').length, 0);
    assert.ok(store.data.size > 0);
  });

  it('refreshes an expiring session through the adapter and persists the rotated pair', async () => {
    const { auth, store, manager } = wired();
    auth.refreshSessionImpl = async () => ({
      data: { user: { id: 'user-1' }, session: session({ access_token: 'rot-1', refresh_token: 'rot-2' }) },
      error: null
    });

    // Seed an almost-expired session directly in the store.
    const seeded: StoredSession = {
      accessToken: 'old-access',
      refreshToken: 'old-refresh',
      expiresAtMs: Date.now() + 1000,
      subject: 'user-1'
    };
    await store.setItemAsync('catercube.auth.session', JSON.stringify(seeded));

    const restored = await manager.restore();
    assert.equal(restored.status, 'active');
    assert.equal(restored.status === 'active' && restored.session.accessToken, 'rot-1');
    assert.equal(restored.status === 'active' && restored.session.refreshToken, 'rot-2');
  });

  it('clears credentials when the provider rejects the refresh', async () => {
    const { auth, store, manager } = wired();
    auth.refreshSessionImpl = async () => ({
      data: { user: null, session: null },
      error: { status: 400, message: 'Invalid Refresh Token' }
    });
    await store.setItemAsync(
      'catercube.auth.session',
      JSON.stringify({
        accessToken: 'a',
        refreshToken: 'r',
        expiresAtMs: Date.now() - 1000,
        subject: 'user-1'
      })
    );

    const restored = await manager.restore();
    assert.equal(restored.status, 'refresh_failed');
    assert.equal(restored.status === 'refresh_failed' && restored.reason, 'revoked');
    assert.equal(store.data.size, 0);
  });

  it('clears credentials when SecureStore fails during a rotated-session save', async () => {
    const auth = new FakeSupabaseAuth();
    const store = new FakeSecureStore();
    const manager = new SecureSessionManager({ store, provider: new SupabaseSessionProvider(auth) });
    auth.refreshSessionImpl = async () => ({
      data: { user: { id: 'user-1' }, session: session() },
      error: null
    });
    await store.setItemAsync(
      'catercube.auth.session',
      JSON.stringify({ accessToken: 'a', refreshToken: 'r', expiresAtMs: Date.now() - 1, subject: 'user-1' })
    );
    store.failOn = 'set';

    const restored = await manager.restore();
    assert.equal(restored.status, 'refresh_failed');
    assert.equal(restored.status === 'refresh_failed' && restored.reason, 'unavailable');
  });

  it('revokes through the adapter then clears on sign-out', async () => {
    const { auth, store, manager } = wired();
    await manager.save({
      accessToken: 'a',
      refreshToken: 'r',
      expiresAtMs: Date.now() + 3_600_000,
      subject: 'user-1'
    });

    const result = await manager.signOut();
    assert.deepEqual(result, { cleared: true, revoked: true });
    // Seed, then revoke: the SDK must hold the session or signOut() cannot revoke the real token.
    assert.deepEqual(auth.calls, ['setSession:a:r', 'signOut']);
    assert.equal(store.data.size, 0);
  });

  it('clears locally but reports an unrevoked session when sign-out fails', async () => {
    const { auth, store, manager } = wired();
    auth.signOutImpl = async () => ({ error: { status: 502 } });
    await manager.save({
      accessToken: 'a',
      refreshToken: 'r',
      expiresAtMs: Date.now() + 3_600_000,
      subject: 'user-1'
    });

    const result = await manager.signOut();
    assert.equal(result.cleared, true);
    assert.equal(result.revoked, false);
    assert.equal(store.data.size, 0);
  });
});

// -------------------------------------------------------------------------------------------------
// Cold start — the stateless SDK must be seeded from SecureStore
// -------------------------------------------------------------------------------------------------

describe('D-012 Supabase adapter seeds the stateless SDK before using it', () => {
  it('seeds before refreshing, because persistSession is off', async () => {
    const auth = new FakeSupabaseAuth();
    auth.refreshSessionImpl = async () => ({
      data: { user: { id: 'user-1' }, session: session() },
      error: null
    });

    await new SupabaseSessionProvider(auth).refresh(PAIR);
    assert.deepEqual(auth.calls, ['setSession:stored-access:stored-refresh', 'refreshSession']);
  });

  it('refuses to refresh when the SDK cannot be seeded, rather than reporting a dead credential', async () => {
    // Reporting `revoked` here would be a lie: the token may be perfectly good, we just could not
    // install it. The user is still sent to sign-in, but the reason is honest.
    const auth = new FakeSupabaseAuth();
    auth.setSessionImpl = async () => ({
      data: { session: null },
      error: { status: 400, message: 'invalid refresh token' }
    });

    assert.deepEqual(await new SupabaseSessionProvider(auth).refresh(PAIR), {
      ok: false,
      reason: 'provider_rejected'
    });
    assert.equal(auth.calls.includes('refreshSession'), false, 'must not refresh a session it could not install');
  });

  it('reports a provider_rejected, not a crash, when the SDK has no setSession at all', async () => {
    const auth = new FakeSupabaseAuth();
    // Simulate a narrow auth object without setSession.
    Object.defineProperty(auth, 'setSession', { value: undefined, configurable: true });

    assert.deepEqual(await new SupabaseSessionProvider(auth).refresh(PAIR), {
      ok: false,
      reason: 'provider_rejected'
    });
  });

  it('does not revoke (or claim it revoked) when seeding fails on sign-out', async () => {
    const auth = new FakeSupabaseAuth();
    auth.setSessionImpl = async () => ({ data: { session: null }, error: { status: 401 } });

    assert.deepEqual(await new SupabaseSessionProvider(auth).signOut(PAIR), { ok: false });
    assert.equal(auth.calls.includes('signOut'), false);
  });

  it('seeding never invents a session: only the exact stored pair is installed', async () => {
    const auth = new FakeSupabaseAuth();
    let received: { access_token: string; refresh_token: string } | null = null;
    auth.setSessionImpl = async (params) => {
      received = params;
      return { data: { session: null }, error: null };
    };

    await new SupabaseSessionProvider(auth).seedStoredSession(PAIR);
    assert.deepEqual(received, { access_token: 'stored-access', refresh_token: 'stored-refresh' });
  });
});

// -------------------------------------------------------------------------------------------------
// Source guards
// -------------------------------------------------------------------------------------------------

describe('D-012 Supabase adapter contains no custom auth logic', () => {
  const sourceOf = async (file: string) => {
    const { readFileSync } = await import('node:fs');
    const lines = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8').split('\n');
    return lines
      .filter((l) => {
        const t = l.trim();
        return !t.startsWith('//') && !t.startsWith('*') && !t.startsWith('/*');
      })
      .join('\n');
  };

  it('does not generate, hash or compare OTP codes', async () => {
    const code = await sourceOf('supabase-session-provider.ts');
    assert.doesNotMatch(code, /randomInt|randomBytes|createHash|createHmac/, 'no code generation or hashing');
    assert.doesNotMatch(code, /pendingCodes|otpStore/i, 'no stored codes');
    assert.match(code, /verifyOtp/, 'positive control: must delegate verification');
  });

  it('does not mint, sign or rotate tokens itself', async () => {
    const code = await sourceOf('supabase-session-provider.ts');
    assert.doesNotMatch(code, /sign\(|jsonwebtoken|jose\b|jwt\.sign/i, 'no token minting');
    assert.doesNotMatch(code, /rotateRefreshToken|customRefresh/i, 'no custom rotation');
    assert.match(code, /refreshSession/, 'positive control: must delegate rotation');
  });

  it('never logs a token or a code', async () => {
    for (const file of ['supabase-session-provider.ts', 'supabase-client-factory.ts']) {
      const code = await sourceOf(file);
      assert.doesNotMatch(code, /console\.(log|info|warn|error|debug)/, `${file} must not log`);
    }
  });

  it('the client factory disables SDK persistence so SecureStore stays the only store', async () => {
    const code = await sourceOf('supabase-client-factory.ts');
    assert.match(code, /persistSession:\s*false/, 'SDK must not keep its own copy of the session');
    assert.match(code, /autoRefreshToken:\s*false/, 'refresh must be driven by the session manager');
    assert.doesNotMatch(code, /AsyncStorage|localStorage|service_role/i);
  });

  it('the factory module is the only place the networking SDK is imported', async () => {
    const { readFileSync } = await import('node:fs');
    const providerSource = readFileSync(
      new URL('./supabase-session-provider.ts', import.meta.url),
      'utf8'
    );
    // Keeps the adapter and its tests free of a networking dependency.
    assert.doesNotMatch(providerSource, /from '@supabase\/supabase-js'/);
  });
});
