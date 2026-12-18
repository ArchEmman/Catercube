import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOKING_TERMS_TEXT,
  BOOKING_TERMS_VERSION,
  canonicalizeAllergenLabel,
  createBookingRequest,
  evaluateDietarySafety,
  KNOWN_ALLERGEN_LABELS,
  normalizeAllergenInput,
  normalizeCustomReportedEntries,
  projectBookingForPrincipal,
  type BookingRecord,
  type BookingRequestInput,
  type QuoteConfig,
  type VendorCatalogRecord
} from './index.js';

const NOW = '2026-12-04T10:00:00.000Z';

const CONFIG: QuoteConfig = {
  logisticsBasePaise: 250000,
  perGuestServicePaise: 15000,
  equipmentRentalPaise: 300000,
  taxRateBps: 1800,
  depositRateBps: 2500,
  internalVendorCommissionBps: 1200
};

const VENDOR: VendorCatalogRecord = {
  id: 'vendor_a',
  displayName: 'Test Kitchen (Synthetic)',
  city: 'Pilot City',
  cuisines: ['Test'],
  pureVegOnly: true,
  minGuests: 20,
  maxGuests: 100,
  leadTimeHours: 48,
  verificationStatus: 'VERIFIED_PILOT_PARTNER',
  verificationEvidenceNote: 'Synthetic test evidence.',
  menuItems: [
    {
      id: 'item_safe',
      name: 'Steamed Rice & Dal',
      category: 'Main',
      dietaryType: 'veg',
      perGuestPaise: 20000,
      declaredAllergens: [],
      customizationOptions: ['Low spice']
    },
    {
      id: 'item_nut',
      name: 'Cashew Curry',
      category: 'Main',
      dietaryType: 'veg',
      perGuestPaise: 30000,
      declaredAllergens: ['Tree Nuts', 'Dairy'],
      customizationOptions: ['Nut-free batch']
    },
    {
      id: 'item_nonveg',
      name: 'Chicken Biryani',
      category: 'Main',
      dietaryType: 'non_veg',
      perGuestPaise: 40000,
      declaredAllergens: ['Dairy'],
      customizationOptions: []
    }
  ]
};

const CLIENT = { id: 'client_1', name: 'Test Client', role: 'client' as const };

function baseInput(overrides: Partial<BookingRequestInput> = {}): BookingRequestInput {
  return {
    clientId: CLIENT.id,
    vendorId: VENDOR.id,
    eventDateIso: '2027-01-15T13:00:00.000Z',
    guestCount: 40,
    venueSummary: 'Hall B, Community Club Courtyard',
    menuSelections: [{ menuItemId: 'item_safe' }],
    hasAllergies: false,
    allergens: [],
    dietaryPreferences: [],
    freeTextNotes: '',
    acceptedTermsVersion: BOOKING_TERMS_VERSION,
    requestKey: 'request-key-0001',
    ...overrides
  };
}

function create(
  overrides: Partial<BookingRequestInput> = {},
  contextOverrides: Partial<Parameters<typeof createBookingRequest>[1]> = {}
) {
  return createBookingRequest(baseInput(overrides), {
    principal: CLIENT,
    vendor: VENDOR,
    quoteConfig: CONFIG,
    nowIso: NOW,
    bookingId: 'BK-TEST-1',
    ...contextOverrides
  });
}

describe('allergen normalization', () => {
  it('canonicalizes known labels and aliases, and rejects unknown labels instead of trusting free text', () => {
    const result = normalizeAllergenInput(['peanuts', 'Cashew', 'Dairy', 'Unobtainium']);
    assert.deepEqual(result.accepted.sort(), ['Dairy', 'Peanuts', 'Tree Nuts'].sort());
    assert.deepEqual(result.rejected, ['Unobtainium']);
    assert.equal(canonicalizeAllergenLabel('groundnut'), 'Peanuts');
    assert.ok(KNOWN_ALLERGEN_LABELS.includes('Gluten'));
  });
});

