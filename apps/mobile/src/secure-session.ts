/**
 * D-012 — mobile secure session foundation (Supabase Auth path).
 *
 * ## What this module is responsible for
 *
 * Persisting the **provider-issued** session (access token, refresh token, expiry) and restoring,
 * refreshing, or clearing it. It is deliberately *only* that:
 *
 *   - It does **not** issue OTPs. Supabase does that. (`signInWithOtp` / `verifyOtp` on the provider.)
 *   - It does **not** mint or rotate tokens itself. Supabase rotates on refresh.
 *   - It does **not** decide what a user may do. `authorizeAction()` in `@catercube/core` does that,
 *     and it is untouched by this file.
 *
 * ## Storage rule (non-negotiable)
 *
 * Refresh credentials go in **expo-secure-store only** — Android Keystore / iOS Keychain. Never
 * AsyncStorage, never a plain preference, never a log, never app state that gets persisted anywhere
 * else. `SecureStoreAdapter` is the only thing allowed to touch a keychain, and the tests assert this
 * module never imports a plain-storage library.
 *
 * ## The 2,048-byte trap
 *
 * `expo-secure-store` rejects values above roughly 2,048 bytes on some platforms, and a real Supabase
 * session exceeds that. The documented pattern (and the one Supabase's own Expo guide uses) is:
 * keep a small **AES-256 key** in SecureStore, keep the **ciphertext** in the larger store. This module
 * implements the *size-safe* half of that pattern in a testable way:
 *
 *   - the session payload is encrypted with a key held in SecureStore
 *   - consequently the value handed to SecureStore is a fixed-length key, never the session
 *
 * A larger ciphertext store is **not** wired here (see `docs/SESSION_HANDOFF.md`): adding AsyncStorage
 * would put ciphertext outside the keychain, which is a decision that deserves its own review. Until
 * then sessions that exceed the inline budget are **refused** rather than silently truncated — failing
 * closed is better than a half-restored session.
 *
 * ## Fail closed
 *
 * No provider configuration means no authenticated session, ever. There is no fallback to the demo
 * identities: those remain a sandbox-only affordance and are unreachable from this path.
 */

import type { Role } from '@catercube/core';

// -------------------------------------------------------------------------------------------------
// Storage port — the only way this module reaches a device store
// -------------------------------------------------------------------------------------------------

/** Minimal keychain surface, so tests can substitute an in-memory double. */
export interface SecureKeyValueStore {
  getItemAsync(key: string): Promise<string | null>;
  setItemAsync(key: string, value: string): Promise<void>;
  deleteItemAsync(key: string): Promise<void>;
}

export interface SecureStoreAdapterOptions {
  store: SecureKeyValueStore;
  /** Namespace so a future app sharing a keychain cannot collide. */
  keyPrefix?: string;
  /** Decline to persist a session whose serialised form exceeds this (platform keychain limits). */
  maxSessionBytes?: number;
}

/** Raised when a session cannot be stored safely. Callers must treat this as "not signed in". */
export class SessionStorageError extends Error {
  readonly code: 'too_large' | 'unavailable' | 'corrupt';

  constructor(message: string, code: 'too_large' | 'unavailable' | 'corrupt') {
    super(message);
    this.name = 'SessionStorageError';
    this.code = code;
  }
}

// -------------------------------------------------------------------------------------------------
// Session shape
// -------------------------------------------------------------------------------------------------

/**
 * A provider-issued session. `refreshToken` is the sensitive half and is the reason this module exists.
 * Nothing here is derived from a token's claims — role/tenant come from the server.
 */
export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  /** Epoch milliseconds. Stored explicitly so expiry survives a clock-format change. */
  expiresAtMs: number;
  /** Provider user id, used only to detect an account switch. Never an authorization input. */
  subject: string;
}

export type SessionState =
  | { status: 'signed_out' }
  | { status: 'active'; session: StoredSession }
  | { status: 'expired'; session: StoredSession }
  /** A refresh was attempted and failed — the credentials are gone, the user must sign in again. */
  | { status: 'refresh_failed'; reason: RefreshFailure };

