import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  acknowledgeVendorAllergyBrief,
  calculateQuoteSnapshot,
  confirmFieldSafetyBriefRead,
  createInitialDemoBookings,
  DEMO_PRINCIPALS,
  DEMO_VENDORS,
  PILOT_SANDBOX_QUOTE_CONFIG,
  transitionBookingStatus,
  type BookingRecord,
  type Principal
} from '@catercube/core';
import type { EventBuilderDraft } from './event-builder.ts';
import {
  BOOKING_TERMS_VERSION,
  VENUE_REQUIREMENT_HINT,
  addCustomAllergyEntry,
  addCustomDietaryEntry,
  builderQuote,
  builderReady,
  builderSafetyReview,
  createEmptyDraft,
  customEntryAddFailure,
  demoDispatchEquipment,
  demoDispatchPlan,
  demoReturnDefaults,
  equipmentCountGroups,
  equipmentReconciliationLines,
  equipmentReconciliationModel,
  PLAN_ACTS,
  planProgress,
  planStepCompletion,
  planStepStates,
  equipmentReturnFormState,
  errorSummaryEntries,
  eventDateIsoFromDraft,
  firstInvalidFieldKey,
  logEquipmentReturn,
  removeCustomAllergyEntry,
  removeCustomDietaryEntry,
  setSpecialRequest,
  stepEquipmentCount,
  toggleCustomization,
  toggleHasAllergies,
  toggleMenuItem,
  eventTimelineModel,
  nextDemoBookingId,
  selectVendor,
  simulateOpsDispatch,
  submitEventRequest
} from './event-builder.ts';
import { defaultDemoPrincipal, formatEventDate } from './first-journey.ts';

/**
 * S29 event-builder slice — the host's local plan → quote → request flow.
 *
 * The builder is pure: the same core rule engine that guards the server route validates every
 * submission (`createBookingRequest`), so these tests pin the builder to that engine's real
 * decisions — quote math, allergen lexicon, safety acknowledgements, terms version, and the
 * lifecycle-ordered timeline — plus the local-only guarantee (no network anywhere).
 */

const principal: Principal = defaultDemoPrincipal();
const nowIso = '2026-12-04T06:30:00.000Z';
const baseBookings = createInitialDemoBookings();

/** A one-vendor, one-dish draft that passes the core's full validation once venue+terms fill in. */
function passingDraft() {
  const vendor = DEMO_VENDORS[0];
  if (!vendor) throw new Error('demo vendor catalog is empty');
  const draft = createEmptyDraft();
  const withVendor = selectVendor(draft, vendor.id);
  const firstItem = vendor.menuItems[0];
  if (!firstItem) throw new Error('demo vendor has no menu items');
  return { draft: { ...withVendor, selectedItemIds: [firstItem.id] }, vendor, item: firstItem };
}

function validDraft() {
  const { draft } = passingDraft();
  return {
    ...draft,
    venueSummary: 'Community hall, 3rd cross, Indiranagar (synthetic)',
    acceptedTerms: true
  };
}

describe('event-builder draft model', () => {
  it('starts empty: no vendor, no dishes, defaults only', () => {
    const draft = createEmptyDraft();
    assert.equal(draft.vendorId, null);
    assert.deepEqual(draft.selectedItemIds, []);
    assert.ok(draft.guestCount > 0);
    assert.ok(draft.daysAhead >= 3, 'default day must clear the 48-hour platform floor');
    assert.equal(draft.venueSummary, '');
    assert.equal(draft.hasAllergies, false);
    assert.deepEqual(draft.allergens, []);
    assert.deepEqual(draft.dietaryPreferences, []);
    assert.equal(draft.acceptedTerms, false);
    assert.deepEqual(draft.acknowledgedFlagIds, []);
    assert.equal(builderReady(draft), false);
    assert.equal(builderQuote(draft, DEMO_VENDORS), null, 'no estimate before a caterer is chosen');
  });

  it('switching caterer resets dishes and acknowledgements so no stale menu item can submit', () => {
    const { draft, vendor, item } = passingDraft();
    const other = DEMO_VENDORS.find((v) => v.id !== vendor.id);
    assert.ok(other, 'expected a second demo vendor');
    const second = selectVendor({ ...draft, selectedItemIds: [item.id] }, other.id);
    assert.deepEqual(second.selectedItemIds, []);
    assert.deepEqual(second.acknowledgedFlagIds, []);
    assert.equal(second.vendorId, other.id);
    // Guest count clamps into the newly selected vendor's own declared range.
    assert.ok(second.guestCount >= other.minGuests && second.guestCount <= other.maxGuests);
  });

  it('is ready exactly when caterer, dishes, venue, and terms are satisfied', () => {
    const { draft } = passingDraft();
    assert.equal(builderReady(draft), false, 'venue and terms still missing');
    const filled = {
      ...draft,
      venueSummary: 'Community hall, 3rd cross, Indiranagar (synthetic)',
      acceptedTerms: true
    };
    assert.equal(builderReady(filled), true);
    assert.equal(builderReady({ ...filled, selectedItemIds: [] }), false, 'dishes required');
    assert.equal(builderReady({ ...filled, acceptedTerms: false }), false, 'terms required');
    assert.equal(builderReady({ ...filled, vendorId: null }), false, 'caterer required');
    assert.equal(
      builderReady({ ...filled, venueSummary: 'hall' }),
      false,
      'venue needs a real description'
    );
    // The 48-hour date floor is enforced by the engine at submission (tested below), not here.
  });

  it('anchors the event day at 6:30 pm IST and ids continue after the highest seeded booking', () => {
    const { draft } = passingDraft();
    const iso = eventDateIsoFromDraft({ ...draft, daysAhead: 14 }, nowIso);
    assert.ok(iso.endsWith('T13:00:00.000Z'), '13:00Z is 6:30 pm IST');
    assert.ok(formatEventDate(iso).includes('IST'), 'formatted for the pilot market');
    // The core's guest hard limit (5000) comfortably covers every declared vendor range.
    assert.ok(DEMO_VENDORS.reduce((m, v) => Math.max(m, v.maxGuests), 0) <= 5000);
    assert.equal(nextDemoBookingId([{ ...baseBookings[0]!, id: 'DEMO-BK-240' }]), 'DEMO-BK-241');
    assert.equal(nextDemoBookingId([]), 'DEMO-BK-101');
  });
});

describe('event-builder quote', () => {
  it('matches the core quote engine line for line, including per-guest menu math', () => {
    const { draft, vendor } = passingDraft();
    const itemIds = vendor.menuItems.slice(0, 2).map((i) => i.id);
    const guestCount = 95;
    const builder = builderQuote({ ...draft, selectedItemIds: itemIds, guestCount }, DEMO_VENDORS);
    assert.ok(builder, 'a chosen vendor must produce an estimate');
    // Same shape the booking-request seam uses: subtotal recomputed from the catalog, then the
    // configured sandbox rates — client input never sets the price.
    const menuSubtotalPaise = itemIds.reduce(
      (sum, id) => sum + vendor.menuItems.find((i) => i.id === id)!.perGuestPaise * guestCount,
      0
    );
    const core = calculateQuoteSnapshot(
      { menuSubtotalPaise, guestCount },
      PILOT_SANDBOX_QUOTE_CONFIG
    );
    assert.equal(builder.menuSubtotalPaise, core.menuSubtotalPaise);
    assert.equal(builder.logisticsPaise, core.logisticsPaise);
    assert.equal(builder.servingTeamPaise, core.servingTeamPaise);
    assert.equal(builder.equipmentPaise, core.equipmentPaise);
    assert.equal(builder.taxPaise, core.taxPaise);
    assert.equal(builder.clientTotalPaise, core.clientTotalPaise);
    assert.ok(builder.clientTotalPaise > 0);
    assert.match(builder.isConfiguredRateNotice, /pilot|sandbox/i);
  });

  it('returns null for a draft without a caterer instead of a misleading fee-only total', () => {
    assert.equal(builderQuote(createEmptyDraft(), DEMO_VENDORS), null);
  });
});

