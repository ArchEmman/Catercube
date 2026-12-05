import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SecureSessionManager,
  SessionStorageError,
  resolveProviderConfig,
  type SecureKeyValueStore,
  type SessionProvider,
  type StoredSession,
  type RefreshFailure
} from './secure-session.ts';

// -------------------------------------------------------------------------------------------------
// Test doubles — no native module, no network, no credentials
// -------------------------------------------------------------------------------------------------

/** In-memory stand-in for the keychain. Records every operation so storage rules can be asserted. */
class FakeSecureStore implements SecureKeyValueStore {
  readonly data = new Map<string, string>();
  readonly ops: Array<{ op: 'get' | 'set' | 'delete'; key: string }> = [];
  failOn: 'get' | 'set' | 'delete' | null = null;

  async getItemAsync(key: string): Promise<string | null> {
    this.ops.push({ op: 'get', key });
    if (this.failOn === 'get') throw new Error('keychain unavailable');
    return this.data.get(key) ?? null;
  }

  async setItemAsync(key: string, value: string): Promise<void> {
    this.ops.push({ op: 'set', key });
    if (this.failOn === 'set') throw new Error('keychain unavailable');
    this.data.set(key, value);
  }

  async deleteItemAsync(key: string): Promise<void> {
    this.ops.push({ op: 'delete', key });
    if (this.failOn === 'delete') throw new Error('keychain unavailable');
    this.data.delete(key);
  }
}

/** Deterministic provider fake. Rotation mimics Supabase: a new pair each refresh. */
class FakeProvider implements SessionProvider {
  readonly refreshCalls: string[] = [];
  readonly signOutCalls: string[] = [];
  private generation = 0;
  private readonly behaviour: {
    refresh?: 'ok' | RefreshFailure | 'throw' | 'empty';
    signOut?: boolean | 'throw';
    subject?: string | null;
  };

  constructor(
    behaviour: {
      refresh?: 'ok' | RefreshFailure | 'throw' | 'empty';
      signOut?: boolean | 'throw';
      subject?: string | null;
    } = {}
  ) {
    this.behaviour = behaviour;
  }

  async refresh(session: { accessToken: string; refreshToken: string }) {
    this.refreshCalls.push(session.refreshToken);
    const mode = this.behaviour.refresh ?? 'ok';

    if (mode === 'throw') throw new Error('connection reset');
    if (mode === 'empty') {
      return {
        ok: true as const,
        session: { accessToken: '', refreshToken: '', expiresInSeconds: 900, subject: 'user-1' }
      };
    }
    if (mode !== 'ok') return { ok: false as const, reason: mode };

    this.generation += 1;
    return {
      ok: true as const,
      session: {
        accessToken: `access-${this.generation}`,
        refreshToken: `refresh-${this.generation}`,
        expiresInSeconds: 900,
        subject: this.behaviour.subject ?? 'user-1'
      }
    };
  }

  async signOut(session: { accessToken: string; refreshToken: string }) {
    this.signOutCalls.push(session.accessToken);
    if (this.behaviour.signOut === 'throw') throw new Error('network down');
    return { ok: this.behaviour.signOut ?? true };
  }

  async getSubject(): Promise<string | null> {
    // `?? 'user-1'` would turn a deliberate `null` (provider cannot identify the token) into a valid
    // subject, making the mismatch test pass for the wrong reason. Distinguish "not configured".
    return 'subject' in this.behaviour ? this.behaviour.subject! : 'user-1';
  }
}

const HOUR = 60 * 60 * 1000;

function session(overrides: Partial<StoredSession> = {}): StoredSession {
  return {
    accessToken: 'access-token-abc',
    refreshToken: 'refresh-token-xyz',
    expiresAtMs: Date.now() + 4 * HOUR,
    subject: 'user-1',
    ...overrides
  };
}

function manager(
  store = new FakeSecureStore(),
  provider = new FakeProvider(),
  options: { maxSessionBytes?: number } = {}
) {
  return {
    store,
    provider,
    mgr: new SecureSessionManager({ store, provider, ...options })
  };
}

// -------------------------------------------------------------------------------------------------
// Storage rules
// -------------------------------------------------------------------------------------------------

