import {
  BOOKING_TERMS_TEXT,
  BOOKING_TERMS_VERSION,
  KNOWN_ALLERGEN_LABELS,
  assignOperationsTeam,
  calculateQuoteSnapshot,
  createBookingRequest,
  DEMO_PRINCIPALS,
  evaluateDietarySafety,
  PILOT_SANDBOX_QUOTE_CONFIG,
  type BookingRecord,
  type BookingStatus,
  type Principal,
  type QuoteSnapshot,
  type TransitionResult,
  type VendorCatalogRecord
} from '@catercube/core';

/**
 * S29 event-builder slice — the host plans a synthetic event locally.
 *
 * Implements product-brief §3 steps 2–6 (pick caterer → items + guests → customization/allergies →
 * event details → vendor decision) against the REAL core rules: `createBookingRequest` validates
 * and materializes the request exactly as the server route does (48-hour floor, verified vendor,
 * on-menu dishes, allergen lexicon, safety-conflict acknowledgement, terms version, recomputed
 * quote). Everything stays local — no network anywhere. Skill ledger:
 * `docs/SKILL_LEDGER_S29_EVENT_BUILDER.md`.
 */

/** Dietary choices the UI offers; `createBookingRequest` remains the only validator of this list. */
export const DIETARY_PREFERENCE_OPTIONS: readonly string[] = [
  'Pure Vegetarian',
  'Vegan',
  'Jain',
  'Halal',
  'No Beef',
  'No Pork'
];

export { BOOKING_TERMS_TEXT, BOOKING_TERMS_VERSION, KNOWN_ALLERGEN_LABELS };

export interface EventBuilderDraft {
  vendorId: string | null;
  selectedItemIds: readonly string[];
  guestCount: number;
  /** Days ahead of "now" for the event; the core enforces its own 48-hour floor on submit. */
  daysAhead: number;
  venueSummary: string;
  hasAllergies: boolean;
  allergens: readonly string[];
  dietaryPreferences: readonly string[];
  freeTextNotes: string;
  acceptedTerms: boolean;
  acknowledgedFlagIds: readonly string[];
}

export function createEmptyDraft(): EventBuilderDraft {
  return {
    vendorId: null,
    selectedItemIds: [],
    guestCount: 80,
    daysAhead: 7,
    venueSummary: '',
    hasAllergies: false,
    allergens: [],
    dietaryPreferences: [],
    freeTextNotes: '',
    acceptedTerms: false,
    acknowledgedFlagIds: []
  };
}

/** Choosing a different caterer resets the parts of the draft that belong to the old caterer. */
export function selectVendor(draft: EventBuilderDraft, vendorId: string): EventBuilderDraft {
  if (draft.vendorId === vendorId) return draft;
  return {
    ...draft,
    vendorId,
    selectedItemIds: [],
    acknowledgedFlagIds: []
  };
}

/** Per-guest subtotal for the current selection, computed exactly as the core computes it. */
export function menuSubtotalPaise(
  draft: EventBuilderDraft,
  vendors: readonly VendorCatalogRecord[]
): number {
  const vendor = vendors.find((v) => v.id === draft.vendorId);
  if (!vendor) return 0;
  return vendor.menuItems
    .filter((item) => draft.selectedItemIds.includes(item.id))
    .reduce((sum, item) => sum + item.perGuestPaise * draft.guestCount, 0);
}

/**
 * The live, non-binding quote for the draft: same engine + pilot rate config as the real request,
 * including the configured-rate notice that keeps the numbers clearly provisional.
 */
export function builderQuote(
  draft: EventBuilderDraft,
  vendors: readonly VendorCatalogRecord[]
): QuoteSnapshot | null {
  // No estimate before a caterer is chosen: fixed logistics/equipment fees would otherwise show a
  // misleading "total" for an empty plan.
  if (draft.vendorId === null) return null;
  const vendor = vendors.find((v) => v.id === draft.vendorId);
  if (!vendor) return null;
  return calculateQuoteSnapshot(
    { menuSubtotalPaise: menuSubtotalPaise(draft, vendors), guestCount: draft.guestCount },
    PILOT_SANDBOX_QUOTE_CONFIG
  );
}

/** The live dietary-safety review for the draft — the same rule engine the submit runs. */
export function builderSafetyReview(
  draft: EventBuilderDraft,
  vendors: readonly VendorCatalogRecord[]
) {
  const vendor = vendors.find((v) => v.id === draft.vendorId);
  return evaluateDietarySafety({
    vendorPureVegOnly: vendor?.pureVegOnly ?? false,
    selectedMenuItems: (vendor?.menuItems ?? []).filter((item) =>
      draft.selectedItemIds.includes(item.id)
    ),
    hasAllergies: draft.hasAllergies,
    declaredAllergens: draft.allergens,
    dietaryPreferences: draft.dietaryPreferences,
    freeTextNotes: draft.freeTextNotes
  });
}

