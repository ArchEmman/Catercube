import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { SupabaseSessionProvider, type SupabaseAuthLike, type SupabaseSessionLike } from './supabase-session-provider.ts';
import { SecureSessionManager, type SecureKeyValueStore, type StoredSession } from './secure-session.ts';
import { createSessionShell } from './session-shell.ts';
import { initialSignInState, phaseFromRestore, type SignInState } from './signin-flow.ts';

/**
 * Session 27 — the mock-only end-to-end suite for the **email OTP** sign-in flow.
 *
 * The owner superseded the MSG91/SMS direction: Supabase Auth is now reached over **email** OTP and
 * remains the sole OTP generator and verifier. This suite walks the whole flow with local doubles
 * only — a hand-written fake of the narrow `SupabaseAuthLike` SDK surface, an in-memory stand-in for
 * the SecureStore, and a fake fetch for the CaterCube API — so **no request ever leaves the process,
 * no provider is contacted, and no real email is ever sent.**
 *
 * The mandated coverage, one suite per behaviour:
 *   1. **request** — the code request carries the normalised email only, and nothing else;
 *   2. **verification** — the code is verified by the provider and the session lands in secure storage;
 *   3. **resend** — a second request works, and a rate-limited request fails honestly;
 *   4. **errors** — every classified failure leaves no session behind;
 *   5. **session restore** — a stored session resumes, and a dead one clears with a specific notice;
 *   6. **unmapped users** — a signed-in subject the server has not mapped stays on the pending-role
 *      path, with the access token sent as the only credential.
 *
 * Preserved invariants this suite re-proves after the channel migration: SecureStore remains the only
 * session store; the server resolves the subject to a `Principal` (the app never self-assigns); unknown
 * users are fail-closed (`unassigned`); demo identities stay a separate sandbox-only surface (they are
 * never reachable from this flow — `resolveSignInMode` is pinned in `signin-flow.test.ts`).
 */

// -------------------------------------------------------------------------------------------------
// Doubles
// -------------------------------------------------------------------------------------------------

const NOW = 1_796_400_000_000;
const EMAIL = 'host@example.com';
const SUBJECT = 'supabase-user-1';

type AuthError = { message?: string; status?: number } | null;

class FakeAuth implements SupabaseAuthLike {
  readonly calls: string[] = [];

  signInWithOtpImpl: (credentials: { email: string }) => Promise<{ data: { user: null; session: null }; error: AuthError }> =
    async () => ({ data: { user: null, session: null }, error: null });

  verifyOtpImpl: (params: { email: string; token: string; type: string }) => Promise<{
    data: { user: { id: string } | null; session: SupabaseSessionLike | null };
    error: AuthError;
  }> = async () => ({
    data: {
      user: { id: SUBJECT },
      session: { access_token: 'at-1', refresh_token: 'rt-1', expires_in: 3600, user: { id: SUBJECT } }
    },
    error: null
  });

  refreshSessionImpl: () => Promise<{
    data: { user: { id: string } | null; session: SupabaseSessionLike | null };
    error: AuthError;
  }> = async () => ({
    data: {
      user: { id: SUBJECT },
      session: { access_token: 'at-2', refresh_token: 'rt-2', expires_in: 3600, user: { id: SUBJECT } }
    },
    error: null
  });

  signOutImpl: () => Promise<{ error: AuthError }> = async () => ({ error: null });
  getUserImpl: () => Promise<{ data: { user: { id: string } | null }; error: AuthError }> = async () => ({
    data: { user: { id: SUBJECT } },
    error: null
  });
  setSessionImpl: (s: { access_token: string; refresh_token: string }) => Promise<{
    data: { session: SupabaseSessionLike | null };
    error: AuthError;
  }> = async () => ({
    data: { session: { access_token: 'at-2', refresh_token: 'rt-2', expires_in: 3600, user: { id: SUBJECT } } },
    error: null
  });

