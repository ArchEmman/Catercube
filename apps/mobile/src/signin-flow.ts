/**
 * D-012 — sign-in screen model for the native app.
 *
 * ## Why this is a separate module
 *
 * There is no React Native test renderer in this sandbox (and no emulator), so anything that lives
 * only inside `App.tsx` cannot be verified. Everything here is **pure**: given an event and a state,
 * it returns the next state and the effects to run. `App.tsx` owns only the rendering and the
 * `useState`/`useEffect` glue.
 *
 * ## The rule this file exists to enforce
 *
 * There are **two mutually exclusive authentication surfaces**, and neither can degrade into the
 * other:
 *
 *   - **Demo identities** — sandbox previews only, gated exactly like the web console
 *     (`CATERCUBE_ALLOW_SANDBOX_AUTH` / `VERCEL_ENV=preview` / non-production).
 *   - **Supabase sign-in** — only when `EXPO_PUBLIC_SUPABASE_AUTH_ENABLED === 'true'` *and* the
 *     project URL/key resolve. Never otherwise.
 *
 * A missing configuration or a provider failure must land the user on a screen that says so. It must
 * **never** quietly offer a demo identity instead: that would be a silent authority downgrade, and a
 * user who typed their email address would be handed someone else's event instead of being told the
 * truth. `resolveSignInMode()` and the `auth_unavailable` state exist for that reason, and tests pin
 * it.
 *
 * Nothing here grants a permission. It chooses which sign-in surface to draw and which provider call
 * to make; authorization stays in `@catercube/core` and, on the server, in the API layer.
 */

import type { SessionProvider, SessionState, StoredSession } from './secure-session';
import type { OtpSignInProvider, OtpVerifyResult } from './supabase-session-provider';

// -------------------------------------------------------------------------------------------------
// Email input
// -------------------------------------------------------------------------------------------------

/**
 * Normalise an email address for sign-in: trimmed and lowercased, or `null` when it is not a
 * plausible address.
 *
 * Supabase Auth treats the email as the OTP user identity, so **the same normalised string must be
 * passed to both `signInWithOtp` and `verifyOtp`** — differing casing or whitespace is the classic
 * "the code never works" failure. This is deliberately a pragmatic validation (one `@`, a dot-bearing
 * domain, no spaces, bounded length), not a full RFC 5322 parser: its job is to disable the send
 * button on obvious junk and to normalise consistently, while the provider remains the authority on
 * whether the address can receive a code. It is not a security control.
 */
export const EMAIL_MAX_LENGTH = 254;

export function normalizeEmail(raw: string): string | null {
  const trimmed = raw.trim().toLowerCase();
  if (trimmed.length === 0 || trimmed.length > EMAIL_MAX_LENGTH) return null;
  if (/\s/.test(trimmed)) return null;
  const at = trimmed.indexOf('@');
  if (at <= 0 || at === trimmed.length - 1 || trimmed.indexOf('@', at + 1) !== -1) return null;
  const domain = trimmed.slice(at + 1);
  if (!domain.includes('.') || domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
    return null;
  }
  return trimmed;
}

/** Display form for a normalised address: it already is one. Unknown input is returned unchanged. */
export function formatEmail(normalised: string): string {
  return normalised;
}

/** The OTP is a fixed-length provider-managed code (Supabase email codes are 6 digits); we only gate length, never guess the value. */
export const OTP_LENGTH = 6;

/** Digits only, capped at the code length so a paste of a whole email cannot overflow the field. */
export function sanitizeOtpInput(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, OTP_LENGTH);
}

/** Preserves the first character and the domain so the user can recognise the address on screen. */
export function maskEmail(normalised: string): string {
  const at = normalised.indexOf('@');
  if (at <= 0) return '••••';
  return `${normalised[0]!}••••${normalised.slice(at)}`;
}

// -------------------------------------------------------------------------------------------------
// Is the provider function available at all?
// -------------------------------------------------------------------------------------------------

