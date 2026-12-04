import {
  acknowledgeVendorAllergyBrief,
  assignOperationsTeam,
  confirmFieldSafetyBriefRead,
  createBookingRequest,
  createInitialDemoBookings,
  DEMO_VENDORS,
  buildEscalationQueue,
  evaluateDietarySafety,
  normalizeAllergenInput,
  PILOT_SANDBOX_QUOTE_CONFIG,
  projectBookingForPrincipal,
  transitionBookingStatus,
  type BookingRecord,
  type BookingRequestInput,
  type BookingStatus,
  type CreatedBookingResult,
  type DietarySafetyBrief,
  type EquipmentChecklist,
  type OperationsAssignmentInput,
  type Principal,
  type QuoteConfig,
  type SafetyFlag,
  type ScopedBookingView,
  type VendorCatalogRecord,
  type VendorResponseEscalation,
  type VendorResponsePolicy,
  type VendorVerificationStatus
} from '@catercube/core';

interface SandboxState {
  bookings: Map<string, BookingRecord>;
  vendors: Map<string, VendorCatalogRecord>;
  /** (clientId, requestKey) -> bookingId, for idempotent booking submission. */
  requestKeys: Map<string, string>;
  /** clientId -> first allergen set the client declared, to prevent silent safety-data loss. */
  clientDeclaredAllergens: Map<string, readonly string[]>;
  /** clientId -> recent submission timestamps (ms) for sandbox abuse throttling. */
  submissionTimestamps: Map<string, number[]>;
  bookingSequence: number;
}

const globalForSandbox = globalThis as unknown as {
  __catercubeSandboxState?: SandboxState;
};

/** Sandbox-only abuse throttle. Production requires a shared rate-limit store. */
export const SANDBOX_MAX_SUBMISSIONS_PER_10_MINUTES = 10;
const SUBMISSION_WINDOW_MS = 10 * 60 * 1000;