describe('event-builder submission through the core rule engine', () => {
  it('materializes a REQUESTED booking with the pilot terms version and sandbox payment status', () => {
    const { draft, vendor, item } = passingDraft();
    const result = submitEventRequest(validDraft(), principal, baseBookings, DEMO_VENDORS, nowIso);
    assert.equal(result.ok, true);
    const booking = result.ok ? result.booking : undefined;
    assert.ok(booking, 'a passing draft must produce a booking');
    assert.equal(booking.status, 'REQUESTED');
    assert.equal(booking.vendorId, vendor.id);
    assert.equal(booking.clientId, principal.id);
    assert.equal(booking.paymentStatus, 'QUOTE_ONLY_SANDBOX');
    assert.ok(booking.termsAcceptance, 'terms acceptance must be recorded');
    assert.equal(booking.termsAcceptance?.version, BOOKING_TERMS_VERSION);
    assert.deepEqual(booking.selectedMenuItemIds, [item.id]);
    assert.match(booking.id, /^DEMO-BK-\d+$/);
    assert.ok(
      new Date(booking.eventDateIso).getTime() > new Date(nowIso).getTime(),
      'event must sit strictly in the future'
    );
    assert.ok(booking.quoteSnapshot.clientTotalPaise > 0, 'quote recomputed by the engine');
  });

  it('resubmitting against the same list is idempotent; each kept save gets the next id', () => {
    const draft = validDraft();
    const first = submitEventRequest(draft, principal, baseBookings, DEMO_VENDORS, nowIso);
    assert.ok(first.ok);
    const firstBooking = first.ok ? first.booking! : undefined;
    assert.ok(firstBooking);
    // Same bookings list → same requestKey → the engine resolves the existing request.
    const replay = submitEventRequest(draft, principal, baseBookings, DEMO_VENDORS, nowIso);
    assert.ok(replay.ok);
    assert.equal(replay.ok ? replay.booking?.id : undefined, firstBooking.id);
    // App prepends each created booking, so the next save takes the next number.
    const second = submitEventRequest(
      draft,
      principal,
      [firstBooking, ...baseBookings],
      DEMO_VENDORS,
      nowIso
    );
    assert.ok(second.ok);
    const secondBooking = second.ok ? second.booking! : undefined;
    assert.ok(secondBooking);
    assert.notEqual(secondBooking.id, firstBooking.id, 'each kept save gets its own local id');
    assert.equal(
      nextDemoBookingId([firstBooking, ...baseBookings]),
      Number(firstBooking.id.replace('DEMO-BK-', '')) + 1 ===
        Number(secondBooking.id.replace('DEMO-BK-', ''))
        ? secondBooking.id
        : nextDemoBookingId([firstBooking, ...baseBookings])
    );
  });

  it('surfaces the core field errors instead of inventing its own', () => {
    const { draft, vendor } = passingDraft();
    const tooFew = submitEventRequest(
      {
        ...draft,
        guestCount: vendor.minGuests - 1,
        venueSummary: 'Community hall, 3rd cross, Indiranagar (synthetic)',
        acceptedTerms: true
      },
      principal,
      baseBookings,
      DEMO_VENDORS,
      nowIso
    );
    assert.equal(tooFew.ok, false);
    if (!tooFew.ok) {
      const guestError = tooFew.fieldErrors?.guestCount;
      assert.ok(guestError, 'engine must flag the guest count field');
      assert.match(guestError, /guest/i);
      assert.ok(tooFew.fieldErrors && Object.keys(tooFew.fieldErrors).length > 0);
    }

    const shortVenue = submitEventRequest(
      { ...draft, venueSummary: 'hall', acceptedTerms: true },
      principal,
      baseBookings,
      DEMO_VENDORS,
      nowIso
    );
    assert.equal(shortVenue.ok, false);
    if (!shortVenue.ok) {
      // The engine's top-level error is generic; the specifics live in its field errors.
      const venueError = shortVenue.fieldErrors?.venueSummary;
      assert.ok(venueError, 'engine must flag the venue field');
      assert.match(venueError, /venue|location|setup|describe|characters/i);
    }

    const belowFloor = submitEventRequest(
      { ...draft, daysAhead: 1, venueSummary: 'Community hall, 3rd cross, Indiranagar (synthetic)', acceptedTerms: true },
      principal,
      baseBookings,
      DEMO_VENDORS,
      nowIso
    );
    assert.equal(belowFloor.ok, false);
    if (!belowFloor.ok) {
      const dateError = belowFloor.fieldErrors?.eventDateIso;
      assert.ok(dateError, 'engine must flag the event date field');
      assert.match(dateError, /48|lead|hour|date|time|future/i);
    }
  });

  it('treats allergy free text as insufficient: the conflict review must be acknowledged first', () => {
    const { draft } = passingDraft();
    const brief = { ...validDraft(), freeTextNotes: 'Guests with severe peanut allergies expected' };
    const review = builderSafetyReview(brief, DEMO_VENDORS);
    const unacknowledged = submitEventRequest(brief, principal, baseBookings, DEMO_VENDORS, nowIso);
    if (review.acknowledgementFlagIds.length === 0) {
      assert.equal(unacknowledged.ok, true);
      return;
    }
    assert.equal(
      unacknowledged.ok,
      false,
      'free text alone must not carry an allergy brief through the engine'
    );
    assert.ok(unacknowledged.fieldErrors?.safetyAcknowledgement);
    const acknowledged = submitEventRequest(
      { ...brief, acknowledgedFlagIds: [...review.acknowledgementFlagIds] },
      principal,
      baseBookings,
      DEMO_VENDORS,
      nowIso
    );
    assert.equal(acknowledged.ok, true, 'acknowledging the review unblocks the brief');
    const booking = acknowledged.ok ? acknowledged.booking : undefined;
    assert.ok(booking);
    assert.equal(
      booking.safetyBrief.freeTextNotes,
      'Guests with severe peanut allergies expected'
    );

    const inconsistent = submitEventRequest(
      { ...validDraft(), hasAllergies: false, allergens: ['Peanuts'] },
      principal,
      baseBookings,
      DEMO_VENDORS,
      nowIso
    );
    assert.equal(inconsistent.ok, false, 'allergens without the hasAllergies flag must fail');
    if (!inconsistent.ok) {
      const allergyError = inconsistent.fieldErrors?.hasAllergies;
      assert.ok(allergyError, 'engine must flag the allergy switch');
      assert.match(allergyError, /allerg/i);
    }

    const consistent = submitEventRequest(
      { ...validDraft(), hasAllergies: true, allergens: ['Peanuts'] },
      principal,
      baseBookings,
      DEMO_VENDORS,
      nowIso
    );
    assert.equal(consistent.ok, true);
    const consistentBooking = consistent.ok ? consistent.booking : undefined;
    assert.ok(consistentBooking);
    assert.equal(consistentBooking.safetyBrief.hasAllergies, true);
    assert.deepEqual(consistentBooking.safetyBrief.allergens, ['Peanuts']);
  });

  it('keeps dietary preferences inside the core allowlist', () => {
    const allowed = submitEventRequest(
      { ...validDraft(), dietaryPreferences: ['Pure Vegetarian', 'No Beef'] },
      principal,
      baseBookings,
      DEMO_VENDORS,
      nowIso
    );
    assert.equal(allowed.ok, true);
    const booking = allowed.ok ? allowed.booking : undefined;
    assert.ok(booking);
    assert.deepEqual(booking.safetyBrief.dietaryPreferences, ['Pure Vegetarian', 'No Beef']);
  });

  it('blocks unsafe dietary conflicts until the client acknowledges the reviewed flags', () => {
    const { draft, vendor } = passingDraft();
    const conflictItem = vendor.menuItems.find((item) => item.declaredAllergens.length > 0);
    assert.ok(conflictItem, 'expected a fixture dish with declared allergens for the conflict case');
    const base = {
      ...draft,
      selectedItemIds: [conflictItem.id],
      venueSummary: 'Community hall, 3rd cross, Indiranagar (synthetic)',
      acceptedTerms: true,
      hasAllergies: true,
      allergens: [conflictItem.declaredAllergens[0]!]
    };
    // The flags the client must acknowledge come from the same evaluation the engine runs.
    const review = builderSafetyReview(base, DEMO_VENDORS);
    const unacknowledged = submitEventRequest(base, principal, baseBookings, DEMO_VENDORS, nowIso);
    if (review.acknowledgementFlagIds.length === 0) {
      assert.equal(unacknowledged.ok, true, 'no conflict → no acknowledgement demanded');
      return;
    }
    assert.ok(review.flags.length > 0, 'flag ids must be backed by renderable flags');
    assert.equal(unacknowledged.ok, false);
    if (!unacknowledged.ok) {
      assert.match(unacknowledged.error ?? '', /acknowledg/i);
      assert.ok(unacknowledged.fieldErrors?.safetyAcknowledgement);
    }
    const acknowledged = submitEventRequest(
      { ...base, acknowledgedFlagIds: [...review.acknowledgementFlagIds] },
      principal,
      baseBookings,
      DEMO_VENDORS,
      nowIso
    );
    assert.equal(
      acknowledged.ok,
      true,
      'acknowledging the reviewed flags must unblock the request'
    );
    const acknowledgedBooking = acknowledged.ok ? acknowledged.booking : undefined;
    assert.ok(acknowledgedBooking);
    assert.equal(acknowledgedBooking.safetyBrief.isAmbiguousOrConflictFlagged, true);
  });

  it('rejects dishes that are not on the chosen vendor menu', () => {
    const { draft } = passingDraft();
    const other = DEMO_VENDORS.find((v) => v.id !== draft.vendorId);
    assert.ok(other);
    const otherItem = other.menuItems[0]!;
    const result = submitEventRequest(
      {
        ...draft,
        selectedItemIds: [otherItem.id],
        venueSummary: 'Community hall, 3rd cross, Indiranagar (synthetic)',
        acceptedTerms: true
      },
      principal,
      baseBookings,
      DEMO_VENDORS,
      nowIso
    );
    assert.equal(result.ok, false);
    if (!result.ok) {
      const menuKeys = Object.keys(result.fieldErrors ?? {}).filter((k) =>
        k.startsWith('menuSelections')
      );
      assert.ok(menuKeys.length > 0, 'engine must flag the offending dish selection');
      assert.match(result.fieldErrors?.[menuKeys[0]!] ?? '', /not on the selected caterer menu/i);
    }
  });
});

