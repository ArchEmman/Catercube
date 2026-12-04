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
  safetyBrief: DietarySafetyBrief;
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
  safetyBrief: DietarySafetyBrief;
  equipment: EquipmentChecklist;
  checkpoints: readonly StageCheckpoint[];
  /** Redacts internal settlement fields for non-admin/non-vendor principals */
  quoteView: PublicQuoteView;
  auditLog: readonly AuditEvent[];
}

export interface PublicQuoteView {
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
