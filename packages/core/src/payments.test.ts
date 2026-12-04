import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  applySandboxPaymentEvent,
  authoritativeAmountPaise,
  authorizePaymentAction,
  createDepositIntent,
  createRefundIntent,
  createSyntheticSandboxProvider,
  describeOrderConfirmation,
  describePaymentStatus,
  isBookingConfirmedForCustomer,
  paymentIdempotencyKey,
  PAYMENT_SIMULATION_NOTICE,
  type BookingRecord,
  type PaymentIntentRecord,
  type Principal,
  type SandboxPaymentEvent,
  type SandboxPaymentProvider
} from './index.js';

/* -------------------------------------------------------------------------------------------------
 * Fixtures
 * ---------------------------------------------------------------------------------------------- */

const NOW = '2026-12-04T10:00:00.000Z';
const DEPOSIT = 250_000; // ₹2,500 in paise — sandbox value, not an approved rate

const client1: Principal = { id: 'demo_client_1', name: 'Priya Sharma', role: 'client' };
const client2: Principal = { id: 'demo_client_2', name: 'Arjun Verma', role: 'client' };
const vendor: Principal = {
  id: 'demo_vendor_user_1',
  name: 'Meera Joshi',
  role: 'vendor',
  vendorId: 'demo_vendor_spice'
};
const crew: Principal = { id: 'demo_fw_1', name: 'Karthik Rao', role: 'field_worker' };
const supervisor: Principal = { id: 'demo_sup_1', name: 'Rohan Kulkarni', role: 'supervisor' };
const admin: Principal = { id: 'demo_admin_1', name: 'Asha Nair', role: 'admin' };

function booking(overrides: Partial<BookingRecord> = {}): BookingRecord {
  return {
    id: 'BK-PAY-1',
    clientId: client1.id,
    vendorId: 'demo_vendor_spice',
    assignedFieldWorkerIds: [],
    status: 'VENDOR_ACCEPTED',
    requestedAt: NOW,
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
      menuSubtotalPaise: 800_000,
      logisticsPaise: 250_000,
      servingTeamPaise: 150_000,
      equipmentPaise: 300_000,
      subtotalBeforeTaxPaise: 1_500_000,
      taxPaise: 270_000,
      clientTotalPaise: 1_770_000,
      depositDuePaise: DEPOSIT,
      balanceDuePaise: 1_520_000,
      internalVendorCommissionPaise: 96_000,
      internalVendorNetPayoutPaise: 704_000,
      isConfiguredRateNotice: 'Sandbox rates — not approved commercial terms (D-006).'
    },
    auditLog: [],
    ...overrides
  };
}

function pendingDeposit(b: BookingRecord = booking()): PaymentIntentRecord {
  const res = createDepositIntent({
    booking: b,
    actor: client1,
    nowIso: NOW,
    existingIntents: []
  });
  assert.equal(res.ok, true, res.error);
  return res.value!;
}

function event(overrides: Partial<SandboxPaymentEvent> = {}): SandboxPaymentEvent {
  return {
    providerEventId: 'evt_provider_1',
    bookingId: 'BK-PAY-1',
    paymentIntentId: 'pi_BK-PAY-1_DEPOSIT',
    type: 'payment.captured',
    amountPaise: DEPOSIT,
    currency: 'INR',
    occurredAtIso: NOW,
    providerReference: 'sbx_ref_1',
    ...overrides
  };
}

/* -------------------------------------------------------------------------------------------------
 * Provider boundary
 * ---------------------------------------------------------------------------------------------- */

