import { authorizeAction, type BookingAction } from './authz.js';
import type {
  AuditEvent,
  BookingRecord,
  BookingStatus,
  EquipmentChecklist,
  Principal,
  StageCheckpoint
} from './types.js';

export const ALLOWED_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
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

export function acknowledgeVendorAllergyBrief(
  booking: BookingRecord,
  actor: Principal,
  timestampIso: string,
  note?: string
): TransitionResult {
  const authz = authorizeAction(actor, 'booking:vendor_acknowledge_allergy', booking);
  if (!authz.allowed) {
    return { ok: false, error: authz.reason };
  }
  if (booking.status !== 'REQUESTED') {
    return {
      ok: false,
      error: `Vendor allergy acknowledgment is only valid in REQUESTED status (current: ${booking.status}).`
    };
  }

  const auditEvent: AuditEvent = {
    id: `evt_${booking.auditLog.length + 1}_${timestampIso}`,
    bookingId: booking.id,
    actorId: actor.id,
    actorRole: actor.role,
    action: 'safety:vendor_acknowledged_allergy_brief',
    timestamp: timestampIso,
    ...(note !== undefined ? { note } : {})
  };

  return {
    ok: true,
    booking: {
      ...booking,
      safetyBrief: {
        ...booking.safetyBrief,
        vendorAcknowledgedAt: timestampIso,
        vendorAcknowledgedBy: actor.id
      },
      auditLog: [...booking.auditLog, auditEvent]
    }
  };
}

export function confirmFieldSafetyBriefRead(
  booking: BookingRecord,
  actor: Principal,
  timestampIso: string,
  note?: string
): TransitionResult {
  const authz = authorizeAction(actor, 'booking:field_confirm_safety_brief', booking);
  if (!authz.allowed) {
    return { ok: false, error: authz.reason };
  }
  if (
    booking.status !== 'OPERATIONS_ASSIGNED' &&
    booking.status !== 'PICKUP_COMPLETED' &&
    booking.status !== 'ARRIVED_AT_VENUE'
  ) {
    return {
      ok: false,
      error: `Field safety brief confirmation requires active field assignment (current: ${booking.status}).`
    };
  }

  const checkpoint: StageCheckpoint = {
    stage: 'SERVING_SAFETY_CHECK',
    recordedAt: timestampIso,
    recordedBy: actor.id,
    actorRole: actor.role,
    summary: note ?? 'Field team read and confirmed dietary & allergy separation protocol.'
  };

  const auditEvent: AuditEvent = {
    id: `evt_${booking.auditLog.length + 1}_${timestampIso}`,
    bookingId: booking.id,
    actorId: actor.id,
    actorRole: actor.role,
    action: 'safety:field_team_confirmed_safety_brief',
    timestamp: timestampIso,
    ...(note !== undefined ? { note } : {})
  };

  return {
    ok: true,
    booking: {
      ...booking,
      safetyBrief: {
        ...booking.safetyBrief,
        fieldTeamReadConfirmedAt: timestampIso,
        fieldTeamReadConfirmedBy: actor.id
      },
      checkpoints: [...booking.checkpoints, checkpoint],
      auditLog: [...booking.auditLog, auditEvent]
    }
  };
}

export interface OperationsAssignmentInput {
  fieldWorkerIds: readonly string[];
  supervisorId: string;
  vehicleLabel: string;
  equipment: EquipmentChecklist;
}

export function assignOperationsTeam(
  booking: BookingRecord,
  assignment: OperationsAssignmentInput,
  actor: Principal,
  timestampIso: string,
  note?: string
): TransitionResult {
  const authz = authorizeAction(actor, 'booking:assign_operations', booking);
  if (!authz.allowed) {
    return { ok: false, error: authz.reason };
  }
  if (booking.status !== 'VENDOR_ACCEPTED') {
    return {
      ok: false,
      error: `Operations team can only be assigned after VENDOR_ACCEPTED (current: ${booking.status}).`
    };
  }
  if (assignment.fieldWorkerIds.length === 0 || !assignment.supervisorId.trim()) {
    return {
      ok: false,
      error: 'Operations assignment requires at least one field worker and one supervisor.'
    };
  }

  const updated: BookingRecord = {
    ...booking,
    assignedFieldWorkerIds: [...assignment.fieldWorkerIds],
    assignedSupervisorId: assignment.supervisorId.trim(),
    assignedVehicleLabel: assignment.vehicleLabel.trim() || 'CaterCube Van (Unlabelled)',
    equipment: assignment.equipment
  };

  return transitionBookingStatus(
    updated,
    'OPERATIONS_ASSIGNED',
    actor,
    timestampIso,
    note ??
      `Assigned ${assignment.fieldWorkerIds.length} field staff, supervisor ${assignment.supervisorId}, vehicle ${assignment.vehicleLabel}.`
  );
}

