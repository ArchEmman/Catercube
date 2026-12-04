import type {
  BookingRecord,
  BookingStatus,
  VendorResponseEscalation,
  VendorResponsePolicy,
  VendorResponseSla,
  VendorResponseSlaState
} from './types.js';

/**
 * Vendor response SLA + operations escalation.
 *
 * Design rules (see `docs/skills/security-and-privacy.md` and `D-011`):
 * - Deterministic: every function takes `nowIso` as an argument. No hidden `Date.now()` inside a
 *   rule, so tests can pin the clock exactly and behaviour cannot drift at midnight.
 * - Configurable, never an approved promise: the policy is injected. The sandbox default below is
 *   labelled as a sandbox value and is NOT a commercial service guarantee (`D-005`, `D-006`).
 * - Blame-free operational language: these strings are read by staff and, in part, by clients and
 *   vendors. They describe what to do next, never who is at fault, and never invent a penalty,
 *   refund or cancellation consequence that has not been approved.
 */

const MINUTE_MS = 60_000;

/**
 * Sandbox response policy. **Not an approved service-level agreement.** Windows are chosen to make
 * the sandbox pleasant to exercise, not to represent a commercial commitment.
 */
export const SANDBOX_VENDOR_RESPONSE_POLICY: VendorResponsePolicy = {
  responseWindowMinutes: 120,
  dueSoonLeadMinutes: 30,
  breachGraceMinutes: 240,
  policyNotice:
    'Sandbox vendor-response window. Response times, escalation consequences and any service commitment require owner approval and are not yet a commercial promise (D-005, D-006).'
};

/** Statuses where the vendor is still expected to decide. */
const AWAITING_VENDOR: readonly BookingStatus[] = ['REQUESTED'];

/** Statuses where a decision has already happened, so the clock no longer runs. */
const VENDOR_DECIDED: readonly BookingStatus[] = [
  'VENDOR_ACCEPTED',
  'VENDOR_REJECTED',
  'OPERATIONS_ASSIGNED',
  'PICKUP_COMPLETED',
  'ARRIVED_AT_VENUE',
  'SERVING_STARTED',
  'EQUIPMENT_RETURNED',
  'CLOSED'
];

export function validateVendorResponsePolicy(policy: VendorResponsePolicy): string[] {
  const errors: string[] = [];
  if (!Number.isFinite(policy.responseWindowMinutes) || policy.responseWindowMinutes <= 0) {
    errors.push('responseWindowMinutes must be a positive number.');
  }
  if (!Number.isFinite(policy.dueSoonLeadMinutes) || policy.dueSoonLeadMinutes < 0) {
    errors.push('dueSoonLeadMinutes must be zero or positive.');
  }
  if (policy.dueSoonLeadMinutes >= policy.responseWindowMinutes) {
    errors.push('dueSoonLeadMinutes must be smaller than responseWindowMinutes.');
  }
  if (!Number.isFinite(policy.breachGraceMinutes) || policy.breachGraceMinutes < 0) {
    errors.push('breachGraceMinutes must be zero or positive.');
  }
  return errors;
}

function parseTimestamp(value: string | undefined): number | null {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? null : parsed;
}

function guidanceFor(state: VendorResponseSlaState): string {
  switch (state) {
    case 'NOT_APPLICABLE':
      return 'No vendor response is outstanding for this booking.';
    case 'UNKNOWN':
      return 'The request time was not recorded, so the response window cannot be calculated. Operations should confirm the request time with the attendee and the caterer.';
    case 'ON_TRACK':
      return 'Waiting for the caterer to review and acknowledge the request. No action needed yet.';
    case 'DUE_SOON':
      return 'The caterer has not been heard from and the response window is nearly over. Operations should contact the caterer to confirm they have the request.';
    case 'OVERDUE':
      return 'The response window has passed. Operations should contact the caterer now and, if there is no answer, begin finding an alternative caterer before the event date.';
    case 'BREACHED':
      return 'The response window is well past due. Operations must make an explicit decision: reassign to another verified caterer, or record why this caterer is still expected to deliver. The attendee should be kept informed.';
    default:
      return 'No guidance available.';
  }
}

/**
 * Computes the vendor response SLA state for one booking.
 *
 * Returns `UNKNOWN` (never a healthy-looking state) when the booking is awaiting a vendor decision
 * but `requestedAt` is missing or unparseable — that is a data-quality problem operations must see.
 */
