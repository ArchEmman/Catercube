import { afterEach, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BOOKING_TERMS_VERSION, DEMO_PRINCIPALS } from '@catercube/core';
import { describeAuthBoundary, sandboxAuthRefusalReason } from './auth-strategy.ts';
import { createSignedSessionToken, verifySignedSessionToken } from './session.ts';
import {
  clearedSessionCookieOptions,
  SESSION_MAX_AGE_SECONDS,
  sessionCookieOptions
} from './session-cookie.ts';
import {
  createClientBookingRequest,
  executeBookingCommand,
  listEscalationsForPrincipal,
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


describe('vendor response escalation queue (admin-only aggregation)', () => {
  beforeEach(() => {
    resetSandboxState();
  });

  const admin = () => DEMO_PRINCIPALS.find((p) => p.id === 'demo_admin_1')!;
  const client1 = () => DEMO_PRINCIPALS.find((p) => p.id === 'demo_client_1')!;
  const vendor1 = () => DEMO_PRINCIPALS.find((p) => p.id === 'demo_vendor_user_1')!;
  const fieldWorker = () => DEMO_PRINCIPALS.find((p) => p.id === 'demo_fw_1')!;
  const supervisor = () => DEMO_PRINCIPALS.find((p) => p.id === 'demo_sup_1')!;

  function createRequestingBooking(key: string): string {
    const res = createClientBookingRequest(client1(), {
      clientId: client1().id,
      vendorId: 'demo_vendor_spice',
      eventDateIso: new Date(Date.now() + 20 * 24 * 3600 * 1000).toISOString(),
      guestCount: 40,
      venueSummary: 'Hall D, Synthetic Convention Centre',
      menuSelections: [{ menuItemId: 'item_dal_makhani', customizations: [] }],
      hasAllergies: false,
      allergens: [],
      dietaryPreferences: [],
      freeTextNotes: '',
      acceptedTermsVersion: BOOKING_TERMS_VERSION,
      requestKey: key,
      safetyAcknowledgement: {
        acknowledgedFlagIds: ['PREVIOUSLY_DECLARED_ALLERGEN_OMITTED:Peanuts|Tree Nuts']
      }
    });
    assert.equal(res.ok, true, res.error);
    return res.booking!.id;
  }

  it('denies every non-admin role with 403 — the queue spans caterers and clients', () => {
    for (const principal of [client1(), vendor1(), fieldWorker(), supervisor()]) {
      const res = listEscalationsForPrincipal(principal);
      assert.equal(res.ok, false, `role ${principal.role} must not read the escalation queue`);
      if (!res.ok) {
        assert.equal(res.statusHttp, 403);
        assert.match(res.error, /^Denied:/);
      }
    }
  });

  it('admits admin and returns an array, never throwing on fixture data', () => {
    const res = listEscalationsForPrincipal(admin());
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.ok(Array.isArray(res.escalations));
      // Seeded fixtures are dated 2026-12-04; at any later "now" they are long decided or requested.
      for (const escalation of res.escalations) {
        assert.notEqual(escalation.slaState, 'NOT_APPLICABLE');
        assert.ok(escalation.bookingId.length > 0);
        assert.ok(escalation.nextAction.length > 0);
      }
    }
  });

  it('surfaces a fresh request as an escalation once its window has passed, and stops once accepted', () => {
    const bookingId = createRequestingBooking('escalation-key-0001');
    const farFuture = new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString();

    const overdue = listEscalationsForPrincipal(admin(), farFuture);
    assert.equal(overdue.ok, true);
    if (!overdue.ok) return;
    const found = overdue.escalations.find((e) => e.bookingId === bookingId);
    assert.ok(found, 'an unanswered request must appear in the queue once overdue');
    assert.equal(found!.slaState, 'BREACHED');

    // The vendor acknowledges and accepts -> the response clock stops.
    const ack = executeBookingCommand(bookingId, vendor1(), {
      command: 'acknowledge_vendor_allergy',
      note: 'Reviewed allergy brief.'
    });
    assert.equal(ack.ok, true, ack.error);
    const accept = executeBookingCommand(bookingId, vendor1(), {
      command: 'transition_status',
      toStatus: 'VENDOR_ACCEPTED'
    });
    assert.equal(accept.ok, true, accept.error);

    const after = listEscalationsForPrincipal(admin(), farFuture);
    assert.equal(after.ok, true);
    if (!after.ok) return;
    assert.equal(
      after.escalations.some((e) => e.bookingId === bookingId),
      false,
      'a decided booking must leave the escalation queue'
    );
  });

  it('records requestedAt on the booking so the clock is auditable from the client view', () => {
    const bookingId = createRequestingBooking('escalation-key-0002');
    const view = listScopedBookingsForPrincipal(client1()).find((b) => b.id === bookingId);
    assert.ok(view);
    assert.ok(view!.requestedAt, 'requestedAt must be persisted at creation');
    assert.ok(view!.vendorResponseSla, 'the SLA must be projected with the booking');
    assert.ok(
      ['ON_TRACK', 'DUE_SOON', 'OVERDUE', 'BREACHED'].includes(view!.vendorResponseSla!.state),
      'a freshly created request must have a computable state'
    );
  });
});