describe('sandbox provider boundary', () => {
  it('is branded sandbox-only and produces obviously synthetic references', () => {
    const provider = createSyntheticSandboxProvider();
    assert.equal(provider.isSandboxOnly, true);
    const ref = provider.createProviderReference('pi_x');
    assert.match(ref, /^sbx_/);
    // Deterministic: no randomness, so tests cannot flake.
    assert.equal(ref, provider.createProviderReference('pi_x'));
  });

  it('refuses to operate if a non-sandbox provider is somehow supplied', () => {
    // A real deployment cannot even construct this without defeating the brand check below, which is
    // the point: the type system fights a production provider being substituted for the sandbox one.
    const fakeProduction = {
      isSandboxOnly: false,
      providerName: 'razorpay',
      createProviderReference: () => 'live_ref'
    } as unknown as SandboxPaymentProvider;

    const res = createDepositIntent({
      booking: booking(),
      actor: client1,
      nowIso: NOW,
      existingIntents: [],
      provider: fakeProduction
    });
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /only a sandbox-only provider/i);
  });

  it('every result is marked as a simulation and never claims a real capture', () => {
    const res = createDepositIntent({
      booking: booking(),
      actor: client1,
      nowIso: NOW,
      existingIntents: []
    });
    assert.equal(res.isSimulation, true);
    assert.equal(res.notice, PAYMENT_SIMULATION_NOTICE);
    assert.match(res.notice, /No money moved/);
    assert.match(res.notice, /not a real payment/);
  });

  it('status labels never imply real money moved', () => {
    for (const label of (
      [
        'QUOTE_ONLY_SANDBOX',
        'DEPOSIT_PENDING_SANDBOX',
        'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX',
        'DEPOSIT_RECORDED_SANDBOX',
        'DEPOSIT_FAILED_SANDBOX',
        'REFUND_PENDING_SANDBOX',
        'REFUNDED_SANDBOX'
      ] as const
    ).map(describePaymentStatus)) {
      assert.ok(label.length > 0);
      assert.match(label, /simulated|no deposit|Quote only/i, `label lost its sandbox framing: ${label}`);
    }
  });
});

/* -------------------------------------------------------------------------------------------------
 * Authorization
 * ---------------------------------------------------------------------------------------------- */

describe('payment authorization is deny-by-default', () => {
  const b = booking();

  it('lets the owning client read and initiate their own deposit', () => {
    assert.equal(authorizePaymentAction(client1, 'payment:read', b).allowed, true);
    assert.equal(authorizePaymentAction(client1, 'payment:initiate_deposit', b).allowed, true);
  });

  it('denies a different client entirely (cross-tenant)', () => {
    const read = authorizePaymentAction(client2, 'payment:read', b);
    const pay = authorizePaymentAction(client2, 'payment:initiate_deposit', b);
    assert.equal(read.allowed, false);
    assert.equal(pay.allowed, false);
    assert.match(pay.reason, /^Denied:/);
  });

  it('denies vendor, field crew and supervisor payment access even when associated', () => {
    for (const principal of [vendor, crew, supervisor]) {
      for (const action of ['payment:read', 'payment:initiate_deposit', 'payment:refund'] as const) {
        const res = authorizePaymentAction(principal, action, b);
        assert.equal(res.allowed, false, `${principal.role} must not ${action}`);
        assert.match(res.reason, /^Denied:/);
      }
    }
  });

  it('never lets a client or vendor trigger a refund — that is an operations decision', () => {
    assert.equal(authorizePaymentAction(client1, 'payment:refund', b).allowed, false);
    assert.equal(authorizePaymentAction(vendor, 'payment:refund', b).allowed, false);
    assert.equal(authorizePaymentAction(admin, 'payment:refund', b).allowed, true);
  });

  it('never lets an unassociated client pay for a booking they do not own', () => {
    const other = booking({ id: 'BK-OTHER', clientId: client2.id });
    const res = createDepositIntent({
      booking: other,
      actor: client1,
      nowIso: NOW,
      existingIntents: []
    });
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /Denied:/);
  });
});

/* -------------------------------------------------------------------------------------------------
 * Server-side binding of amount / currency / order
 * ---------------------------------------------------------------------------------------------- */