export function computeVendorResponseSla(
  booking: Pick<BookingRecord, 'status' | 'requestedAt'>,
  nowIso: string,
  policy: VendorResponsePolicy = SANDBOX_VENDOR_RESPONSE_POLICY
): VendorResponseSla {
  const policyErrors = validateVendorResponsePolicy(policy);
  if (policyErrors.length > 0) {
    return {
      state: 'UNKNOWN',
      // A misconfiguration is an operations problem, not something to hide behind "no action".
      requiresOperationsAttention: true,
      guidance:
        'Vendor response policy is misconfigured, so this booking cannot be tracked. Operations must correct the policy.',
      reason: `Policy misconfigured: ${policyErrors.join(' ')}`
    };
  }

  if (VENDOR_DECIDED.includes(booking.status)) {
    return {
      state: 'NOT_APPLICABLE',
      requiresOperationsAttention: false,
      guidance: guidanceFor('NOT_APPLICABLE'),
      reason: `Vendor response is no longer outstanding (status ${booking.status}).`
    };
  }
  if (!AWAITING_VENDOR.includes(booking.status)) {
    return {
      state: 'NOT_APPLICABLE',
      requiresOperationsAttention: false,
      guidance: guidanceFor('NOT_APPLICABLE'),
      reason: `No vendor response is expected in status ${booking.status}.`
    };
  }

  const requestedMs = parseTimestamp(booking.requestedAt);
  const nowMs = Date.parse(nowIso);
  if (requestedMs === null) {
    return {
      state: 'UNKNOWN',
      requiresOperationsAttention: true,
      guidance: guidanceFor('UNKNOWN'),
      reason: 'requestedAt is missing or not a valid timestamp.'
    };
  }
  if (Number.isNaN(nowMs)) {
    return {
      state: 'UNKNOWN',
      requiresOperationsAttention: true,
      guidance: guidanceFor('UNKNOWN'),
      reason: 'Current time could not be parsed.'
    };
  }

  const deadlineMs = requestedMs + policy.responseWindowMinutes * MINUTE_MS;
  const minutesRemaining = Math.round((deadlineMs - nowMs) / MINUTE_MS);
  const overdueMinutes = -minutesRemaining;

  let state: VendorResponseSlaState;
  if (minutesRemaining > policy.dueSoonLeadMinutes) {
    state = 'ON_TRACK';
  } else if (minutesRemaining > 0) {
    state = 'DUE_SOON';
  } else if (overdueMinutes < policy.breachGraceMinutes) {
    state = 'OVERDUE';
  } else {
    state = 'BREACHED';
  }

  return {
    state,
    deadlineIso: new Date(deadlineMs).toISOString(),
    minutesRemaining,
    requiresOperationsAttention: state === 'DUE_SOON' || state === 'OVERDUE' || state === 'BREACHED',
    guidance: guidanceFor(state)
  };
}

/** Builds a one-line, blame-free summary for the operations escalation card. */
function buildEscalationSummary(
  booking: BookingRecord,
  state: VendorResponseSlaState,
  minutesRemaining: number | undefined
): string {
  const allergyNote = booking.safetyBrief.hasAllergies
    ? ` Medical allergy declared (${booking.safetyBrief.allergens.join(', ')}).`
    : '';
  const ackNote = booking.safetyBrief.vendorAcknowledgedAt
    ? ' Caterer has acknowledged the safety brief but has not accepted the order.'
    : ' Caterer has not yet acknowledged the safety brief.';

  if (state === 'UNKNOWN') {
    return `Request time unavailable, so the caterer response window cannot be tracked.${allergyNote}`;
  }
  if (minutesRemaining === undefined) {
    return `Caterer response is past due.${ackNote}${allergyNote}`;
  }
  if (minutesRemaining < 0) {
    return `Caterer response is ${Math.abs(minutesRemaining)} minutes past the response window.${ackNote}${allergyNote}`;
  }
  return `Caterer response window closes in ${minutesRemaining} minutes.${ackNote}${allergyNote}`;
}