/** Minimal readiness gate for the submit button — the full validation stays in the core. */
export function builderReady(draft: EventBuilderDraft): boolean {
  return (
    draft.vendorId !== null &&
    draft.selectedItemIds.length > 0 &&
    draft.guestCount > 0 &&
    draft.venueSummary.trim().length >= 6 &&
    draft.acceptedTerms
  );
}

export interface SubmittedEventResult {
  ok: boolean;
  booking?: BookingRecord;
  error?: string;
  fieldErrors?: Readonly<Record<string, string>>;
}

/** Sequential local id after the highest existing DEMO booking number. */
export function nextDemoBookingId(bookings: readonly BookingRecord[]): string {
  let max = 100;
  for (const booking of bookings) {
    const match = /^DEMO-BK-(\d+)$/.exec(booking.id);
    if (match) max = Math.max(max, parseInt(match[1] ?? '100', 10));
  }
  return `DEMO-BK-${max + 1}`;
}

/**
 * Validate + materialize the draft into a REQUESTED booking through the core rule engine.
 * Pure: takes the current state, returns the outcome; the caller owns state updates.
 */
export function submitEventRequest(
  draft: EventBuilderDraft,
  principal: Principal,
  bookings: readonly BookingRecord[],
  vendors: readonly VendorCatalogRecord[],
  nowIso: string
): SubmittedEventResult {
  const vendor = vendors.find((v) => v.id === draft.vendorId);
  const result = createBookingRequest(
    {
      clientId: principal.id,
      vendorId: draft.vendorId ?? '',
      eventDateIso: eventDateIsoFromDraft(draft, nowIso),
      guestCount: draft.guestCount,
      venueSummary: draft.venueSummary,
      menuSelections: draft.selectedItemIds.map((id) => ({ menuItemId: id })),
      hasAllergies: draft.hasAllergies,
      allergens: draft.allergens,
      dietaryPreferences: draft.dietaryPreferences,
      freeTextNotes: draft.freeTextNotes,
      acceptedTermsVersion: BOOKING_TERMS_VERSION,
      requestKey: `demo-${nextDemoBookingId(bookings)}-${draft.vendorId ?? 'none'}`,
      ...(draft.acknowledgedFlagIds.length > 0
        ? { safetyAcknowledgement: { acknowledgedFlagIds: draft.acknowledgedFlagIds } }
        : {})
    },
    {
      principal,
      vendor,
      quoteConfig: PILOT_SANDBOX_QUOTE_CONFIG,
      nowIso,
      bookingId: nextDemoBookingId(bookings)
    }
  );
  if (!result.ok) {
    const outcome: SubmittedEventResult = { ok: false };
    if (result.error !== undefined) outcome.error = result.error;
    if (result.fieldErrors !== undefined) outcome.fieldErrors = result.fieldErrors;
    return outcome;
  }
  if (result.booking === undefined) {
    return { ok: false, error: 'The rule engine returned no booking.' };
  }
  return { ok: true, booking: result.booking };
}

/** The event instant: `daysAhead` days from `now`, fixed 6:30 pm IST (18:30 UTC+5:30 → 13:00 UTC). */
export function eventDateIsoFromDraft(draft: EventBuilderDraft, nowIso: string): string {
  const base = new Date(nowIso);
  if (Number.isNaN(base.getTime())) return nowIso;
  const event = new Date(base.getTime() + draft.daysAhead * 24 * 60 * 60 * 1000);
  // Re-anchor to 13:00Z (6:30 pm IST) on the shifted calendar day so DST-free IST stays stable.
  const day = new Date(
    Date.UTC(
      event.getUTCFullYear(),
      event.getUTCMonth(),
      event.getUTCDate(),
      13,
      0,
      0,
      0
    )
  );
  return day.toISOString();
}

/**
 * The simulated request timeline. The stages and their order come from the core's own transition
 * table (`ALLOWED_TRANSITIONS`); a stage is "done" when the booking's status is at or past it,
 * "current" when it equals it, "pending" otherwise. Rejected/cancelled statuses render their own
 * terminal stage instead of a path the booking never took.
 */
const STAGE_ORDER: readonly BookingStatus[] = [
  'REQUESTED',
  'VENDOR_ACCEPTED',
  'OPERATIONS_ASSIGNED',
  'PICKUP_COMPLETED',
  'ARRIVED_AT_VENUE',
  'SERVING_STARTED',
  'EQUIPMENT_RETURNED',
  'CLOSED'
];

export interface TimelineStage {
  readonly status: BookingStatus;
  readonly label: string;
  readonly state: 'done' | 'current' | 'pending';
}

export function eventTimelineModel(status: BookingStatus): readonly TimelineStage[] {
  if (status === 'VENDOR_REJECTED' || status === 'CANCELLED') {
    return [
      {
        status,
        label: status === 'VENDOR_REJECTED' ? 'Declined by the caterer' : 'Event cancelled',
        state: 'current'
      }
    ];
  }
  const currentIndex = STAGE_ORDER.indexOf(status);
  // CLOSED is the end of the ladder: every stage reads done, not "current" — an event that closed
  // is finished, never awaiting itself.
  const isCompleted = status === 'CLOSED';
  return STAGE_ORDER.map((stage, index) => ({
    status: stage,
    label: humanStageLabel(stage),
    state:
      isCompleted || index < currentIndex
        ? 'done'
        : index === currentIndex
          ? 'current'
          : 'pending'
  }));
}

