export type Role = 'client' | 'vendor' | 'field_worker' | 'supervisor' | 'admin';

export interface Principal {
  id: string;
  name: string;
  role: Role;
  vendorId?: string;
  assignedBookingIds?: readonly string[];
}

export type BookingStatus =
  | 'DRAFT'
  | 'REQUESTED'
  | 'VENDOR_ACCEPTED'
  | 'VENDOR_REJECTED'
  | 'OPERATIONS_ASSIGNED'
  | 'PICKUP_COMPLETED'
  | 'ARRIVED_AT_VENUE'
  | 'SERVING_STARTED'
  | 'EQUIPMENT_RETURNED'
  | 'CLOSED'
  | 'CANCELLED';

export type PaymentStatus =
  | 'QUOTE_ONLY_SANDBOX'
  | 'DEPOSIT_PENDING_SANDBOX'
  | 'DEPOSIT_RECORDED_SANDBOX'
  | 'REFUND_PENDING_SANDBOX';

export type VendorVerificationStatus =
  | 'UNVERIFIED_DRAFT'
  | 'DOCUMENTS_UNDER_REVIEW'
  | 'VERIFIED_PILOT_PARTNER'
  | 'SUSPENDED';

export interface VendorMenuItem {
  id: string;
  name: string;
  category: 'Starter' | 'Main' | 'Bread & Rice' | 'Dessert' | 'Live Counter';
  dietaryType: 'veg' | 'jain_adaptable' | 'non_veg';
  perGuestPaise: number;
  declaredAllergens: readonly string[];
  customizationOptions: readonly string[];
}

export interface VendorCatalogRecord {
  id: string;
  displayName: string;
  city: string;
  cuisines: readonly string[];
  pureVegOnly: boolean;
  minGuests: number;
  maxGuests: number;
  leadTimeHours: number;
  verificationStatus: VendorVerificationStatus;
  verificationEvidenceNote: string;
  menuItems: readonly VendorMenuItem[];
}

export interface DietarySafetyBrief {
  hasAllergies: boolean;
  allergens: readonly string[];
  dietaryPreferences: readonly string[];
  freeTextNotes: string;
  isAmbiguousOrConflictFlagged?: boolean;
  vendorAcknowledgedAt?: string;
  vendorAcknowledgedBy?: string;
  fieldTeamReadConfirmedAt?: string;
  fieldTeamReadConfirmedBy?: string;
}

export type SafetyFlagSeverity = 'info' | 'attention' | 'critical';

export type SafetyFlagCode =
  | 'ALLERGY_DECLARED_WITHOUT_ALLERGEN'
  | 'ALLERGY_DENIED_IN_NOTES'
  | 'ALLERGEN_MENTIONED_IN_NOTES_NOT_DECLARED'
  | 'ALLERGENS_MENTIONED_WITH_NO_ALLERGY_DECLARED'
  | 'SELECTED_DISH_DECLARES_CLIENT_ALLERGEN'
  | 'DIETARY_TYPE_CONFLICT'
  | 'PREVIOUSLY_DECLARED_ALLERGEN_OMITTED'
  | 'NO_ALLERGEN_SAFETY_GUARANTEE';

/**
 * Deterministic, explainable safety observation produced by the shared core rule engine.
 * Flags are never medical advice and never assert that a dish is allergen-free.
 */
export interface SafetyFlag {
  id: string;
  code: SafetyFlagCode;
  severity: SafetyFlagSeverity;
  requiresClientAcknowledgement: boolean;
  message: string;
}

export interface TermsAcceptance {
  version: string;
  acceptedAt: string;
  acceptedBy: string;
}

export interface SafetyConflictAcknowledgement {
  acknowledgedBy: string;
  acknowledgedAt: string;
  acknowledgedFlagIds: readonly string[];
}

export interface EquipmentChecklist {
  chafingDishesSent: number;
  platesSent: number;
  servingUtensilsSent: number;
  chafingDishesReturned?: number;
  platesReturned?: number;
  servingUtensilsReturned?: number;
  discrepancyNote?: string;
}

export interface StageCheckpoint {
  stage:
    | 'PICKUP_CHECKLIST'
    | 'ARRIVAL_CHECKLIST'
    | 'SERVING_SAFETY_CHECK'
    | 'EQUIPMENT_RETURN_CHECK'
    | 'SUPERVISOR_SIGNOFF';
  recordedAt: string;
  recordedBy: string;
  actorRole: Role;
  summary: string;
  privateEvidenceRef?: string;
}

export interface AuditEvent {
  id: string;
  bookingId: string;
  actorId: string;
  actorRole: Role;
  action: string;
  fromStatus?: BookingStatus;
  toStatus?: BookingStatus;
  timestamp: string;
  note?: string;
}

export interface BookingRecord {
  id: string;
  clientId: string;
  vendorId: string;
  assignedFieldWorkerIds: readonly string[];
  assignedSupervisorId?: string;
  assignedVehicleLabel?: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  guestCount: number;
  eventDateIso: string;
  venueSummary: string;
  city: string;
  selectedMenuItemIds: readonly string[];
  /**
   * Client-chosen customization labels per menu item (operational instructions, e.g. "Jain").
   * Never used for pricing; prices come from the vendor catalog plus the server rate config.
   */
  selectedCustomizations?: Readonly<Record<string, readonly string[]>>;
  /**
   * When the client submitted the request. The vendor response clock starts here and stops once the
   * vendor decides or the booking is cancelled. Optional so older fixtures cannot be assumed healthy.
   */
  requestedAt?: string;
  safetyBrief: DietarySafetyBrief;
  /** Versioned record of the terms the client accepted at submission time. */
  termsAcceptance?: TermsAcceptance;
  /** Explicit client acknowledgement of safety conflicts detected at submission. */
  safetyConflictAcknowledgement?: SafetyConflictAcknowledgement;
  equipment: EquipmentChecklist;
  checkpoints: readonly StageCheckpoint[];
  quoteSnapshot: QuoteSnapshot;
  auditLog: readonly AuditEvent[];
}

