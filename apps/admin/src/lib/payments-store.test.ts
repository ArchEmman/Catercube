import { beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_PRINCIPALS, PAYMENT_SIMULATION_NOTICE } from '@catercube/core';
import {
  executePaymentCommand,
  listPaymentIntentsForPrincipal,
  resetSandboxState
} from './store.ts';

/**
 * Store-level payment tests.
 *
 * These run the same functions the HTTP route calls, against the real in-memory sandbox store, so a
 * regression in authorization, amount binding or intent persistence fails here rather than only in a
 * browser click-path nobody runs.
 *
 * Nothing here contacts a payment provider: the provider double is in-process and every result is
 * branded a simulation.
 */

// DEMO-BK-102 (quote-only, collectable) belongs to demo_client_2; DEMO-BK-101 (deposit recorded)
// belongs to demo_client_1. Using the wrong owner here is exactly the cross-tenant case under test.
const client1 = DEMO_PRINCIPALS.find((p) => p.id === 'demo_client_1')!;
const client2 = DEMO_PRINCIPALS.find((p) => p.id === 'demo_client_2')!;
/** Owner of the collectable booking. */
const owner = client2;
/** A client who does NOT own the collectable booking. */
const stranger = client1;
const admin = DEMO_PRINCIPALS.find((p) => p.id === 'demo_admin_1')!;
const vendorUser = DEMO_PRINCIPALS.find((p) => p.id === 'demo_vendor_user_1')!;

// DEMO-BK-102 is QUOTE_ONLY with a computed deposit; DEMO-BK-101 already has the deposit recorded.
const QUOTE_ONLY_BOOKING = 'DEMO-BK-102';
const SETTLED_BOOKING = 'DEMO-BK-101';
const NOW = '2026-12-04T10:00:00.000Z';

describe('store payment command — sandbox deposit intent', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('opens a sandbox deposit intent at the server-computed amount and brands it a simulation', () => {
    const out = executePaymentCommand(QUOTE_ONLY_BOOKING, owner, { command: 'initiate_deposit' }, NOW);
    assert.equal(out.ok, true, out.error);
    assert.equal(out.intent?.amountPaise, 1_283_250);
    assert.equal(out.intent?.currency, 'INR');
    assert.equal(out.intent?.purpose, 'DEPOSIT');
    assert.equal(out.simulationNotice, PAYMENT_SIMULATION_NOTICE);
  });

  it('rejects a client claiming a smaller amount instead of quietly charging the real one', () => {
    const out = executePaymentCommand(
      QUOTE_ONLY_BOOKING,
      owner,
      { command: 'initiate_deposit', claimedAmountPaise: 1 },
      NOW
    );
    assert.equal(out.ok, false);
    assert.equal(out.statusHttp, 422);
    assert.match(out.error ?? '', /Amount mismatch/i);
    assert.equal(out.intent, undefined);
  });

  it('rejects a non-INR currency claim', () => {
    const out = executePaymentCommand(
      QUOTE_ONLY_BOOKING,
      owner,
      { command: 'initiate_deposit', claimedCurrency: 'USD' },
      NOW
    );
    assert.equal(out.ok, false);
    assert.match(out.error ?? '', /Currency mismatch/i);
  });

  it('returns the same intent on a replayed create rather than opening a second one', () => {
    const first = executePaymentCommand(QUOTE_ONLY_BOOKING, owner, { command: 'initiate_deposit' }, NOW);
    const second = executePaymentCommand(QUOTE_ONLY_BOOKING, owner, { command: 'initiate_deposit' }, NOW);
    assert.equal(first.ok, true, first.error);
    assert.equal(second.ok, true, second.error);
    assert.equal(second.intent?.id, first.intent?.id);

    const listed = listPaymentIntentsForPrincipal(QUOTE_ONLY_BOOKING, owner);
    assert.equal(listed.intents?.length, 1);
  });

  it('refuses a second deposit on a booking whose deposit is already recorded', () => {
    const out = executePaymentCommand(SETTLED_BOOKING, client1, { command: 'initiate_deposit' }, NOW);
    assert.equal(out.ok, false);
    assert.match(out.error ?? '', /already settled/i);
  });
});

