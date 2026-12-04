import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_PRINCIPALS } from '@catercube/core';
import { createSignedSessionToken, verifySignedSessionToken } from './session.ts';
import {
  executeBookingCommand,
  listScopedBookingsForPrincipal,
  listVendorsForPrincipal,
  resetSandboxState,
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