describe('D-012 authentication boundary (sandbox auth must fail closed in production)', () => {
  it('allows sandbox auth for local dev and Vercel previews', () => {
    assert.equal(sandboxAuthRefusalReason({ NODE_ENV: 'development' }), null);
    assert.equal(sandboxAuthRefusalReason({ NODE_ENV: 'production', VERCEL_ENV: 'preview' }), null);
    assert.equal(
      sandboxAuthRefusalReason({ NODE_ENV: 'production', CATERCUBE_ALLOW_SANDBOX_AUTH: 'true' }),
      null
    );
  });

  it('refuses sandbox auth on a production-looking deployment', () => {
    const reason = sandboxAuthRefusalReason({ NODE_ENV: 'production' });
    assert.ok(reason);
    assert.match(reason!, /production deployment/i);
    assert.match(reason!, /D-012/);

    // Vercel production is explicitly refused, not treated as a preview.
    assert.ok(
      sandboxAuthRefusalReason({ NODE_ENV: 'production', VERCEL_ENV: 'production' })
    );
  });

  it('never reports production authentication as ready', () => {
    for (const env of [
      { NODE_ENV: 'production' },
      { NODE_ENV: 'production', VERCEL_ENV: 'preview' },
      { NODE_ENV: 'development' }
    ]) {
      const boundary = describeAuthBoundary(env);
      assert.equal(
        boundary.productionAuthReady,
        false,
        'a documented plan is not evidence that production auth exists'
      );
      assert.match(boundary.blocker, /D-012/);
      // The native bearer strategy must stay disabled until it is real.
      const native = boundary.strategies.find((s) => s.surface === 'native_app');
      assert.ok(native);
      assert.equal(native!.enabled, false);
      assert.equal(native!.status, 'target_not_implemented');
    }
  });

  it('marks the web cookie strategy as the only enabled mechanism, and only as sandbox', () => {
    const boundary = describeAuthBoundary({ NODE_ENV: 'development' });
    const enabled = boundary.strategies.filter((s) => s.enabled);
    assert.deepEqual(
      enabled.map((s) => s.strategy),
      ['web_http_only_cookie']
    );
    for (const strategy of enabled) {
      assert.equal(strategy.status, 'sandbox_only');
    }
  });
});


describe('D-012 closure criteria (a plan is not evidence)', () => {
  it('keeps production auth marked not-ready and exposes why', () => {
    // D-012 stays OPEN until the provider is implemented, sandbox auth is removed for production, and
    // the owner confirms. This test exists so a future session cannot quietly flip the flag because a
    // plan document exists.
    const boundary = describeAuthBoundary({ NODE_ENV: 'production', VERCEL_ENV: 'production' });
    assert.equal(boundary.productionAuthReady, false);
    assert.match(boundary.blocker, /D-012/);
    // The integration now exists behind configuration, but no real credential does. The blocker must
    // keep saying so — "built with mocks" is not "implemented".
    assert.match(boundary.blocker, /no real credential/i);
  });

  it('describes the native strategy as unimplemented, with no token endpoint advertised', () => {
    const native = describeAuthBoundary({ NODE_ENV: 'development' }).strategies.find(
      (s) => s.surface === 'native_app'
    );
    assert.ok(native);
    assert.equal(native!.enabled, false);
    assert.equal(native!.status, 'target_not_implemented');
    // If someone enables this without a real flow, the release gate should break here.
    assert.match(native!.description, /NOT live/i);
    // And the description must not overclaim: verification exists, the end-to-end flow does not.
    assert.match(native!.description, /needs the provider account/i);
  });

  it('never treats a preview deployment as proof that production auth works', () => {
    const preview = describeAuthBoundary({ NODE_ENV: 'production', VERCEL_ENV: 'preview' });
    // Sandbox sign-in is permitted on a preview...
    assert.equal(preview.sandboxAuthAllowed, true);
    // ...but that must never be read as production readiness.
    assert.equal(preview.productionAuthReady, false);
  });
});

