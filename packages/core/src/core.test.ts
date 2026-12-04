import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  authorizeAction,
  calculateQuoteSnapshot,
  transitionBookingStatus,
  type BookingRecord,
  type Principal,
  type QuoteConfig
} from './index.js';

const SAMPLE_CONFIG: QuoteConfig = {
  logisticsBasePaise: 250000, // ₹2,500
  perGuestServicePaise: 15000, // ₹150/guest
  equipmentRentalPaise: 300000, // ₹3,000
  taxRateBps: 1800, // 18%
  depositRateBps: 2500, // 25%
  internalVendorCommissionBps: 1200 // 12%
};

function makeBooking(overrides: Partial<BookingRecord> = {}): BookingRecord {
  const quoteSnapshot = calculateQuoteSnapshot(
    { menuSubtotalPaise: 5000000, guestCount: 50 },
    SAMPLE_CONFIG
  );
  return {
    id: 'bk_001',
    clientId: 'client_1',
    vendorId: 'vendor_1',
    assignedFieldWorkerIds: ['fw_1'],
    assignedSupervisorId: 'sup_1',
    status: 'REQUESTED',
    guestCount: 50,
    eventDateIso: '2026-12-20T12:00:00.000Z',
    city: 'Pilot City (TBD)',
    safetyBrief: {
      hasAllergies: true,
      allergens: ['Peanuts', 'Shellfish'],
      dietaryPreferences: ['Jain-friendly options'],
      freeTextNotes: 'Strict separation of peanut-free serving utensils.'
    },
    quoteSnapshot,
    auditLog: [],
    ...overrides
  };
}

describe('calculateQuoteSnapshot', () => {
  it('computes transparent hybrid quote in integer paise without inflating client total with vendor commission', () => {
    const quote = calculateQuoteSnapshot(
      { menuSubtotalPaise: 5000000, guestCount: 50 },
      SAMPLE_CONFIG
    );
    assert.equal(quote.currency, 'INR');
    assert.equal(quote.servingTeamPaise, 750000);
    assert.equal(quote.subtotalBeforeTaxPaise, 6300000);
    assert.equal(quote.depositDuePaise + quote.balanceDuePaise, quote.clientTotalPaise);
    assert.equal(quote.internalVendorCommissionPaise, 600000);
    assert.equal(quote.internalVendorNetPayoutPaise, 4400000);
  });
});

describe('authorizeAction (deny-by-default)', () => {
  it('denies cross-client and cross-vendor access', () => {
    const booking = makeBooking();
    const otherClient: Principal = { id: 'client_2', role: 'client' };
    const otherVendor: Principal = { id: 'vendor_2', role: 'vendor', vendorId: 'vendor_2' };
    const unassignedWorker: Principal = { id: 'fw_99', role: 'field_worker' };

    assert.equal(authorizeAction(otherClient, 'booking:read', booking).allowed, false);
    assert.equal(authorizeAction(otherVendor, 'booking:vendor_decide', booking).allowed, false);
    assert.equal(authorizeAction(unassignedWorker, 'booking:update_field_stage', booking).allowed, false);
  });

  it('allows assigned principals only for their scoped actions', () => {
    const booking = makeBooking();
    const client: Principal = { id: 'client_1', role: 'client' };
    const vendor: Principal = { id: 'v_user_1', role: 'vendor', vendorId: 'vendor_1' };

    assert.equal(authorizeAction(client, 'booking:read', booking).allowed, true);
    assert.equal(authorizeAction(client, 'booking:assign_operations', booking).allowed, false);
    assert.equal(authorizeAction(vendor, 'booking:vendor_decide', booking).allowed, true);
  });
});

describe('transitionBookingStatus & safety invariants', () => {
  it('blocks vendor acceptance if dietary/allergy brief is not acknowledged', () => {
    const booking = makeBooking();
    const vendor: Principal = { id: 'v_user_1', role: 'vendor', vendorId: 'vendor_1' };

    const res = transitionBookingStatus(
      booking,
      'VENDOR_ACCEPTED',
      vendor,
      '2026-12-04T10:00:00.000Z'
    );
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /acknowledge dietary\/allergy brief/i);
  });

  it('blocks serving start if field team has not confirmed reading the safety brief', () => {
    const booking = makeBooking({ status: 'ARRIVED_AT_VENUE' });
    const fw: Principal = { id: 'fw_1', role: 'field_worker' };

    const res = transitionBookingStatus(
      booking,
      'SERVING_STARTED',
      fw,
      '2026-12-20T12:30:00.000Z'
    );
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /confirm reading the allergy\/safety brief/i);
  });

  it('allows valid transition with safety acknowledgment and appends audit event', () => {
    const booking = makeBooking({
      safetyBrief: {
        hasAllergies: true,
        allergens: ['Peanuts'],
        dietaryPreferences: [],
        freeTextNotes: 'No peanuts',
        vendorAcknowledgedAt: '2026-12-04T09:55:00.000Z',
        vendorAcknowledgedBy: 'v_user_1'
      }
    });
    const vendor: Principal = { id: 'v_user_1', role: 'vendor', vendorId: 'vendor_1' };

    const res = transitionBookingStatus(
      booking,
      'VENDOR_ACCEPTED',
      vendor,
      '2026-12-04T10:00:00.000Z',
      'Confirmed peanut-free prep.'
    );
    assert.equal(res.ok, true);
    assert.equal(res.booking?.status, 'VENDOR_ACCEPTED');
    assert.equal(res.booking?.auditLog.length, 1);
    assert.equal(res.booking?.auditLog[0]?.toStatus, 'VENDOR_ACCEPTED');
  });
});
