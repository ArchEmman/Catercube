import {
  DEMO_PRINCIPALS,
  DEMO_VENDORS,
  type BookingRecord,
  type BookingStatus,
  type Principal,
  type Role,
  type VendorCatalogRecord
} from '@catercube/core';

/**
 * S28 pilot polish — the first journey.
 *
 * The first screen of the pilot must be an event workspace, not a sandbox identity chooser, and
 * internal fixture IDs must never appear as ordinary product content. Every helper here is pure and
 * derived from existing fixture facts (booking + vendor catalog + quote snapshot); nothing invents
 * testimonials, vendor claims, prices, or commitments. Synthetic markers that the fixtures already
 * carry ("(Synthetic Venue)", "(Synthetic Fixture)", the configured-rate notice) pass through
 * untouched — the disclosure must stay unmistakable.
 */

/** The quiet, persistent disclosure marker shown in every demo surface. */
export const PREVIEW_MARKER = 'Preview build — demo data on this device';

/** First-run explanation shown once per app launch, before the workspace. */
export const FIRST_RUN_HEADLINE = 'A working preview of CaterCube';
export const FIRST_RUN_BODY =
  'This build walks one synthetic event end to end with sample data. Every identity, booking and ' +
  'action is simulated — nothing is sent anywhere. There is no real sign-in, payment, or messaging ' +
  'in this pilot.';
export const FIRST_RUN_ACK = 'Explore the preview';
export const FIRST_RUN_SMALLPRINT =
  'No sign-in in this pilot build — you continue as the demo event host. Persona switching stays available in the header.';

/** The demo session starts as the event host — the journey evaluators are asked to walk. */
export function defaultDemoPrincipal(
  principals: readonly Principal[] = DEMO_PRINCIPALS
): Principal {
  const host = principals.find((p) => p.role === 'client');
  if (!host) {
    throw new Error('demo fixtures must contain a client (event host) principal');
  }
  return host;
}

/**
 * Status in product language. The raw enum stays internal; unknown statuses fall through to the
 * raw value rather than a guess (fail-open copy, still honest).
 */
const HUMAN_STATUS: Record<BookingStatus, string> = {
  DRAFT: 'Draft — not sent yet',
  REQUESTED: 'Sent to the caterer — awaiting response',
  VENDOR_ACCEPTED: 'Accepted by the caterer',
  VENDOR_REJECTED: 'Declined by the caterer',
  OPERATIONS_ASSIGNED: 'Crew assigned — prep under way',
  PICKUP_COMPLETED: 'Equipment picked up',
  ARRIVED_AT_VENUE: 'Crew on site',
  SERVING_STARTED: 'Serving in progress',
  EQUIPMENT_RETURNED: 'Equipment returned',
  CLOSED: 'Event completed',
  CANCELLED: 'Event cancelled'
};

export function humanStatus(status: BookingStatus): string {
  return HUMAN_STATUS[status] ?? status;
}

/**
 * Status chip tone — the one place status colour is chosen for the overview chip.
 * Positive operational states earn the safe chip, terminal failures the danger chip,
 * everything else stays neutral: the label text always carries the meaning.
 */
export function statusToneFor(status: string): 'neutral' | 'safe' | 'danger' {
  if (/REJECTED|CANCELLED/.test(status)) return 'danger';
  if (/ACCEPTED|COMPLETED|CONFIRMED|RETURNED|PICKUP|ARRIVED|SERVING|OPERATIONS/.test(status)) {
    return 'safe';
  }
  return 'neutral';
}

/**
 * State-specific "what happens next / who acts next" guidance (V1 audit friction findings).
 *
 * Two gaps this closes, in the owner's words:
 *  1. After caterer acceptance the HOST must know they have to return and record the simulated
 *     CaterCube dispatch — the crew cannot proceed until that dispatch exists;
 *  2. The CREW's field/return tasks must be distinguishable from the SUPERVISOR's discrepancy
 *     review and closeout, so each persona sees whose move it is.
 *
 * Pure and derived only from (status, role); returns null for terminal states where nothing is
 * pending. Demo framing stays intact — "simulated" is stated wherever an action is described.
 */