describe('allergen label matching against catalog qualifiers', () => {
  it('matches a declared allergy against a qualified catalog label such as "Tree Nuts (optional garnish)"', () => {
    // Regression: catalog labels carry qualifiers; an exact-match-only comparison would let a
    // nut-containing dish pass a declared Tree Nuts allergy with no conflict flag.
    assert.equal(canonicalizeAllergenLabel('Tree Nuts (optional garnish)'), 'Tree Nuts');
    assert.equal(canonicalizeAllergenLabel('Dairy / may contain traces'), 'Dairy');

    const review = evaluateDietarySafety({
      vendorPureVegOnly: true,
      selectedMenuItems: [
        {
          id: 'item_garnish',
          name: 'Dessert with nut garnish',
          category: 'Dessert',
          dietaryType: 'veg',
          perGuestPaise: 10000,
          declaredAllergens: ['Tree Nuts (optional garnish)'],
          customizationOptions: []
        }
      ],
      hasAllergies: true,
      declaredAllergens: ['Tree Nuts'],
      dietaryPreferences: [],
      freeTextNotes: ''
    });
    assert.ok(
      review.flags.some(
        (f) => f.code === 'SELECTED_DISH_DECLARES_CLIENT_ALLERGEN' && f.id.endsWith('item_garnish')
      ),
      'the nut dish must raise a conflict requiring acknowledgement'
    );
  });
});

describe('booking terms integrity', () => {
  it('never lets the accepted terms claim more confirmation than the product actually gives', () => {
    // The terms text is audit evidence of what a client agreed to. It must state that a request is not
    // a confirmed booking AND that submitting does not reserve capacity (D-020 E). If the wording
    // changes, BOOKING_TERMS_VERSION must be bumped so old acceptances are not silently re-labelled.
    assert.match(BOOKING_TERMS_TEXT, /not a confirmed booking/i);
    assert.match(BOOKING_TERMS_TEXT, /does not reserve capacity/i);
    assert.match(BOOKING_TERMS_TEXT, /field-team capacity/i);
    assert.match(BOOKING_TERMS_TEXT, /not yet approved/i);
    // D-021: payment may be taken BEFORE capacity is checked, and paying must not read as confirmation.
    assert.match(BOOKING_TERMS_TEXT, /before capacity is checked/i);
    assert.match(BOOKING_TERMS_TEXT, /paying does not confirm/i);
    assert.match(BOOKING_TERMS_TEXT, /refunded/i);
    for (const stale of ['pilot-2026-12-draft', 'pilot-2026-12-draft-2']) {
      assert.notEqual(BOOKING_TERMS_VERSION, stale, 'text changed ⇒ version must change');
    }
  });
});