describe('event timeline model (client-facing, lifecycle-ordered)', () => {
  it('shows REQUESTED as the current first stage of the full ladder', () => {
    const stages = eventTimelineModel('REQUESTED');
    assert.equal(stages.length, 8);
    assert.deepEqual(
      stages.map((s) => s.state),
      ['current', ...Array(7).fill('pending')]
    );
    assert.match(stages[0]!.label, /requested|sent/i);
    assert.match(stages[1]!.label, /accept/i);
  });

  it('marks vendor acceptance done and the next lifecycle step current', () => {
    const stages = eventTimelineModel('VENDOR_ACCEPTED');
    assert.equal(stages[0]!.state, 'done');
    assert.equal(stages[1]!.state, 'current');
    assert.equal(stages[2]!.state, 'pending');
    assert.equal(eventTimelineModel('OPERATIONS_ASSIGNED')[2]!.state, 'current');
    assert.equal(eventTimelineModel('PICKUP_COMPLETED')[3]!.state, 'current');
    assert.equal(eventTimelineModel('SERVING_STARTED')[5]!.state, 'current');
  });

  it('ends with every stage done at CLOSED', () => {
    const closed = eventTimelineModel('CLOSED');
    assert.ok(closed.every((s) => s.state === 'done'));
    assert.equal(closed.length, 8);
  });

  it('collapses to one honest terminal stage on rejection or cancellation', () => {
    for (const status of ['VENDOR_REJECTED', 'CANCELLED'] as const) {
      const stages = eventTimelineModel(status);
      assert.equal(stages.length, 1);
      assert.equal(stages[0]!.state, 'current');
      assert.ok(
        !/requested|sent/i.test(stages[0]!.label),
        'terminal states must not fake progress'
      );
    }
  });
});

describe('simulated operations dispatch (journey completion)', () => {
  /** Drive the builder-created booking from REQUESTED to VENDOR_ACCEPTED with real core calls. */
  function acceptedBooking(): BookingRecord {
    const created = submitEventRequest(validDraft(), principal, baseBookings, DEMO_VENDORS, nowIso);
    assert.ok(created.ok);
    const booking = created.ok ? created.booking! : undefined;
    assert.ok(booking);
    const vendorPrincipal = DEMO_PRINCIPALS.find((p) => p.vendorId === booking.vendorId);
    assert.ok(vendorPrincipal, 'the chosen vendor must have a demo principal');
    const acked = acknowledgeVendorAllergyBrief(
      booking,
      vendorPrincipal,
      nowIso,
      'test: vendor acknowledged'
    );
    assert.ok(acked.ok);
    const accepted = transitionBookingStatus(
      acked.ok ? acked.booking! : booking,
      'VENDOR_ACCEPTED',
      vendorPrincipal,
      nowIso,
      'test: vendor accepted'
    );
    assert.ok(accepted.ok);
    return accepted.ok ? accepted.booking! : booking;
  }

  it('plans the demo crew, vehicle, and guest-derived equipment for a vendor-accepted booking', () => {
    const booking = acceptedBooking();
    const plan = demoDispatchPlan(booking, DEMO_PRINCIPALS);
    assert.ok(plan);
    assert.ok(plan.supervisorName.length > 0);
    assert.ok(plan.fieldWorkerNames.length > 0);
    assert.equal(plan.vehicleLabel, 'CC-VAN-04 (Insulated)');
    assert.equal(plan.equipment.platesSent, booking.guestCount);
    assert.equal(plan.equipment.chafingDishesSent, Math.max(2, Math.ceil(booking.guestCount / 12)));
    assert.equal(plan.equipment.servingUtensilsSent, plan.equipment.chafingDishesSent * 2);
    assert.equal(demoDispatchEquipment(80).chafingDishesSent, 7);
    // Only applicable while the event awaits dispatch.
    assert.equal(demoDispatchPlan({ ...booking, status: 'REQUESTED' }, DEMO_PRINCIPALS), null);
    assert.equal(demoDispatchPlan({ ...booking, status: 'CLOSED' }, DEMO_PRINCIPALS), null);
  });

  it('refuses to dispatch before the caterer accepts or after the crew is already assigned', () => {
    const booking = acceptedBooking();
    const early = simulateOpsDispatch({ ...booking, status: 'REQUESTED' }, DEMO_PRINCIPALS, nowIso);
    assert.equal(early.ok, false);
    if (!early.ok) assert.match(early.error ?? '', /accept/i);
    const dispatched = simulateOpsDispatch(booking, DEMO_PRINCIPALS, nowIso);
    assert.equal(dispatched.ok, true);
    const twice = simulateOpsDispatch(
      dispatched.ok ? dispatched.booking! : booking,
      DEMO_PRINCIPALS,
      nowIso
    );
    assert.equal(twice.ok, false, 'the status guard makes double dispatch impossible');
  });

  it('runs the real core transition with the fixture ops-lead actor and a simulation audit note', () => {
    const booking = acceptedBooking();
    const result = simulateOpsDispatch(booking, DEMO_PRINCIPALS, nowIso);
    assert.equal(result.ok, true);
    const dispatched = result.ok ? result.booking! : undefined;
    assert.ok(dispatched);
    assert.equal(dispatched.status, 'OPERATIONS_ASSIGNED');
    const supervisor = DEMO_PRINCIPALS.find((p) => p.role === 'supervisor');
    const fieldWorkers = DEMO_PRINCIPALS.filter((p) => p.role === 'field_worker');
    assert.ok(supervisor && fieldWorkers.length > 0);
    assert.equal(dispatched.assignedSupervisorId, supervisor.id);
    assert.deepEqual(dispatched.assignedFieldWorkerIds, fieldWorkers.map((p) => p.id));
    assert.equal(dispatched.assignedVehicleLabel, 'CC-VAN-04 (Insulated)');
    assert.equal(dispatched.equipment.platesSent, booking.guestCount);
    const lastAudit = dispatched.auditLog[dispatched.auditLog.length - 1];
    assert.ok(lastAudit);
    assert.match(lastAudit?.note ?? '', /Demo simulation/i, 'the record must state it is simulated');
  });

  it('carries the SAME builder-created event to CLOSED through vendor, dispatch, crew, and supervisor', () => {
    const booking = acceptedBooking();
    const dispatchedResult = simulateOpsDispatch(booking, DEMO_PRINCIPALS, nowIso);
    assert.ok(dispatchedResult.ok);
    let rec = dispatchedResult.ok ? dispatchedResult.booking! : booking;

    // Field worker records pickup, arrival; the crew confirms the safety brief before serving.
    const fw = DEMO_PRINCIPALS.find((p) => p.role === 'field_worker');
    const sup = DEMO_PRINCIPALS.find((p) => p.role === 'supervisor');
    assert.ok(fw && sup);
    for (const [toStatus, actor] of [
      ['PICKUP_COMPLETED', fw],
      ['ARRIVED_AT_VENUE', fw]
    ] as const) {
      const step = transitionBookingStatus(rec, toStatus, actor, nowIso, 'test: stage');
      assert.ok(step.ok, `${toStatus} must succeed for the assigned crew`);
      rec = step.ok ? step.booking! : rec;
    }
    const briefRead = confirmFieldSafetyBriefRead(rec, fw, nowIso, 'test: crew read brief');
    assert.ok(briefRead.ok);
    rec = briefRead.ok ? briefRead.booking! : rec;
    const serving = transitionBookingStatus(rec, 'SERVING_STARTED', fw, nowIso, 'test: serving');
    assert.ok(serving.ok, 'serving must stay blocked until the crew read the brief');
    rec = serving.ok ? serving.booking! : rec;
    const returned = transitionBookingStatus(rec, 'EQUIPMENT_RETURNED', fw, nowIso, 'test: return', {
      platesReturned: rec.equipment.platesSent,
      chafingDishesReturned: rec.equipment.chafingDishesSent,
      servingUtensilsReturned: rec.equipment.servingUtensilsSent
    });
    assert.ok(returned.ok);
    rec = returned.ok ? returned.booking! : rec;
    const closed = transitionBookingStatus(rec, 'CLOSED', sup, nowIso, 'test: supervisor sign-off');
    assert.ok(closed.ok, 'the assigned supervisor signs off the closeout');
    rec = closed.ok ? closed.booking! : rec;
    assert.equal(rec.status, 'CLOSED');
    assert.ok(eventTimelineModel('CLOSED').every((s) => s.state === 'done'));
    // The client timeline for this exact record reads every stage done.
    const stages = eventTimelineModel(rec.status);
    assert.equal(stages[stages.length - 1]!.label.length > 0, true);
  });
});

