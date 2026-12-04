import { authorizeAction, type BookingAction } from './authz.js';
import type { AuditEvent, BookingRecord, BookingStatus, Principal } from './types.js';

const ALLOWED_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  DRAFT: ['REQUESTED', 'CANCELLED'],
  REQUESTED: ['VENDOR_ACCEPTED', 'VENDOR_REJECTED', 'CANCELLED'],
  VENDOR_ACCEPTED: ['OPERATIONS_ASSIGNED', 'CANCELLED'],
  VENDOR_REJECTED: [],
  OPERATIONS_ASSIGNED: ['PICKUP_COMPLETED', 'CANCELLED'],
  PICKUP_COMPLETED: ['ARRIVED_AT_VENUE'],
  ARRIVED_AT_VENUE: ['SERVING_STARTED'],
  SERVING_STARTED: ['EQUIPMENT_RETURNED'],
  EQUIPMENT_RETURNED: ['CLOSED'],
  CLOSED: [],
  CANCELLED: []
};

function requiredActionForTransition(toStatus: BookingStatus): BookingAction {
  switch (toStatus) {
    case 'VENDOR_ACCEPTED':
    case 'VENDOR_REJECTED':
      return 'booking:vendor_decide';
    case 'OPERATIONS_ASSIGNED':
      return 'booking:assign_operations';
    case 'PICKUP_COMPLETED':
    case 'ARRIVED_AT_VENUE':
    case 'SERVING_STARTED':
    case 'EQUIPMENT_RETURNED':
      return 'booking:update_field_stage';
    case 'CLOSED':
      return 'booking:supervisor_signoff';
    case 'CANCELLED':
      return 'booking:cancel';
    default:
      return 'booking:read';
  }
}

export interface TransitionResult {
  ok: boolean;
  error?: string;
  booking?: BookingRecord;
}

export function transitionBookingStatus(
  booking: BookingRecord,
  toStatus: BookingStatus,
  actor: Principal,
  timestampIso: string,
  note?: string
): TransitionResult {
  const allowedNext = ALLOWED_TRANSITIONS[booking.status];
  if (!allowedNext.includes(toStatus)) {
    return {
      ok: false,
      error: `Invalid state transition from ${booking.status} to ${toStatus}.`
    };
  }

  const requiredAction = requiredActionForTransition(toStatus);
  const authz = authorizeAction(actor, requiredAction, booking);
  if (!authz.allowed) {
    return { ok: false, error: authz.reason };
  }

  // Safety invariant: vendor cannot accept without acknowledging dietary/allergy brief
  if (toStatus === 'VENDOR_ACCEPTED' && !booking.safetyBrief.vendorAcknowledgedAt) {
    return {
      ok: false,
      error: 'Safety invariant: vendor must acknowledge dietary/allergy brief before accepting.'
    };
  }

  // Safety invariant: serving cannot start without field team safety brief read confirmation
  if (toStatus === 'SERVING_STARTED' && !booking.safetyBrief.fieldTeamReadConfirmedAt) {
    return {
      ok: false,
      error:
        'Safety invariant: assigned field team must confirm reading the allergy/safety brief before serving.'
    };
  }

  const auditEvent: AuditEvent = {
    id: `evt_${booking.auditLog.length + 1}_${timestampIso}`,
    bookingId: booking.id,
    actorId: actor.id,
    actorRole: actor.role,
    action: `status_transition:${booking.status}->${toStatus}`,
    fromStatus: booking.status,
    toStatus,
    timestamp: timestampIso,
    ...(note !== undefined ? { note } : {})
  };

  return {
    ok: true,
    booking: {
      ...booking,
      status: toStatus,
      auditLog: [...booking.auditLog, auditEvent]
    }
  };
}
