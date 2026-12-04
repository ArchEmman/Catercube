export type Role = 'client' | 'vendor' | 'field_worker' | 'supervisor' | 'admin';

export interface Principal {
  id: string;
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

export interface DietarySafetyBrief {
  hasAllergies: boolean;
  allergens: readonly string[];
  dietaryPreferences: readonly string[];
  freeTextNotes: string;
  vendorAcknowledgedAt?: string;
  vendorAcknowledgedBy?: string;
  fieldTeamReadConfirmedAt?: string;
  fieldTeamReadConfirmedBy?: string;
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
  status: BookingStatus;
  guestCount: number;
  eventDateIso: string;
  city: string;
  safetyBrief: DietarySafetyBrief;
  quoteSnapshot: QuoteSnapshot;
  auditLog: readonly AuditEvent[];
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