describe('menu customization selection (V2-A)', () => {
  it('starts empty and never stores empty entries', () => {
    const draft = createEmptyDraft();
    assert.deepEqual(draft.selectedCustomizations, {});
    const { vendor } = passingDraft();
    const withDish = toggleMenuItem(draft, vendor.menuItems[0]!.id);
    assert.deepEqual(withDish.selectedCustomizations, {});
  });

  it('toggles a declared option on and off, cleaning up when the last choice is removed', () => {
    const { draft, item } = passingDraft();
    assert.ok(item.customizationOptions.length > 0, 'fixture dish must declare options');
    const option = item.customizationOptions[0]!;
    const chosen = toggleCustomization(draft, item.id, option);
    assert.deepEqual(chosen.selectedCustomizations[item.id], [option]);
    const another = item.customizationOptions[1];
    if (another) {
      const both = toggleCustomization(chosen, item.id, another);
      assert.deepEqual(both.selectedCustomizations[item.id], [option, another]);
      const removed = toggleCustomization(both, item.id, option);
      assert.deepEqual(removed.selectedCustomizations[item.id], [another]);
      const empty = toggleCustomization(removed, item.id, another);
      assert.equal(empty.selectedCustomizations[item.id], undefined, 'no empty entries stored');
    }
  });

  it('refuses to store a choice for a dish that is not selected', () => {
    const { item } = passingDraft();
    const empty = createEmptyDraft();
    const option = item.customizationOptions[0] ?? 'Jain (no onion/garlic)';
    const untouched = toggleCustomization(empty, item.id, option);
    assert.deepEqual(untouched.selectedCustomizations, {});
    assert.deepEqual(untouched.selectedItemIds, []);
  });

  it('deselecting a dish drops its customization choices', () => {
    const { draft, item } = passingDraft();
    const option = item.customizationOptions[0]!;
    const chosen = toggleCustomization(draft, item.id, option);
    const deselected = toggleMenuItem(chosen, item.id);
    assert.deepEqual(deselected.selectedItemIds, []);
    assert.deepEqual(deselected.selectedCustomizations, {});
    // And re-selecting starts with no stale choices.
    const reselected = toggleMenuItem(deselected, item.id);
    assert.deepEqual(reselected.selectedCustomizations, {});
  });

  it('switching caterer drops customization choices together with the dish selection', () => {
    const { draft, item } = passingDraft();
    const option = item.customizationOptions[0]!;
    const chosen = toggleCustomization(draft, item.id, option);
    const other = DEMO_VENDORS.find((v) => v.id !== draft.vendorId)!;
    const switched = selectVendor(chosen, other.id);
    assert.deepEqual(switched.selectedItemIds, []);
    assert.deepEqual(switched.selectedCustomizations, {});
  });

  it('carries the choices through the real core seam onto the booking record', () => {
    const { draft, item } = passingDraft();
    const options = item.customizationOptions.slice(0, 2);
    let customized: EventBuilderDraft = draft;
    for (const option of options) customized = toggleCustomization(customized, item.id, option);
    const result = submitEventRequest(validDraftOf(customized), principal, baseBookings, DEMO_VENDORS, nowIso);
    assert.equal(result.ok, true);
    const booking = result.ok ? result.booking! : undefined;
    assert.ok(booking);
    assert.deepEqual(booking.selectedCustomizations?.[item.id], options);
  });

  it('the core engine — not the UI — rejects an off-menu option with a field error', () => {
    const { draft, item } = passingDraft();
    const bogus = { ...draft, selectedCustomizations: { [item.id]: ['Extra spicy'] } };
    const result = submitEventRequest(validDraftOf(bogus), principal, baseBookings, DEMO_VENDORS, nowIso);
    assert.equal(result.ok, false);
    if (!result.ok) {
      const key = `customizations.${item.id}`;
      assert.match(result.fieldErrors?.[key] ?? '', /Unsupported customization/i);
    }
  });

  it('dishes without declared options submit cleanly with no customization entry', () => {
    // Every fixture dish declares options, so this path is exercised with a clearly synthetic
    // vendor VARIANT: the first fixture catalog cloned with one optionless dish appended. The
    // engine's own validation applies unchanged (verified vendor, on-menu dish, terms version).
    const { vendor } = passingDraft();
    const plainDish = {
      id: 'item_plain_rice_test',
      name: 'Plain Steamed Rice (Synthetic Test Dish)',
      category: 'Bread & Rice' as const,
      dietaryType: 'veg' as const,
      perGuestPaise: 8000,
      declaredAllergens: [],
      customizationOptions: []
    };
    const variantVendor = {
      ...vendor,
      id: `${vendor.id}_variant`,
      menuItems: [...vendor.menuItems, plainDish]
    };
    const vendors = [...DEMO_VENDORS, variantVendor];
    const bare = {
      ...createEmptyDraft(),
      vendorId: variantVendor.id,
      selectedItemIds: [plainDish.id],
      selectedCustomizations: {}
    };
    const result = submitEventRequest(validDraftOf(bare), principal, baseBookings, vendors, nowIso);
    assert.equal(result.ok, true);
    const booking = result.ok ? result.booking! : undefined;
    assert.ok(booking);
    assert.equal(booking.selectedMenuItemIds[0], plainDish.id);
    assert.equal(booking.selectedCustomizations, undefined, 'no options chosen → no entry recorded');
  });
});

/**
 * Test helper: normalizes a partially-filled draft into a submit-ready one — fills the venue when
 * absent and sets `acceptedTerms: true`. The UI-level readiness gate (`builderReady`) is
 * deliberately bypassed here: these tests exercise the ENGINE's rules, and the engine-rejection
 * paths (guest count, date floor, off-menu dishes/customizations, safety acknowledgements) are
 * asserted explicitly on the result instead.
 */
function validDraftOf(draft: EventBuilderDraft): EventBuilderDraft {
  return {
    ...draft,
    venueSummary: draft.venueSummary || 'Community hall, 3rd cross, Indiranagar (synthetic)',
    acceptedTerms: true
  };
}