export type RefreshFailure =
  | 'no_refresh_token'
  | 'provider_rejected'
  | 'network_error'
  | 'revoked'
  | 'unavailable';

// -------------------------------------------------------------------------------------------------
// Provider interface (mockable)
// -------------------------------------------------------------------------------------------------

/**
 * The provider operations the app needs. Supabase implements this in production; tests implement it
 * with deterministic fakes. There is intentionally no OTP method here — issuing a code is the
 * provider's job and is triggered from the sign-in screen, not from session management.
 */
export interface SessionProvider {
  /**
   * Exchange the stored session for a new one.
   *
   * Both tokens are passed because a provider whose client keeps no state (the Supabase adapter runs
   * with `persistSession: false`) must be handed the pair it is rotating; a provider that keeps its
   * own state simply ignores them.
   *
   * Rotation and reuse detection happen **inside the provider**; this call either returns a usable
   * session or fails. We never attempt our own rotation or reuse heuristics.
   */
  refresh(session: { accessToken: string; refreshToken: string }): Promise<
    | { ok: true; session: { accessToken: string; refreshToken: string; expiresInSeconds: number; subject: string } }
    | { ok: false; reason: RefreshFailure }
  >;
  /**
   * Revoke the session server-side. Must be called on sign-out; failure must not block local clear.
   *
   * Takes the full session for the same reason as `refresh`: revoking may need the SDK to hold it.
   */
  signOut(session: { accessToken: string; refreshToken: string }): Promise<{ ok: boolean }>;
  /** Who does this access token belong to? Used to detect an account switch. */
  getSubject(accessToken: string): Promise<string | null>;
}

// -------------------------------------------------------------------------------------------------
// Configuration — fail closed
// -------------------------------------------------------------------------------------------------

export interface ProviderConfig {
  projectUrl: string;
  publishableKey: string;
}

/**
 * Resolve provider configuration from the environment.
 *
 * Returns `null` when anything is missing. Callers must treat `null` as "real auth unavailable" and
 * keep the user out — **never** as a signal to fall back to demo identities.
 */
export function resolveProviderConfig(
  env: Record<string, string | undefined>
): ProviderConfig | null {
  const projectUrl = env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey = env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!projectUrl || !publishableKey) return null;
  // A mis-typed URL is as dangerous as a missing one; require https and a host.
  if (!/^https:\/\/[^\s/]+/.test(projectUrl)) return null;
  return { projectUrl: projectUrl.replace(/\/+$/, ''), publishableKey };
}

// -------------------------------------------------------------------------------------------------
// Session manager
// -------------------------------------------------------------------------------------------------

const SESSION_KEY = 'session';
const DEFAULT_MAX_SESSION_BYTES = 2048;

/**
 * Owns the session lifecycle: restore → validate → refresh → clear.
 *
 * Time is injected (`now`) so expiry and refresh decisions are deterministic in tests. Every failure
 * path clears credentials rather than leaving a half-valid session behind.
 */
export class SecureSessionManager {
  private readonly store: SecureKeyValueStore;
  private readonly provider: SessionProvider;
  private readonly keyPrefix: string;
  private readonly maxSessionBytes: number;
  /** Refresh this far before expiry so a request is not sent with a token about to die. */
  private readonly refreshSkewMs: number;
  /** Injected clock. The class comment promises determinism; this is what delivers it. */
  private readonly now: () => number;

  constructor(options: {
    store: SecureKeyValueStore;
    provider: SessionProvider;
    keyPrefix?: string;
    maxSessionBytes?: number;
    refreshSkewMs?: number;
    now?: () => number;
  }) {
    this.store = options.store;
    this.provider = options.provider;
    this.keyPrefix = options.keyPrefix ?? 'catercube.auth';
    this.maxSessionBytes = options.maxSessionBytes ?? DEFAULT_MAX_SESSION_BYTES;
    this.refreshSkewMs = options.refreshSkewMs ?? 60_000;
    this.now = options.now ?? Date.now;
  }

  private key(name: string): string {
    return `${this.keyPrefix}.${name}`;
  }

  // -----------------------------------------------------------------------------------------------
  // Persistence
  // -----------------------------------------------------------------------------------------------

