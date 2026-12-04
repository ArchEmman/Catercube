import type { BookingRecord, Principal } from './types.js';

export type BookingAction =
  | 'booking:read'
  | 'booking:view_allergy_brief'
  | 'booking:vendor_decide'
  | 'booking:assign_operations'
  | 'booking:update_field_stage'
  | 'booking:supervisor_signoff'
  | 'booking:cancel';

export interface AuthzResult {
  allowed: boolean;
  reason: string;
}

/**
 * Deny-by-default server-side authorization check.
 * Enforces strict tenant, vendor, assignment, and role boundaries.
 */
export function authorizeAction(
  principal: Principal,
  action: BookingAction,
  booking: BookingRecord
): AuthzResult {
  if (principal.role === 'admin') {
    return { allowed: true, reason: 'Admin has scoped operational access (must be audited).' };
  }

  switch (action) {
    case 'booking:read': {
      if (principal.role === 'client' && booking.clientId === principal.id) {
        return { allowed: true, reason: 'Client owns booking.' };
      }
      if (principal.role === 'vendor' && principal.vendorId === booking.vendorId) {
        return { allowed: true, reason: 'Vendor owns booking.' };
      }
      if (
        principal.role === 'field_worker' &&
        booking.assignedFieldWorkerIds.includes(principal.id)
      ) {
        return { allowed: true, reason: 'Field worker is assigned to booking.' };
      }
      if (
        principal.role === 'supervisor' &&
        booking.assignedSupervisorId === principal.id
      ) {
        return { allowed: true, reason: 'Supervisor is assigned to booking.' };
      }
      return { allowed: false, reason: 'Denied: principal is not associated with this booking.' };
    }

    case 'booking:view_allergy_brief': {
      // Same strict boundary as read, but explicitly separated for auditability
      return authorizeAction(principal, 'booking:read', booking);
    }

    case 'booking:vendor_decide': {
      if (principal.role === 'vendor' && principal.vendorId === booking.vendorId) {
        return { allowed: true, reason: 'Assigned vendor may accept or reject.' };
      }
      return { allowed: false, reason: 'Denied: only the assigned vendor may decide.' };
    }

    case 'booking:assign_operations': {
      return { allowed: false, reason: 'Denied: only operations/admin may assign field teams.' };
    }

    case 'booking:update_field_stage': {
      if (
        principal.role === 'field_worker' &&
        booking.assignedFieldWorkerIds.includes(principal.id)
      ) {
        return { allowed: true, reason: 'Assigned field worker may update stage.' };
      }
      if (
        principal.role === 'supervisor' &&
        booking.assignedSupervisorId === principal.id
      ) {
        return { allowed: true, reason: 'Assigned supervisor may update stage.' };
      }
      return { allowed: false, reason: 'Denied: only assigned field team or supervisor may update stage.' };
    }

    case 'booking:supervisor_signoff': {
      if (
        principal.role === 'supervisor' &&
        booking.assignedSupervisorId === principal.id
      ) {
        return { allowed: true, reason: 'Assigned supervisor may sign off.' };
      }
      return { allowed: false, reason: 'Denied: only assigned supervisor or admin may sign off.' };
    }

    case 'booking:cancel': {
      if (principal.role === 'client' && booking.clientId === principal.id) {
        return { allowed: true, reason: 'Client may request cancellation of own booking.' };
      }
      return { allowed: false, reason: 'Denied: only booking client or admin may cancel.' };
    }

    default:
      return { allowed: false, reason: 'Denied by default.' };
  }
}
