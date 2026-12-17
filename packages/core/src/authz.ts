import { computeVendorResponseSla, SANDBOX_VENDOR_RESPONSE_POLICY } from './sla.js';
import type {
  BookingRecord,
  Principal,
  PublicQuoteView,
  ScopedBookingView,
  VendorResponsePolicy
} from './types.js';

export type BookingAction =
  | 'booking:read'
  | 'booking:view_allergy_brief'
  | 'booking:vendor_acknowledge_allergy'
  | 'booking:vendor_decide'
  | 'booking:assign_operations'
  | 'booking:field_confirm_safety_brief'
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
      return authorizeAction(principal, 'booking:read', booking);
    }

    case 'booking:vendor_acknowledge_allergy':
    case 'booking:vendor_decide': {
      if (principal.role === 'vendor' && principal.vendorId === booking.vendorId) {
        return { allowed: true, reason: 'Assigned vendor may acknowledge safety brief and decide.' };
      }
      return { allowed: false, reason: 'Denied: only the assigned vendor may perform this action.' };
    }

    case 'booking:assign_operations': {
      return { allowed: false, reason: 'Denied: only operations/admin may assign field teams.' };
    }

    case 'booking:field_confirm_safety_brief':
    case 'booking:update_field_stage': {
      if (
        principal.role === 'field_worker' &&
        booking.assignedFieldWorkerIds.includes(principal.id)
      ) {
        return { allowed: true, reason: 'Assigned field worker may confirm safety brief and update stage.' };
      }
      if (
        principal.role === 'supervisor' &&
        booking.assignedSupervisorId === principal.id
      ) {
        return { allowed: true, reason: 'Assigned supervisor may confirm safety brief and update stage.' };
      }
      return {
        allowed: false,
        reason: 'Denied: only assigned field team or supervisor may update stage.'
      };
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

/**
 * Projects a BookingRecord to the least-privilege view permitted for `principal`.
 * Returns null if `principal` is not authorized to read the booking.
 */
export function projectBookingForPrincipal(
  principal: Principal,
  booking: BookingRecord,
  options?: { nowIso?: string; vendorResponsePolicy?: VendorResponsePolicy }
): ScopedBookingView | null {
  const canRead = authorizeAction(principal, 'booking:read', booking);
  if (!canRead.allowed) {
    return null;
  }

  const showVendorSettlement =
    principal.role === 'admin' ||
    (principal.role === 'vendor' && principal.vendorId === booking.vendorId);

  /**
   * Commercial detail (prices) is shared with the client who is paying, the owning vendor,
   * and internal admin. Field workers and supervisors get only what their task needs.
   * Prices are intentionally out of scope for field roles rather than displayed as zeroes.
   */
  const showCommercials =
    principal.role === 'admin' ||
    principal.role === 'client' ||
    (principal.role === 'vendor' && principal.vendorId === booking.vendorId);

  const quoteBase = {
    currency: booking.quoteSnapshot.currency,
    ...(showCommercials
      ? {
          menuSubtotalPaise: booking.quoteSnapshot.menuSubtotalPaise,
          logisticsPaise: booking.quoteSnapshot.logisticsPaise,
          servingTeamPaise: booking.quoteSnapshot.servingTeamPaise,
          equipmentPaise: booking.quoteSnapshot.equipmentPaise,
          subtotalBeforeTaxPaise: booking.quoteSnapshot.subtotalBeforeTaxPaise,
          taxPaise: booking.quoteSnapshot.taxPaise,
          clientTotalPaise: booking.quoteSnapshot.clientTotalPaise,
          depositDuePaise: booking.quoteSnapshot.depositDuePaise,
          balanceDuePaise: booking.quoteSnapshot.balanceDuePaise
        }
      : {}),
    isConfiguredRateNotice: showCommercials
      ? booking.quoteSnapshot.isConfiguredRateNotice
      : 'Client pricing is intentionally not shown to field roles; ask the supervisor for any billing question.',
    ...(showVendorSettlement
      ? {
          internalVendorCommissionPaise: booking.quoteSnapshot.internalVendorCommissionPaise,
          internalVendorNetPayoutPaise: booking.quoteSnapshot.internalVendorNetPayoutPaise
        }
      : {})
  } satisfies PublicQuoteView;

  const quoteView: PublicQuoteView = quoteBase;

  return {
    id: booking.id,
    clientId: booking.clientId,
    vendorId: booking.vendorId,
    assignedFieldWorkerIds: booking.assignedFieldWorkerIds,
    ...(booking.assignedSupervisorId !== undefined
      ? { assignedSupervisorId: booking.assignedSupervisorId }
      : {}),
    ...(booking.assignedVehicleLabel !== undefined
      ? { assignedVehicleLabel: booking.assignedVehicleLabel }
      : {}),
    status: booking.status,
    paymentStatus: booking.paymentStatus,
    guestCount: booking.guestCount,
    eventDateIso: booking.eventDateIso,
    venueSummary:
      principal.role === 'vendor'
        ? `${booking.city} (CaterCube pickup — exact client venue hidden from vendor)`
        : booking.venueSummary,
    city: booking.city,
    selectedMenuItemIds: booking.selectedMenuItemIds,
    ...(booking.selectedCustomizations !== undefined
      ? { selectedCustomizations: booking.selectedCustomizations }
      : {}),
    ...(booking.selectedSpecialRequests !== undefined
      ? { selectedSpecialRequests: booking.selectedSpecialRequests }
      : {}),
    ...(booking.requestedAt !== undefined ? { requestedAt: booking.requestedAt } : {}),
    safetyBrief: booking.safetyBrief,
    ...(booking.termsAcceptance !== undefined
      ? { termsAcceptance: booking.termsAcceptance }
      : {}),
    ...(booking.safetyConflictAcknowledgement !== undefined
      ? { safetyConflictAcknowledgement: booking.safetyConflictAcknowledgement }
      : {}),
    equipment: booking.equipment,
    checkpoints: booking.checkpoints,
    quoteView,
    vendorResponseSla: computeVendorResponseSla(
      booking,
      options?.nowIso ?? new Date().toISOString(),
      options?.vendorResponsePolicy ?? SANDBOX_VENDOR_RESPONSE_POLICY
    ),
    auditLog: booking.auditLog
  };
}