describe('store payment command — authorization is deny-by-default', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('denies a different client (cross-tenant) with 403', () => {
    const out = executePaymentCommand(QUOTE_ONLY_BOOKING, stranger, { command: 'initiate_deposit' }, NOW);
    assert.equal(out.ok, false);
    assert.equal(out.statusHttp, 403);
    assert.equal(out.intent, undefined);
  });

  it('denies a vendor and a field worker', () => {
    for (const p of [vendorUser, DEMO_PRINCIPALS.find((x) => x.id === 'demo_fw_1')!]) {
      const out = executePaymentCommand(QUOTE_ONLY_BOOKING, p, { command: 'initiate_deposit' }, NOW);
      assert.equal(out.ok, false, `${p.role} should not initiate a deposit`);
      assert.equal(out.statusHttp, 403);
    }
  });

  it('does not leak another client\'s booking through the intent list', () => {
    const mine = listPaymentIntentsForPrincipal(QUOTE_ONLY_BOOKING, stranger);
    // Same 404 as a nonexistent booking: a prober cannot tell "not yours" from "does not exist".
    assert.equal(mine.ok, false);
    assert.equal(mine.statusHttp, 404);

    const missing = listPaymentIntentsForPrincipal('DEMO-BK-NOPE', stranger);
    assert.equal(missing.statusHttp, 404);

    // Same status and same error shape, and crucially no intent payload either way, so "not yours"
    // and "does not exist" are not distinguishable to a prober.
    assert.equal(mine.statusHttp, missing.statusHttp);
    assert.equal(mine.intents, undefined);
    assert.equal(missing.intents, undefined);
  });

  it('only an admin may initiate a refund, and never before a deposit is recorded', () => {
    const asClient = executePaymentCommand(QUOTE_ONLY_BOOKING, owner, { command: 'initiate_refund' }, NOW);
    assert.equal(asClient.ok, false);
    assert.equal(asClient.statusHttp, 403);

    const asAdminOnUnpaid = executePaymentCommand(QUOTE_ONLY_BOOKING, admin, { command: 'initiate_refund' }, NOW);
    assert.equal(asAdminOnUnpaid.ok, false);
    assert.match(asAdminOnUnpaid.error ?? '', /requires a collected deposit/i)
  });
});

describe('store payment command — event application', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('applies a captured event, settling the deposit and persisting the booking status', () => {
    const opened = executePaymentCommand(QUOTE_ONLY_BOOKING, owner, { command: 'initiate_deposit' }, NOW);
    assert.equal(opened.ok, true, opened.error);
    const intent = opened.intent!;

    const applied = executePaymentCommand(
      QUOTE_ONLY_BOOKING,
      owner,
      {
        command: 'apply_event',
        event: {
          providerEventId: 'evt_1',
          bookingId: QUOTE_ONLY_BOOKING,
          paymentIntentId: intent.id,
          type: 'payment.captured',
          amountPaise: intent.amountPaise,
          currency: 'INR',
          occurredAtIso: NOW,
          providerReference: intent.providerReference ?? 'sbx_ref_1'
        }
      },
      NOW
    );
    assert.equal(applied.ok, true, applied.error);
    assert.equal(applied.outcome, 'applied');
    // D-021: a captured deposit is held PENDING REVIEW until capacity is confirmed. It must not
    // surface as a settled/confirmed booking just because the money arrived.
    assert.equal(applied.booking?.paymentStatus, 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX');

    // The persisted intent reflects the settlement, not just the returned copy.
    const listed = listPaymentIntentsForPrincipal(QUOTE_ONLY_BOOKING, owner);
    assert.equal(listed.intents?.[0]?.status, 'SUCCEEDED');
  });

  it('ignores a duplicate provider event instead of recording the money twice', () => {
    const opened = executePaymentCommand(QUOTE_ONLY_BOOKING, owner, { command: 'initiate_deposit' }, NOW);
    const intent = opened.intent!;
    const evt = {
      providerEventId: 'evt_dup',
      bookingId: QUOTE_ONLY_BOOKING,
      paymentIntentId: intent.id,
      type: 'payment.captured' as const,
      amountPaise: intent.amountPaise,
      currency: 'INR',
      occurredAtIso: NOW,
      providerReference: 'sbx_ref_1'
    };
    const first = executePaymentCommand(QUOTE_ONLY_BOOKING, owner, { command: 'apply_event', event: evt }, NOW);
    const second = executePaymentCommand(QUOTE_ONLY_BOOKING, owner, { command: 'apply_event', event: evt }, NOW);
    assert.equal(first.outcome, 'applied');
    assert.equal(second.outcome, 'duplicate_ignored');

    const listed = listPaymentIntentsForPrincipal(QUOTE_ONLY_BOOKING, owner);
    assert.deepEqual(listed.intents?.[0]?.appliedEventIds, ['evt_dup']);
  });

  it('rejects an event whose amount or booking does not bind to the intent', () => {
    const opened = executePaymentCommand(QUOTE_ONLY_BOOKING, owner, { command: 'initiate_deposit' }, NOW);
    const intent = opened.intent!;
    const base = {
      providerEventId: 'evt_x',
      bookingId: QUOTE_ONLY_BOOKING,
      paymentIntentId: intent.id,
      type: 'payment.captured' as const,
      amountPaise: intent.amountPaise,
      currency: 'INR',
      occurredAtIso: NOW,
      providerReference: 'sbx_ref_1'
    };

    const wrongAmount = executePaymentCommand(
      QUOTE_ONLY_BOOKING,
      owner,
      { command: 'apply_event', event: { ...base, amountPaise: 1 } },
      NOW
    );
    assert.equal(wrongAmount.ok, false);
    assert.equal(wrongAmount.statusHttp, 422);
    assert.match(wrongAmount.error ?? '', /Amount binding failed/i);

    const wrongBooking = executePaymentCommand(
      QUOTE_ONLY_BOOKING,
      owner,
      { command: 'apply_event', event: { ...base, providerEventId: 'evt_y', bookingId: 'DEMO-BK-999' } },
      NOW
    );
    assert.equal(wrongBooking.ok, false);
    assert.match(wrongBooking.error ?? '', /binding failed/i);
  });

  it('rejects an event for an unknown intent instead of auto-creating one', () => {
    const out = executePaymentCommand(
      QUOTE_ONLY_BOOKING,
      owner,
      {
        command: 'apply_event',
        event: {
          providerEventId: 'evt_ghost',
          bookingId: QUOTE_ONLY_BOOKING,
          paymentIntentId: 'pi_does_not_exist',
          type: 'payment.captured',
          amountPaise: 1_283_250,
          currency: 'INR',
          occurredAtIso: NOW,
          providerReference: 'sbx_ref_1'
        }
      },
      NOW
    );
    assert.equal(out.ok, false);
    assert.equal(out.statusHttp, 404);
  });
});

