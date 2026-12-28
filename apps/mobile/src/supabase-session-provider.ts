/**
 * D-012 — real Supabase Auth adapter for the mobile app.
 *
 * ## What this file is, and what it deliberately is not
 *
 * It is a **thin translation layer** between the official `@supabase/supabase-js` client and this app's
 * `SessionProvider` / sign-in ports. It owns no auth logic of its own:
 *
 *   - OTP **issuance** → `supabase.auth.signInWithOtp()` (Supabase generates the code)
 *   - OTP **verification** → `supabase.auth.verifyOtp()` (Supabase compares the code).
 *     Delivery channel (Session 27): **email OTP** — Supabase's own email pipeline, replacing the
 *     MSG91/SMS direction (superseded by the owner). Still delivery only; still no custom OTP logic.
 *   - **Refresh + rotation + reuse detection** → `supabase.auth.refreshSession()` (Supabase's, entirely)
 *
 * We never generate a code, never compare one, never mint a token, and never implement rotation or
 * reuse heuristics. Each of those would create a second, weaker source of truth — the exact mistake
 * corrected in Session 10 and guarded against since.
 *
 * ## Persistence: SecureStore is the only store
 *
 * `persistSession: false` is set on the client, so the SDK keeps **no** copy of the session in
 * AsyncStorage/localStorage. `SecureSessionManager` is the single owner of persistence, and it writes
 * to `expo-secure-store` only. This matters on React Native, where the SDK's default storage is
 * unencrypted.
 *
 * ## Fail closed
 *
 * `createSupabaseSessionProvider()` returns `null` when configuration is missing or malformed. Callers
 * must treat `null` as "real auth unavailable" — never as a cue to fall back to demo identities.
 *
 * ## Testability
 *
 * The SDK client is **injected**, not constructed from the network. Tests pass a fake shaped like the
 * parts of `GoTrueClient` we use, so no request ever leaves the process and no credential is required.
 */

import type { SessionProvider, RefreshFailure, ProviderConfig } from './secure-session';

// -------------------------------------------------------------------------------------------------
// The narrow slice of the SDK we depend on
// -------------------------------------------------------------------------------------------------

/**
 * Only the methods this app calls. Narrowing the surface keeps the adapter honest and lets tests
 * substitute a small fake instead of mocking the whole SDK.
 *
 * Types mirror `@supabase/auth-js` rather than being invented: `AuthError` has `message`/`status`;
 * a session has `access_token`, `refresh_token`, `expires_in` and a `user` with `id`.
 */
export interface SupabaseAuthLike {
  signInWithOtp(credentials: { email: string }): Promise<{
    data: { user: unknown | null; session: unknown | null; messageId?: string | null };
    error: { message?: string; status?: number } | null;
  }>;
  verifyOtp(params: {
    email: string;
    token: string;
    type: 'email';
  }): Promise<{
    data: { user: { id: string } | null; session: SupabaseSessionLike | null };
    error: { message?: string; status?: number } | null;
  }>;
  refreshSession(): Promise<{
    data: { user: { id: string } | null; session: SupabaseSessionLike | null };
    error: { message?: string; status?: number } | null;
  }>;
  signOut(): Promise<{ error: { message?: string; status?: number } | null }>;
  getUser(): Promise<{
    data: { user: { id: string } | null };
    error: { message?: string; status?: number } | null;
  }>;
}

/** The subset of the SDK `Session` we read. */
export interface SupabaseSessionLike {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  user?: { id?: string } | null;
}

// -------------------------------------------------------------------------------------------------
// Sign-in result types (OTP)
// -------------------------------------------------------------------------------------------------

export type OtpRequestResult =
  | { ok: true }
  | { ok: false; reason: 'rate_limited' | 'invalid_email' | 'network_error' | 'provider_rejected' };

export type OtpVerifyResult =
  | { ok: true; session: { accessToken: string; refreshToken: string; expiresInSeconds: number; subject: string } }
  | { ok: false; reason: 'invalid_code' | 'expired_code' | 'rate_limited' | 'network_error' | 'provider_rejected' };

/** Port for the sign-in screen. Supabase implements both calls; nothing here mints a code. */
export interface OtpSignInProvider {
  requestOtp(email: string): Promise<OtpRequestResult>;
  verifyOtp(email: string, code: string): Promise<OtpVerifyResult>;
}

// -------------------------------------------------------------------------------------------------
// Error classification
// -------------------------------------------------------------------------------------------------

/**
 * Map a provider error to our vocabulary.
 *
 * Deliberately coarse: the UI needs to distinguish "wrong code", "rate limited" and "try again later",
 * and nothing else. Provider error text is never surfaced to the user, because it can leak whether an
 * address is registered.
 */
function classify(error: { message?: string; status?: number } | null): {
  /** Present only when the SDK reported an HTTP status; absence itself is meaningful (no response). */
  status: number | null;
  message: string;
} {
  const status = error?.status;
  return {
    status: typeof status === 'number' ? status : null,
    message: (error?.message ?? '').toLowerCase()
  };
}