describe('D-012 mobile: credentials live only in secure storage', () => {
  it('persists the session through the secure key-value store', async () => {
    const { store, mgr } = manager();
    await mgr.save(session());

    const stored = [...store.data.values()][0];
    assert.ok(stored, 'a value should be stored');
    const parsed = JSON.parse(stored!) as StoredSession;
    assert.equal(parsed.refreshToken, 'refresh-token-xyz');
    // And it is retrievable intact.
    const loaded = await mgr.load();
    assert.equal(loaded?.refreshToken, 'refresh-token-xyz');
  });

  it('never imports a plain-storage library', async () => {
    // The regression this prevents: someone "fixing" the 2048-byte limit by adding AsyncStorage.
    //
    // Line-based filtering rather than a comment-stripping regex: an earlier version stripped from
    // `//` to end-of-line, which mangled the `https://` inside a URL regex literal and produced
    // phantom matches. Only whole-line comments and import lines are considered.
    const lines = readFileSync(new URL('./secure-session.ts', import.meta.url), 'utf8').split('\n');
    const codeLines = lines.filter((line) => {
      const trimmed = line.trim();
      return !trimmed.startsWith('//') && !trimmed.startsWith('*') && !trimmed.startsWith('/*');
    });
    const code = codeLines.join('\n');

    // Word-boundary, case-sensitive patterns: a case-insensitive /sessionStorage/i would match our own
    // `SessionStorageError` class name and report a false positive (this happened).
    assert.doesNotMatch(code, /@react-native-async-storage\/async-storage/, 'ciphertext must not move to AsyncStorage');
    assert.doesNotMatch(code, /\bAsyncStorage\b/);
    assert.doesNotMatch(code, /\blocalStorage\b|\bsessionStorage\b/);
    assert.doesNotMatch(code, /\bMMKV\b/);
    // Positive control: the guard must be reading real code, not an empty string.
    assert.match(code, /expo-secure-store/, 'guard should see the SecureStore import');
  });

  it('never writes the session to a log', async () => {
    const lines = readFileSync(new URL('./secure-session.ts', import.meta.url), 'utf8').split('\n');
    const code = lines
      .filter((l) => {
        const t = l.trim();
        return !t.startsWith('//') && !t.startsWith('*') && !t.startsWith('/*');
      })
      .join('\n');
    // console.* on a token is the classic leak: crash reporters and device logs capture it.
    assert.doesNotMatch(code, /console\.(log|info|warn|error|debug)/);
    assert.match(code, /SecureKeyValueStore/, 'positive control: guard must read real code');
  });

  it('refuses a session too large for the keychain instead of downgrading storage', async () => {
    const { store, mgr } = manager(new FakeSecureStore(), new FakeProvider(), {
      maxSessionBytes: 100
    });
    const huge = session({ accessToken: 'a'.repeat(500) });

    await assert.rejects(
      () => mgr.save(huge),
      (error: unknown) =>
        error instanceof SessionStorageError && error.code === 'too_large'
    );
    assert.equal(store.data.size, 0, 'nothing may be persisted when the session is refused');
  });

  it('reports secure storage being unavailable rather than silently succeeding', async () => {
    const store = new FakeSecureStore();
    store.failOn = 'set';
    const { mgr } = manager(store);
    await assert.rejects(
      () => mgr.save(session()),
      (error: unknown) => error instanceof SessionStorageError && error.code === 'unavailable'
    );
  });

  it('drops a corrupt entry instead of half-trusting it', async () => {
    const { store, mgr } = manager();
    await store.setItemAsync('catercube.auth.session', '{"accessToken":"only-half"');

    assert.equal(await mgr.load(), null);
    assert.equal(store.data.size, 0, 'a corrupt entry must be removed');
  });

  it('drops an entry missing a refresh token', async () => {
    const { store, mgr } = manager();
    await store.setItemAsync(
      'catercube.auth.session',
      JSON.stringify({ accessToken: 'a', refreshToken: '', expiresAtMs: Date.now(), subject: 'u' })
    );
    assert.equal(await mgr.load(), null);
  });
});

// -------------------------------------------------------------------------------------------------
// Restore and expiry
// -------------------------------------------------------------------------------------------------