export function transitionBookingStatus(
  booking: BookingRecord,
  toStatus: BookingStatus,
  actor: Principal,
  timestampIso: string,
  note?: string,
  equipmentUpdate?: Partial<EquipmentChecklist>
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

  // Operations invariant: cannot mark pickup completed without assigned supervisor & field staff
  if (
    toStatus === 'PICKUP_COMPLETED' &&
    (booking.assignedFieldWorkerIds.length === 0 || !booking.assignedSupervisorId)
  ) {
    return {
      ok: false,
      error: 'Operations invariant: field staff and supervisor must be assigned before pickup.'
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

  const nextEquipment: EquipmentChecklist = equipmentUpdate
    ? { ...booking.equipment, ...equipmentUpdate }
    : booking.equipment;

  // Equipment return invariant: return counts must be recorded when transitioning to EQUIPMENT_RETURNED,
  // and they must describe a physically possible return (S30 reconciliation slice): integer counts
  // that cannot exceed what was sent, with damaged items as a subset of what came back.
  if (toStatus === 'EQUIPMENT_RETURNED') {
    const returnedPairs: ReadonlyArray<[string, number | undefined, number]> = [
      ['plates', nextEquipment.platesReturned, nextEquipment.platesSent],
      ['chafing dishes', nextEquipment.chafingDishesReturned, nextEquipment.chafingDishesSent],
      ['serving utensil sets', nextEquipment.servingUtensilsReturned, nextEquipment.servingUtensilsSent]
    ];
    if (returnedPairs.some(([, returned]) => returned === undefined)) {
      return {
        ok: false,
        error:
          'Operations invariant: returned counts for plates, chafing dishes, and serving utensils are required before marking EQUIPMENT_RETURNED.'
      };
    }
    for (const [label, returned, sent] of returnedPairs) {
      if (!Number.isInteger(returned) || (returned as number) < 0) {
        return {
          ok: false,
          error: `Operations invariant: returned ${label} count must be a whole number of 0 or more.`
        };
      }
      if ((returned as number) > sent) {
        return {
          ok: false,
          error: `Operations invariant: returned ${label} count cannot exceed the ${sent} sent.`
        };
      }
    }
    const damagedPairs: ReadonlyArray<[string, number | undefined, number | undefined]> = [
      ['plates', nextEquipment.platesDamaged, nextEquipment.platesReturned],
      ['chafing dishes', nextEquipment.chafingDishesDamaged, nextEquipment.chafingDishesReturned],
      ['serving utensil sets', nextEquipment.servingUtensilsDamaged, nextEquipment.servingUtensilsReturned]
    ];
    for (const [label, damaged, returned] of damagedPairs) {
      if (damaged === undefined) continue;
      if (!Number.isInteger(damaged) || damaged < 0) {
        return {
          ok: false,
          error: `Operations invariant: damaged ${label} count must be a whole number of 0 or more.`
        };
      }
      if (returned === undefined || damaged > returned) {
        return {
          ok: false,
          error: `Operations invariant: damaged ${label} count cannot exceed the ${returned ?? 0} returned.`
        };
      }
    }
  }

  const checkpointStageMap: Partial<Record<BookingStatus, StageCheckpoint['stage']>> = {
    PICKUP_COMPLETED: 'PICKUP_CHECKLIST',
    ARRIVED_AT_VENUE: 'ARRIVAL_CHECKLIST',
    EQUIPMENT_RETURNED: 'EQUIPMENT_RETURN_CHECK',
    CLOSED: 'SUPERVISOR_SIGNOFF'
  };

  const mappedStage = checkpointStageMap[toStatus];
  const nextCheckpoints = mappedStage
    ? [
        ...booking.checkpoints,
        {
          stage: mappedStage,
          recordedAt: timestampIso,
          recordedBy: actor.id,
          actorRole: actor.role,
          summary: note ?? `Stage ${toStatus} recorded.`
        }
      ]
    : booking.checkpoints;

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
      equipment: nextEquipment,
      checkpoints: nextCheckpoints,
      auditLog: [...booking.auditLog, auditEvent]
    }
  };
}
