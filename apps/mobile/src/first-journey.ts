import {
  DEMO_PRINCIPALS,
  DEMO_VENDORS,
  type BookingRecord,
  type BookingStatus,
  type Principal,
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
export const PREVIEW_MARKER = 'Preview · Demo data';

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
  readonly menuHighlights: readonly MenuHighlight[];
  readonly totalEstimateLabel: string;
  readonly rateNotice: string | null;
  readonly allergensLabel: string;
  readonly dietaryLabel: string | null;
  readonly hostNotesLabel: string;
  readonly vendorAckLabel: string;
  readonly fieldReadLabel: string;
  readonly equipmentLine: string;
}

/**
 * Fixture instants are stored in UTC; the pilot is India-only, so the event is shown in the
 * market's wall-clock (Asia/Kolkata) and labelled IST — a faithful conversion, not an invention.
 * Exported for the event builder's date preview (same formatting, one source of truth).
 */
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
  return `${day} · ${time} IST`;
}

/**
 * The overview model for the pilot's first screen: everything comes from the booking fixture, the
 * vendor catalog it references, and its own quote snapshot. Menu highlights follow the booking's
 * selected item IDs, in the order the host chose them — no invented dishes.
 */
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
    menuHighlights,
    totalEstimateLabel:
      snapshot == null
        ? 'Quote not calculated'
        : `Total Estimate: ${new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0
          }).format(snapshot.clientTotalPaise / 100)}`,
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
    equipmentLine: `${booking.equipment.chafingDishesSent} chafing dishes · ${booking.equipment.platesSent} plates · ${booking.equipment.servingUtensilsSent} serving utensils dispatched`
  };
}