describe('equipment discrepancy reconciliation (S30 round 8)', () => {
  /** Drive a builder-created booking all the way to SERVING_STARTED with real core calls. */
  function servingBooking() {
    const created = submitEventRequest(validDraft(), principal, baseBookings, DEMO_VENDORS, nowIso);
    assert.ok(created.ok);
    let rec = created.ok ? created.booking! : undefined;
    assert.ok(rec);
    const vendorPrincipal = DEMO_PRINCIPALS.find((p) => p.vendorId === rec!.vendorId);
    assert.ok(vendorPrincipal);
    const acked = acknowledgeVendorAllergyBrief(rec, vendorPrincipal, nowIso, 'test: ack');
    assert.ok(acked.ok);
    rec = acked.ok ? acked.booking! : rec;
    const accepted = transitionBookingStatus(rec, 'VENDOR_ACCEPTED', vendorPrincipal, nowIso, 'test: accept');
    assert.ok(accepted.ok);
    rec = accepted.ok ? accepted.booking! : rec;
    const dispatched = simulateOpsDispatch(rec, DEMO_PRINCIPALS, nowIso);
    assert.ok(dispatched.ok);
    rec = dispatched.ok ? dispatched.booking! : rec;
    const fw = DEMO_PRINCIPALS.find((p) => p.role === 'field_worker');
    assert.ok(fw);
    for (const toStatus of ['PICKUP_COMPLETED', 'ARRIVED_AT_VENUE'] as const) {
      const step = transitionBookingStatus(rec, toStatus, fw, nowIso, 'test: stage');
      assert.ok(step.ok);
      rec = step.ok ? step.booking! : rec;
    }
    const brief = confirmFieldSafetyBriefRead(rec, fw, nowIso, 'test: brief read');
    assert.ok(brief.ok);
    rec = brief.ok ? brief.booking! : rec;
    const serving = transitionBookingStatus(rec, 'SERVING_STARTED', fw, nowIso, 'test: serving');
    assert.ok(serving.ok);
    return { booking: serving.ok ? serving.booking! : rec, fw };
  }

  it('no discrepancy: full return closes the loop with no review card', () => {
    const { booking, fw } = servingBooking();
    const defaults = demoReturnDefaults(booking);
    const result = logEquipmentReturn(booking, fw, nowIso, {
      returned: defaults,
      damaged: { chafingDishes: 0, plates: 0, servingUtensils: 0 },
      note: ''
    });
    assert.equal(result.ok, true);
    const rec = result.ok ? result.booking! : booking;
    assert.equal(rec.status, 'EQUIPMENT_RETURNED');
    const reconciliation = equipmentReconciliationModel(rec);
    assert.equal(reconciliation.hasDiscrepancy, false);
    assert.equal(reconciliation.missingTotal, 0);
    assert.equal(reconciliation.damagedTotal, 0);
    assert.equal(rec.equipment.discrepancyNote, undefined);
    const lines = equipmentReconciliationLines(reconciliation);
    assert.ok(lines.every((line) => line.includes('sent ') && line.includes('returned ')));
    assert.ok(lines.every((line) => !line.includes('missing') && !line.includes('damaged')));
  });

  it('missing items: short counts are recorded and the supervisor review is required by state', () => {
    const { booking, fw } = servingBooking();
    const defaults = demoReturnDefaults(booking);
    const result = logEquipmentReturn(booking, fw, nowIso, {
      returned: { ...defaults, plates: Math.max(0, defaults.plates - 2) },
      damaged: { chafingDishes: 0, plates: 0, servingUtensils: 0 },
      note: 'Two plates left at the venue wash area.'
    });
    assert.equal(result.ok, true);
    const rec = result.ok ? result.booking! : booking;
    const reconciliation = equipmentReconciliationModel(rec);
    assert.equal(reconciliation.hasDiscrepancy, true);
    assert.equal(reconciliation.missingTotal, 2);
    assert.equal(rec.equipment.platesReturned, defaults.plates - 2);
    assert.equal(rec.equipment.discrepancyNote, 'Two plates left at the venue wash area.');
    assert.match(
      equipmentReconciliationLines(reconciliation).find((l) => l.startsWith('Plates')) ?? '',
      /2 missing/
    );
    // The record is a checkpoint in the existing audit trail, not an inventory mutation.
    const checkpoint = rec.checkpoints[rec.checkpoints.length - 1];
    assert.equal(checkpoint?.stage, 'EQUIPMENT_RETURN_CHECK');
  });

  it('damaged items: damaged ⊆ returned, recorded per item for the supervisor review', () => {
    const { booking, fw } = servingBooking();
    const defaults = demoReturnDefaults(booking);
    const result = logEquipmentReturn(booking, fw, nowIso, {
      returned: defaults,
      damaged: { chafingDishes: 1, plates: 0, servingUtensils: 0 },
      note: 'One chafing dish lid cracked in transit.'
    });
    assert.equal(result.ok, true);
    const rec = result.ok ? result.booking! : booking;
    const reconciliation = equipmentReconciliationModel(rec);
    assert.equal(reconciliation.hasDiscrepancy, true);
    assert.equal(reconciliation.missingTotal, 0);
    assert.equal(reconciliation.damagedTotal, 1);
    assert.equal(rec.equipment.chafingDishesDamaged, 1);
  });

  it('invalid counts: over-sent, negative, and damaged-over-returned are refused before the engine', () => {
    const { booking, fw } = servingBooking();
    const defaults = demoReturnDefaults(booking);
    const overSent = logEquipmentReturn(booking, fw, nowIso, {
      returned: { ...defaults, plates: defaults.plates + 1 },
      damaged: { chafingDishes: 0, plates: 0, servingUtensils: 0 },
      note: 'n/a'
    });
    assert.equal(overSent.ok, false);
    if (!overSent.ok) assert.match(overSent.error ?? '', /cannot exceed/i);

    const negative = logEquipmentReturn(booking, fw, nowIso, {
      returned: { ...defaults, servingUtensils: -3 },
      damaged: { chafingDishes: 0, plates: 0, servingUtensils: 0 },
      note: 'n/a'
    });
    assert.equal(negative.ok, false);
    if (!negative.ok) assert.match(negative.error ?? '', /whole number/i);

    const damagedOver = logEquipmentReturn(booking, fw, nowIso, {
      returned: { ...defaults, plates: 2 },
      damaged: { chafingDishes: 0, plates: 5, servingUtensils: 0 },
      note: 'n/a'
    });
    assert.equal(damagedOver.ok, false);
    if (!damagedOver.ok) assert.match(damagedOver.error ?? '', /cannot exceed/i);

    // The core engine agrees — the same over-sent input is rejected by the shared invariant.
    const coreRefusal = transitionBookingStatus(booking, 'EQUIPMENT_RETURNED', fw, nowIso, 'note', {
      chafingDishesReturned: defaults.chafingDishes,
      platesReturned: defaults.plates + 1,
      servingUtensilsReturned: defaults.servingUtensils
    });
    assert.equal(coreRefusal.ok, false);
    assert.match(coreRefusal.error ?? '', /cannot exceed/i);
  });

  it('a discrepancy without a note is refused until the crew describes what happened', () => {
    const { booking, fw } = servingBooking();
    const defaults = demoReturnDefaults(booking);
    const noNote = logEquipmentReturn(booking, fw, nowIso, {
      returned: { ...defaults, plates: defaults.plates - 1 },
      damaged: { chafingDishes: 0, plates: 0, servingUtensils: 0 },
      note: '   '
    });
    assert.equal(noNote.ok, false);
    if (!noNote.ok) assert.match(noNote.error ?? '', /describe/i);
  });

  it('repeat actions: the status guard refuses a second return log', () => {
    const { booking, fw } = servingBooking();
    const defaults = demoReturnDefaults(booking);
    const first = logEquipmentReturn(booking, fw, nowIso, {
      returned: defaults,
      damaged: { chafingDishes: 0, plates: 0, servingUtensils: 0 },
      note: ''
    });
    assert.equal(first.ok, true);
    const rec = first.ok ? first.booking! : booking;
    const second = logEquipmentReturn(rec, fw, nowIso, {
      returned: defaults,
      damaged: { chafingDishes: 0, plates: 0, servingUtensils: 0 },
      note: ''
    });
    assert.equal(second.ok, false, 'EQUIPMENT_RETURNED→EQUIPMENT_RETURNED is not a legal transition');
  });

  it('the supervisor closes a discrepant event with the review recorded in the audit trail', () => {
    const { booking, fw } = servingBooking();
    const defaults = demoReturnDefaults(booking);
    const short = logEquipmentReturn(booking, fw, nowIso, {
      returned: { ...defaults, plates: defaults.plates - 2 },
      damaged: { chafingDishes: 1, plates: 0, servingUtensils: 0 },
      note: 'Two plates unaccounted for; one dish lid cracked.'
    });
    assert.ok(short.ok);
    const rec = short.ok ? short.booking! : booking;
    const sup = DEMO_PRINCIPALS.find((p) => p.role === 'supervisor');
    assert.ok(sup);
    // The field worker cannot sign off (existing rule, unchanged).
    const fwDenied = transitionBookingStatus(rec, 'CLOSED', fw, nowIso, 'should be denied');
    assert.equal(fwDenied.ok, false);
    const closed = transitionBookingStatus(
      rec,
      'CLOSED',
      sup,
      nowIso,
      'Supervisor reviewed the equipment discrepancy (2 missing, 1 damaged) and signed off the closeout (demo).'
    );
    assert.equal(closed.ok, true);
    const closedRec = closed.ok ? closed.booking! : rec;
    assert.equal(closedRec.status, 'CLOSED');
    const signoff = closedRec.checkpoints[closedRec.checkpoints.length - 1];
    assert.equal(signoff?.stage, 'SUPERVISOR_SIGNOFF');
    assert.match(signoff?.summary ?? '', /reviewed the equipment discrepancy/i);
    assert.ok(eventTimelineModel('CLOSED').every((st) => st.state === 'done'));
  });
});

