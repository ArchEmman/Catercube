import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import type { BookingStatus } from '@catercube/core';
import { SESSION_COOKIE_NAME, verifySignedSessionToken } from '@/lib/session';
import { executeBookingCommand, type BookingCommandPayload } from '@/lib/store';

const VALID_STATUSES: readonly BookingStatus[] = [
  'DRAFT',
  'REQUESTED',
  'VENDOR_ACCEPTED',
  'VENDOR_REJECTED',
  'OPERATIONS_ASSIGNED',
  'PICKUP_COMPLETED',
  'ARRIVED_AT_VENUE',
  'SERVING_STARTED',
  'EQUIPMENT_RETURNED',
  'CLOSED',
  'CANCELLED'
];

function parseCommandPayload(raw: unknown): BookingCommandPayload | null {
  if (typeof raw !== 'object' || raw === null || !('command' in raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  const note = typeof obj.note === 'string' && obj.note.trim() ? obj.note.trim().slice(0, 400) : undefined;

  switch (obj.command) {
    case 'acknowledge_vendor_allergy':
      return {
        command: 'acknowledge_vendor_allergy',
        ...(note !== undefined ? { note } : {})
      };
    case 'confirm_field_safety_brief':
      return {
        command: 'confirm_field_safety_brief',
        ...(note !== undefined ? { note } : {})
      };
    case 'assign_operations': {
      const a = obj.assignment;
      if (typeof a !== 'object' || a === null) return null;
      const aRec = a as Record<string, unknown>;
      if (
        !Array.isArray(aRec.fieldWorkerIds) ||
        !aRec.fieldWorkerIds.every((id) => typeof id === 'string') ||
        typeof aRec.supervisorId !== 'string' ||
        typeof aRec.vehicleLabel !== 'string' ||
        typeof aRec.equipment !== 'object' ||
        aRec.equipment === null
      ) {
        return null;
      }
      const eq = aRec.equipment as Record<string, unknown>;
      if (
        typeof eq.chafingDishesSent !== 'number' ||
        typeof eq.platesSent !== 'number' ||
        typeof eq.servingUtensilsSent !== 'number'
      ) {
        return null;
      }
      return {
        command: 'assign_operations',
        assignment: {
          fieldWorkerIds: aRec.fieldWorkerIds as string[],
          supervisorId: aRec.supervisorId,
          vehicleLabel: aRec.vehicleLabel,
          equipment: {
            chafingDishesSent: eq.chafingDishesSent,
            platesSent: eq.platesSent,
            servingUtensilsSent: eq.servingUtensilsSent
          }
        },
        ...(note !== undefined ? { note } : {})
      };
    }
    case 'transition_status': {
      if (
        typeof obj.toStatus !== 'string' ||
        !VALID_STATUSES.includes(obj.toStatus as BookingStatus)
      ) {
        return null;
      }
      let equipmentUpdate;
      if (typeof obj.equipmentUpdate === 'object' && obj.equipmentUpdate !== null) {
        const eq = obj.equipmentUpdate as Record<string, unknown>;
        equipmentUpdate = {
          ...(typeof eq.chafingDishesReturned === 'number'
            ? { chafingDishesReturned: eq.chafingDishesReturned }
            : {}),
          ...(typeof eq.platesReturned === 'number'
            ? { platesReturned: eq.platesReturned }
            : {}),
          ...(typeof eq.servingUtensilsReturned === 'number'
            ? { servingUtensilsReturned: eq.servingUtensilsReturned }
            : {}),
          ...(typeof eq.discrepancyNote === 'string' && eq.discrepancyNote.trim()
            ? { discrepancyNote: eq.discrepancyNote.trim().slice(0, 300) }
            : {})
        };
      }
      return {
        command: 'transition_status',
        toStatus: obj.toStatus as BookingStatus,
        ...(note !== undefined ? { note } : {}),
        ...(equipmentUpdate !== undefined ? { equipmentUpdate } : {})
      };
    }
    default:
      return null;
  }
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const cookieStore = await cookies();
  const principal = verifySignedSessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!principal) {
    return NextResponse.json(
      { error: 'Authentication required.' },
      { status: 401 }
    );
  }

  const { id } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = parseCommandPayload(body);
  if (!parsed) {
    return NextResponse.json(
      { error: 'Invalid booking command schema.' },
      { status: 400 }
    );
  }

  const outcome = executeBookingCommand(id, principal, parsed);
  if (!outcome.ok) {
    return NextResponse.json({ error: outcome.error }, { status: outcome.statusHttp });
  }

  return NextResponse.json({ booking: outcome.booking }, { status: 200 });
}
