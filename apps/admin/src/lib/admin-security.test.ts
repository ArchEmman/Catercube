import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { BOOKING_TERMS_VERSION, DEMO_PRINCIPALS } from '@catercube/core';
import { createSignedSessionToken, verifySignedSessionToken } from './session.ts';
import {
  createClientBookingRequest,
  executeBookingCommand,
  listScopedBookingsForPrincipal,
  listVendorsForPrincipal,
  previewBookingSafety,
  resetSandboxState,
  SANDBOX_MAX_SUBMISSIONS_PER_10_MINUTES,
  updateVendorVerificationByAdmin
} from './store.ts';

describe('apps/admin server session signing & verification', () => {
  const testSecret = 'unit-test-hmac-secret-at-least-32-bytes-long!!';

  it('signs and verifies valid principal tokens and rejects tampered or expired tokens', () => {
    const now = 1_796_000_000_000;
    const token = createSignedSessionToken('demo_admin_1', now, testSecret);
    const verified = verifySignedSessionToken(token, now + 5_000, testSecret);
    assert.ok(verified);
    assert.equal(verified.id, 'demo_admin_1');
    assert.equal(verified.role, 'admin');

    // Tampered signature
    const tampered = `${token.slice(0, -3)}xyz`;
    assert.equal(verifySignedSessionToken(tampered, now + 5_000, testSecret), null);

    // Expired token (after 9 hours)
    assert.equal(
      verifySignedSessionToken(token, now + 9 * 60 * 60 * 1000, testSecret),
      null
    );
  });
});

describe('apps/admin server store negative authorization & invariants', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  it('scopes booking visibility strictly by principal ownership and assignment (IDOR/BOLA prevention)', () => {
    const client1 = DEMO_PRINCIPALS.find((p) => p.id === 'demo_client_1')!;
    const client2 = DEMO_PRINCIPALS.find((p) => p.id === 'demo_client_2')!;
    const vendor2 = DEMO_PRINCIPALS.find((p) => p.id === 'demo_vendor_user_2')!;
    const fw1 = DEMO_PRINCIPALS.find((p) => p.id === 'demo_fw_1')!;

    const c1Bookings = listScopedBookingsForPrincipal(client1);
    assert.deepEqual(
      c1Bookings.map((b) => b.id),
      ['DEMO-BK-101']
    );
    // Internal vendor settlement redacted from client
    assert.equal(c1Bookings[0]?.quoteView.internalVendorNetPayoutPaise, undefined);

    const c2Bookings = listScopedBookingsForPrincipal(client2);
    assert.deepEqual(
      c2Bookings.map((b) => b.id),
      ['DEMO-BK-102']
    );

    // Vendor 2 owns neither DEMO-BK-101 nor DEMO-BK-102
    assert.equal(listScopedBookingsForPrincipal(vendor2).length, 0);

    // Field worker 1 is assigned only to DEMO-BK-101
    assert.deepEqual(
      listScopedBookingsForPrincipal(fw1).map((b) => b.id),
      ['DEMO-BK-101']
    );
  });

  it('rejects cross-tenant mutations with HTTP 403 and unacknowledged vendor accept with HTTP 422', () => {
    const wrongVendor = DEMO_PRINCIPALS.find((p) => p.id === 'demo_vendor_user_2')!;
    const rightVendor = DEMO_PRINCIPALS.find((p) => p.id === 'demo_vendor_user_1')!;

    const crossTenantAttempt = executeBookingCommand('DEMO-BK-102', wrongVendor, {
      command: 'acknowledge_vendor_allergy'
    });
    assert.equal(crossTenantAttempt.ok, false);
    assert.equal(crossTenantAttempt.statusHttp, 403);

    const prematureAccept = executeBookingCommand('DEMO-BK-102', rightVendor, {
      command: 'transition_status',
      toStatus: 'VENDOR_ACCEPTED'
    });
    assert.equal(prematureAccept.ok, false);
    assert.equal(prematureAccept.statusHttp, 422);

    const ackOk = executeBookingCommand('DEMO-BK-102', rightVendor, {
      command: 'acknowledge_vendor_allergy',
      note: 'Confirmed peanut-free prep.'
    });
    assert.equal(ackOk.ok, true);
    assert.equal(ackOk.statusHttp, 200);

    const acceptOk = executeBookingCommand('DEMO-BK-102', rightVendor, {
      command: 'transition_status',
      toStatus: 'VENDOR_ACCEPTED'
    });
    assert.equal(acceptOk.ok, true);
    assert.equal(acceptOk.booking?.status, 'VENDOR_ACCEPTED');
  });

  it('prevents unverified vendors from appearing in client discovery and blocks non-admin verification', () => {
    const client1 = DEMO_PRINCIPALS.find((p) => p.id === 'demo_client_1')!;
    const vendor2 = DEMO_PRINCIPALS.find((p) => p.id === 'demo_vendor_user_2')!;
    const admin = DEMO_PRINCIPALS.find((p) => p.id === 'demo_admin_1')!;

    // Initially only demo_vendor_spice is VERIFIED_PILOT_PARTNER
    assert.deepEqual(
      listVendorsForPrincipal(client1).map((v) => v.id),
      ['demo_vendor_spice']
    );

    // Vendor cannot self-verify
    const selfVerify = updateVendorVerificationByAdmin(
      'demo_vendor_coastal',
      vendor2,
      'VERIFIED_PILOT_PARTNER',
      'Self-approved'
    );
    assert.equal(selfVerify.ok, false);
    assert.equal(selfVerify.statusHttp, 403);

    // Admin cannot verify without an evidence note
    const emptyNote = updateVendorVerificationByAdmin(
      'demo_vendor_coastal',
      admin,
      'VERIFIED_PILOT_PARTNER',
      '   '
    );
    assert.equal(emptyNote.ok, false);
    assert.equal(emptyNote.statusHttp, 422);

    // Admin verifies with evidence note -> now visible to clients
    const adminVerify = updateVendorVerificationByAdmin(
      'demo_vendor_coastal',
      admin,
      'VERIFIED_PILOT_PARTNER',
      'Verified synthetic kitchen audit & FSSAI placeholder.'
    );
    assert.equal(adminVerify.ok, true);
    assert.equal(listVendorsForPrincipal(client1).length, 2);
  });
});

