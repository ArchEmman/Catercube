import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  acknowledgeVendorAllergyBrief,
  assignOperationsTeam,
  authorizeAction,
  calculateQuoteSnapshot,
  confirmFieldSafetyBriefRead,
  projectBookingForPrincipal,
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
    assignedVehicleLabel: 'CC-VAN-01',
    status: 'REQUESTED',
    paymentStatus: 'QUOTE_ONLY_SANDBOX',
    guestCount: 50,
    eventDateIso: '2026-12-20T12:00:00.000Z',
    venueSummary: 'Hall A, Synthetic Venue',
    city: 'Pilot City (TBD)',
    selectedMenuItemIds: ['item_1'],
    safetyBrief: {
      hasAllergies: true,
      allergens: ['Peanuts', 'Shellfish'],
      dietaryPreferences: ['Jain-friendly options'],
      freeTextNotes: 'Strict separation of peanut-free serving utensils.'
    },
    equipment: {
      chafingDishesSent: 6,
      platesSent: 60,
      servingUtensilsSent: 12
    },
    checkpoints: [],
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

describe('authorizeAction & projectBookingForPrincipal (deny-by-default & least privilege)', () => {
  it('denies cross-client, cross-vendor, and unassigned worker access', () => {
    const booking = makeBooking();
    const otherClient: Principal = { id: 'client_2', name: 'Other Client', role: 'client' };
    const otherVendor: Principal = {
      id: 'vendor_2',
      name: 'Other Vendor',
      role: 'vendor',
      vendorId: 'vendor_2'
    };
    const unassignedWorker: Principal = {
      id: 'fw_99',
      name: 'Unassigned Crew',
      role: 'field_worker'
    };

    assert.equal(authorizeAction(otherClient, 'booking:read', booking).allowed, false);
    assert.equal(projectBookingForPrincipal(otherClient, booking), null);
    assert.equal(authorizeAction(otherVendor, 'booking:vendor_decide', booking).allowed, false);
    assert.equal(
      authorizeAction(unassignedWorker, 'booking:update_field_stage', booking).allowed,
      false
    );
  });

  it('redacts internal vendor settlement from client/field views and exact client venue from vendor', () => {
    const booking = makeBooking();
    const client: Principal = { id: 'client_1', name: 'Client 1', role: 'client' };
    const vendor: Principal = {
      id: 'v_user_1',
      name: 'Vendor 1',
      role: 'vendor',
      vendorId: 'vendor_1'
    };
    const admin: Principal = { id: 'admin_1', name: 'Admin', role: 'admin' };

    const clientView = projectBookingForPrincipal(client, booking);
    assert.ok(clientView);
    assert.equal(clientView.quoteView.internalVendorCommissionPaise, undefined);
    assert.equal(clientView.quoteView.internalVendorNetPayoutPaise, undefined);
    assert.equal(clientView.venueSummary, 'Hall A, Synthetic Venue');

    const vendorView = projectBookingForPrincipal(vendor, booking);
    assert.ok(vendorView);
    assert.equal(vendorView.quoteView.internalVendorCommissionPaise, 600000);
    assert.equal(vendorView.quoteView.internalVendorNetPayoutPaise, 4400000);
    assert.match(vendorView.venueSummary, /exact client venue hidden from vendor/i);

    const adminView = projectBookingForPrincipal(admin, booking);
    assert.ok(adminView);
    assert.equal(adminView.quoteView.internalVendorNetPayoutPaise, 4400000);
  });
});