describe('client booking request creation', () => {
  it('creates a REQUESTED booking with a server-computed quote, audit trail and terms record', () => {
    const res = create();
    assert.equal(res.ok, true);
    assert.equal(res.created, true);
    const booking = res.booking!;
    assert.equal(booking.status, 'REQUESTED');
    assert.equal(booking.clientId, CLIENT.id);
    assert.equal(booking.paymentStatus, 'QUOTE_ONLY_SANDBOX');
    // 40 guests * ₹200.00 = ₹8,000 menu subtotal -> 800000 paise
    assert.equal(booking.quoteSnapshot.menuSubtotalPaise, 800000);
    assert.equal(booking.quoteSnapshot.servingTeamPaise, 15000 * 40);
    assert.equal(booking.termsAcceptance?.version, BOOKING_TERMS_VERSION);
    assert.equal(booking.termsAcceptance?.acceptedBy, CLIENT.id);
    assert.equal(booking.auditLog.length, 1);
    assert.equal(booking.auditLog[0]?.action, 'booking:requested');
    // Equipment is planned by operations later, not fabricated at request time.
    assert.equal(booking.equipment.platesSent, 0);
  });

  it('ignores any client-supplied price and recomputes from the catalog', () => {
    const res = create({
      // @ts-expect-error deliberately injecting an unmodeled price field
      menuSubtotalPaise: 1,
      guestCount: 50
    });
    assert.equal(res.ok, true);
    assert.equal(res.booking!.quoteSnapshot.menuSubtotalPaise, 20000 * 50);
  });

  it('denies non-client roles and clientId spoofing with an authorization error', () => {
    const vendorAttempt = create({}, { principal: { id: 'v1', name: 'V', role: 'vendor', vendorId: 'vendor_a' } });
    assert.equal(vendorAttempt.ok, false);
    assert.match(vendorAttempt.error ?? '', /^Denied:/);

    const adminAttempt = create({}, { principal: { id: 'a1', name: 'A', role: 'admin' } });
    assert.equal(adminAttempt.ok, false);
    assert.match(adminAttempt.error ?? '', /^Denied:/);

    const spoof = create({ clientId: 'client_2' });
    assert.equal(spoof.ok, false);
    assert.match(spoof.error ?? '', /clientId does not match/);
  });

  it('rejects unverified vendors, foreign menu items and unsupported customizations', () => {
    const unverified = create(
      {},
      { vendor: { ...VENDOR, verificationStatus: 'DOCUMENTS_UNDER_REVIEW' } }
    );
    assert.equal(unverified.ok, false);
    assert.match(unverified.error ?? '', /not a verified pilot partner/i);

    const foreignItem = create({
      menuSelections: [{ menuItemId: 'item_from_another_vendor' }]
    });
    assert.equal(foreignItem.ok, false);
    assert.ok(foreignItem.fieldErrors?.['menuSelections.item_from_another_vendor']);

    const badCustomization = create({
      menuSelections: [{ menuItemId: 'item_safe', customizations: ['Free gold leaf'] }]
    });
    assert.equal(badCustomization.ok, false);
    assert.match(JSON.stringify(badCustomization.fieldErrors), /Unsupported customization/);
  });

  it('enforces vendor capacity, lead time, future date and required terms', () => {
    for (const guests of [10, 500]) {
      const res = create({ guestCount: guests });
      assert.equal(res.ok, false, `guest count ${guests} should be rejected`);
      assert.ok(res.fieldErrors?.['guestCount']);
    }

    const tooSoon = create({ eventDateIso: '2026-12-05T10:00:00.000Z' });
    assert.equal(tooSoon.ok, false);
    assert.match(tooSoon.fieldErrors?.['eventDateIso'] ?? '', /at least 48 hours notice/);

    const past = create({ eventDateIso: '2020-01-01T10:00:00.000Z' });
    assert.equal(past.ok, false);
    assert.ok(past.fieldErrors?.['eventDateIso']);

    const staleTerms = create({ acceptedTermsVersion: 'pilot-2020-old' });
    assert.equal(staleTerms.ok, false);
    assert.ok(staleTerms.fieldErrors?.['acceptedTermsVersion']);
  });

  it('enforces the platform-wide 48-hour floor even when a caterer is configured for less', () => {
    // Owner-confirmed product direction (D-020): at least 48 hours' advance booking. A caterer record
    // must never be able to undercut that published minimum.
    const shortNoticeVendor = { ...VENDOR, leadTimeHours: 6 };

    // 12 hours out: passes this caterer's own 6-hour rule, must still be refused by the platform floor.
    const twelveHoursOut = create(
      { eventDateIso: '2026-12-05T10:00:00.000Z' },
      { vendor: shortNoticeVendor }
    );
    assert.equal(twelveHoursOut.ok, false);
    assert.match(
      twelveHoursOut.fieldErrors?.['eventDateIso'] ?? '',
      /at least 48 hours/i,
      'a short-lead-time caterer must not bypass the platform floor'
    );

    // 49 hours out: outside the floor, so the request is accepted.
    const justOutside = create(
      { eventDateIso: '2026-12-06T23:00:00.000Z' },
      { vendor: shortNoticeVendor }
    );
    assert.equal(justOutside.ok, true, JSON.stringify(justOutside.fieldErrors));

    // A stricter caterer still wins: 72 hours required means 49 hours is refused.
    const stricterVendor = { ...VENDOR, leadTimeHours: 72 };
    const stricter = create(
      { eventDateIso: '2026-12-06T23:00:00.000Z' },
      { vendor: stricterVendor }
    );
    assert.equal(stricter.ok, false);
    assert.match(stricter.fieldErrors?.['eventDateIso'] ?? '', /at least 72 hours/i);
  });

  it('requires structured allergens when an allergy is reported, and rejects contradictions', () => {
    const noAllergen = create({ hasAllergies: true, allergens: [], freeTextNotes: 'severe nut allergy' });
    assert.equal(noAllergen.ok, false);
    assert.match(noAllergen.fieldErrors?.['allergens'] ?? '', /at least one allergen/i);

    const unknownLabel = create({ hasAllergies: true, allergens: ['Kryptonite'] });
    assert.equal(unknownLabel.ok, false);
    assert.match(unknownLabel.fieldErrors?.['allergens'] ?? '', /Unknown allergen/i);

    // Allergens declared but "has allergies" is off -> contradiction, no silent acceptance.
    const contradiction = create({ hasAllergies: false, allergens: ['Peanuts'] });
    assert.equal(contradiction.ok, false);
    assert.ok(contradiction.fieldErrors?.['hasAllergies']);
  });

  it('requires explicit acknowledgement when a selected dish declares the client allergen', () => {
    const withoutAck = create({
      hasAllergies: true,
      allergens: ['Tree Nuts'],
      menuSelections: [{ menuItemId: 'item_safe' }, { menuItemId: 'item_nut' }]
    });
    assert.equal(withoutAck.ok, false);
    assert.match(withoutAck.error ?? '', /acknowledge the dietary safety conflicts/i);
    assert.ok(withoutAck.fieldErrors?.['safetyAcknowledgement']);

    const withAck = create({
      hasAllergies: true,
      allergens: ['Tree Nuts'],
      menuSelections: [{ menuItemId: 'item_safe' }, { menuItemId: 'item_nut' }],
      safetyAcknowledgement: {
        acknowledgedFlagIds: ['SELECTED_DISH_DECLARES_CLIENT_ALLERGEN:item_nut']
      }
    });
    assert.equal(withAck.ok, true);
    assert.equal(withAck.booking!.safetyBrief.isAmbiguousOrConflictFlagged, true);
    assert.equal(withAck.booking!.safetyConflictAcknowledgement?.acknowledgedBy, CLIENT.id);
    assert.equal(withAck.booking!.auditLog.length, 2);
    assert.equal(withAck.booking!.auditLog[1]?.action, 'safety:client_acknowledged_conflicts');
  });

  it('flags a Jain/veg request that selects a non-vegetarian dish', () => {
    const res = create({
      dietaryPreferences: ['Jain'],
      menuSelections: [{ menuItemId: 'item_safe' }, { menuItemId: 'item_nonveg' }]
    });
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /acknowledge the dietary safety conflicts/i);
  });

  it('will not let a client silently drop a previously declared allergen', () => {
    const res = create({}, { previousDeclaredAllergens: ['Peanuts'] });
    assert.equal(res.ok, false);
    assert.match(res.error ?? '', /acknowledge the dietary safety conflicts/i);
    assert.ok(
      res.fieldErrors?.['safetyAcknowledgement'],
      'client must be able to review and acknowledge the omission rather than hitting a dead end'
    );

    const acknowledged = create(
      {
        safetyAcknowledgement: {
          acknowledgedFlagIds: ['PREVIOUSLY_DECLARED_ALLERGEN_OMITTED:Peanuts']
        }
      },
      { previousDeclaredAllergens: ['Peanuts'] }
    );
    assert.equal(acknowledged.ok, true);
  });

  it('does not raise the omission flag when the allergy is still declared', () => {
    const res = create(
      {
        hasAllergies: true,
        allergens: ['Peanuts'],
        safetyAcknowledgement: {
          acknowledgedFlagIds: ['NO_ALLERGEN_SAFETY_GUARANTEE']
        }
      },
      { previousDeclaredAllergens: ['Peanuts'] }
    );
    assert.equal(res.ok, true);
    assert.equal(res.booking!.safetyBrief.hasAllergies, true);
  });

  it('is idempotent: a replayed request key returns the original booking without duplicating', () => {
    const first = create();
    assert.equal(first.ok, true);
    const replay = create(
      {},
      {
        findExistingByRequestKey: (clientId, key) =>
          clientId === CLIENT.id && key === 'request-key-0001' ? first.booking : undefined
      }
    );
    assert.equal(replay.ok, true);
    assert.equal(replay.created, false);
    assert.equal(replay.booking!.id, first.booking!.id);

    // Keys are scoped per client.
    const otherClientReplay = create(
      {},
      {
        findExistingByRequestKey: (clientId) =>
          clientId === 'someone_else' ? first.booking : undefined
      }
    );
    assert.equal(otherClientReplay.created, true);
  });

  it('rejects malformed request keys', () => {
    const res = create({ requestKey: 'short' });
    assert.equal(res.ok, false);
    assert.ok(res.fieldErrors?.['requestKey']);
  });
});