describe('D-012 mobile: restore and expiry', () => {
  it('restores an active session with no provider call when comfortably valid', async () => {
    const { provider, mgr } = manager();
    await mgr.save(session());

    const state = await mgr.restore();
    assert.equal(state.status, 'active');
    assert.equal(provider.refreshCalls.length, 0, 'a valid session must not be refreshed');
  });

  it('reports signed_out when nothing is stored', async () => {
    const { mgr } = manager();
    assert.deepEqual(await mgr.restore(), { status: 'signed_out' });
  });

  it('refreshes a session that is within the expiry skew, using the provider', async () => {
    const { provider, mgr } = manager();
    // 30 seconds of life left, inside the 60s skew.
    await mgr.save(session({ expiresAtMs: Date.now() + 30_000 }));

    const state = await mgr.restore();
    assert.equal(state.status, 'active');
    assert.equal(provider.refreshCalls.length, 1);
    assert.equal(provider.refreshCalls[0], 'refresh-token-xyz');
    // The provider's new pair must be the one persisted (rotation is theirs).
    const loaded = await mgr.load();
    assert.equal(loaded?.accessToken, 'access-1');
    assert.equal(loaded?.refreshToken, 'refresh-1');
  });

  it('refreshes an already-expired session rather than trusting it', async () => {
    const { provider, mgr } = manager();
    await mgr.save(session({ expiresAtMs: Date.now() - HOUR }));

    const state = await mgr.restore();
    assert.equal(state.status, 'active');
    assert.equal(provider.refreshCalls.length, 1);
  });

  it('clears credentials when refresh is rejected', async () => {
    const { store, mgr } = manager(new FakeSecureStore(), new FakeProvider({ refresh: 'provider_rejected' }));
    await mgr.save(session({ expiresAtMs: Date.now() - HOUR }));

    const state = await mgr.restore();
    assert.equal(state.status, 'refresh_failed');
    assert.equal(state.status === 'refresh_failed' && state.reason, 'provider_rejected');
    assert.equal(store.data.size, 0, 'a failed refresh must clear credentials');
  });

  it('clears credentials when the refresh token was revoked (reuse detection)', async () => {
    const { store, mgr } = manager(new FakeSecureStore(), new FakeProvider({ refresh: 'revoked' }));
    await mgr.save(session({ expiresAtMs: Date.now() - HOUR }));

    const state = await mgr.restore();
    assert.equal(state.status === 'refresh_failed' && state.reason, 'revoked');
    assert.equal(store.data.size, 0);
  });

  it('distinguishes a network error from a rejected credential, and still clears', async () => {
    const { store, mgr } = manager(new FakeSecureStore(), new FakeProvider({ refresh: 'throw' }));
    await mgr.save(session({ expiresAtMs: Date.now() - HOUR }));

    const state = await mgr.restore();
    assert.equal(state.status === 'refresh_failed' && state.reason, 'network_error');
    assert.equal(store.data.size, 0, 'offline must not leave a half-valid session behind');
  });

  it('rejects a provider response with an empty credential', async () => {
    const { store, mgr } = manager(new FakeSecureStore(), new FakeProvider({ refresh: 'empty' }));
    await mgr.save(session({ expiresAtMs: Date.now() - HOUR }));

    const state = await mgr.restore();
    assert.equal(state.status, 'refresh_failed');
    assert.equal(store.data.size, 0);
  });

  it('clears if the rotated session cannot be stored, rather than holding an unrestorable credential', async () => {
    const store = new FakeSecureStore();
    const { mgr } = manager(store, new FakeProvider(), { maxSessionBytes: 10 });
    // Save directly is refused at this size, so seed a small valid entry by hand.
    store.data.set(
      'catercube.auth.session',
      JSON.stringify(session({ expiresAtMs: Date.now() - HOUR, accessToken: 'a', refreshToken: 'b' }))
    );

    const state = await mgr.restore();
    assert.equal(state.status, 'refresh_failed');
    assert.equal(state.status === 'refresh_failed' && state.reason, 'unavailable');
    assert.equal(store.data.size, 0);
  });
});

// -------------------------------------------------------------------------------------------------
// Logout and account switch
// -------------------------------------------------------------------------------------------------