/** Product-language stage labels (single source: `humanStatus` lives in first-journey). */
import { humanStatus } from './first-journey.ts';
function humanStageLabel(status: BookingStatus): string {
  return humanStatus(status);
}

// ---------------------------------------------------------------------------
// Journey completion (S30 round 7): simulated CaterCube operations dispatch.
//
// Core `authz.ts` grants `booking:assign_operations` ONLY to the internal ops role — deliberate
// separation of duties (the closeout sign-off supervisor must not dispatch their own crew), and
// the demo persona switcher deliberately never offers internal-ops identities (web console is the
// ops surface). Left as-is, a builder-created booking would be a silent dead end after vendor
// acceptance: no field team is ever assigned, so supervisor/field personas can never see it.
//
// The resolution keeps every rule intact: the HOST (the demo narrator) triggers a clearly-labelled
// simulated dispatch that runs the REAL core `assignOperationsTeam`. The recorded actor is the
// fixture internal-ops principal, and the audit note states it is a demo simulation on this device
// only. No core change, no new persona, no network.
// ---------------------------------------------------------------------------

const DEMO_VEHICLE_LABEL = 'CC-VAN-04 (Insulated)';

/** What the simulated dispatch will assign, shown to the host BEFORE the tap. */
export interface DemoDispatchPlan {
  supervisorName: string;
  fieldWorkerNames: readonly string[];
  vehicleLabel: string;
  equipment: {
    chafingDishesSent: number;
    platesSent: number;
    servingUtensilsSent: number;
  };
}

function fixtureCrew(principals: readonly Principal[]): {
  supervisor: Principal;
  fieldWorkers: readonly Principal[];
} | null {
  const supervisor = principals.find((p) => p.role === 'supervisor');
  const fieldWorkers = principals.filter((p) => p.role === 'field_worker');
  if (!supervisor || fieldWorkers.length === 0) return null;
  return { supervisor, fieldWorkers };
}

/**
 * Equipment baseline for the simulated dispatch, derived from the guest count and stated as a
 * derivation, not a rule of the business: 1 plate per guest, one chafing dish per ~12 guests
 * (minimum 2), two serving utensil sets per dish. The real dispatch decision belongs to CaterCube
 * operations; these numbers are synthetic and visible before the tap.
 */
export function demoDispatchEquipment(guestCount: number): {
  chafingDishesSent: number;
  platesSent: number;
  servingUtensilsSent: number;
} {
  const chafingDishesSent = Math.max(2, Math.ceil(guestCount / 12));
  return {
    chafingDishesSent,
    platesSent: guestCount,
    servingUtensilsSent: chafingDishesSent * 2
  };
}

/** The full plan for a vendor-accepted booking, or null when dispatch is not applicable. */
export function demoDispatchPlan(
  booking: BookingRecord,
  principals: readonly Principal[]
): DemoDispatchPlan | null {
  if (booking.status !== 'VENDOR_ACCEPTED') return null;
  const crew = fixtureCrew(principals);
  if (!crew) return null;
  return {
    supervisorName: crew.supervisor.name,
    fieldWorkerNames: crew.fieldWorkers.map((p) => p.name),
    vehicleLabel: DEMO_VEHICLE_LABEL,
    equipment: demoDispatchEquipment(booking.guestCount)
  };
}

/**
 * The host's simulated "CaterCube operations dispatches the field team" step. Runs the real core
 * transition (authz unchanged — the recorded actor is the fixture internal-ops principal) and
 * refuses anything that is not a vendor-accepted booking, so the control can never fake progress.
 */
export function simulateOpsDispatch(
  booking: BookingRecord,
  principals: readonly Principal[],
  nowIso: string
): TransitionResult {
  if (booking.status !== 'VENDOR_ACCEPTED') {
    return {
      ok: false,
      error: 'Field teams are dispatched only after the caterer accepts the request.'
    };
  }
  const crew = fixtureCrew(principals);
  const opsActor = principals.find((p) => p.role === 'admin');
  if (!crew || !opsActor) {
    return { ok: false, error: 'The demo crew roster is missing; dispatch is unavailable.' };
  }
  return assignOperationsTeam(
    booking,
    {
      fieldWorkerIds: crew.fieldWorkers.map((p) => p.id),
      supervisorId: crew.supervisor.id,
      vehicleLabel: DEMO_VEHICLE_LABEL,
      equipment: demoDispatchEquipment(booking.guestCount)
    },
    opsActor,
    nowIso,
    'Demo simulation: CaterCube operations dispatched the field team (synthetic actor, local preview only).'
  );
}