describe('end-to-end catering lifecycle & safety invariants', () => {
  it('blocks vendor acceptance if dietary/allergy brief is not acknowledged', () => {
    const booking = makeBooking();
    const vendor: Principal = {
      id: 'v_user_1',
      name: 'Vendor 1',
      role: 'vendor',
      vendorId: 'vendor_1'
    };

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
    const fw: Principal = { id: 'fw_1', name: 'Crew 1', role: 'field_worker' };

    const res = transitionBookingStatus(
      booking,
      'SERVING_STARTED',
      fw,
      '2026-12-20T12:30:00.000Z'
    );
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /confirm reading the allergy\/safety brief/i);
  });

  it('blocks equipment return without recorded return counts', () => {
    const booking = makeBooking({
      status: 'SERVING_STARTED',
      safetyBrief: {
        hasAllergies: true,
        allergens: ['Peanuts'],
        dietaryPreferences: [],
        freeTextNotes: 'Peanut-free',
        fieldTeamReadConfirmedAt: '2026-12-20T12:15:00.000Z',
        fieldTeamReadConfirmedBy: 'fw_1'
      }
    });
    const fw: Principal = { id: 'fw_1', name: 'Crew 1', role: 'field_worker' };

    const res = transitionBookingStatus(
      booking,
      'EQUIPMENT_RETURNED',
      fw,
      '2026-12-20T16:00:00.000Z'
    );
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /returned counts for plates/i);
  });

  it('rejects impossible equipment return counts (over-sent, negative, non-integer, damaged > returned)', () => {
    const booking = makeBooking({
      status: 'SERVING_STARTED',
      equipment: { chafingDishesSent: 8, platesSent: 100, servingUtensilsSent: 16 },
      safetyBrief: {
        hasAllergies: false,
        allergens: [],
        dietaryPreferences: [],
        freeTextNotes: '',
        fieldTeamReadConfirmedAt: '2026-12-20T12:15:00.000Z',
        fieldTeamReadConfirmedBy: 'fw_1'
      }
    });
    const fw: Principal = { id: 'fw_1', name: 'Crew 1', role: 'field_worker' };

    const overSent = transitionBookingStatus(booking, 'EQUIPMENT_RETURNED', fw, '2026-12-20T16:00:00.000Z', 'note', {
      chafingDishesReturned: 8,
      platesReturned: 101,
      servingUtensilsReturned: 16
    });
    assert.equal(overSent.ok, false);
    assert.match(overSent.error ?? '', /plates.*cannot exceed/i);

    const negative = transitionBookingStatus(booking, 'EQUIPMENT_RETURNED', fw, '2026-12-20T16:00:00.000Z', 'note', {
      chafingDishesReturned: -1,
      platesReturned: 100,
      servingUtensilsReturned: 16
    });
    assert.equal(negative.ok, false);
    assert.match(negative.error ?? '', /whole number/i);

    const fractional = transitionBookingStatus(booking, 'EQUIPMENT_RETURNED', fw, '2026-12-20T16:00:00.000Z', 'note', {
      chafingDishesReturned: 8,
      platesReturned: 99.5,
      servingUtensilsReturned: 16
    });
    assert.equal(fractional.ok, false);
    assert.match(fractional.error ?? '', /whole number/i);

    const damagedOverReturned = transitionBookingStatus(booking, 'EQUIPMENT_RETURNED', fw, '2026-12-20T16:00:00.000Z', 'note', {
      chafingDishesReturned: 7,
      chafingDishesDamaged: 9,
      platesReturned: 100,
      servingUtensilsReturned: 16
    });
    assert.equal(damagedOverReturned.ok, false);
    assert.match(damagedOverReturned.error ?? '', /damaged.*cannot exceed/i);
  });

  it('accepts a physically possible short return with damaged items recorded', () => {
    const booking = makeBooking({
      status: 'SERVING_STARTED',
      equipment: { chafingDishesSent: 8, platesSent: 100, servingUtensilsSent: 16 },
      safetyBrief: {
        hasAllergies: false,
        allergens: [],
        dietaryPreferences: [],
        freeTextNotes: '',
        fieldTeamReadConfirmedAt: '2026-12-20T12:15:00.000Z',
        fieldTeamReadConfirmedBy: 'fw_1'
      }
    });
    const fw: Principal = { id: 'fw_1', name: 'Crew 1', role: 'field_worker' };

    const res = transitionBookingStatus(booking, 'EQUIPMENT_RETURNED', fw, '2026-12-20T16:00:00.000Z', 'Equipment return with discrepancy recorded on mobile.', {
      chafingDishesReturned: 8,
      chafingDishesDamaged: 1,
      platesReturned: 98,
      servingUtensilsReturned: 16,
      discrepancyNote: 'Two plates missing; one chafing dish lid damaged.'
    });
    assert.equal(res.ok, true);
    const rec = res.booking!;
    assert.equal(rec.equipment.platesReturned, 98);
    assert.equal(rec.equipment.platesDamaged, undefined);
    assert.equal(rec.equipment.chafingDishesDamaged, 1);
    assert.equal(rec.equipment.discrepancyNote, 'Two plates missing; one chafing dish lid damaged.');
  });

  it('completes full controlled loop from REQUESTED to CLOSED with audit trail & checkpoints', () => {
    const base = makeBooking({ assignedFieldWorkerIds: [] });
    const { assignedSupervisorId: _omitted, ...withoutSupervisor } = base;
    let booking: BookingRecord = withoutSupervisor;
    const vendor: Principal = {
      id: 'v_user_1',
      name: 'Vendor 1',
      role: 'vendor',
      vendorId: 'vendor_1'
    };
    const admin: Principal = { id: 'admin_1', name: 'Admin 1', role: 'admin' };
    const fw: Principal = { id: 'fw_1', name: 'Crew 1', role: 'field_worker' };
    const sup: Principal = { id: 'sup_1', name: 'Supervisor 1', role: 'supervisor' };

    const ackRes = acknowledgeVendorAllergyBrief(
      booking,
      vendor,
      '2026-12-04T09:55:00.000Z',
      'Confirmed peanut-free prep.'
    );
    assert.equal(ackRes.ok, true);
    booking = ackRes.booking!;

    const acceptRes = transitionBookingStatus(
      booking,
      'VENDOR_ACCEPTED',
      vendor,
      '2026-12-04T10:00:00.000Z'
    );
    assert.equal(acceptRes.ok, true);
    booking = acceptRes.booking!;

    const assignRes = assignOperationsTeam(
      booking,
      {
        fieldWorkerIds: ['fw_1'],
        supervisorId: 'sup_1',
        vehicleLabel: 'CC-VAN-02',
        equipment: { chafingDishesSent: 6, platesSent: 60, servingUtensilsSent: 12 }
      },
      admin,
      '2026-12-04T10:30:00.000Z'
    );
    assert.equal(assignRes.ok, true);
    booking = assignRes.booking!;
    assert.equal(booking.status, 'OPERATIONS_ASSIGNED');

    const pickupRes = transitionBookingStatus(
      booking,
      'PICKUP_COMPLETED',
      fw,
      '2026-12-20T10:30:00.000Z',
      'Picked up sealed pans & 60 plates.'
    );
    assert.equal(pickupRes.ok, true);
    booking = pickupRes.booking!;

    const arriveRes = transitionBookingStatus(
      booking,
      'ARRIVED_AT_VENUE',
      fw,
      '2026-12-20T11:30:00.000Z'
    );
    assert.equal(arriveRes.ok, true);
    booking = arriveRes.booking!;

    const readBriefRes = confirmFieldSafetyBriefRead(
      booking,
      fw,
      '2026-12-20T11:45:00.000Z',
      'Verified peanut-free utensil tags with supervisor.'
    );
    assert.equal(readBriefRes.ok, true);
    booking = readBriefRes.booking!;

    const serveRes = transitionBookingStatus(
      booking,
      'SERVING_STARTED',
      fw,
      '2026-12-20T12:15:00.000Z'
    );
    assert.equal(serveRes.ok, true);
    booking = serveRes.booking!;

    const returnRes = transitionBookingStatus(
      booking,
      'EQUIPMENT_RETURNED',
      fw,
      '2026-12-20T16:30:00.000Z',
      'All dishes & plates accounted for.',
      {
        chafingDishesReturned: 6,
        platesReturned: 60,
        servingUtensilsReturned: 12
      }
    );
    assert.equal(returnRes.ok, true);
    booking = returnRes.booking!;

    // Field worker cannot sign off CLOSED
    const deniedClose = transitionBookingStatus(
      booking,
      'CLOSED',
      fw,
      '2026-12-20T17:00:00.000Z'
    );
    assert.equal(deniedClose.ok, false);

    // Assigned supervisor signs off CLOSED
    const closeRes = transitionBookingStatus(
      booking,
      'CLOSED',
      sup,
      '2026-12-20T17:05:00.000Z',
      'Supervisor verified equipment return and safety compliance.'
    );
    assert.equal(closeRes.ok, true);
    booking = closeRes.booking!;
    assert.equal(booking.status, 'CLOSED');
    assert.equal(booking.checkpoints.length, 5);
    assert.equal(booking.auditLog.length, 9);
  });
});
