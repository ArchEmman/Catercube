import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildEscalationQueue,
  computeVendorResponseSla,
  describeVendorResponseSlaState,
  SANDBOX_VENDOR_RESPONSE_POLICY,
  validateVendorResponsePolicy,
  type BookingRecord,
  type VendorResponsePolicy
} from './index.js';

/** Small, explicit policy so the arithmetic in tests is obvious: 120 min window, 30 min lead. */
const POLICY: VendorResponsePolicy = {
  responseWindowMinutes: 120,
  dueSoonLeadMinutes: 30,
  breachGraceMinutes: 240,
  policyNotice: 'test policy'
};

const REQUESTED_AT = '2026-12-04T10:00:00.000Z';

/** Deadline is 12:00. Due-soon starts at 11:30. Breach starts at 16:00. */
function minutesAfter(iso: string, minutes: number): string {
  return new Date(Date.parse(iso) + minutes * 60_000).toISOString();
}

function booking(overrides: Partial<BookingRecord> = {}): BookingRecord {
  return {
    id: 'BK-SLA-1',
    clientId: 'client_1',
    vendorId: 'vendor_1',
    assignedFieldWorkerIds: [],
    status: 'REQUESTED',
    requestedAt: REQUESTED_AT,
    paymentStatus: 'QUOTE_ONLY_SANDBOX',
    guestCount: 40,
    eventDateIso: '2027-01-15T13:00:00.000Z',
    venueSummary: 'Hall B, Synthetic Club',
    city: 'Pilot City',
    selectedMenuItemIds: ['item_1'],
    safetyBrief: {
      hasAllergies: false,
      allergens: [],
      dietaryPreferences: [],
      freeTextNotes: ''
    },
    equipment: { chafingDishesSent: 0, platesSent: 0, servingUtensilsSent: 0 },
    checkpoints: [],
    quoteSnapshot: {
      currency: 'INR',
      menuSubtotalPaise: 0,
      logisticsPaise: 0,
      servingTeamPaise: 0,
      equipmentPaise: 0,
      subtotalBeforeTaxPaise: 0,
      taxPaise: 0,
      clientTotalPaise: 0,
      depositDuePaise: 0,
      balanceDuePaise: 0,
      internalVendorCommissionPaise: 0,
      internalVendorNetPayoutPaise: 0,
      isConfiguredRateNotice: 'test'
    },
    auditLog: [],
    ...overrides
  };
}

/** Removes requestedAt entirely (exactOptionalPropertyTypes forbids assigning `undefined`). */
function omitRequestedAt(record: BookingRecord): BookingRecord {
  const { requestedAt: _omitted, ...rest } = record;
  return rest;
}