describe('D-012 web session cookie policy (must not regress if a provider is adopted)', () => {
  /**
   * Regression guard for the specific risk found while validating Supabase Auth:
   * @supabase/ssr@0.12.7 defaults to { httpOnly: false, maxAge: 400 days }, which would be WORSE
   * than the cookie we ship today. If a future session lets library defaults win, this fails.
   */
  const httpsRequest = () =>
    new Request('https://console.example.test/api/v1/session', {
      method: 'POST',
      headers: { 'x-forwarded-proto': 'https' }
    });

  it('is always HttpOnly, SameSite=Lax and Secure over https', () => {
    const options = sessionCookieOptions(httpsRequest());
    assert.equal(options.httpOnly, true, 'a JS-readable cookie would expose the session to XSS');
    assert.equal(options.sameSite, 'lax');
    assert.equal(options.secure, true);
    assert.equal(options.path, '/');
  });

  it('never exceeds the 12-hour ceiling (a 400-day session must be impossible)', () => {
    const { maxAge } = sessionCookieOptions(httpsRequest());
    assert.ok(maxAge > 0, 'a session cookie must expire');
    assert.ok(
      maxAge <= 12 * 60 * 60,
      `maxAge ${maxAge}s is longer than the 12h ceiling; @supabase/ssr defaults to 400 days`
    );
    assert.ok(maxAge <= SESSION_MAX_AGE_SECONDS);
  });

  it('honours the request protocol for Secure, so local http still works', () => {
    const http = new Request('http://localhost:3000/api/v1/session', { method: 'POST' });
    assert.equal(sessionCookieOptions(http).secure, false);
    // but a forwarded https header always wins
    const forwarded = new Request('http://internal/api/v1/session', {
      method: 'POST',
      headers: { 'x-forwarded-proto': 'https' }
    });
    assert.equal(sessionCookieOptions(forwarded).secure, true);
  });

  it('clears the cookie immediately on sign-out, with the same protective flags', () => {
    const cleared = clearedSessionCookieOptions(httpsRequest());
    assert.equal(cleared.maxAge, 0);
    assert.equal(cleared.httpOnly, true);
    assert.equal(cleared.sameSite, 'lax');
    assert.equal(cleared.secure, true);
  });

  it('exposes no field that could carry a provider refresh token', () => {
    // The browser must never hold a long-lived provider credential. Allowlist the shape rather than
    // blocklisting names, so a new provider field cannot slip in unnoticed.
    const keys = Object.keys(sessionCookieOptions(httpsRequest())).sort();
    assert.deepEqual(keys, ['httpOnly', 'maxAge', 'path', 'sameSite', 'secure']);
  });
});

describe('session signing secret must fail closed when deployed (preview included)', () => {
  /**
   * Regression guard for a real vulnerability: the local fallback secret is committed to this
   * public repository. If a deployed environment (including a Vercel Preview) could fall back to
   * it, anyone able to read the source could forge an admin session cookie.
   */
  const original = { ...process.env };

  /** NODE_ENV is typed read-only on ProcessEnv; tests must still exercise each deployment mode. */
  function setEnv(key: string, value: string): void {
    (process.env as Record<string, string | undefined>)[key] = value;
  }

  afterEach(() => {
    process.env = { ...original };
  });

  it('throws when NODE_ENV=production and no secret is configured', () => {
    delete process.env.CATERCUBE_SESSION_SECRET;
    delete process.env.VERCEL_ENV;
    setEnv('NODE_ENV', 'production');
    assert.throws(() => createSignedSessionToken('demo_admin_1'), /CATERCUBE_SESSION_SECRET/);
  });

  it('throws on a Vercel preview when no secret is configured', () => {
    delete process.env.CATERCUBE_SESSION_SECRET;
    setEnv('NODE_ENV', 'production');
    process.env.VERCEL_ENV = 'preview';
    assert.throws(
      () => createSignedSessionToken('demo_admin_1'),
      /CATERCUBE_SESSION_SECRET/,
      'a preview must never sign sessions with the public fallback secret'
    );
  });

  it('throws on a Vercel production deployment when no secret is configured', () => {
    delete process.env.CATERCUBE_SESSION_SECRET;
    setEnv('NODE_ENV', 'production');
    process.env.VERCEL_ENV = 'production';
    assert.throws(() => createSignedSessionToken('demo_admin_1'), /CATERCUBE_SESSION_SECRET/);
  });

  it('rejects a configured secret shorter than 32 characters when deployed', () => {
    setEnv('NODE_ENV', 'production');
    process.env.VERCEL_ENV = 'preview';
    process.env.CATERCUBE_SESSION_SECRET = 'too-short';
    assert.throws(() => createSignedSessionToken('demo_admin_1'), /CATERCUBE_SESSION_SECRET/);
  });

  it('issues a session once a valid 32+ character secret is configured', () => {
    setEnv('NODE_ENV', 'production');
    process.env.VERCEL_ENV = 'preview';
    process.env.CATERCUBE_SESSION_SECRET = 'p'.repeat(40);
    const token = createSignedSessionToken('demo_admin_1');
    assert.ok(token.length > 0);
    const principal = verifySignedSessionToken(token);
    assert.equal(principal?.role, 'admin');
  });

  it('still allows the local development fallback when nothing is deployed', () => {
    delete process.env.CATERCUBE_SESSION_SECRET;
    delete process.env.VERCEL_ENV;
    setEnv('NODE_ENV', 'development');
    assert.ok(createSignedSessionToken('demo_admin_1').length > 0);
  });
});