  async signInWithOtp(credentials: { email: string }) {
    this.calls.push(`signInWithOtp:${credentials.email}`);
    return this.signInWithOtpImpl(credentials);
  }
  async verifyOtp(params: { email: string; token: string; type: 'email' }) {
    this.calls.push(`verifyOtp:${params.email}:${params.token}:${params.type}`);
    return this.verifyOtpImpl(params);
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
    this.calls.push(`setSession:${params.access_token}:${params.refresh_token}`);
    return this.setSessionImpl(params);
  }
}

class MemoryStore implements SecureKeyValueStore {
  readonly data = new Map<string, string>();
  async getItemAsync(key: string) {
    return this.data.get(key) ?? null;
  }
  async setItemAsync(key: string, value: string) {
    this.data.set(key, value);
  }
  async deleteItemAsync(key: string) {
    this.data.delete(key);
  }
}

function wiring(auth: FakeAuth) {
  const provider = new SupabaseSessionProvider(auth);
  const store = new MemoryStore();
  const manager = new SecureSessionManager({ store, provider, now: () => NOW });
  const shell = createSessionShell({ manager, provider, now: () => NOW });
  return { provider, store, manager, shell };
}

/** Send for a valid address and return the state at the code step. */
async function atCodeStep(shell: ReturnType<typeof createSessionShell>): Promise<SignInState> {
  const typed: SignInState = { ...initialSignInState(), emailInput: ` ${EMAIL.toUpperCase()} ` };
  const sent = await shell.handle(typed, { type: 'send_requested' });
  return sent.state;
}

/** A minimal who-am-I JSON body for the unmapped case, as the server actually answers. */
function unmappedWhoAmI() {
  return { unassigned: true, reason: 'unknown_or_suspended', directory: { fixture: true } };
}

// -------------------------------------------------------------------------------------------------
// 1. Request
// -------------------------------------------------------------------------------------------------

describe('email flow: request', () => {
  it('sends only the normalised email to Supabase — no code is minted or carried', async () => {
    const auth = new FakeAuth();
    const { shell } = wiring(auth);

    const typed: SignInState = { ...initialSignInState(), emailInput: `  ${EMAIL.toUpperCase()}  ` };
    const { state } = await shell.handle(typed, { type: 'send_requested' });

    assert.deepEqual(auth.calls, [`signInWithOtp:${EMAIL}`], 'the SDK sees exactly the normalised address');
    assert.equal(state.step, 'code');
    assert.equal(state.pendingEmail, EMAIL);
    assert.equal(state.busy, false);
    // The request surface carries no code-like value: generation is Supabase's job alone.
    assert.equal(auth.calls.join(' ').match(/\b\d{6}\b/) === null, true, 'no 6-digit code may appear in a request');
  });

  it('refuses an implausible address before any provider call', async () => {
    const auth = new FakeAuth();
    const { shell } = wiring(auth);

    const typed: SignInState = { ...initialSignInState(), emailInput: 'not-an-email' };
    const { state } = await shell.handle(typed, { type: 'send_requested' });

    assert.deepEqual(auth.calls, [], 'no provider call for obvious junk');
    assert.equal(state.step, 'email');
    assert.equal(state.error, 'invalid_email');
  });
});

// -------------------------------------------------------------------------------------------------
// 2. Verification
// -------------------------------------------------------------------------------------------------