describe('computeVendorResponseSla — state boundaries', () => {
  it('is ON_TRACK early in the window', () => {
    const sla = computeVendorResponseSla(booking(), minutesAfter(REQUESTED_AT, 0), POLICY);
    assert.equal(sla.state, 'ON_TRACK');
    assert.equal(sla.minutesRemaining, 120);
    assert.equal(sla.deadlineIso, '2026-12-04T12:00:00.000Z');
    // ON_TRACK means "no follow-up owed yet", and the queue relies on that agreement.
    assert.equal(sla.requiresOperationsAttention, false);
  });

  it('flips to DUE_SOON strictly inside the lead window', () => {
    // Deadline 12:00, lead 30 min -> due-soon boundary is 11:30.
    // 89 minutes elapsed -> 31 remaining -> still ON_TRACK
    assert.equal(
      computeVendorResponseSla(booking(), minutesAfter(REQUESTED_AT, 89), POLICY).state,
      'ON_TRACK'
    );
    // 90 minutes elapsed -> exactly 30 remaining -> boundary is DUE_SOON (inside, not above)
    assert.equal(
      computeVendorResponseSla(booking(), minutesAfter(REQUESTED_AT, 90), POLICY).state,
      'DUE_SOON'
    );
    // 91 minutes elapsed (29 remaining) also stays DUE_SOON, and demands attention.
    const dueSoon = computeVendorResponseSla(booking(), minutesAfter(REQUESTED_AT, 91), POLICY);
    assert.equal(dueSoon.state, 'DUE_SOON');
    assert.equal(dueSoon.minutesRemaining, 29);
    assert.equal(dueSoon.requiresOperationsAttention, true);
  });

  it('is OVERDUE at and after the deadline, but before the breach grace elapses', () => {
    // Exactly at the deadline: 0 minutes remaining -> OVERDUE, not due-soon
    const atDeadline = computeVendorResponseSla(booking(), '2026-12-04T12:00:00.000Z', POLICY);
    assert.equal(atDeadline.state, 'OVERDUE');
    assert.equal(atDeadline.minutesRemaining, 0);
    assert.equal(atDeadline.requiresOperationsAttention, true);

    // 239 minutes overdue -> still OVERDUE
    assert.equal(
      computeVendorResponseSla(booking(), minutesAfter(REQUESTED_AT, 120 + 239), POLICY).state,
      'OVERDUE'
    );
  });

  it('becomes BREACHED once the grace period has fully elapsed', () => {
    // 120 + 240 = 360 minutes after request -> exactly at breach threshold
    const atBreach = computeVendorResponseSla(booking(), minutesAfter(REQUESTED_AT, 360), POLICY);
    assert.equal(atBreach.state, 'BREACHED');
    assert.equal(atBreach.minutesRemaining, -240);

    assert.equal(
      computeVendorResponseSla(booking(), minutesAfter(REQUESTED_AT, 1000), POLICY).state,
      'BREACHED'
    );
  });

  it('stops the clock once the vendor decides or the booking moves on', () => {
    for (const status of [
      'VENDOR_ACCEPTED',
      'VENDOR_REJECTED',
      'OPERATIONS_ASSIGNED',
      'PICKUP_COMPLETED',
      'CLOSED'
    ] as const) {
      const sla = computeVendorResponseSla(
        booking({ status }),
        minutesAfter(REQUESTED_AT, 5000),
        POLICY
      );
      assert.equal(sla.state, 'NOT_APPLICABLE', `${status} must stop the response clock`);
      assert.equal(sla.requiresOperationsAttention, false);
    }
  });

  it('is NOT_APPLICABLE for statuses that never awaited a vendor (DRAFT, CANCELLED)', () => {
    for (const status of ['DRAFT', 'CANCELLED'] as const) {
      assert.equal(
        computeVendorResponseSla(booking({ status }), minutesAfter(REQUESTED_AT, 10), POLICY).state,
        'NOT_APPLICABLE'
      );
    }
  });

  it('reports UNKNOWN — never a healthy state — when requestedAt is missing', () => {
    const { requestedAt: _omitted, ...withoutRequestedAt } = booking();
    const sla = computeVendorResponseSla(withoutRequestedAt, minutesAfter(REQUESTED_AT, 1), POLICY);
    assert.equal(sla.state, 'UNKNOWN');
    // Must still demand attention: silence would hide a real operational gap.
    assert.equal(sla.requiresOperationsAttention, true);
    assert.match(sla.reason ?? '', /requestedAt/);
  });

  it('reports UNKNOWN when requestedAt is not a valid timestamp', () => {
    const sla = computeVendorResponseSla(
      booking({ requestedAt: 'not-a-date' }),
      minutesAfter(REQUESTED_AT, 1),
      POLICY
    );
    assert.equal(sla.state, 'UNKNOWN');
    assert.equal(sla.requiresOperationsAttention, true);
  });

  it('reports UNKNOWN rather than throwing when the policy is misconfigured', () => {
    const badPolicy: VendorResponsePolicy = { ...POLICY, dueSoonLeadMinutes: 500 };
    const sla = computeVendorResponseSla(booking(), REQUESTED_AT, badPolicy);
    assert.equal(sla.state, 'UNKNOWN');
    assert.match(sla.reason ?? '', /misconfigured/i);
    // A broken policy must not silently look like "nothing to do".
    assert.equal(sla.requiresOperationsAttention, true);
  });

  it('is deterministic: the same inputs always produce the same output', () => {
    const a = computeVendorResponseSla(booking(), minutesAfter(REQUESTED_AT, 95), POLICY);
    const b = computeVendorResponseSla(booking(), minutesAfter(REQUESTED_AT, 95), POLICY);
    assert.deepEqual(a, b);
  });
});

describe('validateVendorResponsePolicy', () => {
  it('accepts the sandbox policy and rejects contradictory windows', () => {
    assert.deepEqual(validateVendorResponsePolicy(SANDBOX_VENDOR_RESPONSE_POLICY), []);
    assert.ok(validateVendorResponsePolicy({ ...POLICY, responseWindowMinutes: 0 }).length > 0);
    assert.ok(validateVendorResponsePolicy({ ...POLICY, dueSoonLeadMinutes: -1 }).length > 0);
    assert.ok(validateVendorResponsePolicy({ ...POLICY, dueSoonLeadMinutes: 999 }).length > 0);
    assert.ok(validateVendorResponsePolicy({ ...POLICY, breachGraceMinutes: -5 }).length > 0);
  });
});