function isRateLimited(error: { status: number | null; message: string }): boolean {
  // 429 is the documented rate-limit signal; the message check covers SDK versions that omit status.
  return error.status === 429 || error.message.includes('rate limit') || error.message.includes('too many');
}

function isNetworkish(error: { status: number | null; message: string }): boolean {
  // No HTTP status means the request never completed (fetch failure), which is different from a
  // rejection — the user should be told to check connectivity rather than that their code was wrong.
  if (error.status !== null) return false;
  return (
    error.message.includes('fetch') ||
    error.message.includes('network') ||
    error.message.includes('timeout') ||
    error.message === ''
  );
}

function isExpiredCode(error: { status: number | null; message: string }): boolean {
  return error.message.includes('expired');
}

function isInvalidCode(error: { status: number | null; message: string }): boolean {
  return (
    error.status === 401 ||
    error.message.includes('invalid') ||
    error.message.includes('incorrect') ||
    error.message.includes('token has expired or is invalid')
  );
}

// -------------------------------------------------------------------------------------------------
// Session validity guard
// -------------------------------------------------------------------------------------------------

/**
 * A provider response is only usable if it carries a complete session.
 *
 * The SDK can return `{ session: null, user: ... }` on some paths; persisting a half-session would
 * produce a credential that can never be refreshed. Refusing here keeps `SecureSessionManager`'s own
 * invariant intact rather than relying on it twice.
 */
function toSession(
  session: SupabaseSessionLike | null
): { accessToken: string; refreshToken: string; expiresInSeconds: number; subject: string } | null {
  if (!session) return null;
  const { access_token, refresh_token, expires_in, user } = session;
  if (!access_token || !refresh_token) return null;
  const subject = typeof user?.id === 'string' ? user.id : '';
  if (!subject) return null;
  return {
    accessToken: access_token,
    refreshToken: refresh_token,
    expiresInSeconds: typeof expires_in === 'number' && expires_in > 0 ? expires_in : 3600,
    subject
  };
}

// -------------------------------------------------------------------------------------------------
// Adapter
// -------------------------------------------------------------------------------------------------

/**
 * Adapts a Supabase auth client to this app's ports.
 *
 * Both `SessionProvider` (session lifecycle) and `OtpSignInProvider` (sign-in) are implemented here so
 * there is exactly one place where provider call shapes are translated.
 */
export class SupabaseSessionProvider implements SessionProvider, OtpSignInProvider {
  private readonly auth: SupabaseAuthLike;

  constructor(auth: SupabaseAuthLike) {
    this.auth = auth;
  }

  // -----------------------------------------------------------------------------------------------
  // OtpSignInProvider — Supabase issues and verifies; we only translate
  // -----------------------------------------------------------------------------------------------

  /**
   * Ask Supabase to send a code. **No code is generated here** — the SDK request carries only the
   * email address, and Supabase Auth composes and delivers the email itself (built-in sender or the
   * owner-configured SMTP). The email is the OTP user identity: the same normalised string must be
   * passed to the verify call.
   */
  async requestOtp(email: string): Promise<OtpRequestResult> {
    try {
      const { error } = await this.auth.signInWithOtp({ email });
      if (!error) return { ok: true };

      const classified = classify(error);
      if (isRateLimited(classified)) return { ok: false, reason: 'rate_limited' };
      if (isNetworkish(classified)) return { ok: false, reason: 'network_error' };
      // Supabase rejects a malformed number with a 400; treat anything 4xx as a bad request.
      if (classified.status !== null && classified.status >= 400 && classified.status < 500) {
        return { ok: false, reason: 'invalid_email' };
      }
      return { ok: false, reason: 'provider_rejected' };
    } catch {
      return { ok: false, reason: 'network_error' };
    }
  }

