/**
 * D-012 — binds the sign-in screen to the real session manager and provider.
 *
 * `App.tsx` should not know how a session is persisted, refreshed or revoked. This module owns that
 * wiring and exposes three operations: restore on launch, handle one UI event, sign out. It is
 * deliberately free of React so it can be tested directly against fakes; the component layer holds
 * only `useState`.
 *
 * ## What this module refuses to do
 *
 *   - It never constructs a provider. One is injected; if none exists the shell reports
 *     `not_configured` and the screen shows a dead end. There is no fallback branch.
 *   - It never touches demo identities. That gate lives in `sandbox-gate.ts` and is read on a
 *     completely separate path.
 *   - It never decides authorization. A signed-in subject is a *label*; permissions stay in
 *     `@catercube/core` and the server API.
 *
 * ## Why `handle()` takes and returns state
 *
 * Keeping the screen state in the caller avoids a mutable singleton whose lifecycle would differ
 * between React and tests. `reduceSignIn()` stays the only place that decides what an event means;
 * this module's job is to run the provider effect it returns and interpret the result.
 */

import type { SecureSessionManager } from './secure-session.ts';
import {
  phaseFromRestore,
  reduceSignIn,
  storedSessionFromVerify,
  type ProviderErrorCode,
  type SignInEvent,
  type SignInProvider,
  type SignInState,
  type SessionPhase
} from './signin-flow.ts';
import { SessionStorageError } from './secure-session.ts';
import {
  fetchWhoAmI,
  fetchBookings,
  submitBookingAction,
  type ApiClientOptions,
  type WhoAmIResult,
  type BookingsResult,
  type BookingActionOutcome,
  type BookingActionPayload
} from './api-client.ts';

export interface SessionShellDeps {
  manager: Pick<SecureSessionManager, 'restore' | 'save' | 'signOut' | 'load'>;
  /** `null` means real sign-in is not configured for this build. A supported state, not an error. */
  provider: SignInProvider | null;
  /** Injectable clock, so expiry maths is deterministic in tests. Production passes `Date.now`. */
  now: () => number;
  /**
   * Where the CaterCube API lives, and how to call it. Required for role resolution: without an API
   * there is no server to say who the caller is, so a session stays on the pending-role screen.
   */
  api?: ApiClientOptions | null;
}

export interface HandleResult {
  state: SignInState;
  /** Set when the provider returned a session that was then stored successfully. */
  signedIn: boolean;
  /**
   * The provider's subject for the session that was just stored. Present only on success.
   *
   * It is a **label for display**, never an authorization input: `authorizeAction()` decides what a
   * principal may do from the server-resolved `Principal`, not from anything the app shows.
   */
  subject: string | null;
}

export interface SessionShell {
  /** Read SecureStore and either resume or ask for sign-in. */
  restore(): Promise<SessionPhase>;
  /** Feed one UI event through the reducer, then run the provider work it asked for. */
  handle(state: SignInState, event: SignInEvent): Promise<HandleResult>;
  /** Revoke then clear, exactly as `SecureSessionManager` defines it. */
  signOut(): Promise<{ cleared: true; revoked: boolean }>;
  /**
   * Ask the server which principal this session belongs to.
   *
   * Returns `null` when there is no API configured — the caller then stays on pending-role rather
   * than inventing a role. The stored session is read fresh so the access token is the current one.
   */
  resolvePrincipal(): Promise<WhoAmIResult | null>;
  /**
   * Fetch the caller's scoped bookings from `GET /api/v1/bookings`.
   *
   * Same discipline as `resolvePrincipal()`: the stored session is read fresh so no caller can
   * substitute a token, and `null` means no API is configured for this build.
   */
  fetchBookings(): Promise<BookingsResult | null>;
  /**
   * Submit one booking action to `POST /api/v1/bookings/[id]/actions` (Session 17 route).
   *
   * Same discipline as the reads: the stored session is read fresh so no caller can substitute a
   * token, only the access token is sent, and `null` means no API is configured for this build.
   * The payload comes from the closed client union — there is no way to send a role, actor or
   * assignment field, and the server remains the only authorization authority.
   */
  submitBookingAction(bookingId: string, payload: BookingActionPayload): Promise<BookingActionOutcome | null>;
}