/**
 * demo_client_1 already has a seeded booking that declares Peanuts & Tree Nuts, so any request that
 * omits them correctly raises PREVIOUSLY_DECLARED_ALLERGEN_OMITTED and must be acknowledged. These
 * helpers make that requirement explicit in each test instead of hiding it.
 */
const OMITTED_SEEDED_ALLERGENS_FLAG = 'PREVIOUSLY_DECLARED_ALLERGEN_OMITTED:Peanuts|Tree Nuts';

describe('client booking creation (server-enforced authorization & safety)', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  const client1 = () => DEMO_PRINCIPALS.find((p) => p.id === 'demo_client_1')!;
  const client2 = () => DEMO_PRINCIPALS.find((p) => p.id === 'demo_client_2')!;

  function requestInput(overrides: Partial<Parameters<typeof createClientBookingRequest>[1]> = {}) {
    return {
      clientId: client1().id,
      vendorId: 'demo_vendor_spice',
      eventDateIso: new Date(Date.now() + 14 * 24 * 3600 * 1000).toISOString(),
      guestCount: 60,
      venueSummary: 'Hall C, Synthetic Community Club',
      menuSelections: [{ menuItemId: 'item_avial_stew', customizations: [] }],
      hasAllergies: false,
      allergens: [],
      dietaryPreferences: [],
      freeTextNotes: '',
      acceptedTermsVersion: BOOKING_TERMS_VERSION,
      requestKey: 'req-test-aaaaaaaa',
      safetyAcknowledgement: { acknowledgedFlagIds: [OMITTED_SEEDED_ALLERGENS_FLAG] },
      ...overrides
    };
  }

  it('denies creation for every non-client role with HTTP 403', () => {
    for (const principal of DEMO_PRINCIPALS.filter((p) => p.role !== 'client')) {
      const res = createClientBookingRequest(principal, requestInput({ clientId: principal.id }));
      assert.equal(res.ok, false, `role ${principal.role} must be denied`);
      assert.equal(res.statusHttp, 403);
    }
    // Identity spoofing by a real client is also denied.
    const spoof = createClientBookingRequest(client2(), requestInput({ clientId: client1().id }));
    assert.equal(spoof.statusHttp, 403);
  });

  it('creates the booking, scopes it to the requesting client only, and hides it from others', () => {
    const res = createClientBookingRequest(client1(), requestInput());
    assert.equal(res.ok, true);
    assert.equal(res.statusHttp, 201);
    const bookingId = res.booking!.id;

    const ownIds = listScopedBookingsForPrincipal(client1()).map((b) => b.id);
    assert.ok(ownIds.includes(bookingId));

    const otherClientIds = listScopedBookingsForPrincipal(client2()).map((b) => b.id);
    assert.equal(otherClientIds.includes(bookingId), false);

    // The vendor sees the request but never the exact client venue.
    const vendorOwnerView = listScopedBookingsForPrincipal(
      DEMO_PRINCIPALS.find((p) => p.id === 'demo_vendor_user_1')!
    ).find((b) => b.id === bookingId);
    assert.ok(vendorOwnerView);
    assert.match(vendorOwnerView.venueSummary, /exact client venue hidden from vendor/i);

    // Field crew is not assigned yet, so no field role can read it.
    assert.equal(
      listScopedBookingsForPrincipal(
        DEMO_PRINCIPALS.find((p) => p.id === 'demo_fw_1')!
      ).some((b) => b.id === bookingId),
      false
    );
    // Cross-tenant vendor mutation is rejected before any state change.
    const mutation = executeBookingCommand(bookingId, DEMO_PRINCIPALS.find((p) => p.id === 'demo_vendor_user_2')!, {
      command: 'acknowledge_vendor_allergy'
    });
    assert.equal(mutation.statusHttp, 403);
  });

  it('never trusts a client-supplied price and rejects unverified vendors', () => {
    const res = createClientBookingRequest(client1(), requestInput());
    assert.equal(res.booking!.quoteView.menuSubtotalPaise, 34000 * 60);
    assert.equal(res.booking!.quoteView.internalVendorNetPayoutPaise, undefined);

    const unverified = createClientBookingRequest(
      client1(),
      requestInput({ vendorId: 'demo_vendor_coastal', requestKey: 'req-test-bbbbbbbb' })
    );
    assert.equal(unverified.ok, false);
    assert.equal(unverified.statusHttp, 422);
  });

  it('is idempotent for a retried request key and does not duplicate the booking', () => {
    const first = createClientBookingRequest(client1(), requestInput({ requestKey: 'retry-key-0001' }));
    const replay = createClientBookingRequest(client1(), requestInput({ requestKey: 'retry-key-0001' }));
    assert.equal(first.ok, true);
    assert.equal(replay.ok, true);
    assert.equal(replay.created, false);
    assert.equal(replay.booking!.id, first.booking!.id);
    const matches = listScopedBookingsForPrincipal(client1()).filter((b) => b.id === first.booking!.id);
    assert.equal(matches.length, 1);
  });

  it('throttles repeated submissions from one client with HTTP 429', () => {
    let response;
    for (let i = 0; i < SANDBOX_MAX_SUBMISSIONS_PER_10_MINUTES; i += 1) {
      // demo_client_2 declares Shellfish & Peanuts on the seeded booking.
      response = createClientBookingRequest(
        client2(),
        requestInput({
          clientId: client2().id,
          requestKey: `throttle-key-${String(i).padStart(4, '0')}`,
          safetyAcknowledgement: {
            acknowledgedFlagIds: ['PREVIOUSLY_DECLARED_ALLERGEN_OMITTED:Peanuts|Shellfish']
          }
        })
      );
      assert.equal(response.ok, true, `submission ${i} should succeed`);
    }
    const blocked = createClientBookingRequest(
      client2(),
      requestInput({
        clientId: client2().id,
        requestKey: 'throttle-key-overflow-0001',
        safetyAcknowledgement: {
          acknowledgedFlagIds: ['PREVIOUSLY_DECLARED_ALLERGEN_OMITTED:Peanuts|Shellfish']
        }
      })
    );
    assert.equal(blocked.ok, false);
    assert.equal(blocked.statusHttp, 429);
    // A different client is unaffected by another client's throttle.
    const otherClient = createClientBookingRequest(client1(), requestInput({ requestKey: 'other-client-key-0001' }));
    assert.equal(otherClient.ok, true);
  });

  it('requires acknowledgement of allergy/dish conflicts before persisting anything', () => {
    const allergicInput = requestInput({
      hasAllergies: true,
      allergens: ['Tree Nuts'],
      menuSelections: [{ menuItemId: 'item_elaneer_payasam', customizations: [] }],
      requestKey: 'acquire-key-0001',
      // Peanuts is declared on the earlier booking but not on this one; acknowledge the change.
      safetyAcknowledgement: {
        acknowledgedFlagIds: [
          'PREVIOUSLY_DECLARED_ALLERGEN_OMITTED:Peanuts',
          'SELECTED_DISH_DECLARES_CLIENT_ALLERGEN:item_elaneer_payasam'
        ]
      }
    });
    const before = listScopedBookingsForPrincipal(client1()).length;
    const blocked = createClientBookingRequest(client1(), {
      ...allergicInput,
      safetyAcknowledgement: {
        acknowledgedFlagIds: ['PREVIOUSLY_DECLARED_ALLERGEN_OMITTED:Peanuts']
      }
    });
    assert.equal(blocked.ok, false);
    assert.equal(blocked.statusHttp, 422);
    assert.ok(blocked.fieldErrors?.['safetyAcknowledgement']);
    assert.equal(listScopedBookingsForPrincipal(client1()).length, before, 'no booking may be created on rejection');

    const acknowledged = createClientBookingRequest(client1(), allergicInput);
    assert.equal(acknowledged.ok, true);
    assert.equal(acknowledged.booking!.safetyBrief.hasAllergies, true);
    assert.deepEqual(acknowledged.booking!.safetyBrief.allergens, ['Tree Nuts']);
  });

  it('previews the same safety flags the server will enforce, without creating a booking', () => {
    const before = listScopedBookingsForPrincipal(client1()).length;
    const preview = previewBookingSafety(
      {
      vendorId: 'demo_vendor_spice',
      menuSelections: [{ menuItemId: 'item_elaneer_payasam' }],
      hasAllergies: true,
      allergens: ['tree nuts'],
        dietaryPreferences: [],
        freeTextNotes: ''
      },
      client1().id
    );
    assert.ok(preview);
    assert.equal(preview!.requiresAcknowledgement, true);
    assert.ok(preview!.acknowledgementFlagIds.length > 0, 'a dish/allergen conflict must be flagged');
    assert.equal(listScopedBookingsForPrincipal(client1()).length, before);

    // The preview also surfaces a previously declared allergy that this draft omits.
    const priorAllergyPreview = previewBookingSafety(
      {
        vendorId: 'demo_vendor_spice',
        menuSelections: [{ menuItemId: 'item_avial_stew' }],
        hasAllergies: false,
        allergens: [],
        dietaryPreferences: [],
        freeTextNotes: ''
      },
      client1().id
    );
    assert.deepEqual(priorAllergyPreview!.acknowledgementFlagIds, [
      OMITTED_SEEDED_ALLERGENS_FLAG
    ]);
    // ...but a fresh client with no history is not burdened with it.
    const freshPreview = previewBookingSafety(
      {
        vendorId: 'demo_vendor_spice',
        menuSelections: [{ menuItemId: 'item_avial_stew' }],
        hasAllergies: false,
        allergens: [],
        dietaryPreferences: [],
        freeTextNotes: ''
      },
      'brand_new_client'
    );
    assert.deepEqual(freshPreview!.acknowledgementFlagIds, []);

    // Non-clients never reach the preview route (checked in the route), and unknown vendors 404.
    assert.equal(
      previewBookingSafety({
        vendorId: 'does_not_exist',
        menuSelections: [],
        hasAllergies: false,
        allergens: [],
        dietaryPreferences: [],
        freeTextNotes: ''
      }),
      null
    );
  });
});