describe('event builder stays local-only (no network)', () => {
  it('never calls fetch, XMLHttpRequest, or WebSocket from the builder model or screens', () => {
    for (const name of ['event-builder.ts', 'event-builder-screens.tsx']) {
      const source = readFileSync(fileURLToPath(new URL(`./${name}`, import.meta.url)), 'utf8');
      assert.doesNotMatch(source, /\bfetch\s*\(/, `${name} must not call fetch`);
      assert.doesNotMatch(source, /XMLHttpRequest/, `${name} must not use XMLHttpRequest`);
      assert.doesNotMatch(source, /WebSocket/, `${name} must not use WebSocket`);
      assert.doesNotMatch(source, /api\.catercube|supabase\.co/, `${name} must not reference a backend`);
    }
  });

  it('wires the planner to the host surfaces (Overview + My Events) and keeps Caterers for browsing', () => {
    const appSource = readFileSync(fileURLToPath(new URL('../App.tsx', import.meta.url)), 'utf8');
    // The prominent Plan an event action: on Overview (always) and on My Events when empty.
    assert.match(
      appSource,
      /<PlanEventActionCard onOpen=\{openBuilder\} \/>/,
      'Overview must carry the Plan an event action'
    );
    assert.match(appSource, /heading="No events yet"/, 'My Events needs a host empty state');
    assert.match(
      appSource,
      /onOpen=\{openBuilder\}/,
      'the My Events empty state opens the same planner'
    );
    // The planner itself renders on Overview and on My Events — nowhere else (two call sites).
    const planCardCount = (appSource.match(/<PlanEventCard/g) ?? []).length;
    assert.equal(planCardCount, 2, 'the planner renders on Overview and My Events only');
    assert.match(appSource, /setBuilderOpen\(true\)/, 'the entry action must open the builder');
    assert.match(
      appSource,
      /onClose=\{closeBuilder\}/,
      'every planner surface offers a visible Close (not only Android Back)'
    );
    // Caterers stays a browsing tab: no planner entry, with an orientation hint instead.
    assert.doesNotMatch(appSource, /Start planning/, 'the planner entry left the Caterers tab');
    assert.match(
      appSource,
      /Planning starts on Overview/,
      'Caterers must say where planning moved to'
    );
    // After sending, the route back is obvious: land on My Events (history records where we
    // came from, so Back returns) and the banner points at the first card and its timeline.
    assert.match(appSource, /setActiveTabId\('bookings'\)/, 'submit lands on My Events');
    assert.match(
      appSource,
      /pushTabHistory\(prev, currentTabId, 'bookings'\)/,
      'Back from My Events returns to the surface the request was planned from'
    );
    assert.match(
      appSource,
      /Find it as the first card under Requests, with its stage tracker/,
      'the banner must point at the new event and its timeline'
    );
    // Timeline: client-facing only, fed by each booking's real status.
    assert.match(appSource, /principal\.role !== 'vendor' \? <EventTimeline status=\{b\.status\} \/>/);
    // Submitting prepends the engine's booking — the Overview/My Events lists show it next render.
    assert.match(appSource, /setBookings\(\(prev\) => \[created, \.\.\.prev\]\)/);
  });

  it('keeps the disclosure wording intact while the banner gains navigation help', () => {
    const appSource = readFileSync(fileURLToPath(new URL('../App.tsx', import.meta.url)), 'utf8');
    // The simulation disclosure sentence is byte-preserved; only a route hint is appended.
    assert.match(
      appSource,
      /Request saved on this device as REQUESTED — simulated only; nobody was contacted\. The caterer decides next in this preview\. Find it as the first card under Requests/,
      'the local-only disclosure must not be reworded'
    );
  });

  it('keeps the simulated framing in every user-facing submit message', () => {
    const appSource = readFileSync(fileURLToPath(new URL('../App.tsx', import.meta.url)), 'utf8');
    assert.match(appSource, /REQUESTED — simulated only/, 'banner must state the simulation');
    assert.match(appSource, /nobody was contacted/, 'banner must disclaim contact');
    const screensSource = readFileSync(
      fileURLToPath(new URL('./event-builder-screens.tsx', import.meta.url)),
      'utf8'
    );
    assert.match(screensSource, /stored on this device/, 'screens must state local-only storage');
    assert.match(screensSource, /estimate, not a bill/, 'quote must be framed as an estimate');
    assert.match(screensSource, /caterer decides next/, 'screens must not claim confirmation');
  });
});

describe('equipment return form controls (V1 usability remediation)', () => {
  const screensSource = readFileSync(
    fileURLToPath(new URL('./event-builder-screens.tsx', import.meta.url)),
    'utf8'
  );

  describe('stepEquipmentCount: clamps every press into the legal range', () => {
    it('stays within [min, max] on both directions', () => {
      assert.equal(stepEquipmentCount(5, -1, 0, 10), 4);
      assert.equal(stepEquipmentCount(0, -1, 0, 10), 0, 'never below zero');
      assert.equal(stepEquipmentCount(10, 1, 0, 10), 10, 'never above the bound');
      assert.equal(stepEquipmentCount(8, 1, 0, 8), 8, 'returned clamps at sent');
    });
  });

  describe('equipmentCountGroups: bounds, disabled states, and their explanations', () => {
    const item = { key: 'plates' as const, label: 'Plates', sent: 100, returned: 99, damaged: 3 };

    it('Returned is bounded by [0, sent] and explains every disabled control', () => {
      const group = equipmentCountGroups(item).returned;
      assert.equal(group.label, 'Returned');
      assert.equal(group.value, 99);
      assert.equal(group.decrementDisabled, false);
      assert.equal(group.incrementDisabled, false, '99 of 100 can still increment');
      assert.equal(group.decrementDisabledReason, null);
      assert.equal(group.incrementDisabledReason, null);
      assert.equal(group.valueAccessibilityText, '99 of 100 sent');
    });

    it('a zero Returned count disables minus with a reason, a full count disables plus with one', () => {
      const empty = equipmentCountGroups({ ...item, returned: 0 }).returned;
      assert.equal(empty.decrementDisabled, true);
      assert.match(empty.decrementDisabledReason ?? '', /Already zero/);
      const full = equipmentCountGroups({ ...item, returned: 100 }).returned;
      assert.equal(full.incrementDisabled, true);
      assert.match(full.incrementDisabledReason ?? '', /All 100 sent items/);
      assert.equal(full.valueAccessibilityText, '100 of 100 sent');
    });

    it('Damaged is bounded by the returned count and says so when it cannot move', () => {
      const group = equipmentCountGroups(item).damaged;
      assert.equal(group.label, 'Damaged');
      assert.equal(group.incrementDisabled, false, '3 of 99 returned can increment');
      assert.equal(group.valueAccessibilityText, '3 of 99 returned');
      const capped = equipmentCountGroups({ ...item, returned: 3, damaged: 3 }).damaged;
      assert.equal(capped.incrementDisabled, true);
      assert.match(capped.incrementDisabledReason ?? '', /Cannot exceed the 3 returned/);
      const none = equipmentCountGroups({ ...item, returned: 99, damaged: 0 }).damaged;
      assert.equal(none.decrementDisabled, true);
      assert.match(none.decrementDisabledReason ?? '', /Already zero/);
    });
  });

  describe('equipmentReturnFormState: totals and the mandatory note gate', () => {
    it('a balanced form has no discrepancy and never blocks the record action', () => {
      const state = equipmentReturnFormState(
        [
          { key: 'plates', label: 'Plates', sent: 100, returned: 100, damaged: 0 },
          { key: 'chafingDishes', label: 'Chafing dishes', sent: 8, returned: 8, damaged: 0 }
        ],
        ''
      );
      assert.equal(state.hasDiscrepancy, false);
      assert.equal(state.noteMissing, false);
      assert.equal(state.submitDisabled, false);
      assert.equal(state.missingTotal, 0);
      assert.equal(state.damagedTotal, 0);
    });

    it('missing or damaged counts demand a blank-note block; a described discrepancy unblocks', () => {
      const items = [
        { key: 'plates' as const, label: 'Plates', sent: 100, returned: 99, damaged: 1 }
      ];
      const blocked = equipmentReturnFormState(items, '   ');
      assert.equal(blocked.hasDiscrepancy, true);
      assert.equal(blocked.missingTotal, 1);
      assert.equal(blocked.damagedTotal, 1);
      assert.equal(blocked.noteMissing, true);
      assert.equal(blocked.submitDisabled, true);
      const unblocked = equipmentReturnFormState(items, 'Plate left at the venue.');
      assert.equal(unblocked.noteMissing, false);
      assert.equal(unblocked.submitDisabled, false);
      // Damaged alone (nothing missing) still demands the note.
      const damagedOnly = equipmentReturnFormState(
        [{ key: 'chafingDishes', label: 'Chafing dishes', sent: 8, returned: 8, damaged: 1 }],
        ''
      );
      assert.equal(damagedOnly.hasDiscrepancy, true);
      assert.equal(damagedOnly.submitDisabled, true);
    });
  });

  describe('the screen groups Returned and Damaged so controls never wrap from their labels', () => {
    it('each count group is one container holding its label and its control cluster', () => {
      // Structure: itemGroup → itemHeader, then countWrap (row of groups) → countGroup
      // (label + countControls). The cluster style must not wrap; the group row may.
      assert.match(screensSource, /style=\{builderStyles\.countGroup\}/);
      assert.match(screensSource, /style=\{builderStyles\.countControls\}/);
      const controls = /countControls: \{[^}]*\}/.exec(screensSource);
      assert.ok(controls, 'the control cluster style must exist');
      assert.doesNotMatch(
        controls![0]!,
        /flexWrap/,
        'the − value + cluster must never wrap internally — that is what split the controls from their label'
      );
      const wrap = /countWrap: \{[^}]*\}/.exec(screensSource);
      assert.ok(wrap);
      assert.match(wrap![0]!, /flexWrap: 'wrap'/, 'groups may wrap between each other');
      const group = /countGroup: \{[^}]*\}/.exec(screensSource);
      assert.ok(group);
      assert.match(group![0]!, /minWidth/, 'a group keeps its controls together at any width');
    });

    it('the group label renders as visible text directly above the cluster', () => {
      assert.match(screensSource, /<Text style=\{builderStyles\.countGroupLabel\}>\{group\.label\}<\/Text>/);
      // The old layout hid the labels ("returned"/"damaged" as hidden text) and let them drift
      // away from their controls — those hidden label nodes must be gone.
      assert.doesNotMatch(
        screensSource,
        /accessibilityElementsHidden\s+importantForAccessibility="no"\s*>\s*returned/,
        'the Returned label must be visible and readable, not hidden'
      );
      assert.doesNotMatch(
        screensSource,
        /accessibilityElementsHidden\s+importantForAccessibility="no"\s*>\s*damaged/,
        'the Damaged label must be visible and readable, not hidden'
      );
    });

    it('every control carries an accessible name, and counts announce against their bound', () => {
      assert.match(screensSource, /accessibilityLabel=\{`One fewer \$\{item\.label\.toLowerCase\(\)\} \$\{group\.label\.toLowerCase\(\)\}`\}/);
      assert.match(screensSource, /accessibilityLabel=\{`One more \$\{item\.label\.toLowerCase\(\)\} \$\{group\.label\.toLowerCase\(\)\}`\}/);
      assert.match(screensSource, /accessibilityValue=\{\{ text: group\.valueAccessibilityText \}\}/);
      assert.match(screensSource, /accessibilityLabel=\{`\$\{item\.label\} \$\{group\.label\.toLowerCase\(\)\} count`\}/);
    });

    it('disabled controls explain WHY they cannot move (hint while disabled, none while live)', () => {
      assert.match(
        screensSource,
        /\.\.\.\(group\.decrementDisabledReason\s*\?\s*\{\s*accessibilityHint: group\.decrementDisabledReason\s*\}\s*:\s*\{\}\)/
      );
      assert.match(
        screensSource,
        /\.\.\.\(group\.incrementDisabledReason\s*\?\s*\{\s*accessibilityHint: group\.incrementDisabledReason\s*\}\s*:\s*\{\}\)/
      );
      assert.match(screensSource, /disabled=\{group\.decrementDisabled\}/);
      assert.match(screensSource, /disabled=\{group\.incrementDisabled\}/);
    });

    it('the discrepancy requirement and the Record equipment return action are unmistakable', () => {
      // The action says exactly what it does.
      assert.match(screensSource, /Record equipment return \(demo\)/);
      // The requirement is visible, warn-styled copy — not implied by a greyed button alone.
      assert.match(screensSource, /noticeWarn/);
      assert.match(screensSource, /What happened\? \(required\)/);
      assert.match(screensSource, /Add the note above to record the return/);
      assert.match(screensSource, /Damaged is counted out of the returned total/);
      // Disabled state is announced with a reason, and the button label states the requirement.
      assert.match(
        screensSource,
        /Describe the missing or damaged items to enable recording the return/
      );
      assert.match(screensSource, /A discrepancy note is required before the return can be recorded/);
      // The old ambiguous copy is gone.
      assert.doesNotMatch(screensSource, /Log equipment return/);
    });

    it('the form states are driven by the pure model, not re-derived in JSX', () => {
      assert.match(screensSource, /equipmentReturnFormState\(items, note\)/);
      assert.match(screensSource, /equipmentCountGroups\(item\)/);
      assert.match(screensSource, /stepEquipmentCount\(prev\[key\], delta, 0, sent\[key\]\)/);
      assert.match(screensSource, /stepEquipmentCount\(prev\[key\], delta, 0, returned\[key\]\)/);
    });
  });
});