describe('email flow: verification', () => {
  it('verifies with the pending address, the typed code and type email, then stores the session', async () => {
    const auth = new FakeAuth();
    const { shell, store } = wiring(auth);

    const sent = await atCodeStep(shell);
    const result = await shell.handle({ ...sent, codeInput: '482913' }, { type: 'verify_requested' });

    assert.equal(result.signedIn, true);
    assert.equal(result.subject, SUBJECT);
    assert.deepEqual(
      auth.calls,
      [`signInWithOtp:${EMAIL}`, `verifyOtp:${EMAIL}:482913:email`],
      'verify must carry the same normalised address, the code and Supabase type email'
    );

    const stored = JSON.parse(store.data.get('catercube.auth.session')!) as StoredSession;
    assert.equal(stored.accessToken, 'at-1');
    assert.equal(stored.refreshToken, 'rt-1');
    assert.equal(stored.subject, SUBJECT);
    assert.equal(stored.expiresAtMs, NOW + 3_600_000, 'expiry comes from the provider, on the injected clock');
  });

  it('a half-session from the provider is refused, not stored', async () => {
    const auth = new FakeAuth();
    auth.verifyOtpImpl = async () => ({
      data: { user: { id: SUBJECT }, session: { access_token: 'at-1', refresh_token: '', expires_in: 3600, user: { id: SUBJECT } } },
      error: null
    });
    const { shell, store } = wiring(auth);

    const sent = await atCodeStep(shell);
    const result = await shell.handle({ ...sent, codeInput: '482913' }, { type: 'verify_requested' });

    assert.equal(result.signedIn, false);
    assert.equal(result.state.error, 'provider_rejected', 'a credential that can never refresh is not a success');
    assert.equal(store.data.size, 0);
  });
});

// -------------------------------------------------------------------------------------------------
// 3. Resend
// -------------------------------------------------------------------------------------------------

describe('email flow: resend', () => {
  it('a second request succeeds against the same pending address and is counted', async () => {
    const auth = new FakeAuth();
    const { shell } = wiring(auth);

    const first = await atCodeStep(shell);
    const second = await shell.handle({ ...first, codeInput: '' }, { type: 'send_requested' });

    assert.deepEqual(auth.calls, [`signInWithOtp:${EMAIL}`, `signInWithOtp:${EMAIL}`]);
    assert.equal(second.state.step, 'code');
    assert.equal(second.state.sendsForPendingEmail, 2, 'the resend affordance reflects real sends');
    assert.equal(second.state.pendingEmail, EMAIL, 'the address never changes mid-flow');
  });

  it('a rate-limited resend fails honestly and never shows a code box for a code that was not sent', async () => {
    const auth = new FakeAuth();
    const { shell } = wiring(auth);
    let calls = 0;
    auth.signInWithOtpImpl = async (credentials) => {
      calls += 1;
      if (calls > 1) return { data: { user: null, session: null }, error: { message: 'rate limit exceeded', status: 429 } };
      return { data: { user: null, session: null }, error: null };
    };

    const first = await atCodeStep(shell);
    const second = await shell.handle({ ...first, codeInput: '' }, { type: 'send_requested' });

    assert.equal(second.state.error, 'rate_limited');
    assert.equal(second.state.step, 'email', 'back to the address step, not a dead code box');
    assert.equal(second.state.busy, false);
  });
});

// -------------------------------------------------------------------------------------------------
// 4. Errors
// -------------------------------------------------------------------------------------------------