export type ProviderAvailability =
  | { kind: 'enabled' }
  /** Flag/project config absent. The screen must say so and must not offer demo identities. */
  | { kind: 'not_configured' }
  /**
   * Real provider is not available in this build, but demo identities are (a sandbox deployment).
   * This is the *only* path on which demo identities may be offered.
   */
  | { kind: 'demo_only' };

export interface SignInEnvironment {
  /** Whether `createSupabaseSessionProvider` returned a provider. */
  providerConfigured: boolean;
  /** Sandbox deployment gate, identical to the web console's. Never true in Production. */
  demoIdentitiesAllowed: boolean;
}

/**
 * Choose which surface the sign-in screen draws.
 *
 * The asymmetry is deliberate: **provider** always wins when it exists, so a deployment that has
 * invested in real auth cannot be downgraded to synthetic identities by a flag misconfiguration.
 * `demo_only` requires the sandbox gate explicitly, so Production without a provider gets
 * `not_configured` — a dead end that says so, which is the fail-closed outcome the project requires.
 */
export function resolveSignInMode(env: SignInEnvironment): ProviderAvailability {
  if (env.providerConfigured) return { kind: 'enabled' };
  if (env.demoIdentitiesAllowed) return { kind: 'demo_only' };
  return { kind: 'not_configured' };
}

// -------------------------------------------------------------------------------------------------
// State
// -------------------------------------------------------------------------------------------------

export type SignInStep = 'email' | 'code';

/** Copy for a failed provider call. Never contains provider text — see the adapter. */
export type ProviderErrorCode =
  | 'rate_limited'
  | 'invalid_email'
  | 'network_error'
  | 'provider_rejected'
  | 'invalid_code'
  | 'expired_code';

export interface SignInState {
  step: SignInStep;
  /** Raw text field value, not yet normalised — the user is mid-typing. */
  emailInput: string;
  /** The E.164 number the code was actually sent to. Never re-derived from the field. */
  pendingEmail: string | null;
  codeInput: string;
  /** True while a provider call is in flight; every button is disabled. */
  busy: boolean;
  /** Set when the SDK has accepted the sign-in but SecureStore refused the session. */
  storageFailure: 'too_large' | 'unavailable' | null;
  error: ProviderErrorCode | null;
  /** Attempts made against the current pending address, for the resend affordance. */
  sendsForPendingEmail: number;
}

export function initialSignInState(): SignInState {
  return {
    step: 'email',
    emailInput: '',
    pendingEmail: null,
    codeInput: '',
    busy: false,
    storageFailure: null,
    error: null,
    sendsForPendingEmail: 0
  };
}

// -------------------------------------------------------------------------------------------------
// Copy — one place, so wording cannot drift between screens and tests
// -------------------------------------------------------------------------------------------------

export function providerErrorCopy(code: ProviderErrorCode): string {
  switch (code) {
    case 'rate_limited':
      // Matches the documented provider limits without quoting them as a promise.
      return 'Too many attempts. Wait a minute before trying again.';
    case 'invalid_email':
      return 'That email address was not accepted. Check it and try again.';
    case 'network_error':
      return 'Could not reach the sign-in service. Check your connection and try again.';
    case 'invalid_code':
      return 'That code is not correct. Check your email and try again.';
    case 'expired_code':
      return 'That code has expired. Send a new one.';
    case 'provider_rejected':
      return 'Sign-in did not complete. Try again, or contact support if it keeps failing.';
  }
}

export function storageFailureCopy(kind: 'too_large' | 'unavailable'): string {
  return kind === 'too_large'
    ? 'This device cannot store the session securely, so you have not been signed in. Nothing was saved.'
    : 'Secure storage is unavailable on this device, so you have not been signed in. Nothing was saved.';
}

// -------------------------------------------------------------------------------------------------
// Reducer
// -------------------------------------------------------------------------------------------------