describe('D-021 — checkout before capacity review, refund when unfulfillable', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  /** Drive the sandbox through checkout → captured, the way the route would. */
  function payAndCapture() {
    const opened = executePaymentCommand(QUOTE_ONLY_BOOKING, owner, { command: 'initiate_deposit' }, NOW);
    assert.equal(opened.ok, true, opened.error);
    const intent = opened.intent!;
    const captured = executePaymentCommand(
      QUOTE_ONLY_BOOKING,
      owner,
      {
        command: 'apply_event',
        event: {
          providerEventId: 'evt_d021_capture',
          bookingId: QUOTE_ONLY_BOOKING,
          paymentIntentId: intent.id,
          type: 'payment.captured',
          amountPaise: intent.amountPaise,
          currency: 'INR',
          occurredAtIso: NOW,
          providerReference: intent.providerReference ?? 'sbx_ref_1'
        }
      },
      NOW
    );
    assert.equal(captured.ok, true, captured.error);
    return { intent, captured };
  }

  it('leaves a paid order in pending review, not confirmed', () => {
    const { captured } = payAndCapture();
    assert.equal(captured.booking?.paymentStatus, 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX');
    // The lifecycle status is still only REQUESTED — payment never advanced the booking.
    assert.equal(captured.booking?.status, 'REQUESTED');
  });

  it('lets an admin refund an order that is still pending review', () => {
    payAndCapture();
    const refund = executePaymentCommand(QUOTE_ONLY_BOOKING, admin, { command: 'initiate_refund' }, NOW);
    assert.equal(refund.ok, true, refund.error);
    assert.equal(refund.intent?.purpose, 'REFUND');
    assert.equal(refund.intent?.status, 'PENDING');
    assert.equal(refund.simulationNotice?.includes('not a real payment'), true);
  });

  it('refuses a client-initiated refund even when the order is stuck in review', () => {
    payAndCapture();
    const refund = executePaymentCommand(QUOTE_ONLY_BOOKING, owner, { command: 'initiate_refund' }, NOW);
    assert.equal(refund.ok, false);
    assert.equal(refund.statusHttp, 403);
  });

  it('ends a failed-review order as refunded, never as confirmed', () => {
    payAndCapture();
    const refund = executePaymentCommand(QUOTE_ONLY_BOOKING, admin, { command: 'initiate_refund' }, NOW);
    const refundIntent = refund.intent!;

    const refunded = executePaymentCommand(
      QUOTE_ONLY_BOOKING,
      admin,
      {
        command: 'apply_event',
        event: {
          providerEventId: 'evt_d021_refunded',
          bookingId: QUOTE_ONLY_BOOKING,
          paymentIntentId: refundIntent.id,
          type: 'refund.processed',
          amountPaise: refundIntent.amountPaise,
          currency: 'INR',
          occurredAtIso: '2026-12-04T10:05:00.000Z',
          providerReference: refundIntent.providerReference ?? 'sbx_ref_1'
        }
      },
      '2026-12-04T10:05:00.000Z'
    );
    assert.equal(refunded.ok, true, refunded.error);
    assert.equal(refunded.booking?.paymentStatus, 'REFUNDED_SANDBOX');
  });

  it('never creates a second deposit intent while the first is under review', () => {
    const { intent } = payAndCapture();

    // A replayed create is idempotent BY DESIGN: it returns the original intent rather than opening a
    // new one. The property that matters is "only ever one deposit intent", not a hard failure.
    const again = executePaymentCommand(QUOTE_ONLY_BOOKING, owner, { command: 'initiate_deposit' }, NOW);
    assert.equal(again.ok, true);
    assert.equal(again.intent?.id, intent.id);

    const listed = listPaymentIntentsForPrincipal(QUOTE_ONLY_BOOKING, owner);
    const depositIntents = (listed.intents ?? []).filter((i) => i.purpose === 'DEPOSIT');
    assert.equal(depositIntents.length, 1, 'exactly one deposit intent may ever exist');
  });
});