describe('deterministic dietary safety engine', () => {
  const items = VENDOR.menuItems.filter((i) => i.id === 'item_safe');

  it('flags a free-text allergy denial that contradicts the declared allergy', () => {
    const review = evaluateDietarySafety({
      vendorPureVegOnly: true,
      selectedMenuItems: items,
      hasAllergies: true,
      declaredAllergens: ['Peanuts'],
      dietaryPreferences: [],
      freeTextNotes: 'No peanuts for this guest, only a mild dislike.'
    });
    const codes = review.flags.map((f) => f.code);
    assert.ok(codes.includes('ALLERGY_DENIED_IN_NOTES'));
    assert.equal(review.requiresClientAcknowledgement, true);
    assert.notEqual(review.flags.find((f) => f.code === 'ALLERGY_DENIED_IN_NOTES')?.severity, 'info');
  });

  it('flags notes that mention an allergen the client never declared', () => {
    const review = evaluateDietarySafety({
      vendorPureVegOnly: true,
      selectedMenuItems: items,
      hasAllergies: false,
      declaredAllergens: [],
      dietaryPreferences: [],
      freeTextNotes: 'One guest has a dairy allergy, please advise.'
    });
    const codes = review.flags.map((f) => f.code);
    assert.ok(codes.includes('ALLERGENS_MENTIONED_WITH_NO_ALLERGY_DECLARED'));
    assert.equal(review.requiresClientAcknowledgement, true);
  });

  it('never claims allergen-free safety and always emits the standing notice for allergy bookings', () => {
    const review = evaluateDietarySafety({
      vendorPureVegOnly: true,
      selectedMenuItems: items,
      hasAllergies: true,
      declaredAllergens: ['Dairy'],
      dietaryPreferences: [],
      freeTextNotes: ''
    });
    const notice = review.flags.find((f) => f.code === 'NO_ALLERGEN_SAFETY_GUARANTEE');
    assert.ok(notice);
    assert.equal(notice?.requiresClientAcknowledgement, false);
    assert.match(notice?.message ?? '', /not certified allergen-free/);
    // No flag message may assert that food is safe.
    for (const flag of review.flags) {
      assert.doesNotMatch(flag.message, /\bis (safe|allergen[- ]free|guaranteed)\b/i);
    }
  });

  it('is deterministic and order-independent for the same input', () => {
    const input = {
      vendorPureVegOnly: false as const,
      selectedMenuItems: VENDOR.menuItems,
      hasAllergies: true,
      declaredAllergens: ['Tree Nuts', 'Dairy'] as const,
      dietaryPreferences: ['Vegan'],
      freeTextNotes: 'no cashews, no cream'
    };
    const a = evaluateDietarySafety({ ...input, selectedMenuItems: [...VENDOR.menuItems] });
    const b = evaluateDietarySafety({
      ...input,
      selectedMenuItems: [...VENDOR.menuItems].reverse()
    });
    const idsA = a.flags.map((f) => f.id).sort();
    const idsB = b.flags.map((f) => f.id).sort();
    assert.deepEqual(idsA, idsB);
  });
});