  /**
   * Ask Supabase to verify a code. **We never compare the code ourselves** — `verifyOtp` does, and a
   * failure here is the provider's verdict.
   */
  async verifyOtp(email: string, code: string): Promise<OtpVerifyResult> {
    try {
      const { data, error } = await this.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error) {
        const classified = classify(error);
        if (isRateLimited(classified)) return { ok: false, reason: 'rate_limited' };
        if (isNetworkish(classified)) return { ok: false, reason: 'network_error' };
        if (isExpiredCode(classified)) return { ok: false, reason: 'expired_code' };
        if (isInvalidCode(classified)) return { ok: false, reason: 'invalid_code' };
        return { ok: false, reason: 'provider_rejected' };
      }

      const session = toSession(data.session);
      // A "successful" response with no usable session is not a success.
      if (!session) return { ok: false, reason: 'provider_rejected' };
      return { ok: true, session };
    } catch {
      return { ok: false, reason: 'network_error' };
    }
  }

  // -----------------------------------------------------------------------------------------------
  // SessionProvider — rotation belongs to the SDK/provider
  // -----------------------------------------------------------------------------------------------

  /**
   * Rotate the session.
   *
   * The SDK is seeded from the stored pair first (see `seedStoredSession`). Rotation,
   * reuse detection and the grace window are entirely Supabase's — this method neither inspects nor
   * re-implements them, and it deliberately does **not** pass the token through, so there is no way
   * for the app to substitute a token of its own.
   */
  async refresh(stored: { accessToken: string; refreshToken: string }): Promise<
    | { ok: true; session: { accessToken: string; refreshToken: string; expiresInSeconds: number; subject: string } }
    | { ok: false; reason: RefreshFailure }
  > {
    try {
      // `persistSession: false` means the SDK starts each launch empty. Hand it the stored pair first,
      // otherwise the refresh is sent with no session and fails — which would look like a revoked
      // credential and silently sign the user out on every cold start.
      const seeded = await this.seedStoredSession({
        accessToken: stored.accessToken,
        refreshToken: stored.refreshToken
      });
      if (!seeded.ok) {
        // No SDK session and no way to install one: not a credential problem, so report it as
        // provider_rejected (the manager clears and sends the user to sign-in) rather than `revoked`.
        return { ok: false, reason: 'provider_rejected' };
      }

      const { data, error } = await this.auth.refreshSession();
      if (error) {
        const classified = classify(error);
        if (isNetworkish(classified)) return { ok: false, reason: 'network_error' };
        // A rejected refresh means the credential family is dead (reuse detected, revoked, expired).
        return { ok: false, reason: 'revoked' };
      }

      const session = toSession(data.session);
      if (!session) return { ok: false, reason: 'provider_rejected' };
      return { ok: true, session };
    } catch {
      return { ok: false, reason: 'network_error' };
    }
  }

  /**
   * Revoke server-side. Must not throw: a failed revoke still lets the caller clear locally.
   *
   * With `persistSession: false` the SDK has no session after a relaunch, and `signOut()` with nothing
   * loaded cannot revoke the real token. The stored pair is installed first so the provider revokes the
   * token we actually hold.
   */
  async signOut(session: { accessToken: string; refreshToken: string }): Promise<{ ok: boolean }> {
    try {
      const seeded = await this.seedStoredSession(session);
      if (!seeded.ok) return { ok: false };
      const { error } = await this.auth.signOut();
      return { ok: !error };
    } catch {
      return { ok: false };
    }
  }

  /** Identify the current token's owner. Returns null when the provider cannot say. */
  async getSubject(_accessToken: string): Promise<string | null> {
    try {
      const { data, error } = await this.auth.getUser();
      if (error) return null;
      return typeof data.user?.id === 'string' ? data.user.id : null;
    } catch {
      return null;
    }
  }

  // -----------------------------------------------------------------------------------------------
  // SDK seeding — needed because persistSession is off
  // -----------------------------------------------------------------------------------------------

  /**
   * Push a stored session back into the SDK before refreshing.
   *
   * With `persistSession: false` the SDK starts empty on each launch, so a restored refresh token must
   * be handed to it. This is **not** a token mint or an exchange: the values come straight from
   * SecureStore and the SDK treats them as its current session.
   *
   * Exposed as an optional method on the concrete class rather than the port, so `SessionProvider`
   * implementers are not forced to have a notion of "seeding".
   */
  async seedStoredSession(session: {
    accessToken: string;
    refreshToken: string;
  }): Promise<{ ok: boolean }> {
    const auth = this.auth as SupabaseAuthLike & {
      setSession?: (s: { access_token: string; refresh_token: string }) => Promise<{
        data: { session: SupabaseSessionLike | null };
        error: { message?: string; status?: number } | null;
      }>;
    };
    if (typeof auth.setSession !== 'function') return { ok: false };
    try {
      const { error } = await auth.setSession({
        access_token: session.accessToken,
        refresh_token: session.refreshToken
      });
      return { ok: !error };
    } catch {
      return { ok: false };
    }
  }
}

// -------------------------------------------------------------------------------------------------
// Factory — fail closed
// -------------------------------------------------------------------------------------------------

/** Injection seam so tests never construct a real client. */
export type SupabaseClientFactory = (config: ProviderConfig) => SupabaseAuthLike;

/**
 * Create the provider, or `null` when the deployment is not configured.
 *
 * The `factory` must be supplied by the caller (see `createSupabaseClientFactory`), which keeps this
 * module free of an import that would pull the network SDK into unit tests.
 *
 * **A deliberate extra gate:** even with configuration present, this returns `null` unless
 * `EXPO_PUBLIC_SUPABASE_AUTH_ENABLED` is `true`. Merely having a URL and a key must not switch real
 * authentication on — that is an owner decision that requires the DLT/legal prerequisites.
 */
export function createSupabaseSessionProvider(
  env: Record<string, string | undefined>,
  resolveConfig: (env: Record<string, string | undefined>) => ProviderConfig | null,
  factory: SupabaseClientFactory | null
): SupabaseSessionProvider | null {
  if (env.EXPO_PUBLIC_SUPABASE_AUTH_ENABLED?.trim().toLowerCase() !== 'true') return null;

  const config = resolveConfig(env);
  if (!config) return null;
  if (!factory) return null;

  try {
    const auth = factory(config);
    return new SupabaseSessionProvider(auth);
  } catch {
    // A client that cannot be constructed must not authenticate anyone.
    return null;
  }
}