describe('buildEscalationQueue', () => {
  it('excludes ON_TRACK bookings but includes due-soon; decided bookings drop out entirely', () => {
    const now = minutesAfter(REQUESTED_AT, 95); // 25 min remaining for a request made at REQUESTED_AT
    const escalations = buildEscalationQueue(
      [
        // Requested "now", so its full 120-minute window is still ahead of it.
        booking({ id: 'on-track', requestedAt: now }),
        booking({ id: 'due-soon' }), // requested at REQUESTED_AT -> 25 min left
        booking({ id: 'decided', status: 'VENDOR_ACCEPTED' })
      ],
      now,
      POLICY
    );
    assert.deepEqual(
      escalations.map((e) => e.bookingId),
      ['due-soon'],
      'ON_TRACK and decided bookings must not clutter the operations queue'
    );
  });

  it('keeps ON_TRACK out of the queue even though it is scheduled before the lead window', () => {
    const escalations = buildEscalationQueue([booking({ id: 'early' })], REQUESTED_AT, POLICY);
    assert.deepEqual(escalations, []);
  });

  it('orders most urgent first, then by earliest deadline', () => {
    /**
     * `now` is the request time above. An earlier `requestedAt` means a deadline that has passed
     * for longer. With a 120 min window and a 240 min breach grace:
     *   requestedAt - 100 min -> deadline in 20 min      -> DUE_SOON
     *   requestedAt - 200 min -> 80 min overdue          -> OVERDUE
     *   requestedAt - 300 min -> 180 min overdue         -> OVERDUE (earliest deadline)
     *   requestedAt - 500 min -> 380 min overdue         -> BREACHED
     */
    const NOW = minutesAfter(REQUESTED_AT, 0);
    const escalations = buildEscalationQueue(
      [
        booking({ id: 'soon-A', requestedAt: minutesAfter(REQUESTED_AT, -100) }),
        booking({ id: 'breached', requestedAt: minutesAfter(REQUESTED_AT, -500) }),
        booking({ id: 'overdue-newer-deadline', requestedAt: minutesAfter(REQUESTED_AT, -200) }),
        booking({ id: 'overdue-oldest-deadline', requestedAt: minutesAfter(REQUESTED_AT, -300) }),
        omitRequestedAt(booking({ id: 'unknown' }))
      ],
      NOW,
      POLICY
    );
    const states = Object.fromEntries(escalations.map((e) => [e.bookingId, e.slaState]));
    assert.equal(states['breached'], 'BREACHED');
    assert.equal(states['overdue-oldest-deadline'], 'OVERDUE');
    assert.equal(states['overdue-newer-deadline'], 'OVERDUE');
    assert.equal(states['soon-A'], 'DUE_SOON');
    assert.equal(states['unknown'], 'UNKNOWN');
    const ids = escalations.map((e) => e.bookingId);
    assert.equal(ids[0], 'breached', 'breached must sort first');
    assert.ok(
      ids.indexOf('overdue-oldest-deadline') < ids.indexOf('overdue-newer-deadline'),
      'among overdue items the oldest deadline comes first'
    );
    // UNKNOWN (2) outranks DUE_SOON (3): a booking whose clock cannot be computed needs a human
    // sooner than one that still has time left on a known clock.
    assert.ok(ids.indexOf('unknown') < ids.indexOf('soon-A'));
    assert.equal(ids[ids.length - 1], 'soon-A', 'due-soon sorts last');
  });

  it('marks severity and raises operational urgency (not blame) for allergy bookings', () => {
    const escalations = buildEscalationQueue(
      [
        booking({
          id: 'allergy-overdue',
          safetyBrief: {
            hasAllergies: true,
            allergens: ['Peanuts'],
            dietaryPreferences: [],
            freeTextNotes: 'Severe peanut allergy',
            vendorAcknowledgedAt: '2026-12-04T10:05:00.000Z',
            vendorAcknowledgedBy: 'vendor_user_1'
          }
        })
      ],
      '2026-12-04T14:00:00.000Z',
      POLICY
    );
    assert.equal(escalations.length, 1);
    const escalation = escalations[0]!;
    assert.equal(escalation.severity, 'critical');
    assert.equal(escalation.hasDeclaredAllergy, true);
    assert.equal(escalation.allergyBriefAcknowledged, true);
    assert.match(escalation.summary, /Medical allergy declared \(Peanuts\)/);
    assert.match(escalation.summary, /acknowledged the safety brief/);
    // The next action must reference the allergy plan, and must not assert anyone's fault.
    assert.match(escalation.nextAction, /allergy plan/i);
    assert.doesNotMatch(escalation.summary, /failed|penalt|refund|liable|fault/i);
    assert.doesNotMatch(escalation.nextAction, /failed|penalt|refund|liable|fault/i);
  });

  it('never claims a contractual service guarantee in generated text', () => {
    const escalations = buildEscalationQueue(
      [booking(), omitRequestedAt(booking({ id: 'b2' }))],
      '2026-12-04T14:00:00.000Z',
      POLICY
    );
    for (const escalation of escalations) {
      assert.doesNotMatch(escalation.summary, /guarantee|guaranteed|SLA breach of contract/i);
      assert.doesNotMatch(escalation.nextAction, /guarantee|guaranteed/i);
    }
    // The sandbox policy must self-identify as unapproved.
    assert.match(SANDBOX_VENDOR_RESPONSE_POLICY.policyNotice, /not yet a commercial promise/i);
  });
});

describe('describeVendorResponseSlaState', () => {
  it('labels every state with readable, non-jargon text', () => {
    const labels = (
      ['NOT_APPLICABLE', 'UNKNOWN', 'ON_TRACK', 'DUE_SOON', 'OVERDUE', 'BREACHED'] as const
    ).map(describeVendorResponseSlaState);
    assert.equal(new Set(labels).size, labels.length, 'each state must have a distinct label');
    for (const label of labels) {
      assert.ok(label.length > 0);
      assert.doesNotMatch(label, /SLA|KPI|FAIL/i, 'no ops jargon in user-facing labels');
    }
  });
});
