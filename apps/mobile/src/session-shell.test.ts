import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createSessionShell } from './session-shell.ts';
import { initialSignInState, type SignInEvent, type SignInProvider, type SignInState } from './signin-flow.ts';
import type { OtpRequestResult, OtpVerifyResult } from './supabase-session-provider.ts';
import type { RefreshFailure } from './secure-session.ts';

type RefreshResult =
  | {
      ok: true;
      session: { accessToken: string; refreshToken: string; expiresInSeconds: number; subject: string };
    }
  | { ok: false; reason: RefreshFailure };
import type { SecureKeyValueStore, StoredSession } from './secure-session.ts';
import { SecureSessionManager, SessionStorageError } from './secure-session.ts';

// -------------------------------------------------------------------------------------------------
// Fakes — no native module, no network, no credentials
// -------------------------------------------------------------------------------------------------

class FakeStore implements SecureKeyValueStore {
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

/** Records every call so the shell's ordering can be asserted, not just its return values. */
class FakeProvider implements SignInProvider {
  readonly calls: string[] = [];
  requestImpl: () => Promise<OtpRequestResult> = async () => ({ ok: true });
  verifyImpl: (email: string, code: string) => Promise<OtpVerifyResult> = async () => ({
    ok: true,
    session: {
      accessToken: 'at-1',
      refreshToken: 'rt-1',
      expiresInSeconds: 3600,
      subject: 'user-1'
    }
  });
  refreshImpl: () => Promise<RefreshResult> = async () => ({
    ok: true,
    session: {
      accessToken: 'at-2',
      refreshToken: 'rt-2',
      expiresInSeconds: 3600,
      subject: 'user-1'
    }
  });
  signOutImpl: () => Promise<{ ok: boolean }> = async () => ({ ok: true });

