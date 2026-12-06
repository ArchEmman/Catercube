/**
 * D-012 Session 21 — the mobile write interaction's decision logic, pure and unit-tested.
 *
 * The UI may **guide** the user toward an action the server could allow; the server decides
 * everything. This module therefore only ever proposes actions that already exist on the server
 * (`acknowledge_vendor_allergy`, `transition_status` → `VENDOR_ACCEPTED`,
 * `confirm_field_safety_brief`), derives them from the **server-resolved** role (from `/api/v1/auth/me`
 * — never from a token claim) and the **server-projected** booking list, and turns the closed
 * `BookingActionOutcome` set into honest copy. It cannot express `assign_operations`, a payment
 * command, a status outside the allowlist, or any identity field.
 *
 * No optimistic claims live here: a "success" message is only ever phrased around what the server's
 * refreshed projection says, and an ambiguous failure is never reported as success or failure.
 */

import type { BookingActionOutcome, BookingActionPayload } from './api-client.ts';

/** One guided action: the exact payload the server knows, plus what it is for. */
export interface GuidedBookingAction {
  payload: BookingActionPayload;
  /** Short button label — states what is recorded, never implies completion or capacity. */
  label: string;
  /** One line of context shown under the button. */
  purpose: string;
}

/**
 * The one action this principal could plausibly attempt on this booking right now, or `null`.
 *
 * Guidance only: the server's `authorizeAction()` and transition invariants remain the authority,
 * and a stale list can absolutely produce a candidate the server denies — the UI then shows the
 * server's own denial text. Derived from the server-resolved role and the server-projected list;
 * nothing here reads a token.
 *
 *   - vendor + `REQUESTED`, brief not yet acknowledged → acknowledge the allergy brief (the server
 *     blocks accepting until this is done);
 *   - vendor + `REQUESTED`, acknowledged (server-projected timestamp) → record the vendor decision
 *     to accept;
 *   - field worker in an active stage (`OPERATIONS_ASSIGNED` / `PICKUP_COMPLETED` /
 *     `ARRIVED_AT_VENUE`) → confirm the safety brief was read;
 *   - everyone and everything else → `null` (no write affordance at all).
 */
export function candidateBookingAction(
  role: string,
  status: string,
  vendorAllergyAckedAtIso: string | null
): GuidedBookingAction | null {
  if (role === 'vendor' && status === 'REQUESTED' && vendorAllergyAckedAtIso === null) {
    return {
      payload: { command: 'acknowledge_vendor_allergy' },
      label: 'Acknowledge allergy brief',
      purpose: 'Records that you have read this booking\u0027s dietary and allergy instructions. The server requires this before a booking can be accepted.'
    };
  }
  if (role === 'vendor' && status === 'REQUESTED' && vendorAllergyAckedAtIso !== null) {
    return {
      payload: { command: 'transition_status', toStatus: 'VENDOR_ACCEPTED' },
      label: 'Record vendor decision: accept',
      purpose: 'Records the vendor decision on this request. The server — not this screen — decides whether the booking is confirmed.'
    };
  }
  if (
    role === 'field_worker' &&
    (status === 'OPERATIONS_ASSIGNED' || status === 'PICKUP_COMPLETED' || status === 'ARRIVED_AT_VENUE')
  ) {
    return {
      payload: { command: 'confirm_field_safety_brief' },
      label: 'Confirm safety brief read',
      purpose: 'Records that the field team has read the dietary and allergy separation protocol for this stage.'
    };
  }
  return null;
}

/** How the outcome banner should look. `warning` is for outcomes whose effect is unknown. */
export type OutcomeTone = 'success' | 'error' | 'warning';

export interface WriteFlowOutcome {
  tone: OutcomeTone;
  /** Final banner text. Verbatim server text where the server gave one. */
  message: string;
  /** True when the session is over and the app should return to the session-ended surface. */
  requiresSignIn: boolean;
  /** True when offering another attempt makes sense (only after the refresh has completed). */
  offerRetry: boolean;
}

/**
 * Turn one write outcome — plus what the post-outcome refetch saw — into the banner.
 *
 * Rules (each pinned by a test):
 *   - a success is phrased around the **refreshed server status**, never around what was pressed;
 *     if the refresh itself failed, the banner says the action was recorded but the status could
 *     not be loaded — it never claims the booking reached any state;
 *   - a denial shows the server's text and offers no retry (retrying cannot change the answer);
 *   - an ambiguous failure says the result is unknown and points at the refreshed status; a manual
 *     retry is offered only once the refresh has completed;
 *   - an unavailable failure is retryable only when the transport-level answer said so;
 *   - nothing here implies capacity, delivery or operational confirmation.
 */
export function writeFlowOutcome(
  outcome: BookingActionOutcome,
  refreshedStatus: string | null,
  refreshFailed: boolean
): WriteFlowOutcome {
  switch (outcome.kind) {
    case 'succeeded': {
      if (refreshedStatus !== null) {
        return {
          tone: 'success',
          message: `Recorded. The server now shows this booking as ${refreshedStatus}.`,
          requiresSignIn: false,
          offerRetry: false
        };
      }
      return {
        tone: 'warning',
        message:
          'The server recorded that action, but the refreshed status could not be loaded. ' +
          'Reopen your bookings to see the current state before doing anything else.',
        requiresSignIn: false,
        offerRetry: false
      };
    }
    case 'forbidden':
    case 'invalidTransition':
    case 'rejected':
    case 'notFound':
      return { tone: 'error', message: outcome.message, requiresSignIn: false, offerRetry: false };
    case 'unassigned':
      return {
        tone: 'error',
        message:
          'Your account is not yet enrolled for any events. CaterCube staff resolve access on the ' +
          'server; there is nothing to do on this device until that is set up.',
        requiresSignIn: false,
        offerRetry: false
      };
    case 'unauthorized':
      return {
        tone: 'error',
        message: 'Your session is no longer valid. Sign in again to continue.',
        requiresSignIn: true,
        offerRetry: false
      };
    case 'ambiguous':
      return {
        tone: 'warning',
        message:
          refreshedStatus !== null
            ? `The network dropped before CaterCube could confirm the result, so the request may or may not have gone through. The server currently shows this booking as ${refreshedStatus}. Check that status before trying again.`
            : 'The network dropped before CaterCube could confirm the result, so the request may or may not have gone through, and the current status could not be loaded. Check your connection before trying again.',
        requiresSignIn: false,
        offerRetry: true
      };
    case 'unavailable':
      return {
        tone: 'error',
        message: outcome.message,
        requiresSignIn: false,
        offerRetry: outcome.retryable
      };
  }
}

/** `accessibilityState` for an action button: single-flight writes disable every write affordance. */
export function actionButtonState(actionInFlight: boolean, refreshing: boolean): {
  disabled: boolean;
  busy: boolean;
} {
  return { disabled: actionInFlight || refreshing, busy: actionInFlight };
}