function createFreshState(): SandboxState {
  const bookings = new Map<string, BookingRecord>();
  for (const b of createInitialDemoBookings()) {
    bookings.set(b.id, b);
  }
  const vendors = new Map<string, VendorCatalogRecord>();
  for (const v of DEMO_VENDORS) {
    vendors.set(v.id, v);
  }
  const clientDeclaredAllergens = new Map<string, readonly string[]>();
  for (const booking of bookings.values()) {
    if (booking.safetyBrief.allergens.length > 0) {
      clientDeclaredAllergens.set(booking.clientId, booking.safetyBrief.allergens);
    }
  }
  return {
    bookings,
    vendors,
    requestKeys: new Map(),
    clientDeclaredAllergens,
    submissionTimestamps: new Map(),
    bookingSequence: 1000
  };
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

function requestKeyIndex(clientId: string, requestKey: string): string {
  return `${clientId}::${requestKey}`;
}

export function listScopedBookingsForPrincipal(
  principal: Principal,
  nowIso: string = new Date().toISOString()
): ScopedBookingView[] {
  const state = getState();
  const visible: ScopedBookingView[] = [];
  for (const booking of state.bookings.values()) {
    // A single clock value for the whole read keeps every SLA on one page consistent.
    const projected = projectBookingForPrincipal(principal, booking, { nowIso });
    if (projected) {
      visible.push(projected);
    }
  }
  return visible.sort((a, b) => (a.eventDateIso < b.eventDateIso ? -1 : 1));
}

/**
 * Operations escalation queue (vendor response overdue/breached).
 * Admin-only: this aggregates across caterers, so any other role would learn about bookings that
 * are not theirs. The check lives here as well as in the route (defence in depth).
 */
export function listEscalationsForPrincipal(
  principal: Principal,
  nowIso: string = new Date().toISOString(),
  policy?: VendorResponsePolicy
): { ok: true; escalations: VendorResponseEscalation[] } | { ok: false; statusHttp: number; error: string } {
  if (principal.role !== 'admin') {
    return {
      ok: false,
      statusHttp: 403,
      error: 'Denied: only internal operations admin may view the escalation queue.'
    };
  }
  const state = getState();
  const all = Array.from(state.bookings.values());
  return {
    ok: true,
    escalations: buildEscalationQueue(all, nowIso, policy)
  };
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

export interface VendorSafetyPreview {
  vendorId: string;
  vendorName: string;
  flags: readonly SafetyFlag[];
  requiresAcknowledgement: boolean;
  acknowledgementFlagIds: readonly string[];
  menuItemAllergens: Readonly<Record<string, readonly string[]>>;
  dietaryPreferences: readonly string[];
}

export type PreviewInput = Pick<
  BookingRequestInput,
  'vendorId' | 'menuSelections' | 'hasAllergies' | 'allergens' | 'dietaryPreferences' | 'freeTextNotes'
>;

/**
 * Runs the same deterministic safety engine used at submission so the UI can show exactly the
 * conflicts the server will require the client to acknowledge. No booking is created.
 */
export function previewBookingSafety(
  input: PreviewInput,
  clientId?: string
): VendorSafetyPreview | null {
  const state = getState();
  const vendor = state.vendors.get(input.vendorId);
  if (!vendor) return null;
  const items = vendor.menuItems.filter((item) =>
    input.menuSelections.some((sel) => sel.menuItemId === item.id)
  );
  const { accepted } = normalizeAllergenInput(input.allergens);
  const prior = clientId ? state.clientDeclaredAllergens.get(clientId) : undefined;
  const evaluation = evaluateDietarySafety({
    vendorPureVegOnly: vendor.pureVegOnly,
    selectedMenuItems: items,
    hasAllergies: input.hasAllergies,
    declaredAllergens: accepted,
    dietaryPreferences: input.dietaryPreferences,
    freeTextNotes: input.freeTextNotes,
    ...(prior ? { previouslyDeclaredAllergens: prior } : {})
  });
  return {
    vendorId: vendor.id,
    vendorName: vendor.displayName,
    flags: evaluation.flags,
    requiresAcknowledgement: evaluation.requiresClientAcknowledgement,
    acknowledgementFlagIds: evaluation.acknowledgementFlagIds,
    menuItemAllergens: Object.fromEntries(
      items.map((item) => [item.id, item.declaredAllergens])
    ),
    dietaryPreferences: input.dietaryPreferences
  };
}

export interface CreateBookingOutcome {
  ok: boolean;
  statusHttp: number;
  created?: boolean;
  error?: string;
  fieldErrors?: Readonly<Record<string, string>>;
  booking?: ScopedBookingView;
}

export function getQuoteConfig(): QuoteConfig {
  // Sandbox config only. Production rates/tax/deposit terms remain unapproved (D-006).
  return PILOT_SANDBOX_QUOTE_CONFIG;
}

export function createClientBookingRequest(
  principal: Principal,
  input: BookingRequestInput,
  nowIso: string = new Date().toISOString()
): CreateBookingOutcome {
  if (principal.role !== 'client') {
    return {
      ok: false,
      statusHttp: 403,
      error: 'Denied: only a client account may create a booking request.'
    };
  }
  if (input.clientId !== principal.id) {
    return { ok: false, statusHttp: 403, error: 'Denied: clientId mismatch.' };
  }

  const state = getState();

  // Idempotent replay of an accepted submission.
  const existingId = state.requestKeys.get(requestKeyIndex(principal.id, input.requestKey.trim()));
  if (existingId) {
    const existing = state.bookings.get(existingId);
    if (existing) {
      const projected = projectBookingForPrincipal(principal, existing);
      if (!projected) {
        return { ok: false, statusHttp: 403, error: 'Denied: cannot read booking.' };
      }
      return { ok: true, statusHttp: 200, created: false, booking: projected };
    }
  }

  // Sandbox rate limit (per authenticated principal).
  const nowMs = Date.parse(nowIso);
  const recent = (state.submissionTimestamps.get(principal.id) ?? []).filter(
    (ts) => nowMs - ts < SUBMISSION_WINDOW_MS
  );
  if (recent.length >= SANDBOX_MAX_SUBMISSIONS_PER_10_MINUTES) {
    state.submissionTimestamps.set(principal.id, recent);
    return {
      ok: false,
      statusHttp: 429,
      error:
        'Too many booking requests in a short period. Wait a few minutes or contact operations support.'
    };
  }

  const vendor = state.vendors.get(input.vendorId);
  const bookingId = `BK-${state.bookingSequence + 1}`;

  const result: CreatedBookingResult = createBookingRequest(input, {
    principal,
    vendor,
    quoteConfig: getQuoteConfig(),
    nowIso,
    bookingId,
    ...(() => {
      const prior = state.clientDeclaredAllergens.get(principal.id);
      return prior ? { previousDeclaredAllergens: prior } : {};
    })(),
    findExistingByRequestKey: (clientId, key) => {
      const id = state.requestKeys.get(requestKeyIndex(clientId, key.trim()));
      return id ? state.bookings.get(id) : undefined;
    }
  });

  if (!result.ok || !result.booking) {
    const isDenied = (result.error ?? '').startsWith('Denied:');
    return {
      ok: false,
      statusHttp: isDenied ? 403 : 422,
      error: result.error ?? 'Booking request rejected.',
      ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {})
    };
  }

  // Persist
  state.bookingSequence += 1;
  state.bookings.set(result.booking.id, result.booking);
  state.requestKeys.set(
    requestKeyIndex(principal.id, input.requestKey.trim()),
    result.booking.id
  );
  const declared = result.booking.safetyBrief.allergens;
  if (declared.length > 0) {
    const prior = state.clientDeclaredAllergens.get(principal.id) ?? [];
    // Sorted + de-duplicated so acknowledgement flag ids are stable across submissions.
    state.clientDeclaredAllergens.set(
      principal.id,
      [...new Set([...prior, ...declared])].sort((a, b) => a.localeCompare(b))
    );
  }
  state.submissionTimestamps.set(principal.id, [...recent, nowMs]);

  const projected = projectBookingForPrincipal(principal, result.booking);
  if (!projected) {
    return { ok: false, statusHttp: 403, error: 'Denied: cannot read created booking.' };
  }
  return { ok: true, statusHttp: 201, created: result.created ?? true, booking: projected };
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

/** Test/review helper: read a booking's stored safety brief without role projection. */
export function getRawBookingForReview(bookingId: string): BookingRecord | undefined {
  return getState().bookings.get(bookingId);
}

export type { DietarySafetyBrief };