export function nextStepGuidance(status: BookingStatus, role: Role): string | null {
  if (role === 'client') {
    switch (status) {
      case 'REQUESTED':
        return 'What happens next: the caterer reviews and accepts — simulated on this device.';
      case 'VENDOR_ACCEPTED':
        return 'What happens next: the caterer has accepted — you record the simulated CaterCube dispatch next. The crew cannot start until that dispatch is recorded.';
      case 'OPERATIONS_ASSIGNED':
      case 'PICKUP_COMPLETED':
      case 'ARRIVED_AT_VENUE':
      case 'SERVING_STARTED':
        return 'What happens next: the crew records each field stage — watch this timeline.';
      case 'EQUIPMENT_RETURNED':
        return 'What happens next: the supervisor reviews the return (any missing or damaged items) and signs off the closeout.';
      default:
        return null;
    }
  }
  if (role === 'field_worker') {
    switch (status) {
      case 'OPERATIONS_ASSIGNED':
        return 'Your next task: record pickup and utensil load, then venue arrival, then confirm the safety brief before serving starts.';
      case 'PICKUP_COMPLETED':
        return 'Your next task: record venue arrival, then confirm the safety brief.';
      case 'ARRIVED_AT_VENUE':
        return 'Your next task: confirm the safety brief, then start guest serving.';
      case 'SERVING_STARTED':
        return 'Your next task: record the equipment return — returned and damaged counts per item — when serving ends.';
      case 'EQUIPMENT_RETURNED':
        return 'Your field tasks are done. Who acts next: the supervisor reviews any discrepancy and signs off the closeout.';
      default:
        return null;
    }
  }
  if (role === 'supervisor') {
    switch (status) {
      case 'OPERATIONS_ASSIGNED':
      case 'PICKUP_COMPLETED':
      case 'ARRIVED_AT_VENUE':
        return 'Field stages are the crew\'s task (you can record them too if needed). Who acts next for the closeout: you, after serving — review the equipment return and sign off.';
      case 'SERVING_STARTED':
        return 'Who acts next: the crew records the equipment return; then you review the discrepancy and sign off the closeout.';
      case 'EQUIPMENT_RETURNED':
        return 'Who acts next: you — review the missing and damaged counts with the crew note, then sign off the closeout.';
      default:
        return null;
    }
  }
  if (role === 'vendor' && status === 'VENDOR_ACCEPTED') {
    return 'Who acts next: the host records the simulated CaterCube dispatch; then the crew takes over the field stages.';
  }
  return null;
}

export interface MenuHighlight {
  /** Item ID — for keys/state only, never rendered as product content. */
  readonly key: string;
  readonly name: string;
  readonly category: string;
  readonly allergenNote: string;
}

export interface EventOverviewModel {
  /** Event facts only — no booking ID, no principal IDs. */
  readonly dateLabel: string;
  readonly guestCount: number;
  readonly venue: string;
  readonly catererName: string;
  readonly statusLabel: string;
  /** Chip tone for the status — derived from the booking status, never from the words. */
  readonly statusTone: 'neutral' | 'safe' | 'danger';
  readonly menuHighlights: readonly MenuHighlight[];
  readonly totalEstimateLabel: string;
  /** The money alone (no label), for the numeric display role. */
  readonly totalEstimateValue: string;
  readonly rateNotice: string | null;
  readonly allergensLabel: string;
  readonly dietaryLabel: string | null;
  readonly hostNotesLabel: string;
  readonly vendorAckLabel: string;
  readonly fieldReadLabel: string;
  readonly equipmentLine: string;
  /** State-specific "what happens next / who acts next" line, or null when nothing is pending. */
  readonly nextStep: string | null;
  /**
   * Journey-stage progress shown by the overview card's stage ribbon. Every stored booking has
   * already been sent (createBookingRequest only persists REQUESTED and later), so stages
   * 01 Plan / 02 Safety review / 03 Send are complete and 04 Track is current — the status chip
   * carries the sub-state. Derived from the record, never invented.
   */
  readonly journeyStageIndex: number;
}