describe('email flow: errors leave nothing behind', () => {
  it('a wrong code is reported and stores no session', async () => {
    const auth = new FakeAuth();
    auth.verifyOtpImpl = async () => ({
      data: { user: null, session: null },
      error: { message: 'Invalid email code provided', status: 400 }
    });
    const { shell, store } = wiring(auth);

    const sent = await atCodeStep(shell);
    const result = await shell.handle({ ...sent, codeInput: '000000' }, { type: 'verify_requested' });

    assert.equal(result.signedIn, false);
    assert.equal(result.state.error, 'invalid_code');
    assert.equal(store.data.size, 0, 'no credential may exist for a rejected code');
  });

  it('an expired code keeps the address and clears the code for a fresh send', async () => {
    const auth = new FakeAuth();
    auth.verifyOtpImpl = async () => ({
      data: { user: null, session: null },
      error: { message: 'Email code has expired', status: 400 }
    });
    const { shell, store } = wiring(auth);

    const sent = await atCodeStep(shell);
    const result = await shell.handle({ ...sent, codeInput: '482913' }, { type: 'verify_requested' });

    assert.equal(result.state.error, 'expired_code');
    assert.equal(result.state.codeInput, '');
    assert.equal(result.state.pendingEmail, EMAIL, 'the address is kept so the user needs only a new code');
    assert.equal(store.data.size, 0);
  });

  it('a transport failure reads as a network error, not a wrong code', async () => {
    const auth = new FakeAuth();
    auth.verifyOtpImpl = async () => {
      throw new Error('fetch failed');
    };
    const { shell, store } = wiring(auth);

    const sent = await atCodeStep(shell);
    const result = await shell.handle({ ...sent, codeInput: '482913' }, { type: 'verify_requested' });

    assert.equal(result.state.error, 'network_error');
    assert.equal(store.data.size, 0);
  });

  it('an unavailable keychain reports the storage failure and stores nothing', async () => {
    const auth = new FakeAuth();
    const { shell, store, manager } = wiring(auth);
    // The manager's own write path is what fails; simulate by breaking the store between save calls.
    const originalSet = store.setItemAsync.bind(store);
    store.setItemAsync = async (key, value) => {
      throw new Error('keychain unavailable');
    };

    const sent = await atCodeStep(shell);
    const result = await shell.handle({ ...sent, codeInput: '482913' }, { type: 'verify_requested' });

    assert.equal(result.signedIn, false);
    assert.ok(result.state.storageFailure !== null, 'the user is told the device cannot store the session');
    assert.equal(store.data.size, 0, 'nothing was saved');
    assert.equal(typeof manager, 'object');
    await originalSet('probe', 'restored'); // the store is healthy again for later suites
    store.setItemAsync = originalSet;
  });
});

// -------------------------------------------------------------------------------------------------
// 5. Session restore
// -------------------------------------------------------------------------------------------------

describe('email flow: session restore', () => {
  it('a stored session resumes as signed in, with the subject only as a label', async () => {
    const auth = new FakeAuth();
    const { shell, manager } = wiring(auth);

    const sent = await atCodeStep(shell);
    const result = await shell.handle({ ...sent, codeInput: '482913' }, { type: 'verify_requested' });
    assert.equal(result.signedIn, true);

    const restored = await manager.restore();
    assert.equal(restored.status, 'active', 'the session is comfortably valid on the injected clock');
    if (restored.status === 'active') {
      assert.equal(restored.session.subject, SUBJECT);
    }

    const phase = phaseFromRestore(restored);
    assert.equal(phase.kind, 'signed_in');
    if (phase.kind === 'signed_in') {
      assert.equal(phase.subject, SUBJECT);
      assert.equal(phase.server, 'unknown', 'the server has not been asked yet');
    }
  });

  it('a session the provider will not refresh clears itself and reports why', async () => {
    const auth = new FakeAuth();
    auth.refreshSessionImpl = async () => ({
      data: { user: null, session: null },
      error: { message: 'invalid claim: session in JWT', status: 401 }
    });
    const { shell, manager, store } = wiring(auth);

    const sent = await atCodeStep(shell);
    await shell.handle({ ...sent, codeInput: '482913' }, { type: 'verify_requested' });
    // Force the restored session to need a refresh: rewind the stored expiry behind the clock.
    const raw = JSON.parse(store.data.get('catercube.auth.session')!) as StoredSession;
    await manager.save({ ...raw, expiresAtMs: NOW - 10_000 });

    const restored = await manager.restore();
    assert.equal(restored.status, 'refresh_failed', 'a revoked family is not an expired session');
    if (restored.status === 'refresh_failed') {
      assert.equal(restored.reason, 'revoked');
    }
    assert.equal(store.data.get('catercube.auth.session'), undefined, 'credentials are cleared, not kept');

    const phase = phaseFromRestore(restored);
    assert.equal(phase.kind, 'signed_out');
    if (phase.kind === 'signed_out') {
      assert.equal(phase.notice, 'revoked', 'a revoked session is reported as one, not as a sign-out');
    }
  });

  it('an absent session restores to a neutral signed-out state', async () => {
    const auth = new FakeAuth();
    const { manager } = wiring(auth);
    const restored = await manager.restore();
    assert.equal(restored.status, 'signed_out');
    const phase = phaseFromRestore(restored);
    assert.equal(phase.kind, 'signed_out');
    if (phase.kind === 'signed_out') assert.equal(phase.notice, null);
  });
});