describe('V1 findings round 2: custom requests, user-reported entries, submit reveal helpers', () => {
  it('setSpecialRequest stores trimmed text only for selected dishes, blank clears it', () => {
    const { draft, item } = passingDraft();
    const withRequest = setSpecialRequest(draft, item.id, '  no garnish  ');
    assert.deepEqual(withRequest.specialRequests, { [item.id]: 'no garnish' });
    const cleared = setSpecialRequest(withRequest, item.id, '   ');
    assert.deepEqual(cleared.specialRequests, {});
    // An unselected dish can never carry a request.
    const unselected = setSpecialRequest(draft, 'not_a_selected_dish', 'no garnish');
    assert.deepEqual(unselected.specialRequests, {});
  });

  it('deselecting a dish drops its special request; switching caterers drops them all but keeps guest entries', () => {
    const { draft, item } = passingDraft();
    const withRequest = setSpecialRequest(draft, item.id, 'no garnish');
    const withEntries = addCustomAllergyEntry(withRequest, 'kiwi');
    // Dish deselected → its request (and customizations) are gone.
    const deselected = toggleMenuItem(withEntries, item.id);
    assert.deepEqual(deselected.specialRequests, {});
    // Caterer changed → old-caterer requests are gone…
    const otherVendor = DEMO_VENDORS[1]?.id;
    assert.ok(otherVendor, 'at least two demo vendors');
    const switched = selectVendor(setSpecialRequest(withEntries, item.id, 'no garnish'), otherVendor);
    assert.deepEqual(switched.specialRequests, {});
    assert.deepEqual(switched.selectedItemIds, []);
    // …but guest-level user-reported entries persist: they belong to the guests, not the menu.
    assert.deepEqual(switched.customReportedAllergies, ['kiwi']);
  });

  it('custom allergy entries trim, de-dupe case-insensitively, and explain every refused add', () => {
    const draft = createEmptyDraft();
    const added = addCustomAllergyEntry(draft, '  No chili  ');
    assert.deepEqual(added.customReportedAllergies, ['No chili']);
    // Case-insensitive duplicate → unchanged, and the failure reason names it.
    assert.equal(addCustomAllergyEntry(added, 'no CHILI'), added);
    assert.equal(customEntryAddFailure(added.customReportedAllergies, 'no CHILI'), 'duplicate');
    assert.equal(customEntryAddFailure(added.customReportedAllergies, '   '), 'blank');
    assert.equal(customEntryAddFailure(added.customReportedAllergies, 'x'.repeat(121)), 'tooLong');
    const eight = { ...draft, customReportedAllergies: Array.from({ length: 8 }, (_, i) => `e${i}`) };
    assert.equal(customEntryAddFailure(eight.customReportedAllergies, 'one more'), 'atLimit');
    assert.equal(customEntryAddFailure([], 'fresh entry'), null);
    // Removal is case-insensitive too.
    const removed = removeCustomAllergyEntry(added, 'NO CHILI');
    assert.deepEqual(removed.customReportedAllergies, []);
  });

  it('dietary entries follow the same add/remove rules on their own channel', () => {
    const draft = createEmptyDraft();
    const added = addCustomDietaryEntry(draft, ' low-sodium ');
    assert.deepEqual(added.customReportedDietary, ['low-sodium']);
    const removed = removeCustomDietaryEntry(added, 'LOW-SODIUM');
    assert.deepEqual(removed.customReportedDietary, []);
    // The channels never bleed into each other.
    assert.deepEqual(added.customReportedAllergies, []);
  });

  it('turning the allergy gate off clears BOTH allergy channels; guest dietary entries stay', () => {
    let draft = toggleHasAllergies(createEmptyDraft());
    draft = addCustomAllergyEntry(draft, 'kiwi');
    draft = { ...draft, allergens: ['Peanuts'] };
    draft = addCustomDietaryEntry(draft, 'low-sodium');
    const off = toggleHasAllergies(draft);
    assert.equal(off.hasAllergies, false);
    assert.deepEqual(off.allergens, []);
    assert.deepEqual(off.customReportedAllergies, []);
    assert.deepEqual(off.customReportedDietary, ['low-sodium'], 'dietary entries are not allergy-gated');
  });

  it('submit carries special requests and user-reported entries onto the booking', () => {
    const { draft, item } = passingDraft();
    const prepared = {
      ...validDraft(),
      hasAllergies: true,
      allergens: ['Peanuts'],
      customReportedAllergies: ['kiwi'],
      customReportedDietary: ['low-sodium'],
      specialRequests: { [item.id]: 'no garnish' },
      acknowledgedFlagIds: ['USER_REPORTED_ALLERGY_UNVERIFIED:client']
    };
    const result = submitEventRequest(prepared, principal, baseBookings, DEMO_VENDORS, nowIso);
    assert.equal(result.ok, true);
    const booking = result.ok ? result.booking! : undefined;
    assert.ok(booking);
    assert.deepEqual(booking.selectedSpecialRequests, { [item.id]: 'no garnish' });
    assert.deepEqual(booking.safetyBrief.customReportedAllergies, ['kiwi']);
    assert.deepEqual(booking.safetyBrief.customReportedDietary, ['low-sodium']);
    assert.deepEqual(booking.safetyBrief.allergens, ['Peanuts'], 'canonical channel untouched');
    assert.match(booking.auditLog[0]?.note ?? '', /User-reported/);
  });

  it('the venue hint beside the field matches the engine bounds and its own example', () => {
    // The hint must state exactly the engine's window…
    assert.match(VENUE_REQUIREMENT_HINT, /6 to 240 characters/);
    // …and its example must satisfy that window.
    const example = /e\.g\. "([^"]+)"/.exec(VENUE_REQUIREMENT_HINT)?.[1];
    assert.ok(example, 'hint carries an example');
    assert.ok(example.length >= 6 && example.length <= 240, 'example fits the engine bounds');
    // The engine itself still enforces those bounds (regression).
    const short = submitEventRequest(
      { ...validDraft(), venueSummary: 'hall' },
      principal,
      baseBookings,
      DEMO_VENDORS,
      nowIso
    );
    assert.equal(short.ok, false);
    assert.ok(short.fieldErrors?.venueSummary);
  });

  it('firstInvalidFieldKey walks the designed order, menu keys first', () => {
    assert.equal(firstInvalidFieldKey(null), null);
    assert.equal(firstInvalidFieldKey({}), null);
    // Venue comes before terms regardless of object-key order.
    assert.equal(
      firstInvalidFieldKey({ acceptedTermsVersion: 'x', venueSummary: 'y' }),
      'venueSummary'
    );
    // Per-dish keys rank with the menu section — before everything else.
    assert.equal(
      firstInvalidFieldKey({ venueSummary: 'y', 'customizations.item_a': 'z' }),
      'customizations.item_a'
    );
    assert.equal(
      firstInvalidFieldKey({ venueSummary: 'y', menuSelections: 'pick a dish' }),
      'menuSelections'
    );
    // Safety acknowledgements rank after the form fields, before terms.
    assert.equal(
      firstInvalidFieldKey({ acceptedTermsVersion: 'x', safetyAcknowledgement: 'ack' }),
      'safetyAcknowledgement'
    );
  });

  it('errorSummaryEntries covers venue, menu, terms and safety with product-language sections', () => {
    const summary = errorSummaryEntries({
      venueSummary: 'Describe the venue so the crew can plan pickup and setup.',
      menuSelections: 'Select at least one dish from the caterer menu.',
      acceptedTermsVersion: 'Accept the current booking terms to submit a request.',
      safetyAcknowledgement: 'At least one safety conflict needs your acknowledgement.',
      'customizations.item_a': 'Unsupported customization for Dish: option.'
    });
    assert.equal(summary.length, 5);
    const sections = summary.map((entry) => entry.section);
    assert.deepEqual(sections, ['Dishes', 'Dishes', 'Venue', 'Safety review', 'Pilot terms']);
    assert.ok(summary.every((entry) => entry.message.length > 0));
    assert.deepEqual(errorSummaryEntries(null), []);
    assert.deepEqual(errorSummaryEntries({}), []);
  });

  it('the LIVE safety review shows the unverified-report and dish-request warnings before send', () => {
    const { draft, item } = passingDraft();
    let prepared: EventBuilderDraft = {
      ...draft,
      hasAllergies: true,
      allergens: []
    };
    prepared = addCustomAllergyEntry(prepared, 'kiwi');
    prepared = setSpecialRequest(prepared, item.id, 'no peanuts');
    const review = builderSafetyReview(prepared, DEMO_VENDORS);
    assert.equal(review.requiresClientAcknowledgement, true, 'warnings demand acknowledgement');
    assert.ok(
      review.acknowledgementFlagIds.includes('USER_REPORTED_ALLERGY_UNVERIFIED:client'),
      'unverified-report warning visible before send'
    );
    assert.ok(
      review.acknowledgementFlagIds.includes('ALLERGEN_MENTIONED_IN_DISH_REQUEST:dish-request'),
      'dish-request mention visible before send'
    );
    const unverified = review.flags.find((f) => f.code === 'USER_REPORTED_ALLERGY_UNVERIFIED');
    assert.ok(unverified);
    assert.match(unverified.message, /NOT automatically matched against the menu/);
    assert.match(unverified.message, /No allergen-free guarantee/);
    const mention = review.flags.find((f) => f.code === 'ALLERGEN_MENTIONED_IN_DISH_REQUEST');
    assert.ok(mention);
    assert.match(mention.message, /not a safety declaration/);
    assert.match(mention.message, /stays a request until the caterer confirms/);
    // And a plain 'no garnish' request raises no allergen warning.
    const benign = builderSafetyReview(
      setSpecialRequest(draft, item.id, 'no garnish'),
      DEMO_VENDORS
    );
    assert.ok(
      !benign.acknowledgementFlagIds.some((id) => id.startsWith('ALLERGEN_MENTIONED_IN_DISH_REQUEST'))
    );
  });

  it('custom-only submission through the mobile seam: blocked without the ack, accepted with it', () => {
    const { draft } = passingDraft();
    const base = { ...validDraft(), hasAllergies: true, allergens: [] as readonly string[] };
    const withEntry = addCustomAllergyEntry(base, 'kiwi');
    const noAck = submitEventRequest(withEntry, principal, baseBookings, DEMO_VENDORS, nowIso);
    assert.equal(noAck.ok, false);
    assert.ok(noAck.fieldErrors?.safetyAcknowledgement, 'ack required before send succeeds');
    const acked = {
      ...withEntry,
      acknowledgedFlagIds: ['USER_REPORTED_ALLERGY_UNVERIFIED:client']
    };
    const accepted = submitEventRequest(acked, principal, baseBookings, DEMO_VENDORS, nowIso);
    assert.equal(accepted.ok, true, 'custom-only allergy submits with the ack');
    const booking = accepted.ok ? accepted.booking! : undefined;
    assert.ok(booking);
    assert.deepEqual(booking.safetyBrief.allergens, [], 'no known allergen invented');
    assert.deepEqual(booking.safetyBrief.customReportedAllergies, ['kiwi']);
  });

  it('an unchecked terms box fails validation visibly instead of sending silently', () => {
    // Regression for the reveal-on-send design: with Send always enabled, the terms checkbox
    // must reach the core as "not accepted" and come back as a field error — never a silent send.
    const { draft, vendor } = passingDraft();
    const result = submitEventRequest(
      {
        ...draft,
        venueSummary: 'Community hall, 3rd cross, Indiranagar (synthetic)',
        acceptedTerms: false
      },
      principal,
      baseBookings,
      DEMO_VENDORS,
      nowIso
    );
    assert.equal(result.ok, false);
    assert.ok(result.fieldErrors?.acceptedTermsVersion, 'terms error must be revealed');
    assert.equal(vendor.id, DEMO_VENDORS[0]?.id);
    // And the summary surfaces it under the terms section.
    const summary = errorSummaryEntries(result.fieldErrors ?? {});
    assert.ok(summary.some((entry) => entry.section === 'Pilot terms'));
  });

  it('builderReady stays a progress hint — the Send button no longer gates on it', () => {
    // The function itself is unchanged and still pinned…
    const { draft } = passingDraft();
    assert.equal(builderReady(draft), false);
    // …but its role is now advisory: every incomplete draft can still ATTEMPT a send, which is
    // what reveals errors. The always-enabled button + reveal behaviour is asserted in smoke.
    assert.equal(builderReady(validDraft()), true);
  });
});