export function createSessionShell(deps: SessionShellDeps): SessionShell {
  const { manager, provider, now } = deps;

  return {
    async restore(): Promise<SessionPhase> {
      try {
        return phaseFromRestore(await manager.restore());
      } catch {
        // `restore()` is documented as non-throwing; if that ever changes, fail closed to sign-in
        // rather than leaving the app on a spinner forever.
        return { kind: 'signed_out', notice: null };
      }
    },

    async handle(state: SignInState, event: SignInEvent): Promise<HandleResult> {
      const { state: next, effect } = reduceSignIn(state, event);
      if (!effect) return { state: next, signedIn: false, subject: null };

      // No provider: the reducer only produces effects for send/verify, so refuse both explicitly
      // rather than leaving `busy` stuck. This is the "configuration missing" path and it must be
      // visible to the user, not silently swallowed.
      if (!provider) {
        const failed: SignInState = {
          ...next,
          busy: false,
          step: effect.kind === 'send_otp' ? 'phone' : next.step,
          error: 'provider_rejected'
        };
        return { state: failed, signedIn: false, subject: null };
      }

      if (effect.kind === 'send_otp') {
        const result = await provider.requestOtp(effect.phone);
        if (result.ok) {
          return {
            state: reduceSignIn(next, { type: 'send_succeeded' }).state,
            signedIn: false,
            subject: null
          };
        }
        return {
          state: reduceSignIn(next, { type: 'send_failed', reason: result.reason }).state,
          signedIn: false,
          subject: null
        };
      }

      // effect.kind === 'verify_otp'
      const verified = await provider.verifyOtp(effect.phone, effect.code);
      if (!verified.ok) {
        return {
          state: reduceSignIn(next, {
            type: 'verify_failed',
            reason: verified.reason as Exclude<ProviderErrorCode, 'invalid_phone'>
          }).state,
          signedIn: false,
          subject: null
        };
      }

      // The provider accepted the code. Persist before declaring success: an unstored session is not
      // a session, and the user must be told the difference between "wrong code" and "this device
      // cannot keep you signed in".
      try {
        await manager.save(storedSessionFromVerify(verified, now()));
      } catch (error) {
        const kind = error instanceof SessionStorageError ? error.code : 'unavailable';
        return {
          state: reduceSignIn(next, {
            type: 'storage_failed',
            kind: kind === 'too_large' ? 'too_large' : 'unavailable'
          }).state,
          signedIn: false,
          subject: null
        };
      }

      return {
        state: reduceSignIn(next, { type: 'verify_succeeded' }).state,
        signedIn: true,
        subject: verified.session.subject
      };
    },

    async signOut() {
      return manager.signOut();
    },

    async resolvePrincipal(): Promise<WhoAmIResult | null> {
      if (!deps.api) return null;

      // Read the session rather than taking it as a parameter: the caller cannot supply a token, so a
      // stale or substituted credential cannot be sent.
      const session = await manager.load();
      if (!session) {
        return { kind: 'unauthorized', code: 'NO_SESSION' };
      }
      return fetchWhoAmI(session, deps.api);
    },

    async fetchBookings(): Promise<BookingsResult | null> {
      if (!deps.api) return null;

      const session = await manager.load();
      if (!session) {
        return { kind: 'unauthorized', code: 'NO_SESSION' };
      }
      return fetchBookings(session, deps.api);
    },

    async submitBookingAction(bookingId, payload): Promise<BookingActionOutcome | null> {
      if (!deps.api) return null;

      const session = await manager.load();
      if (!session) {
        return { kind: 'unauthorized', code: 'NO_SESSION' };
      }
      return submitBookingAction(session, bookingId, payload, deps.api);
    }
  };
}