describe('per-dish special requests and user-reported entries (V1 findings round 2)', () => {
  it('carries a trimmed per-dish special request on its own field, apart from customizations', () => {
    const res = create({
      menuSelections: [{ menuItemId: 'item_safe', customizations: ['Low spice'], specialRequest: '  no garnish  ' }]
    });
    assert.equal(res.ok, true);
    const booking = res.booking!;
    assert.deepEqual(booking.selectedSpecialRequests, { item_safe: 'no garnish' });
    assert.deepEqual(booking.selectedCustomizations, { item_safe: ['Low spice'] });
    // The request is recorded as awaiting confirmation in the audit trail.
    assert.match(booking.auditLog[0]?.note ?? '', /special request\(s\) await caterer confirmation/);
  });

  it('accepts a request the caterer never listed while still rejecting off-list customizations', () => {
    // "no garnish" is NOT on item_safe's declared options — as a request it must pass…
    const requestOk = create({
      menuSelections: [{ menuItemId: 'item_safe', specialRequest: 'no garnish' }]
    });
    assert.equal(requestOk.ok, true);
    // …while the SAME words as a claimed customization still hit the declared-options rule.
    const customizationRejected = create({
      menuSelections: [{ menuItemId: 'item_safe', customizations: ['no garnish'] }]
    });
    assert.equal(customizationRejected.ok, false);
    assert.match(customizationRejected.fieldErrors?.['customizations.item_safe'] ?? '', /Unsupported customization/);
  });

  it('drops blank requests and rejects over-length ones with a field error', () => {
    const blank = create({
      menuSelections: [{ menuItemId: 'item_safe', specialRequest: '   ' }]
    });
    assert.equal(blank.ok, true);
    assert.equal(blank.booking!.selectedSpecialRequests, undefined);

    const tooLong = create({
      menuSelections: [{ menuItemId: 'item_safe', specialRequest: 'x'.repeat(201) }]
    });
    assert.equal(tooLong.ok, false);
    assert.match(tooLong.fieldErrors?.['specialRequests.item_safe'] ?? '', /under 200 characters/);
  });

  const UNVERIFIED_ACK = ['USER_REPORTED_ALLERGY_UNVERIFIED:client'];

  it('stores custom allergy entries as user text and never as recognized allergens', () => {
    const res = create({
      hasAllergies: true,
      allergens: ['Peanuts'],
      customReportedAllergies: ['  kiwi — guest-reported  '],
      safetyAcknowledgement: { acknowledgedFlagIds: UNVERIFIED_ACK }
    });
    assert.equal(res.ok, true);
    const brief = res.booking!.safetyBrief;
    assert.deepEqual(brief.customReportedAllergies, ['kiwi — guest-reported']);
    // The canonical channel is untouched by the custom channel.
    assert.deepEqual(brief.allergens, ['Peanuts']);
    assert.ok(!brief.allergens.includes('kiwi — guest-reported'));
  });

  it('still rejects unknown allergen labels in the canonical channel (regression)', () => {
    const res = create({ hasAllergies: true, allergens: ['Kiwi'] });
    assert.equal(res.ok, false);
    assert.match(res.fieldErrors?.allergens ?? '', /Unknown allergen label/);
  });

  it('a custom-only allergy submits WITHOUT a known allergen, but only with the required acknowledgement', () => {
    // Without the unverified-report acknowledgement the submission must fail visibly…
    const noAck = create({ hasAllergies: true, allergens: [], customReportedAllergies: ['kiwi'] });
    assert.equal(noAck.ok, false);
    assert.ok(
      noAck.fieldErrors?.safetyAcknowledgement,
      'the unverified-report acknowledgement must be required'
    );
    // …with it, a guest who has NO known-list allergen is never forced to pick one.
    const withAck = create({
      hasAllergies: true,
      allergens: [],
      customReportedAllergies: ['kiwi'],
      safetyAcknowledgement: { acknowledgedFlagIds: UNVERIFIED_ACK }
    });
    assert.equal(withAck.ok, true);
    const booking = withAck.booking!;
    assert.deepEqual(booking.safetyBrief.allergens, [], 'no canonical allergen invented');
    assert.deepEqual(booking.safetyBrief.customReportedAllergies, ['kiwi']);
    assert.ok(
      booking.safetyConflictAcknowledgement?.acknowledgedFlagIds.includes(
        'USER_REPORTED_ALLERGY_UNVERIFIED:client'
      ),
      'the acknowledgement is recorded on the booking'
    );
    // Free-text notes ALONE still do not satisfy the allergy gate (unchanged rule).
    const notesOnly = create({
      hasAllergies: true,
      allergens: [],
      freeTextNotes: 'guest reacts to kiwi'
    });
    assert.equal(notesOnly.ok, false);
    assert.match(notesOnly.fieldErrors?.allergens ?? '', /user-reported allergy entry/);
  });

  it('known plus custom allergies combine: both channels kept, unverified-report ack still required', () => {
    const res = create({
      hasAllergies: true,
      allergens: ['Peanuts'],
      customReportedAllergies: ['kiwi'],
      safetyAcknowledgement: { acknowledgedFlagIds: UNVERIFIED_ACK }
    });
    assert.equal(res.ok, true);
    const brief = res.booking!.safetyBrief;
    assert.deepEqual(brief.allergens, ['Peanuts']);
    assert.deepEqual(brief.customReportedAllergies, ['kiwi']);
    // Known + custom still cannot skip the acknowledgement.
    const noAck = create({
      hasAllergies: true,
      allergens: ['Peanuts'],
      customReportedAllergies: ['kiwi']
    });
    assert.equal(noAck.ok, false);
    assert.ok(noAck.fieldErrors?.safetyAcknowledgement);
  });

  it('rejects custom allergy entries while the allergy gate is off', () => {
    const res = create({ hasAllergies: false, customReportedAllergies: ['kiwi'] });
    assert.equal(res.ok, false);
    assert.match(res.fieldErrors?.customReportedAllergies ?? '', /has allergies" is off/);
  });

  it('accepts custom dietary text while still rejecting unknown fixed preferences', () => {
    const res = create({ customReportedDietary: ['  low-sodium  '] });
    assert.equal(res.ok, true);
    assert.deepEqual(res.booking!.safetyBrief.customReportedDietary, ['low-sodium']);

    const fixedListRejected = create({ dietaryPreferences: ['Low sodium'] });
    assert.equal(fixedListRejected.ok, false);
    assert.match(fixedListRejected.fieldErrors?.dietaryPreferences ?? '', /Unsupported dietary preference/);
  });

  it('trims, de-duplicates case-insensitively and enforces entry limits', () => {
    const { clean } = normalizeCustomReportedEntries(['  No chili ', 'no CHILI', '', '   ', 'low-sodium']);
    assert.deepEqual(clean, ['No chili', 'low-sodium']);

    const tooMany = create({
      customReportedDietary: Array.from({ length: 9 }, (_, i) => `preference ${i}`)
    });
    assert.equal(tooMany.ok, false);
    assert.match(tooMany.fieldErrors?.customReportedDietary ?? '', /Up to 8 custom entries/);

    const tooLong = create({ customReportedDietary: ['x'.repeat(121)] });
    assert.equal(tooLong.ok, false);
    assert.match(tooLong.fieldErrors?.customReportedDietary ?? '', /under 120 characters/);
  });

  it('projects special requests and user-reported entries to client, vendor and field readers', () => {
    const res = create({
      hasAllergies: true,
      allergens: ['Peanuts'],
      customReportedAllergies: ['kiwi'],
      customReportedDietary: ['low-sodium'],
      menuSelections: [{ menuItemId: 'item_safe', specialRequest: 'no garnish' }],
      safetyAcknowledgement: { acknowledgedFlagIds: UNVERIFIED_ACK }
    });
    assert.equal(res.ok, true);
    // Field roles read only ASSIGNED bookings (deny-by-default) — assign one for the projection leg.
    const booking: BookingRecord = {
      ...res.booking!,
      assignedFieldWorkerIds: ['fw_1']
    };
    const fieldWorker = { id: 'fw_1', name: 'FW', role: 'field_worker' as const };
    const vendorPrincipal = { id: 'v1', name: 'V', role: 'vendor' as const, vendorId: 'vendor_a' };
    for (const principal of [CLIENT, vendorPrincipal, fieldWorker]) {
      const view = projectBookingForPrincipal(principal, booking);
      assert.ok(view, `${principal.role} can read the booking`);
      assert.deepEqual(view.selectedSpecialRequests, { item_safe: 'no garnish' });
      assert.deepEqual(view.safetyBrief.customReportedAllergies, ['kiwi']);
      assert.deepEqual(view.safetyBrief.customReportedDietary, ['low-sodium']);
    }
    // Least privilege unchanged: the vendor still never sees the exact client venue.
    const vendorView = projectBookingForPrincipal(vendorPrincipal, booking)!;
    assert.match(vendorView.venueSummary, /exact client venue hidden from vendor/);
  });
});

describe('allergen text in a per-dish special request (blocker 2)', () => {
  const DISH_REQUEST_ACK = ['ALLERGEN_MENTIONED_IN_DISH_REQUEST:dish-request'];

  it('produces a required visible warning/acknowledgement and cannot bypass the safety review', () => {
    // "no peanuts" as a dish request — NOT declared as an allergy.
    const noAck = create({
      menuSelections: [{ menuItemId: 'item_safe', specialRequest: 'no peanuts' }]
    });
    assert.equal(noAck.ok, false);
    assert.ok(
      noAck.fieldErrors?.safetyAcknowledgement,
      'the dish-request mention must demand an acknowledgement before submit'
    );
    // With the acknowledgement the request goes through — and stays a REQUEST:
    const withAck = create({
      menuSelections: [{ menuItemId: 'item_safe', specialRequest: 'no peanuts' }],
      safetyAcknowledgement: { acknowledgedFlagIds: DISH_REQUEST_ACK }
    });
    assert.equal(withAck.ok, true);
    const booking = withAck.booking!;
    // …never converted into a canonical allergen…
    assert.deepEqual(booking.safetyBrief.allergens, []);
    // …never an approved menu option / agreed customization…
    assert.equal(booking.selectedCustomizations, undefined);
    // …and the request text itself is preserved verbatim, awaiting caterer confirmation.
    assert.deepEqual(booking.selectedSpecialRequests, { item_safe: 'no peanuts' });
    assert.ok(
      booking.safetyConflictAcknowledgement?.acknowledgedFlagIds.includes(
        'ALLERGEN_MENTIONED_IN_DISH_REQUEST:dish-request'
      )
    );
    // The audit still records it as a request awaiting confirmation.
    assert.match(booking.auditLog[0]?.note ?? '', /special request\(s\) await caterer confirmation/);
  });

  it('a request that names an already-declared allergen does not duplicate the warning', () => {
    const res = create({
      hasAllergies: true,
      allergens: ['Peanuts'],
      menuSelections: [{ menuItemId: 'item_safe', specialRequest: 'no peanuts' }],
      // Only the standing declarations need acks here (none required for a plain declared pair);
      // the dish-request flag must NOT fire because Peanuts is already declared.
      safetyAcknowledgement: { acknowledgedFlagIds: [] }
    });
    // May still fail for OTHER unacknowledged flags (e.g. standing declarations) — what matters
    // is that the dish-request flag is not among the demanded acknowledgements.
    const demanded = res.fieldErrors?.safetyAcknowledgement ?? '';
    assert.ok(!demanded.includes('dish request'), 'no duplicate warning when already declared');
    // Positive control: with custom text the unverified flag demands ack (declared pair alone
    // does not) — assert the engine's flag list directly for precision.
    const evaluation = evaluateDietarySafety({
      vendorPureVegOnly: false,
      selectedMenuItems: [],
      hasAllergies: true,
      declaredAllergens: ['Peanuts'],
      dietaryPreferences: [],
      freeTextNotes: '',
      dishSpecialRequestTexts: ['no peanuts']
    });
    assert.ok(
      !evaluation.acknowledgementFlagIds.some((id) => id.startsWith('ALLERGEN_MENTIONED_IN_DISH_REQUEST')),
      'declared allergen in a request raises no extra flag'
    );
  });
});