/**
 * Fixture instants are stored in UTC; the pilot is India-only, so the event is shown in the
 * market's wall-clock (Asia/Kolkata) and labelled IST — a faithful conversion, not an invention.
 * Exported for the event builder's date preview (same formatting, one source of truth).
 */
/** ₹ amount, Indian digit grouping, no decimals — used for the overview's numeric role. */
function formatInr(rupees: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(rupees);
}

export function formatEventDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const day = new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata'
  }).format(date);
  const time = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata'
  }).format(date);
  return `${day}, ${time} IST`;
}

/**
 * The overview model for the pilot's first screen: everything comes from the booking fixture, the
 * vendor catalog it references, and its own quote snapshot. Menu highlights follow the booking's
 * selected item IDs, in the order the host chose them — no invented dishes.
 */
/**
 * Presentation helper for the Overview "Next step" block: the guidance sentences are authored in
 * the model as "What happens next: …" so tests (and any non-visual reader) get the full sentence,
 * but on screen the block already carries a "Next step" label — so drop the prefix and start the
 * sentence with a capital, rather than printing the same idea twice.
 */
export function displayNextStep(nextStep: string): string {
  const text = nextStep.replace(/^What happens next:\s*/i, '');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function eventOverviewModel(
  booking: BookingRecord,
  vendors: readonly VendorCatalogRecord[] = DEMO_VENDORS
): EventOverviewModel {
  const caterer = vendors.find((v) => v.id === booking.vendorId);
  const menuById = new Map((caterer?.menuItems ?? []).map((item) => [item.id, item]));
  const menuHighlights: MenuHighlight[] = booking.selectedMenuItemIds.flatMap((id) => {
    const item = menuById.get(id);
    if (!item) return [];
    return [
      {
        key: item.id,
        name: item.name,
        category: item.category,
        allergenNote:
          item.declaredAllergens.length > 0
            ? `Contains: ${item.declaredAllergens.join(', ')}`
            : 'No declared allergens'
      }
    ];
  });
  const snapshot = booking.quoteSnapshot;
  return {
    dateLabel: formatEventDate(booking.eventDateIso),
    guestCount: booking.guestCount,
    venue: booking.venueSummary,
    catererName: caterer?.displayName ?? 'Caterer not yet assigned',
    statusLabel: humanStatus(booking.status),
    statusTone: statusToneFor(booking.status),
    menuHighlights,
    totalEstimateLabel:
      snapshot == null
        ? 'Quote not calculated'
        : `Total Estimate: ${formatInr(snapshot.clientTotalPaise / 100)}`,
    totalEstimateValue: snapshot == null ? 'Not calculated' : formatInr(snapshot.clientTotalPaise / 100),
    rateNotice: snapshot?.isConfiguredRateNotice ?? null,
    allergensLabel:
      booking.safetyBrief.allergens.length > 0
        ? booking.safetyBrief.allergens.join(', ')
        : 'None recorded',
    dietaryLabel:
      booking.safetyBrief.dietaryPreferences.length > 0
        ? booking.safetyBrief.dietaryPreferences.join('; ')
        : null,
    hostNotesLabel: booking.safetyBrief.freeTextNotes,
    vendorAckLabel: booking.safetyBrief.vendorAcknowledgedAt
      ? 'Caterer confirmed the allergy brief'
      : 'Caterer has not confirmed the allergy brief yet',
    fieldReadLabel: booking.safetyBrief.fieldTeamReadConfirmedAt
      ? 'Field team read the brief'
      : 'Field team has not read the brief yet',
    equipmentLine: `${booking.equipment.chafingDishesSent} chafing dishes, ${booking.equipment.platesSent} plates and ${booking.equipment.servingUtensilsSent} serving utensils dispatched`,
    nextStep: nextStepGuidance(booking.status, 'client'),
    // Stored bookings are always post-send (see the field docs) — stages 01–03 complete, 04 current.
    journeyStageIndex: 3
  };
}