export type SignInEvent =
  | { type: 'email_changed'; value: string }
  | { type: 'code_changed'; value: string }
  | { type: 'send_requested' }
  | { type: 'send_succeeded' }
  | { type: 'send_failed'; reason: Exclude<ProviderErrorCode, 'invalid_code' | 'expired_code'> }
  | { type: 'verify_requested' }
  | { type: 'verify_succeeded' }
  | { type: 'verify_failed'; reason: 'invalid_code' | 'expired_code' | 'rate_limited' | 'network_error' | 'provider_rejected' }
  | { type: 'storage_failed'; kind: 'too_large' | 'unavailable' }
  | { type: 'edit_email' }
  | { type: 'reset' };

/** Result of the reducer: the next screen state plus any provider work to run. */
export interface SignInTransition {
  state: SignInState;
  effect: { kind: 'send_otp'; email: string } | { kind: 'verify_otp'; email: string; code: string } | null;
}

/**
 * Pure transition function.
 *
 * Every guard is here rather than in the JSX so it can be tested: double taps cannot fire two sends,
 * a code cannot be submitted without a pending address, and editing the address always discards the
 * code — a code issued for one address must never be submitted with another.
 */
export function reduceSignIn(state: SignInState, event: SignInEvent): SignInTransition {
  const idle = (next: SignInState): SignInTransition => ({ state: next, effect: null });

  switch (event.type) {
    case 'email_changed':
      return idle({ ...state, emailInput: event.value, error: null });

    case 'code_changed':
      return idle({ ...state, codeInput: sanitizeOtpInput(event.value), error: null });

    case 'send_requested': {
      if (state.busy) return idle(state);
      const email = normalizeEmail(state.emailInput);
      if (!email) {
        return idle({ ...state, error: 'invalid_email' });
      }
      return {
        state: { ...state, busy: true, error: null, pendingEmail: email },
        effect: { kind: 'send_otp', email }
      };
    }

    case 'send_succeeded':
      return idle({
        ...state,
        busy: false,
        step: 'code',
        codeInput: '',
        error: null,
        // Counted only on success, so the resend hint reflects real sends rather than taps.
        sendsForPendingEmail: state.sendsForPendingEmail + 1
      });

    case 'send_failed':
      // Rare but correct: a rejected send returns to the email step rather than showing a code box
      // for a code that was never delivered.
      return idle({ ...state, busy: false, step: 'email', error: event.reason });

    case 'verify_requested': {
      if (state.busy) return idle(state);
      if (!state.pendingEmail) return idle({ ...state, error: 'provider_rejected' });
      if (state.codeInput.length !== OTP_LENGTH) {
        return idle({ ...state, error: 'invalid_code' });
      }
      return {
        state: { ...state, busy: true, error: null },
        effect: { kind: 'verify_otp', email: state.pendingEmail, code: state.codeInput }
      };
    }

    case 'verify_succeeded':
      // The shell switches screens on the session; keep busy until the storage write resolves so a
      // double tap cannot re-submit while the keychain is being written.
      return idle({ ...state, busy: true, error: null });

    case 'verify_failed': {
      if (event.reason === 'expired_code') {
        // Keep the address, clear the code: the user needs a new email, not to retype the address.
        return idle({ ...state, busy: false, codeInput: '', error: event.reason });
      }
      return idle({ ...state, busy: false, error: event.reason });
    }

    case 'storage_failed':
      // Credentials could not be stored, so no session exists. Return to the email step rather than
      // leaving a code box that appears to have worked.
      return idle({ ...state, busy: false, step: 'email', storageFailure: event.kind, error: null });

    case 'edit_email':
      // A code issued for one address must never be submitted with another.
      return idle({
        ...state,
        step: 'email',
        pendingEmail: null,
        codeInput: '',
        sendsForPendingEmail: 0,
        error: null
      });

    case 'reset':
      return idle(initialSignInState());
  }
}