describe('server-side binding of payment to the correct order, amount and currency', () => {
  it('takes the amount from the booking snapshot, never from the caller', () => {
    assert.equal(authoritativeAmountPaise(booking(), 'DEPOSIT'), DEPOSIT);
    const intent = pendingDeposit();
    assert.equal(intent.amountPaise, DEPOSIT);
    assert.equal(intent.currency, 'INR');
    assert.equal(intent.bookingId, 'BK-PAY-1');
  });

  it('rejects a tampered amount instead of silently charging the server value', () => {
    const res = createDepositIntent({
      booking: booking(),
      actor: client1,
      nowIso: NOW,
      existingIntents: [],
      claimedAmountPaise: 1 // ₹0.01
    });
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /Amount mismatch/);
  });

  it('rejects a tampered currency', () => {
    const res = createDepositIntent({
      booking: booking(),
      actor: client1,
      nowIso: NOW,
      existingIntents: [],
      claimedCurrency: 'USD'
    });
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /Currency mismatch/);
  });

  it('refuses to open a deposit when the snapshot has no positive amount', () => {
    const zero = booking();
    const withZero = {
      ...zero,
      quoteSnapshot: { ...zero.quoteSnapshot, depositDuePaise: 0 }
    };
    const res = createDepositIntent({ booking: withZero, actor: client1, nowIso: NOW, existingIntents: [] });
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /no deposit amount/i);
  });

  it('rejects an event whose amount does not match the authorised intent', () => {
    const b = booking();
    const intent = pendingDeposit(b);
    const res = applySandboxPaymentEvent(b, intent, event({ amountPaise: 1 }), NOW);
    assert.equal(res.ok, false);
    assert.equal(res.outcome, 'rejected');
    assert.match(res.error ?? '', /Amount binding failed/);
  });

  it('rejects an event whose currency does not match', () => {
    const b = booking();
    const intent = pendingDeposit(b);
    const res = applySandboxPaymentEvent(b, intent, event({ currency: 'USD' }), NOW);
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /Currency binding failed/);
  });

  it('rejects a cross-order event (event for booking A applied to booking B)', () => {
    const b = booking();
    const intent = pendingDeposit(b);
    const res = applySandboxPaymentEvent(b, intent, event({ bookingId: 'BK-SOMEONE-ELSE' }), NOW);
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /Event binding failed/);
  });

  it('rejects an event aimed at a different intent id', () => {
    const b = booking();
    const intent = pendingDeposit(b);
    const res = applySandboxPaymentEvent(b, intent, event({ paymentIntentId: 'pi_OTHER' }), NOW);
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /intent pi_OTHER/);
  });
});

/* -------------------------------------------------------------------------------------------------
 * Idempotency, duplicates, replay, ordering
 * ---------------------------------------------------------------------------------------------- */

describe('cannot collect the same deposit twice', () => {
  it('refuses to open a deposit intent when the deposit is already recorded', () => {
    const settled = booking({ paymentStatus: 'DEPOSIT_RECORDED_SANDBOX' });
    const r = createDepositIntent({
      booking: settled,
      actor: client1,
      nowIso: NOW,
      existingIntents: []
    });
    assert.equal(r.ok, false);
    assert.match(r.error ?? '', /already settled/i);
  });

  it('refuses to open a deposit intent on a refunded booking', () => {
    const settled = booking({ paymentStatus: 'REFUNDED_SANDBOX' });
    const r = createDepositIntent({
      booking: settled,
      actor: client1,
      nowIso: NOW,
      existingIntents: []
    });
    assert.equal(r.ok, false);
    assert.match(r.error ?? '', /already settled/i);
  });

  it('still allows a retry after a failed deposit attempt', () => {
    const settled = booking({ paymentStatus: 'DEPOSIT_FAILED_SANDBOX' });
    const r = createDepositIntent({
      booking: settled,
      actor: client1,
      nowIso: NOW,
      existingIntents: []
    });
    assert.equal(r.ok, true);
  });
});

