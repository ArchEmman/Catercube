import { calculateQuoteSnapshot, type BookingRecord, type QuoteConfig } from '@catercube/core';

export const PILOT_SANDBOX_QUOTE_CONFIG: QuoteConfig = {
  logisticsBasePaise: 250000,
  perGuestServicePaise: 15000,
  equipmentRentalPaise: 300000,
  taxRateBps: 1800,
  depositRateBps: 2500,
  internalVendorCommissionBps: 1200
};

export const DEMO_BOOKINGS: readonly BookingRecord[] = [
  {
    id: 'DEMO-BK-101',
    clientId: 'demo_client_1',
    vendorId: 'demo_vendor_spice',
    assignedFieldWorkerIds: ['demo_fw_1', 'demo_fw_2'],
    assignedSupervisorId: 'demo_sup_1',
    status: 'OPERATIONS_ASSIGNED',
    guestCount: 80,
    eventDateIso: '2026-12-18T13:00:00.000Z',
    city: 'Launch City (TBD)',
    safetyBrief: {
      hasAllergies: true,
      allergens: ['Peanuts', 'Tree Nuts'],
      dietaryPreferences: ['Jain-friendly counter'],
      freeTextNotes: 'Strict nut-free preparation; separate serving spoons for Jain counter.',
      vendorAcknowledgedAt: '2026-12-04T08:15:00.000Z',
      vendorAcknowledgedBy: 'demo_vendor_spice',
      fieldTeamReadConfirmedAt: '2026-12-04T09:00:00.000Z',
      fieldTeamReadConfirmedBy: 'demo_sup_1'
    },
    quoteSnapshot: calculateQuoteSnapshot(
      { menuSubtotalPaise: 7200000, guestCount: 80 },
      PILOT_SANDBOX_QUOTE_CONFIG
    ),
    auditLog: [
      {
        id: 'evt_1',
        bookingId: 'DEMO-BK-101',
        actorId: 'demo_vendor_spice',
        actorRole: 'vendor',
        action: 'status_transition:REQUESTED->VENDOR_ACCEPTED',
        fromStatus: 'REQUESTED',
        toStatus: 'VENDOR_ACCEPTED',
        timestamp: '2026-12-04T08:15:00.000Z',
        note: 'Acknowledged peanut/tree-nut allergy brief.'
      },
      {
        id: 'evt_2',
        bookingId: 'DEMO-BK-101',
        actorId: 'demo_admin_1',
        actorRole: 'admin',
        action: 'status_transition:VENDOR_ACCEPTED->OPERATIONS_ASSIGNED',
        fromStatus: 'VENDOR_ACCEPTED',
        toStatus: 'OPERATIONS_ASSIGNED',
        timestamp: '2026-12-04T09:00:00.000Z',
        note: 'Assigned 2 field staff + 1 supervisor.'
      }
    ]
  },
  {
    id: 'DEMO-BK-102',
    clientId: 'demo_client_2',
    vendorId: 'demo_vendor_coastal',
    assignedFieldWorkerIds: [],
    status: 'REQUESTED',
    guestCount: 40,
    eventDateIso: '2026-12-22T19:00:00.000Z',
    city: 'Launch City (TBD)',
    safetyBrief: {
      hasAllergies: true,
      allergens: ['Shellfish'],
      dietaryPreferences: ['Vegetarian'],
      freeTextNotes: 'Pure vegetarian event; zero cross-contact with seafood.'
    },
    quoteSnapshot: calculateQuoteSnapshot(
      { menuSubtotalPaise: 3600000, guestCount: 40 },
      PILOT_SANDBOX_QUOTE_CONFIG
    ),
    auditLog: []
  }
];

export function formatInrFromPaise(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(paise / 100);
}