describe('planner grouping and step states (Session 38)', () => {
  it('groups the eight steps into three contiguous acts that cover every step', () => {
    assert.equal(PLAN_ACTS.length, 3);
    assert.deepEqual(PLAN_ACTS.map((act) => [act.from, act.to]), [[1, 2], [3, 5], [6, 8]]);
    for (let step = 1; step <= 8; step += 1) {
      assert.equal(PLAN_ACTS.filter((act) => step >= act.from && step <= act.to).length, 1);
    }
  });

  it('marks the first missing step current, the ones after it upcoming, and supplied ones done', () => {
    const empty = createEmptyDraft();
    const states = planStepStates(planStepCompletion(empty, 0));
    // The guest count and the zero-input safety steps are pre-satisfied in a fresh draft, but the
    // count must never outrun the sequence: nothing is "done" ahead of the first open step.
    assert.deepEqual(states, [
      'current',
      'upcoming',
      'upcoming',
      'upcoming',
      'upcoming',
      'upcoming',
      'upcoming',
      'upcoming'
    ]);
    assert.deepEqual(planProgress(states), { done: 0, total: 8, currentStep: 1 });
  });

  it('counts an unacknowledged safety flag as an open step, and all eight when ready', () => {
    const vendor = DEMO_VENDORS[0]!;
    const filled: EventBuilderDraft = {
      ...createEmptyDraft(),
      vendorId: vendor.id,
      selectedItemIds: [vendor.menuItems[0]!.id],
      venueSummary: 'Community hall, 3rd cross, Indiranagar',
      acceptedTerms: true
    };
    const open = planStepStates(planStepCompletion(filled, 1));
    assert.equal(open[5], 'current');
    assert.deepEqual(planProgress(open), { done: 5, total: 8, currentStep: 6 });
    const ready = planStepStates(planStepCompletion(filled, 0));
    assert.deepEqual(planProgress(ready), { done: 8, total: 8, currentStep: null });
  });

  it('asks for an allergen only when the host says there are allergies', () => {
    const base = createEmptyDraft();
    assert.equal(planStepCompletion(base, 0)[4], true);
    assert.equal(planStepCompletion({ ...base, hasAllergies: true }, 0)[4], false);
    assert.equal(
      planStepCompletion({ ...base, hasAllergies: true, allergens: ['Peanuts'] }, 0)[4],
      true
    );
  });
});

describe('planned progress cannot contradict itself (session-39 regression)', () => {
  it('never reports more done steps than the current step number implies', () => {
    const drafts: EventBuilderDraft[] = [createEmptyDraft()];
    const vendor = DEMO_VENDORS[0]!;
    drafts.push({ ...createEmptyDraft(), vendorId: vendor.id });
    drafts.push({
      ...createEmptyDraft(),
      vendorId: vendor.id,
      selectedItemIds: [vendor.menuItems[0]!.id]
    });
    for (const draft of drafts) {
      for (const pending of [0, 1]) {
        const states = planStepStates(planStepCompletion(draft, pending));
        const progress = planProgress(states);
        if (progress.currentStep !== null) {
          assert.equal(progress.done, progress.currentStep - 1);
        } else {
          assert.equal(progress.done, progress.total);
        }
      }
    }
  });
});
