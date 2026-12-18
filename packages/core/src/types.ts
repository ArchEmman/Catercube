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

/**
 * Payment lifecycle for the sandbox.
 *
 * Every value is suffixed `_SANDBOX` on purpose: a payment state that can be mistaken for a real
 * capture is a safety problem, not a naming preference. `D-006` (fees/tax/refund terms) and `D-007`
 * (provider) are unresolved, so this models the *mechanics* of a deposit and refund without claiming
 * any approved commercial terms.
 *
 * Note `REFUNDED_SANDBOX` and `DEPOSIT_FAILED_SANDBOX` were added in Session 6 by extending this
 * union; no existing value was renamed, so fixtures and records stay valid.
 */
export type PaymentStatus =
  | 'QUOTE_ONLY_SANDBOX'
  | 'DEPOSIT_PENDING_SANDBOX'
  /**
   * Deposit collected, but CaterCube has NOT confirmed it can fulfil the order.
   *
   * Checkout deliberately precedes caterer/field-team capacity review (`D-021`). This state exists so
   * that "we took your money" is never rendered as "your booking is confirmed" — the review is still
   * outstanding and the order can still end in a refund.
   */
  | 'DEPOSIT_HELD_PENDING_REVIEW_SANDBOX'
  | 'DEPOSIT_RECORDED_SANDBOX'
  | 'DEPOSIT_FAILED_SANDBOX'
  | 'REFUND_PENDING_SANDBOX'
  | 'REFUNDED_SANDBOX';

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
  /**
   * Allergy entries in the client's OWN words (V1 findings round 2). These are user-reported
   * text, never canonical allergen labels: `allergens` above stays the only recognized channel
   * and the rule engine never treats these as verified declarations. They ride the brief so the
   * caterer and field team see them before acknowledgement, with no allergen-free or
   * menu-safety-check implication.
   */
  customReportedAllergies?: readonly string[];
  /**
   * Dietary entries in the client's OWN words — separate from the fixed `dietaryPreferences`
   * list above (same honesty rules as `customReportedAllergies`).
   */
  customReportedDietary?: readonly string[];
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
  | 'ALLERGEN_MENTIONED_IN_DISH_REQUEST'
  | 'USER_REPORTED_ALLERGY_UNVERIFIED'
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
  /** Items that came back but are damaged; damaged ⊆ returned (S30 reconciliation slice). */
  chafingDishesDamaged?: number;
  platesDamaged?: number;
  servingUtensilsDamaged?: number;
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
   * Per-dish free-text SPECIAL REQUESTS in the client's own words (V1 findings round 2), e.g.
   * "no garnish". Deliberately distinct from `selectedCustomizations`: customization options are
   * agreed choices validated against the caterer's declared list, while these are REQUESTS the
   * caterer must confirm — they are never treated as agreed modifications, never affect pricing,
   * and never bypass the declared-options rule.
   */
  selectedSpecialRequests?: Readonly<Record<string, string>>;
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
  /** Per-dish special requests awaiting caterer confirmation — see `BookingRecord`. */
  selectedSpecialRequests?: Readonly<Record<string, string>>;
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

/* ------------------------------------------------------------------------------------------------
 * Payment records (sandbox only)
 *
 * Deliberately small and append-only. There is no card data anywhere in these types, and no field
 * that could hold a real payment credential: the sandbox provider reference is an opaque synthetic
 * string, never a token that could be used against a live provider.
 * ---------------------------------------------------------------------------------------------- */

/** Deposit first, refund second. Refunds without a recorded deposit are invalid. */
export type PaymentPurpose = 'DEPOSIT' | 'REFUND';

/**
 * Provider-side event types a real webhook would deliver.
 *
 * Only the minimum needed to model pending → settled/failed → refunded. Real providers (Razorpay,
 * Cashfree, PayU, PhonePe) each use their own vocabulary; mapping to this set is exactly the adapter
 * work `D-007` will require, and is **not** done here.
 */
export type SandboxPaymentEventType =
  | 'payment.authorized'
  | 'payment.captured'
  | 'payment.failed'
  | 'refund.processed'
  | 'refund.failed';

/**
 * A single provider event, as it would arrive on a webhook endpoint.
 *
 * `amountPaise` and `currency` are mandatory and are checked against the order: a webhook that
 * reports a different amount than the server recorded must never be applied, because accepting it
 * would mean settling an order for an amount the system never authorised.
 */
export interface SandboxPaymentEvent {
  /** Provider event id — the dedupe key for replay protection. */
  providerEventId: string;
  /** Which booking this event claims to concern. */
  bookingId: string;
  /** The server-issued intent this event is about. */
  paymentIntentId: string;
  type: SandboxPaymentEventType;
  amountPaise: number;
  currency: string;
  /** Provider-side occurrence time; used for out-of-order detection. */
  occurredAtIso: string;
  /** Opaque synthetic provider reference. Never a live token. */
  providerReference: string;
}

/** Lifecycle of one intent. `FAILED` and `REFUNDED` are terminal. */
export type PaymentIntentStatus =
  | 'CREATED'
  | 'PENDING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'REFUNDED';

export interface PaymentIntentRecord {
  id: string;
  bookingId: string;
  purpose: PaymentPurpose;
  /** Server-computed amount; never taken from the client request. */
  amountPaise: number;
  currency: 'INR';
  status: PaymentIntentStatus;
  /** Idempotency key so a retried create cannot open a second intent. */
  idempotencyKey: string;
  createdAtIso: string;
  updatedAtIso: string;
  /**
   * Applied event ids, in order. Presence here is what makes replay and duplicate delivery safe.
   */
  appliedEventIds: readonly string[];
  /** Timestamp of the last applied event, for out-of-order detection. */
  lastEventAtIso?: string;
  /** Opaque synthetic provider reference for the intent, never a live credential. */
  providerReference?: string;
  /** Populated when status is FAILED, for retry UI. */
  failureReason?: string;
}