/**
 * Role-minimized view returned to clients, vendors, and field workers
 * so internal settlement figures or other tenants' private details do not leak.
 */
export interface ScopedBookingView {
  id: string;
  clientId: string;
  vendorId: string;
  assignedFieldWorkerIds: readonly string[];
  assignedSupervisorId?: string;
  assignedVehicleLabel?: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  guestCount: number;
  eventDateIso: string;
  venueSummary: string;
  city: string;
  selectedMenuItemIds: readonly string[];
  selectedCustomizations?: Readonly<Record<string, readonly string[]>>;
  requestedAt?: string;
  safetyBrief: DietarySafetyBrief;
  termsAcceptance?: TermsAcceptance;
  safetyConflictAcknowledgement?: SafetyConflictAcknowledgement;
  equipment: EquipmentChecklist;
  checkpoints: readonly StageCheckpoint[];
  /** Redacts internal settlement fields for non-admin/non-vendor principals */
  quoteView: PublicQuoteView;
  /** Server-computed vendor response SLA; present so clients/vendors see the same clock as ops. */
  vendorResponseSla?: VendorResponseSla;
  auditLog: readonly AuditEvent[];
}

export interface PublicQuoteView {
  currency: 'INR';
  /** Price fields are omitted for field roles (least privilege), never zeroed. */
  menuSubtotalPaise?: number;
  logisticsPaise?: number;
  servingTeamPaise?: number;
  equipmentPaise?: number;
  subtotalBeforeTaxPaise?: number;
  taxPaise?: number;
  clientTotalPaise?: number;
  depositDuePaise?: number;
  balanceDuePaise?: number;
  internalVendorCommissionPaise?: number;
  internalVendorNetPayoutPaise?: number;
  isConfiguredRateNotice: string;
}

export interface QuoteConfig {
  /** Configurable rates in integer paise (INR * 100) — never hardcoded as approved policy */
  logisticsBasePaise: number;
  perGuestServicePaise: number;
  equipmentRentalPaise: number;
  taxRateBps: number; // e.g., 1800 = 18.00%
  depositRateBps: number; // e.g., 2500 = 25.00%
  internalVendorCommissionBps: number; // internal settlement only, not added to client total
}

export interface QuoteInput {
  menuSubtotalPaise: number;
  guestCount: number;
}

export interface QuoteSnapshot {
  currency: 'INR';
  menuSubtotalPaise: number;
  logisticsPaise: number;
  servingTeamPaise: number;
  equipmentPaise: number;
  subtotalBeforeTaxPaise: number;
  taxPaise: number;
  clientTotalPaise: number;
  depositDuePaise: number;
  balanceDuePaise: number;
  internalVendorCommissionPaise: number;
  internalVendorNetPayoutPaise: number;
  isConfiguredRateNotice: string;
}

/** ------------------------------------------------------------------ *
 * Vendor response SLA & operations escalation
 *
 * The policy below is deliberately a *configurable* structure, not an approved commercial or
 * legal promise. Response windows, breach consequences and vendor penalties are owner decisions
 * (`D-005` capacity/operations, `D-006` commercials). Core only computes state deterministically.
 * ------------------------------------------------------------------ */

export type VendorResponseSlaState =
  | 'NOT_APPLICABLE'
  | 'UNKNOWN'
  | 'ON_TRACK'
  | 'DUE_SOON'
  | 'OVERDUE'
  | 'BREACHED';

export interface VendorResponsePolicy {
  /** Window in which the vendor is expected to decide, measured from `requestedAt`. */
  responseWindowMinutes: number;
  /**
   * How long before the deadline the request becomes DUE_SOON, so operations can nudge the vendor.
   * Must be smaller than `responseWindowMinutes`.
   */
  dueSoonLeadMinutes: number;
  /**
   * Grace period after the deadline before the request is treated as BREACHED (needs an explicit
   * operations decision) rather than merely OVERDUE. Must be >= 0.
   */
  breachGraceMinutes: number;
  /** Shown to staff so the window is never mistaken for an approved service guarantee. */
  policyNotice: string;
}

export interface VendorResponseSla {
  state: VendorResponseSlaState;
  /** ISO timestamp of the decision deadline, when computable. */
  deadlineIso?: string;
  /** Minutes remaining (positive) or minutes overdue (negative), when computable. */
  minutesRemaining?: number;
  /** True when operations should act now (OVERDUE or BREACHED). */
  requiresOperationsAttention: boolean;
  /** Neutral, blame-free operational guidance for the current state. */
  guidance: string;
  /** Honest note when state is UNKNOWN/NOT_APPLICABLE. */
  reason?: string;
}

export type EscalationSeverity = 'warning' | 'critical';

export interface VendorResponseEscalation {
  bookingId: string;
  vendorId: string;
  clientId: string;
  severity: EscalationSeverity;
  slaState: VendorResponseSlaState;
  requestedAt?: string;
  deadlineIso?: string;
  minutesRemaining?: number;
  /** True when the vendor has acknowledged the allergy brief but still has not decided. */
  allergyBriefAcknowledged: boolean;
  /** True when the client declared a medical allergy — raises operational urgency, not fault. */
  hasDeclaredAllergy: boolean;
  summary: string;
  nextAction: string;
}