/** Derived UI facts, so the JSX contains no inline policy. */
export function signInView(state: SignInState): {
  canSend: boolean;
  canVerify: boolean;
  canResend: boolean;
  sendLabel: string;
  willResend: boolean;
} {
  const normalised = normalizeEmail(state.emailInput);
  const onCodeStep = state.step === 'code' && state.pendingEmail !== null;
  return {
    // Sending needs a valid number and an idle screen; this is what stops double-sends at the source.
    canSend: !state.busy && normalised !== null,
    canVerify: !state.busy && onCodeStep && state.codeInput.length === OTP_LENGTH,
    canResend: !state.busy && onCodeStep,
    sendLabel: onCodeStep ? 'Send a new code' : 'Send code',
    // The first send is the primary action; afterwards the primary action is "verify".
    willResend: onCodeStep && state.sendsForPendingEmail > 0
  };
}

// -------------------------------------------------------------------------------------------------
// Session shell: restore → signed in / signed out
// -------------------------------------------------------------------------------------------------

/**
 * Provider calls the shell needs.
 *
 * Deliberately a composition of the two existing ports rather than a new abstraction: the shell must
 * not grow auth capabilities the adapter does not have (no minting, no code generation).
 */
export interface SignInProvider extends OtpSignInProvider, SessionProvider {}

export type SessionPhase =
  /** Reading SecureStore on launch. No sign-in UI yet — showing one would flash for signed-in users. */
  | { kind: 'restoring' }
  | {
      kind: 'signed_out';
      /**
       * Why the user is on this screen. `null` is the neutral first-run case; the others all mean a
       * session ended without the user asking, which is information they are entitled to.
       */
      notice: 'expired' | 'signed_out' | 'storage_failure' | 'network_error' | 'revoked' | null;
    }
  | {
      kind: 'signed_in';
      /** Provider subject. Used **only** as a session identity label, never for authorization. */
      subject: string;
      /** True while a refresh is being attempted after a rejected write, so the UI can be honest. */
      refreshing: boolean;
      /**
       * What the server said about this token, once asked. `null` means "not asked yet".
       *
       * The role is deliberately not modelled here: it belongs to the server response and is
       * surfaced by the screen from `WhoAmIResult`, so there is no local copy that could drift.
       */
      server: 'unknown' | 'assigned' | 'unassigned' | 'unauthorized' | 'unavailable';
    };

export function initialSessionPhase(): SessionPhase {
  return { kind: 'restoring' };
}

/**
 * Map a `SecureSessionManager.restore()` outcome to a screen.
 *
 * `refresh_failed` carries a reason and shows a specific notice: a revoked or unreachable credential
 * is not the same event as a user tapping "sign out", and conflating them hides a security-relevant
 * signal from the user. Either way there is no session, so the sign-in screen is correct.
 */
export function phaseFromRestore(
  state: SessionState
): SessionPhase {
  switch (state.status) {
    case 'active':
      return { kind: 'signed_in', subject: state.session.subject, refreshing: false, server: 'unknown' };
    case 'expired':
      // The manager only returns `expired` when it could not refresh, so the session is unusable.
      return { kind: 'signed_out', notice: 'expired' };
    case 'refresh_failed':
      // Reported honestly rather than collapsed into one message: a revoked credential and a train
      // tunnel are different events, and only one of them means "sign in again on any network".
      switch (state.reason) {
        case 'network_error':
          return { kind: 'signed_out', notice: 'network_error' };
        case 'revoked':
        case 'provider_rejected':
          return { kind: 'signed_out', notice: 'revoked' };
        case 'unavailable':
          return { kind: 'signed_out', notice: 'storage_failure' };
        case 'no_refresh_token':
          return { kind: 'signed_out', notice: 'expired' };
      }
    case 'signed_out':
      return { kind: 'signed_out', notice: null };
  }
}

/** Build the persisted record from a verified provider session. */
export function storedSessionFromVerify(
  verified: Extract<OtpVerifyResult, { ok: true }>,
  nowMs: number
): StoredSession {
  return {
    accessToken: verified.session.accessToken,
    refreshToken: verified.session.refreshToken,
    expiresAtMs: nowMs + verified.session.expiresInSeconds * 1000,
    subject: verified.session.subject
  };
}