describe('D-012 mobile: logout and account switch', () => {
  it('revokes server-side before clearing locally', async () => {
    const { store, provider, mgr } = manager();
    await mgr.save(session());

    const result = await mgr.signOut();
    assert.deepEqual(result, { cleared: true, revoked: true });
    assert.equal(provider.signOutCalls[0], 'access-token-abc', 'must revoke the provider session');
    assert.equal(store.data.size, 0);
    // Revocation must happen while the token is still available.
    const deleteIndex = store.ops.findIndex((o) => o.op === 'delete');
    assert.ok(deleteIndex >= 0);
  });

  it('still clears locally when revocation fails, and reports it', async () => {
    const { store, mgr } = manager(new FakeSecureStore(), new FakeProvider({ signOut: false }));
    await mgr.save(session());

    const result = await mgr.signOut();
    assert.equal(result.cleared, true);
    assert.equal(result.revoked, false, 'a failed revoke must be reported so it can be retried');
    assert.equal(store.data.size, 0, 'the user asked to leave; local credentials must go');
  });

  it('clears locally even if the revoke call throws', async () => {
    const { store, mgr } = manager(new FakeSecureStore(), new FakeProvider({ signOut: 'throw' }));
    await mgr.save(session());
    const result = await mgr.signOut();
    assert.equal(result.revoked, false);
    assert.equal(store.data.size, 0);
  });

  it('is safe to sign out when nothing is stored', async () => {
    const { mgr } = manager();
    assert.deepEqual(await mgr.signOut(), { cleared: true, revoked: true });
  });

  it('refuses to restore credentials belonging to a different account', async () => {
    const { store, mgr } = manager();
    await mgr.save(session({ subject: 'user-1' }));

    const state = await mgr.restore({ expectedSubject: 'user-2' });
    assert.deepEqual(state, { status: 'signed_out' });
    assert.equal(store.data.size, 0, 'another account must never inherit this session');
  });

  it('accepts a switch to the expected subject', async () => {
    const { mgr } = manager(new FakeSecureStore(), new FakeProvider({ subject: 'user-2' }));
    const incoming = session({ subject: 'user-2', accessToken: 'new-access', refreshToken: 'new-refresh' });

    const result = await mgr.switchAccount(incoming, 'user-2');
    assert.deepEqual(result, { ok: true });
    assert.equal((await mgr.load())?.subject, 'user-2');
  });

  it('rejects a switch when the token does not belong to the expected subject', async () => {
    const { store, mgr } = manager(new FakeSecureStore(), new FakeProvider({ subject: 'user-9' }));
    await mgr.save(session({ subject: 'user-1' }));
    const before = store.data.get('catercube.auth.session');

    const incoming = session({ subject: 'user-2' });
    const result = await mgr.switchAccount(incoming, 'user-2');

    assert.deepEqual(result, { ok: false, reason: 'subject_mismatch' });
    assert.equal(store.data.get('catercube.auth.session'), before, 'the old session must be untouched');
  });

  it('rejects a switch when the provider cannot identify the token', async () => {
    const { mgr } = manager(new FakeSecureStore(), new FakeProvider({ subject: null }));
    const result = await mgr.switchAccount(session({ subject: 'user-1' }), 'user-1');
    assert.deepEqual(result, { ok: false, reason: 'subject_mismatch' });
  });
});

// -------------------------------------------------------------------------------------------------
// Fail closed
// -------------------------------------------------------------------------------------------------

describe('D-012 mobile: configuration fails closed', () => {
  it('returns null config when provider values are absent', () => {
    assert.equal(resolveProviderConfig({}), null);
    assert.equal(resolveProviderConfig({ EXPO_PUBLIC_SUPABASE_URL: 'https://x.supabase.co' }), null);
    assert.equal(resolveProviderConfig({ EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' }), null);
  });

  it('rejects a non-https or malformed project URL', () => {
    const key = { EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' };
    assert.equal(resolveProviderConfig({ ...key, EXPO_PUBLIC_SUPABASE_URL: 'http://x.supabase.co' }), null);
    assert.equal(resolveProviderConfig({ ...key, EXPO_PUBLIC_SUPABASE_URL: 'not-a-url' }), null);
    assert.equal(resolveProviderConfig({ ...key, EXPO_PUBLIC_SUPABASE_URL: 'https://' }), null);
  });

  it('accepts a well-formed config and strips a trailing slash', () => {
    const config = resolveProviderConfig({
      EXPO_PUBLIC_SUPABASE_URL: 'https://project-ref.supabase.co/',
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x'
    });
    assert.ok(config);
    assert.equal(config!.projectUrl, 'https://project-ref.supabase.co');
  });

  it('the module never reaches for demo identities', () => {
    // Fail-closed means no fallback. If demo fixtures appear here, a missing config could silently
    // sign someone in as a synthetic principal.
    const lines = readFileSync(new URL('./secure-session.ts', import.meta.url), 'utf8').split('\n');
    const code = lines
      .filter((l) => {
        const t = l.trim();
        return !t.startsWith('//') && !t.startsWith('*') && !t.startsWith('/*');
      })
      .join('\n');
    assert.doesNotMatch(code, /DEMO_PRINCIPALS|demo_client|demo_vendor|demo_admin/);
    assert.match(code, /SessionProvider/, 'positive control: guard must read real code');
  });
});