function buildNextAction(state: VendorResponseSlaState, hasDeclaredAllergy: boolean): string {
  switch (state) {
    case 'DUE_SOON':
      return hasDeclaredAllergy
        ? 'Call the caterer to confirm they have seen the allergy brief; confirm a safe preparation plan is feasible.'
        : 'Call the caterer to confirm they have received the request.';
    case 'OVERDUE':
      return hasDeclaredAllergy
        ? 'Call the caterer now. If unreachable, start a contingency caterer and confirm the allergy plan with the attendee before switching.'
        : 'Call the caterer now; prepare a contingency caterer if there is no answer.';
    case 'BREACHED':
      return 'Record an explicit operations decision: reassign to another verified caterer or document why this one is still expected. Keep the attendee informed.';
    case 'UNKNOWN':
      return 'Confirm the original request timestamp with the attendee and caterer, then record it so the window can be tracked.';
    default:
      return 'No action required.';
  }
}

/**
 * Derives the operations escalation queue.
 *
 * Only bookings that need human follow-up are returned, sorted by urgency (BREACHED, then OVERDUE,
 * then UNKNOWN, then DUE_SOON) and then by earliest deadline so the oldest neglected request is
 * always first. Authorization is the caller's responsibility — the route must be admin-only.
 */
export function buildEscalationQueue(
  bookings: readonly BookingRecord[],
  nowIso: string,
  policy: VendorResponsePolicy = SANDBOX_VENDOR_RESPONSE_POLICY
): VendorResponseEscalation[] {
  /**
   * Urgency order for the operations queue. `UNKNOWN` and `DUE_SOON` are real follow-ups but sit
   * below an actively missed window; `ON_TRACK` never reaches the queue at all.
   */
  const rank: Record<string, number> = {
    BREACHED: 0,
    OVERDUE: 1,
    UNKNOWN: 2,
    DUE_SOON: 3
  };

  const escalations: VendorResponseEscalation[] = [];
  for (const booking of bookings) {
    const sla = computeVendorResponseSla(booking, nowIso, policy);
    /**
     * Only states that need a human follow-up belong in the queue. `DUE_SOON` requires attention
     * per the SLA object, but it is not yet a missed window, so the queue is narrower than
     * `requiresOperationsAttention` on purpose.
     */
    const escalatedStates: readonly string[] = ['BREACHED', 'OVERDUE', 'UNKNOWN', 'DUE_SOON'];
    if (!escalatedStates.includes(sla.state)) continue;

    escalations.push({
      bookingId: booking.id,
      vendorId: booking.vendorId,
      clientId: booking.clientId,
      severity: sla.state === 'DUE_SOON' ? 'warning' : 'critical',
      slaState: sla.state,
      ...(booking.requestedAt !== undefined ? { requestedAt: booking.requestedAt } : {}),
      ...(sla.deadlineIso !== undefined ? { deadlineIso: sla.deadlineIso } : {}),
      ...(sla.minutesRemaining !== undefined ? { minutesRemaining: sla.minutesRemaining } : {}),
      allergyBriefAcknowledged: Boolean(booking.safetyBrief.vendorAcknowledgedAt),
      hasDeclaredAllergy: booking.safetyBrief.hasAllergies,
      summary: buildEscalationSummary(booking, sla.state, sla.minutesRemaining),
      nextAction: buildNextAction(sla.state, booking.safetyBrief.hasAllergies)
    });
  }

  escalations.sort((a, b) => {
    const byState = (rank[a.slaState] ?? 9) - (rank[b.slaState] ?? 9);
    if (byState !== 0) return byState;
    // Within a state, the longest-neglected request comes first. UNKNOWN has no clock; keep it
    // after timed items in the same bucket so a calculable deadline always wins.
    return (
      (a.minutesRemaining ?? Number.MAX_SAFE_INTEGER) -
      (b.minutesRemaining ?? Number.MAX_SAFE_INTEGER)
    );
  });
  return escalations;
}

/** Convenience for UI copy: a short human label per state. */
export function describeVendorResponseSlaState(state: VendorResponseSlaState): string {
  switch (state) {
    case 'NOT_APPLICABLE':
      return 'Not applicable';
    case 'UNKNOWN':
      return 'Response window unknown';
    case 'ON_TRACK':
      return 'Awaiting caterer';
    case 'DUE_SOON':
      return 'Response due soon';
    case 'OVERDUE':
      return 'Response overdue';
    case 'BREACHED':
      return 'Response breached — decision needed';
    default:
      return 'Unknown';
  }
}
