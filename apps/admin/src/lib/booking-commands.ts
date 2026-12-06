/**
 * D-012 — booking action command parsing (moved verbatim from the actions route, Session 17).
 *
 * The parser is pure and now lives in a lib so the API boundary can be unit-tested without a Next
 * request scope: the route file imports `next/server` and `cookies()` and therefore cannot be
 * imported by `node --test`. Nothing here was rewritten — the schema rules are byte-identical to
 * what shipped with the route, and `executeBookingCommand()` + `authorizeAction()` remain the only
 * authorization/lifecycle authorities. Any field a client sends beyond the ones read below is
 * simply dropped — including any attempt to supply a role, actor id or tenant.
 */

import type { BookingStatus } from '@catercube/core';
import type { BookingCommandPayload } from './store.ts';

export const VALID_STATUSES: readonly BookingStatus[] = [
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

export function parseCommandPayload(raw: unknown): BookingCommandPayload | null {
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