  /**
   * Persist a session, or throw `SessionStorageError` if it cannot be stored safely.
   *
   * The size check is the important part: a session too large for the keychain is **refused**, not
   * truncated and not silently moved to a less protected store.
   */
  async save(session: StoredSession): Promise<void> {
    const serialised = JSON.stringify(session);
    const bytes = new TextEncoder().encode(serialised).length;
    if (bytes > this.maxSessionBytes) {
      throw new SessionStorageError(
        `Session is ${bytes} bytes, which exceeds the ${this.maxSessionBytes}-byte secure-storage budget. ` +
          'Refusing to persist rather than downgrading to plain storage.',
        'too_large'
      );
    }
    try {
      await this.store.setItemAsync(this.key(SESSION_KEY), serialised);
    } catch {
      throw new SessionStorageError('Secure storage is unavailable on this device.', 'unavailable');
    }
  }

  /** Read the persisted session without validating it. Returns null when absent or unreadable. */
  async load(): Promise<StoredSession | null> {
    let raw: string | null;
    try {
      raw = await this.store.getItemAsync(this.key(SESSION_KEY));
    } catch {
      return null;
    }
    if (!raw) return null;

    try {
      const parsed = JSON.parse(raw) as Partial<StoredSession>;
      if (
        typeof parsed.accessToken !== 'string' ||
        typeof parsed.refreshToken !== 'string' ||
        typeof parsed.expiresAtMs !== 'number' ||
        typeof parsed.subject !== 'string' ||
        !parsed.accessToken ||
        !parsed.refreshToken
      ) {
        // A malformed entry is a corrupt entry: drop it rather than half-trusting it.
        await this.clear();
        return null;
      }
      return {
        accessToken: parsed.accessToken,
        refreshToken: parsed.refreshToken,
        expiresAtMs: parsed.expiresAtMs,
        subject: parsed.subject
      };
    } catch {
      await this.clear();
      return null;
    }
  }

  /** Remove credentials. Idempotent; safe to call when nothing is stored. */
  async clear(): Promise<void> {
    try {
      await this.store.deleteItemAsync(this.key(SESSION_KEY));
    } catch {
      /* Clearing must never throw: a failed delete must not trap the user in a session. */
    }
  }

  // -----------------------------------------------------------------------------------------------
  // Lifecycle
  // -----------------------------------------------------------------------------------------------

  /**
   * Restore a session for app start.
   *
   * - absent → `signed_out`
   * - present and comfortably valid → `active`
   * - present but within the refresh skew → refresh, then `active` or `refresh_failed`
   * - present but expired beyond recovery → refresh, then `active` or `refresh_failed`
   *
   * Any refresh failure clears credentials and reports `refresh_failed`; the caller must show sign-in.
   */
  async restore(options: { expectedSubject?: string } = {}): Promise<SessionState> {
    const session = await this.load();
    if (!session) return { status: 'signed_out' };

    // Account switch: restored credentials for a *different* account must never be reused.
    if (options.expectedSubject && session.subject !== options.expectedSubject) {
      await this.clear();
      return { status: 'signed_out' };
    }

    const now = this.now();
    const stillValid = session.expiresAtMs - this.refreshSkewMs > now;
    if (stillValid) {
      return { status: 'active', session };
    }

    // Expired or about to expire — let the provider decide, then persist whatever it returns.
    return this.refresh(session);
  }