// -------------------------------------------------------------------------------------------------
// 6. Unmapped users
// -------------------------------------------------------------------------------------------------

describe('email flow: unmapped users', () => {
  function apiWith(body: unknown, capture: { authHeader?: string | undefined } = {}) {
    return {
      baseUrl: 'https://console.example.com',
      fetchImpl: async (input: string, init?: { headers?: Record<string, string> }) => {
        if (capture) capture.authHeader = init?.headers?.authorization;
        return {
          ok: true,
          status: 200,
          json: async () => body
        };
      }
    };
  }

  it('a signed-in subject the server has not mapped stays on the pending-role path', async () => {
    const auth = new FakeAuth();
    const { shell, manager } = wiring(auth);
    const capture: { authHeader?: string | undefined } = {};
    const api = apiWith(unmappedWhoAmI(), capture);
    // Rebuild the shell with the API configured.
    const store = new MemoryStore();
    const provider = new SupabaseSessionProvider(auth);
    const manager2 = new SecureSessionManager({ store, provider, now: () => NOW });
    const shell2 = createSessionShell({ manager: manager2, provider, now: () => NOW, api });
    assert.equal(typeof manager, 'object');

    const sent = await atCodeStep(shell2);
    await shell2.handle({ ...sent, codeInput: '482913' }, { type: 'verify_requested' });

    const who = await shell2.resolvePrincipal();
    assert.ok(who, 'the API was configured');
    if (who) {
      assert.equal(who.kind, 'unassigned', 'unknown/unmapped/suspended is a state, not an error');
      assert.equal(who.fixtureDirectory, true, 'the server labels the non-production directory');
    }
    assert.match(capture.authHeader ?? '', /^Bearer /, 'exactly one credential: the bearer access token');
    assert.doesNotMatch(capture.authHeader ?? '', /cookie|Cookie/, 'no cookie is sent from the app');
  });

  it('a refused token clears the way back to sign-in (unauthorized outcome)', async () => {
    const auth = new FakeAuth();
    const store = new MemoryStore();
    const provider = new SupabaseSessionProvider(auth);
    const manager = new SecureSessionManager({ store, provider, now: () => NOW });
    const api = {
      baseUrl: 'https://console.example.com',
      fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({ code: 'INVALID_TOKEN' }) })
    };
    const shell = createSessionShell({ manager, provider, now: () => NOW, api });

    const sent = await atCodeStep(shell);
    await shell.handle({ ...sent, codeInput: '482913' }, { type: 'verify_requested' });

    const who = await shell.resolvePrincipal();
    assert.ok(who);
    if (who) assert.equal(who.kind, 'unauthorized');
  });

  it('an unreachable API keeps the session and asks to retry (no role invented)', async () => {
    const auth = new FakeAuth();
    const store = new MemoryStore();
    const provider = new SupabaseSessionProvider(auth);
    const manager = new SecureSessionManager({ store, provider, now: () => NOW });
    const api = {
      baseUrl: 'https://console.example.com',
      fetchImpl: async () => {
        throw new Error('network unreachable');
      }
    };
    const shell = createSessionShell({ manager, provider, now: () => NOW, api });

    const sent = await atCodeStep(shell);
    await shell.handle({ ...sent, codeInput: '482913' }, { type: 'verify_requested' });

    const who = await shell.resolvePrincipal();
    assert.ok(who);
    if (who) {
      assert.equal(who.kind, 'unavailable');
      assert.equal(who.retryable, true);
    }
    assert.equal(store.data.get('catercube.auth.session') !== undefined, true, 'the session survives an API outage');
  });
});