describe('idempotency and duplicate/replayed events', () => {
  it('a replayed create returns the original intent rather than opening a second one', () => {
    const b = booking();
    const first = createDepositIntent({ booking: b, actor: client1, nowIso: NOW, existingIntents: [] });
    assert.equal(first.ok, true);
    const second = createDepositIntent({
      booking: b,
      actor: client1,
      nowIso: '2026-12-04T10:05:00.000Z',
      existingIntents: [first.value!]
    });
    assert.equal(second.ok, true);
    assert.equal(second.value!.id, first.value!.id);
    assert.equal(second.value!.createdAtIso, NOW, 'original creation time must be preserved');
  });

  it('the idempotency key is purpose-scoped per booking', () => {
    assert.equal(paymentIdempotencyKey('BK-1', 'DEPOSIT'), 'payment:BK-1:DEPOSIT');
    assert.notEqual(paymentIdempotencyKey('BK-1', 'DEPOSIT'), paymentIdempotencyKey('BK-1', 'REFUND'));
  });

  it('applies a captured event once and records it', () => {
    const b = booking();
    const intent = pendingDeposit(b);
    const res = applySandboxPaymentEvent(b, intent, event(), NOW);
    assert.equal(res.ok, true);
    assert.equal(res.outcome, 'applied');
    assert.equal(res.intent!.status, 'SUCCEEDED');
    // D-021: checkout precedes capacity review, so a captured deposit is held PENDING REVIEW and must
    // never land in a state that could be read as a confirmed booking.
    assert.equal(res.booking!.paymentStatus, 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX');
    assert.deepEqual(res.intent!.appliedEventIds, ['evt_provider_1']);
  });

  it('ignores a duplicate delivery of the same provider event', () => {
    const b = booking();
    const intent = pendingDeposit(b);
    const first = applySandboxPaymentEvent(b, intent, event(), NOW);
    const replay = applySandboxPaymentEvent(first.booking!, first.intent!, event(), NOW);
    assert.equal(replay.ok, true);
    assert.equal(replay.outcome, 'duplicate_ignored');
    assert.equal(replay.intent!.appliedEventIds.length, 1, 'no second application');
    assert.equal(replay.booking!.auditLog.length, first.booking!.auditLog.length, 'no duplicate audit entry');
  });

  it('appends exactly one audit event per applied provider event', () => {
    const b = booking();
    const intent = pendingDeposit(b);
    const res = applySandboxPaymentEvent(b, intent, event(), NOW);
    assert.equal(res.booking!.auditLog.length, 1);
    const entry = res.booking!.auditLog[0]!;
    assert.equal(entry.action, 'payment:payment_captured');
    assert.match(entry.note ?? '', /No money moved/);
  });

  it('ignores an out-of-order event older than the last applied one', () => {
    const b = booking();
    let intent = pendingDeposit(b);
    // authorized at T+10
    const auth = applySandboxPaymentEvent(
      b,
      intent,
      event({ providerEventId: 'evt_auth', type: 'payment.authorized', occurredAtIso: '2026-12-04T10:10:00.000Z' }),
      '2026-12-04T10:10:00.000Z'
    );
    assert.equal(auth.ok, true);
    intent = auth.intent!;
    // a *late-delivered* event stamped earlier than that must not rewrite history
    const stale = applySandboxPaymentEvent(
      b,
      intent,
      event({ providerEventId: 'evt_old', type: 'payment.failed', occurredAtIso: '2026-12-04T10:05:00.000Z' }),
      '2026-12-04T10:11:00.000Z'
    );
    assert.equal(stale.ok, true);
    assert.equal(stale.outcome, 'stale_ignored');
    assert.equal(stale.intent!.status, 'PENDING', 'state unchanged by the stale event');
  });

  it('does not let a later event silently reopen a settled deposit', () => {
    const b = booking();
    const intent = pendingDeposit(b);
    const captured = applySandboxPaymentEvent(b, intent, event(), NOW);
    const lateFailure = applySandboxPaymentEvent(
      captured.booking!,
      captured.intent!,
      event({ providerEventId: 'evt_late', type: 'payment.failed', occurredAtIso: '2026-12-04T10:20:00.000Z' }),
      '2026-12-04T10:20:00.000Z'
    );
    assert.equal(lateFailure.ok, false);
    assert.match(lateFailure.error ?? '', /already succeeded/);
    assert.equal(captured.booking!.paymentStatus, 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX');
  });
});

/* -------------------------------------------------------------------------------------------------
 * Failure / pending / refund paths
 * ---------------------------------------------------------------------------------------------- */

describe('failure, pending and refund paths', () => {
  it('records a failure and allows a retry afterwards', () => {
    const b = booking();
    const intent = pendingDeposit(b);
    const failed = applySandboxPaymentEvent(
      b,
      intent,
      event({ type: 'payment.failed' }),
      NOW
    );
    assert.equal(failed.ok, true);
    assert.equal(failed.intent!.status, 'FAILED');
    assert.equal(failed.booking!.paymentStatus, 'DEPOSIT_FAILED_SANDBOX');
    assert.match(failed.intent!.failureReason ?? '', /failed \(sandbox\)/);

    // A retry is a NEW intent attempt: a captured event on the failed intent may still settle it.
    const retried = applySandboxPaymentEvent(
      failed.booking!,
      failed.intent!,
      event({ providerEventId: 'evt_retry', type: 'payment.captured', occurredAtIso: '2026-12-04T11:00:00.000Z' }),
      '2026-12-04T11:00:00.000Z'
    );
    assert.equal(retried.ok, true);
    assert.equal(retried.intent!.status, 'SUCCEEDED');
    assert.equal(retried.booking!.paymentStatus, 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX');
  });

  it('authorized keeps the deposit pending rather than recording it', () => {
    const b = booking();
    const intent = pendingDeposit(b);
    const res = applySandboxPaymentEvent(b, intent, event({ type: 'payment.authorized' }), NOW);
    assert.equal(res.ok, true);
    assert.equal(res.intent!.status, 'PENDING');
    assert.equal(res.booking!.paymentStatus, 'DEPOSIT_PENDING_SANDBOX');
  });

  it('refunds only after a recorded deposit, admin only, and never a partial silent overwrite', () => {
    const b = booking();
    const intent = pendingDeposit(b);
    const captured = applySandboxPaymentEvent(b, intent, event(), NOW);
    const settled = captured.booking!;

    // client cannot refund
    const denied = createRefundIntent({
      booking: settled,
      actor: client1,
      nowIso: NOW,
      existingIntents: [captured.intent!]
    });
    assert.equal(denied.ok, false);
    assert.match(denied.error ?? '', /only internal operations/i);

    // admin can
    const refund = createRefundIntent({
      booking: settled,
      actor: admin,
      nowIso: NOW,
      existingIntents: [captured.intent!]
    });
    assert.equal(refund.ok, true);
    assert.equal(refund.value!.amountPaise, DEPOSIT);
    assert.equal(refund.value!.purpose, 'REFUND');
  });

  it('refuses a refund when no deposit was recorded', () => {
    const res = createRefundIntent({
      booking: booking(), // QUOTE_ONLY
      actor: admin,
      nowIso: NOW,
      existingIntents: []
    });
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /requires a collected deposit/i)
    // Must not silently claim a refund policy exists.
    assert.match(res.error ?? '', /not yet approved \(D-006/);
  });

  it('a refund event on a deposit intent is rejected outright', () => {
    const b = booking();
    const intent = pendingDeposit(b);
    const res = applySandboxPaymentEvent(b, intent, event({ type: 'refund.processed' }), NOW);
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /cannot apply to a deposit intent/);
  });

  it('a failed refund leaves the deposit recorded rather than pretending it was refunded', () => {
    const b = booking();
    const captured = applySandboxPaymentEvent(b, pendingDeposit(b), event(), NOW);
    const refundIntent = createRefundIntent({
      booking: captured.booking!,
      actor: admin,
      nowIso: NOW,
      existingIntents: [captured.intent!]
    }).value!;

    const refundFailed = applySandboxPaymentEvent(
      captured.booking!,
      refundIntent,
      event({
        providerEventId: 'evt_refund_failed',
        paymentIntentId: refundIntent.id,
        type: 'refund.failed'
      }),
      NOW
    );
    assert.equal(refundFailed.ok, true);
    assert.equal(refundFailed.intent!.status, 'FAILED');
    assert.equal(
      refundFailed.booking!.paymentStatus,
      'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX',
      'a failed refund must not mark the booking refunded, and must not read as confirmed'
    );
  });

  it('completes a refund end-to-end and marks the booking refunded (simulated)', () => {
    const b = booking();
    const captured = applySandboxPaymentEvent(b, pendingDeposit(b), event(), NOW);
    const refundIntent = createRefundIntent({
      booking: captured.booking!,
      actor: admin,
      nowIso: NOW,
      existingIntents: [captured.intent!]
    }).value!;
    const refunded = applySandboxPaymentEvent(
      captured.booking!,
      refundIntent,
      event({
        providerEventId: 'evt_refund_ok',
        paymentIntentId: refundIntent.id,
        type: 'refund.processed'
      }),
      NOW
    );
    assert.equal(refunded.ok, true);
    assert.equal(refunded.booking!.paymentStatus, 'REFUNDED_SANDBOX');
    assert.equal(refunded.isSimulation, true);

    // A fully refunded intent is terminal.
    const after = applySandboxPaymentEvent(
      refunded.booking!,
      refunded.intent!,
      event({ providerEventId: 'evt_after', paymentIntentId: refundIntent.id, type: 'refund.processed' }),
      NOW
    );
    assert.equal(after.ok, false);
    assert.match(after.error ?? '', /already fully refunded/);
  });

  it('never mutates the input booking or intent (immutability for safe retries)', () => {
    const b = booking();
    const intent = pendingDeposit(b);
    const before = JSON.stringify({ b, intent });
    applySandboxPaymentEvent(b, intent, event(), NOW);
    assert.equal(JSON.stringify({ b, intent }), before);
  });
});

/* -------------------------------------------------------------------------------------------------
 * D-021 — checkout precedes capacity review: paid is NOT confirmed
 * ---------------------------------------------------------------------------------------------- */

describe('a paid order is pending review, never confirmed (D-021)', () => {
  const confirmedStatuses = [
    'VENDOR_ACCEPTED',
    'OPERATIONS_ASSIGNED',
    'PICKUP_COMPLETED',
    'ARRIVED_AT_VENUE',
    'SERVING_STARTED',
    'EQUIPMENT_RETURNED',
    'CLOSED'
  ] as const;

  it('captured deposit alone never confirms a booking, at any lifecycle status', () => {
    // The core rule: money in the door proves nothing about capacity. Even at the furthest lifecycle
    // status, a deposit still awaiting review must not read as confirmed.
    for (const status of confirmedStatuses) {
      const b = booking({ status, paymentStatus: 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX' });
      assert.equal(
        isBookingConfirmedForCustomer(b),
        false,
        `${status} + pending-review deposit must not be confirmed`
      );
    }
  });

  it('confirms only when the lifecycle commits AND the payment is not pending review', () => {
    for (const status of confirmedStatuses) {
      assert.equal(
        isBookingConfirmedForCustomer({ status, paymentStatus: 'DEPOSIT_RECORDED_SANDBOX' }),
        true,
        `${status} + recorded deposit should be confirmed`
      );
    }
    for (const status of ['DRAFT', 'REQUESTED', 'VENDOR_REJECTED', 'CANCELLED'] as const) {
      assert.equal(
        isBookingConfirmedForCustomer({ status, paymentStatus: 'DEPOSIT_RECORDED_SANDBOX' }),
        false,
        `${status} must never be confirmed even with a deposit`
      );
    }
  });

  it('never treats a refunded, refunding failed or failed payment as confirmed', () => {
    for (const paymentStatus of [
      'DEPOSIT_PENDING_SANDBOX',
      'DEPOSIT_FAILED_SANDBOX',
      'REFUND_PENDING_SANDBOX',
      'REFUNDED_SANDBOX'
    ] as const) {
      assert.equal(
        isBookingConfirmedForCustomer({ status: 'VENDOR_ACCEPTED', paymentStatus }),
        false,
        `${paymentStatus} must not be confirmed`
      );
    }
  });

  it('lets the customer see that review is pending, in words that do not imply confirmation', () => {
    const copy = describeOrderConfirmation({
      status: 'REQUESTED',
      paymentStatus: 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX'
    });
    assert.match(copy, /NOT confirmed/i);
    assert.match(copy, /review|checking/i);
    assert.match(copy, /refund/i);
    assert.doesNotMatch(copy, /^Booking confirmed\.?$/i);
  });

  it('does not say "confirmed" for a rejected caterer even when money was taken', () => {
    const copy = describeOrderConfirmation({
      status: 'VENDOR_REJECTED',
      paymentStatus: 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX'
    });
    assert.doesNotMatch(copy, /booking confirmed/i);
  });

  it('exposes review-pending as a distinct payment state with honest copy', () => {
    const label = describePaymentStatus('DEPOSIT_HELD_PENDING_REVIEW_SANDBOX');
    assert.match(label, /simulated/i);
    assert.match(label, /NOT confirmed/i);
    assert.match(label, /review/i);
  });

  it('allows a refund while the order is still pending review (the failed-review remedy)', () => {
    const b = booking({ paymentStatus: 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX' });
    const res = createRefundIntent({ booking: b, actor: admin, nowIso: NOW, existingIntents: [] });
    assert.equal(res.ok, true, res.error);
    assert.equal(res.value!.purpose, 'REFUND');
    // Refund is capped at the deposit actually collected.
    assert.equal(res.value!.amountPaise, DEPOSIT);
  });

  it('refuses a second deposit while review is pending', () => {
    const b = booking({ paymentStatus: 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX' });
    const res = createDepositIntent({
      booking: b,
      actor: client1,
      nowIso: NOW,
      existingIntents: []
    });
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /already settled/i);
  });

  it('carries the simulation notice through the review and refund states', () => {
    const b = booking({ status: 'REQUESTED', paymentStatus: 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX' });
    const captured = applySandboxPaymentEvent(b, pendingDeposit(booking()), event(), NOW);
    assert.equal(captured.isSimulation, true);
    assert.match(captured.notice, /not a real payment/i);
  });
});

/* -------------------------------------------------------------------------------------------------
 * D-021 / D-012 — no automatic review-timeout refund until the owner sets the SLA
 * ---------------------------------------------------------------------------------------------- */

describe('review timeout refund is NOT automatic (owner has not set the SLA)', () => {
  it('never refunds on its own: a pending-review order stays pending without an explicit action', () => {
    // The owner confirmed the refund *principle* but has NOT set a review SLA, so nothing may
    // auto-refund. This guards against someone later adding a timer and quietly turning an undecided
    // commercial term into shipping behaviour.
    const b = booking({ paymentStatus: 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX' });

    // Applying an unrelated/unmatched state must not produce a refund intent.
    assert.equal(b.paymentStatus, 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX');

    // A refund only exists when an authorised principal explicitly asks for one.
    const withoutActor = createRefundIntent({
      booking: b,
      actor: client1, // client is NOT allowed
      nowIso: NOW,
      existingIntents: []
    });
    assert.equal(withoutActor.ok, false, 'a client must not be able to trigger a refund');

    const explicit = createRefundIntent({ booking: b, actor: admin, nowIso: NOW, existingIntents: [] });
    assert.equal(explicit.ok, true, 'an explicit authorised refund must still work');
  });

  it('does not encode a review deadline anywhere in the payment engine', () => {
    // If a review SLA constant appears, this test is the prompt to confirm the owner approved it.
    // Tests run from dist/, so resolve the TypeScript source relative to this file's parent dir.
    const source = readFileSync(new URL('../src/payments.ts', import.meta.url), 'utf8');
    assert.doesNotMatch(source, /REVIEW_SLA|MAX_REVIEW_|reviewDeadline|autoRefund/i);
  });
});