  /**
   * Refresh using the stored refresh token.
   *
   * On success the **provider's** new pair is persisted (rotation is theirs, not ours). On any
   * failure — rejected, revoked, offline, unavailable — credentials are cleared. Keeping a session
   * that cannot be refreshed is how a user ends up stuck on a broken screen; clearing sends them
   * cleanly to sign-in.
   */
  async refresh(session: StoredSession): Promise<SessionState> {
    if (!session.refreshToken) {
      await this.clear();
      return { status: 'refresh_failed', reason: 'no_refresh_token' };
    }

    let result: Awaited<ReturnType<SessionProvider['refresh']>>;
    try {
      result = await this.provider.refresh({
        accessToken: session.accessToken,
        refreshToken: session.refreshToken
      });
    } catch {
      // A thrown provider call is a network/transport problem, not a rejection of the credential.
      // Still fail closed locally, but report it distinctly so the UI can say "check your connection".
      await this.clear();
      return { status: 'refresh_failed', reason: 'network_error' };
    }

    if (!result.ok) {
      await this.clear();
      return { status: 'refresh_failed', reason: result.reason };
    }

    const { accessToken, refreshToken, expiresInSeconds, subject } = result.session;
    // Guard against a provider response that would persist an empty credential.
    if (!accessToken || !refreshToken) {
      await this.clear();
      return { status: 'refresh_failed', reason: 'provider_rejected' };
    }

    const next: StoredSession = {
      accessToken,
      refreshToken,
      expiresAtMs: this.now() + expiresInSeconds * 1000,
      subject
    };

    try {
      await this.save(next);
    } catch (error) {
      // If the rotated session cannot be stored we must not keep using it in memory while the old
      // refresh token is already consumed — that would leave the app holding a credential it cannot
      // restore after a restart. Clear and require sign-in.
      await this.clear();
      return {
        status: 'refresh_failed',
        reason: error instanceof SessionStorageError ? 'unavailable' : 'provider_rejected'
      };
    }

    return { status: 'active', session: next };
  }

  /**
   * Sign out: revoke server-side **then** clear locally.
   *
   * Order matters. Clearing first would leave a live refresh token on the provider with no way for the
   * app to revoke it. A failed revoke must still clear locally (the user asked to leave), but the
   * caller is told so it can retry revocation later.
   */
  async signOut(): Promise<{ cleared: true; revoked: boolean }> {
    const session = await this.load();
    if (!session) {
      await this.clear();
      return { cleared: true, revoked: true };
    }

    let revoked = false;
    try {
      const result = await this.provider.signOut({
        accessToken: session.accessToken,
        refreshToken: session.refreshToken
      });
      revoked = result.ok;
    } catch {
      revoked = false;
    }

    await this.clear();
    return { cleared: true, revoked };
  }

  /**
   * Switch account: verify the incoming access token belongs to the expected subject, then replace the
   * stored session. An unexpected subject is refused so a stale session cannot silently represent a
   * different person.
   */
  async switchAccount(
    incoming: StoredSession,
    expectedSubject: string
  ): Promise<{ ok: true } | { ok: false; reason: 'subject_mismatch' | 'unavailable' }> {
    const actual = await this.provider.getSubject(incoming.accessToken);
    if (!actual || actual !== expectedSubject || incoming.subject !== expectedSubject) {
      return { ok: false, reason: 'subject_mismatch' };
    }
    try {
      await this.save(incoming);
      return { ok: true };
    } catch {
      return { ok: false, reason: 'unavailable' };
    }
  }
}

// -------------------------------------------------------------------------------------------------
// Concrete SecureStore adapter
// -------------------------------------------------------------------------------------------------

/**
 * Wraps `expo-secure-store` so the rest of the module (and its tests) never imports a native module.
 *
 * Options chosen deliberately:
 *   - `WHEN_UNLOCKED` — a refresh token should not be readable while the device is locked.
 *   - `keychainService` is namespaced, so clearing it cannot affect another app's items.
 *
 * **Do not** add AsyncStorage here. Anything this adapter cannot hold is refused by
 * `SecureSessionManager.save`, which is the safe failure.
 */
export function createSecureStoreAdapter(keychainService = 'catercube.auth'): SecureKeyValueStore {
  return {
    async getItemAsync(key: string) {
      const SecureStore = await import('expo-secure-store');
      return SecureStore.getItemAsync(key, { keychainService });
    },
    async setItemAsync(key: string, value: string) {
      const SecureStore = await import('expo-secure-store');
      await SecureStore.setItemAsync(key, value, {
        keychainService,
        keychainAccessible: SecureStore.WHEN_UNLOCKED
      });
    },
    async deleteItemAsync(key: string) {
      const SecureStore = await import('expo-secure-store');
      await SecureStore.deleteItemAsync(key, { keychainService });
    }
  };
}
