import {
  acknowledgeVendorAllergyBrief,
  assignOperationsTeam,
  confirmFieldSafetyBriefRead,
  createInitialDemoBookings,
  DEMO_VENDORS,
  projectBookingForPrincipal,
  transitionBookingStatus,
  type BookingRecord,
  type BookingStatus,
  type EquipmentChecklist,
  type OperationsAssignmentInput,
  type Principal,
  type ScopedBookingView,
  type VendorCatalogRecord,
  type VendorVerificationStatus
} from '@catercube/core';

interface SandboxState {
  bookings: Map<string, BookingRecord>;
  vendors: Map<string, VendorCatalogRecord>;
}

const globalForSandbox = globalThis as unknown as {
  __catercubeSandboxState?: SandboxState;
};

function createFreshState(): SandboxState {
  const bookings = new Map<string, BookingRecord>();
  for (const b of createInitialDemoBookings()) {
    bookings.set(b.id, b);
  }
  const vendors = new Map<string, VendorCatalogRecord>();
  for (const v of DEMO_VENDORS) {
    vendors.set(v.id, v);
  }
  return { bookings, vendors };
}

function getState(): SandboxState {
  if (!globalForSandbox.__catercubeSandboxState) {
    globalForSandbox.__catercubeSandboxState = createFreshState();
  }
  return globalForSandbox.__catercubeSandboxState;
}

export function resetSandboxState(): void {
  globalForSandbox.__catercubeSandboxState = createFreshState();
}

export function listScopedBookingsForPrincipal(principal: Principal): ScopedBookingView[] {
  const state = getState();
  const visible: ScopedBookingView[] = [];
  for (const booking of state.bookings.values()) {
    const projected = projectBookingForPrincipal(principal, booking);
    if (projected) {
      visible.push(projected);
    }
  }
  return visible;
}

export function listVendorsForPrincipal(principal: Principal): VendorCatalogRecord[] {
  const state = getState();
  const all = Array.from(state.vendors.values());
  if (principal.role === 'vendor') {
    return all.filter((v) => v.id === principal.vendorId);
  }
  if (principal.role === 'client') {
    // Clients only discover verified pilot partners in discovery
    return all.filter((v) => v.verificationStatus === 'VERIFIED_PILOT_PARTNER');
  }
  return all;
}

export type BookingCommandPayload =
  | {
      command: 'acknowledge_vendor_allergy';
      note?: string;
    }
  | {
      command: 'confirm_field_safety_brief';
      note?: string;
    }
  | {
      command: 'assign_operations';
      assignment: OperationsAssignmentInput;
      note?: string;
    }
  | {
      command: 'transition_status';
      toStatus: BookingStatus;
      note?: string;
      equipmentUpdate?: Partial<EquipmentChecklist>;
    };

export interface CommandOutcome {
  ok: boolean;
  statusHttp: number;
  error?: string;
  booking?: ScopedBookingView;
}

export function executeBookingCommand(
  bookingId: string,
  principal: Principal,
  payload: BookingCommandPayload,
  nowIso: string = new Date().toISOString()
): CommandOutcome {
  const state = getState();
  const existing = state.bookings.get(bookingId);
  if (!existing) {
    return { ok: false, statusHttp: 404, error: `Booking ${bookingId} not found.` };
  }

  let res;
  switch (payload.command) {
    case 'acknowledge_vendor_allergy':
      res = acknowledgeVendorAllergyBrief(existing, principal, nowIso, payload.note);
      break;
    case 'confirm_field_safety_brief':
      res = confirmFieldSafetyBriefRead(existing, principal, nowIso, payload.note);
      break;
    case 'assign_operations':
      res = assignOperationsTeam(
        existing,
        payload.assignment,
        principal,
        nowIso,
        payload.note
      );
      break;
    case 'transition_status':
      res = transitionBookingStatus(
        existing,
        payload.toStatus,
        principal,
        nowIso,
        payload.note,
        payload.equipmentUpdate
      );
      break;
    default:
      return { ok: false, statusHttp: 400, error: 'Unsupported booking command.' };
  }

  if (!res.ok || !res.booking) {
    const isForbidden = (res.error ?? '').startsWith('Denied:');
    return {
      ok: false,
      statusHttp: isForbidden ? 403 : 422,
      error: res.error ?? 'Booking mutation rejected.'
    };
  }

  state.bookings.set(bookingId, res.booking);
  const projected = projectBookingForPrincipal(principal, res.booking);
  if (!projected) {
    return { ok: false, statusHttp: 403, error: 'Denied: cannot read updated booking.' };
  }
  return {
    ok: true,
    statusHttp: 200,
    booking: projected
  };
}

export function updateVendorVerificationByAdmin(
  vendorId: string,
  principal: Principal,
  verificationStatus: VendorVerificationStatus,
  verificationEvidenceNote: string
): { ok: boolean; statusHttp: number; error?: string; vendor?: VendorCatalogRecord } {
  if (principal.role !== 'admin') {
    return {
      ok: false,
      statusHttp: 403,
      error: 'Denied: only internal admin may modify vendor verification status.'
    };
  }
  if (!verificationEvidenceNote.trim()) {
    return {
      ok: false,
      statusHttp: 422,
      error: 'Verification evidence note is required — never display a verified badge without recorded evidence.'
    };
  }
  const state = getState();
  const existing = state.vendors.get(vendorId);
  if (!existing) {
    return { ok: false, statusHttp: 404, error: `Vendor ${vendorId} not found.` };
  }
  const updated: VendorCatalogRecord = {
    ...existing,
    verificationStatus,
    verificationEvidenceNote: verificationEvidenceNote.trim()
  };
  state.vendors.set(vendorId, updated);
  return { ok: true, statusHttp: 200, vendor: updated };
}