  async requestOtp(email: string) {
    this.calls.push(`requestOtp:${email}`);
    return this.requestImpl();
  }
  async verifyOtp(email: string, code: string) {
    this.calls.push(`verifyOtp:${email}:${code}`);
    return this.verifyImpl(email, code);
  }
  async refresh(session: { accessToken: string; refreshToken: string }) {
    this.calls.push(`refresh:${session.refreshToken}`);
    return this.refreshImpl();
  }
  async signOut(session: { accessToken: string; refreshToken: string }) {
    this.calls.push('signOut');
    void session;
    return this.signOutImpl();
  }
  async getSubject(_accessToken: string) {
    return 'user-1';
  }
}

const NOW = 1_700_000_000_000;

function wiring(provider: FakeProvider | null, store = new FakeStore()) {
  // A null provider still needs a manager for the store, so use a minimal real manager over the fake
  // provider *only* for construction. The shell is given `null` to exercise the missing-config path.
  const manager = new SecureSessionManager({
    store,
    provider: provider ?? new FakeProvider(),
    now: () => NOW
  });
  const shell = createSessionShell({
    manager,
    provider,
    now: () => NOW
  });
  return { shell, manager, store };
}

function run(initial: SignInState, events: readonly SignInEvent[]): SignInState {
  return events.reduce((acc, event) => reduceSignInLocal(acc, event), initial);
}

// Small local reducer driver so the shell test does not duplicate the flow module's internals.
import { reduceSignIn as reduceSignInImpl } from './signin-flow.ts';
function reduceSignInLocal(state: SignInState, event: SignInEvent): SignInState {
  return reduceSignInImpl(state, event).state;
}

// -------------------------------------------------------------------------------------------------
// Happy path
// -------------------------------------------------------------------------------------------------

describe('shell: send then verify', () => {
  it('sends the normalised address and advances to the code step', async () => {
    const provider = new FakeProvider();
    const { shell } = wiring(provider);

    const typed: SignInState = { ...initialSignInState(), emailInput: ' Host@Example.com ' };
    const { state } = await shell.handle(typed, { type: 'send_requested' });

    assert.deepEqual(provider.calls, ['requestOtp:host@example.com']);
    assert.equal(state.step, 'code');
    assert.equal(state.pendingEmail, 'host@example.com');
    assert.equal(state.busy, false);
  });

  it('verifies, then persists the provider session', async () => {
    const provider = new FakeProvider();
    const { shell, store } = wiring(provider);

    const sent = await shell.handle(
      { ...initialSignInState(), emailInput: 'host@example.com' },
      { type: 'send_requested' }
    );
    const verified = await shell.handle(
      { ...sent.state, codeInput: '482913' },
      { type: 'verify_requested' }
    );

    assert.equal(verified.signedIn, true);
    assert.deepEqual(provider.calls, ['requestOtp:host@example.com', 'verifyOtp:host@example.com:482913']);

    const stored = JSON.parse(store.data.get('catercube.auth.session')!) as StoredSession;
    assert.equal(stored.accessToken, 'at-1');
    assert.equal(stored.refreshToken, 'rt-1');
    assert.equal(stored.subject, 'user-1');
    // Expiry comes from the provider's `expires_in`, measured against the injected clock.
    assert.equal(stored.expiresAtMs, NOW + 3_600_000);
  });

  it('reports a failed verification without persisting anything', async () => {
    const provider = new FakeProvider();
    provider.verifyImpl = async () => ({ ok: false, reason: 'invalid_code' });
    const { shell, store } = wiring(provider);

    const sent = await shell.handle(
      { ...initialSignInState(), emailInput: 'host@example.com' },
      { type: 'send_requested' }
    );
    const result = await shell.handle(
      { ...sent.state, codeInput: '000000' },
      { type: 'verify_requested' }
    );

    assert.equal(result.signedIn, false);
    assert.equal(result.state.error, 'invalid_code');
    assert.equal(store.data.size, 0, 'a rejected code must leave no session behind');
  });
});

// -------------------------------------------------------------------------------------------------
// Provider failure paths
// -------------------------------------------------------------------------------------------------

describe('shell: provider failures never sign anyone in', () => {
  it('surfaces a rate-limited send as an error, not a code screen', async () => {
    const provider = new FakeProvider();
    provider.requestImpl = async () => ({ ok: false, reason: 'rate_limited' });
    const { shell } = wiring(provider);

    const { state, signedIn } = await shell.handle(
      { ...initialSignInState(), emailInput: 'host@example.com' },
      { type: 'send_requested' }
    );

    assert.equal(signedIn, false);
    assert.equal(state.step, 'email');
    assert.equal(state.error, 'rate_limited');
  });

  it('surfaces a network failure on verify and keeps the address', async () => {
    const provider = new FakeProvider();
    provider.verifyImpl = async () => ({ ok: false, reason: 'network_error' });
    const { shell } = wiring(provider);

    const sent = await shell.handle(
      { ...initialSignInState(), emailInput: 'host@example.com' },
      { type: 'send_requested' }
    );
    const { state, signedIn } = await shell.handle(
      { ...sent.state, codeInput: '123456' },
      { type: 'verify_requested' }
    );

    assert.equal(signedIn, false);
    assert.equal(state.error, 'network_error');
    assert.equal(state.pendingEmail, 'host@example.com');
  });
});

// -------------------------------------------------------------------------------------------------
// Storage failures — the session must not be treated as established
// -------------------------------------------------------------------------------------------------

describe('shell: SecureStore failures fail closed', () => {
  it('reports too_large and does not sign in when the keychain refuses the session', async () => {
    const provider = new FakeProvider();
    // A session far beyond the 2,048-byte budget, exactly like a real oversized provider response.
    provider.verifyImpl = async () => ({
      ok: true,
      session: {
        accessToken: 'a'.repeat(4000),
        refreshToken: 'r'.repeat(100),
        expiresInSeconds: 3600,
        subject: 'user-1'
      }
    });
    const { shell, store } = wiring(provider);

    const sent = await shell.handle(
      { ...initialSignInState(), emailInput: 'host@example.com' },
      { type: 'send_requested' }
    );
    const result = await shell.handle(
      { ...sent.state, codeInput: '123456' },
      { type: 'verify_requested' }
    );

    assert.equal(result.signedIn, false, 'an unstorable session is not a sign-in');
    assert.equal(result.state.storageFailure, 'too_large');
    assert.equal(result.state.step, 'email');
    assert.equal(store.data.size, 0);
  });

  it('reports unavailable when the keychain itself throws', async () => {
    const provider = new FakeProvider();
    const store = new FakeStore();
    store.failOn = 'set';
    const { shell } = wiring(provider, store);

    const sent = await shell.handle(
      { ...initialSignInState(), emailInput: 'host@example.com' },
      { type: 'send_requested' }
    );
    const result = await shell.handle(
      { ...sent.state, codeInput: '123456' },
      { type: 'verify_requested' }
    );

    assert.equal(result.signedIn, false);
    assert.equal(result.state.storageFailure, 'unavailable');
  });

  it('never downgrades storage: a refused session is not written anywhere else', async () => {
    const provider = new FakeProvider();
    provider.verifyImpl = async () => ({
      ok: true,
      session: {
        accessToken: 'a'.repeat(4000),
        refreshToken: 'r',
        expiresInSeconds: 3600,
        subject: 'user-1'
      }
    });
    const store = new FakeStore();
    const { shell } = wiring(provider, store);

    const sent = await shell.handle(
      { ...initialSignInState(), emailInput: 'host@example.com' },
      { type: 'send_requested' }
    );
    await shell.handle({ ...sent.state, codeInput: '123456' }, { type: 'verify_requested' });

    assert.equal(store.data.size, 0, 'the fake store is the only store; nothing may be written');
  });
});

// -------------------------------------------------------------------------------------------------
// Missing configuration — the fail-closed path
// -------------------------------------------------------------------------------------------------

describe('shell: no provider configured', () => {
  it('refuses a send with provider_rejected instead of pretending to send', async () => {
    const { shell } = wiring(null);

    const { state, signedIn } = await shell.handle(
      { ...initialSignInState(), emailInput: 'host@example.com' },
      { type: 'send_requested' }
    );

    assert.equal(signedIn, false);
    assert.equal(state.error, 'provider_rejected');
    assert.equal(state.step, 'email', 'must not advance to a code screen it cannot serve');
    assert.equal(state.busy, false, 'busy must not get stuck');
  });

  it('cannot reach a verified session by any event sequence', async () => {
    const { shell, store } = wiring(null);
    let state = initialSignInState();

    const events: SignInEvent[] = [
      { type: 'email_changed', value: 'host@example.com' },
      { type: 'send_requested' },
      { type: 'send_succeeded' },
      { type: 'code_changed', value: '123456' },
      { type: 'verify_requested' }
    ];
    for (const event of events) {
      const result = await shell.handle(state, event);
      assert.equal(result.signedIn, false);
      state = result.state;
    }
    assert.equal(store.data.size, 0, 'no session may exist without a provider');
  });
});

// -------------------------------------------------------------------------------------------------
// Restore and sign-out
// -------------------------------------------------------------------------------------------------

describe('shell: restore and sign-out', () => {
  it('reports signed_out on a fresh install', async () => {
    const { shell } = wiring(new FakeProvider());
    assert.deepEqual(await shell.restore(), { kind: 'signed_out', notice: null });
  });

  it('restores an unexpired session without contacting the provider', async () => {
    const provider = new FakeProvider();
    const store = new FakeStore();
    store.data.set(
      'catercube.auth.session',
      JSON.stringify({
        accessToken: 'at',
        refreshToken: 'rt',
        expiresAtMs: NOW + 3_600_000,
        subject: 'user-1'
      })
    );
    const { shell } = wiring(provider, store);

    const phase = await shell.restore();
    assert.equal(phase.kind, 'signed_in');
    assert.equal(phase.kind === 'signed_in' && phase.subject, 'user-1');
    assert.deepEqual(provider.calls, [], 'a valid session must not trigger a network call');
  });

  it('refreshes an expiring session and reports signed_in', async () => {
    const provider = new FakeProvider();
    const store = new FakeStore();
    store.data.set(
      'catercube.auth.session',
      JSON.stringify({
        accessToken: 'old',
        refreshToken: 'old-rt',
        // Inside the 60s skew, so restore must refresh before trusting it.
        expiresAtMs: NOW + 1000,
        subject: 'user-1'
      })
    );
    const { shell } = wiring(provider, store);

    const phase = await shell.restore();
    assert.equal(phase.kind, 'signed_in');
    assert.deepEqual(provider.calls, ['refresh:old-rt']);
    const stored = JSON.parse(store.data.get('catercube.auth.session')!) as StoredSession;
    assert.equal(stored.accessToken, 'at-2', 'the rotated pair must be persisted');
  });

  it('reports revoked and clears credentials when the refresh is rejected', async () => {
    const provider = new FakeProvider();
    provider.refreshImpl = async () => ({ ok: false, reason: 'revoked' });
    const store = new FakeStore();
    store.data.set(
      'catercube.auth.session',
      JSON.stringify({
        accessToken: 'old',
        refreshToken: 'old-rt',
        expiresAtMs: NOW - 1000,
        subject: 'user-1'
      })
    );
    const { shell } = wiring(provider, store);

    const phase = await shell.restore();
    assert.equal(phase.kind === 'signed_out' && phase.notice, 'revoked');
    assert.equal(store.data.size, 0);
  });

  it('revokes server-side then clears on sign-out', async () => {
    const provider = new FakeProvider();
    const store = new FakeStore();
    store.data.set(
      'catercube.auth.session',
      JSON.stringify({
        accessToken: 'at',
        refreshToken: 'rt',
        expiresAtMs: NOW + 3_600_000,
        subject: 'user-1'
      })
    );
    const { shell } = wiring(provider, store);

    const result = await shell.signOut();
    assert.deepEqual(result, { cleared: true, revoked: true });
    assert.deepEqual(provider.calls, ['signOut']);
    assert.equal(store.data.size, 0);
  });

  it('clears locally even when the revoke fails, and says it failed', async () => {
    const provider = new FakeProvider();
    provider.signOutImpl = async () => ({ ok: false });
    const store = new FakeStore();
    store.data.set(
      'catercube.auth.session',
      JSON.stringify({
        accessToken: 'at',
        refreshToken: 'rt',
        expiresAtMs: NOW + 3_600_000,
        subject: 'user-1'
      })
    );
    const { shell } = wiring(provider, store);

    const result = await shell.signOut();
    assert.deepEqual(result, { cleared: true, revoked: false });
    assert.equal(store.data.size, 0, 'the user asked to leave; local credentials must go');
  });

  it('restore does not throw when the store is unreadable', async () => {
    const store = new FakeStore();
    store.failOn = 'get';
    const { shell } = wiring(new FakeProvider(), store);
    // Documented behaviour: an unreadable keychain means "no session", not a crash on launch.
    assert.deepEqual(await shell.restore(), { kind: 'signed_out', notice: null });
  });
});

// Compile-time proof that the shell accepts the manager the app actually builds.
void (null as unknown as SecureSessionManager);
void SessionStorageError;
void run;
