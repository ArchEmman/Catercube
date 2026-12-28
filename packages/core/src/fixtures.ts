import { calculateQuoteSnapshot } from './pricing.js';
import type {
  BookingRecord,
  Principal,
  QuoteConfig,
  VendorCatalogRecord
} from './types.js';

export const PILOT_SANDBOX_QUOTE_CONFIG: QuoteConfig = {
  logisticsBasePaise: 250000, // ₹2,500 sandbox value
  perGuestServicePaise: 15000, // ₹150/guest sandbox value
  equipmentRentalPaise: 300000, // ₹3,000 sandbox value
  taxRateBps: 1800, // 18.00% illustrative sandbox value
  depositRateBps: 2500, // 25.00% illustrative sandbox value
  internalVendorCommissionBps: 1200 // 12.00% internal settlement sandbox value
};

export const DEMO_PRINCIPALS: readonly Principal[] = [
  {
    id: 'demo_admin_1',
    name: 'Asha Nair (Internal Ops Lead)',
    role: 'admin'
  },
  {
    id: 'demo_sup_1',
    name: 'Rohan Kulkarni (Field Supervisor)',
    role: 'supervisor'
  },
  {
    id: 'demo_fw_1',
    name: 'Karthik Rao (Pickup & Service Crew)',
    role: 'field_worker'
  },
  {
    id: 'demo_vendor_user_1',
    name: 'Meera Joshi (Dakshin Hearth Kitchens)',
    role: 'vendor',
    vendorId: 'demo_vendor_spice'
  },
  {
    id: 'demo_vendor_user_2',
    name: 'Vikram Menon (Konkan Leaf Caterers)',
    role: 'vendor',
    vendorId: 'demo_vendor_coastal'
  },
  {
    id: 'demo_client_1',
    name: 'Priya Sharma (Event Host)',
    role: 'client'
  },
  {
    id: 'demo_client_2',
    name: 'Arjun Verma (Event Host)',
    role: 'client'
  }
];

export const DEMO_VENDORS: readonly VendorCatalogRecord[] = [
  {
    id: 'demo_vendor_spice',
    displayName: 'Dakshin Hearth Kitchens (Synthetic Fixture)',
    city: 'Pilot City — India (TBD)',
    cuisines: ['South Indian Festive', 'North Indian Banquet', 'Jain Counter'],
    pureVegOnly: true,
    minGuests: 30,
    maxGuests: 250,
    leadTimeHours: 48,
    verificationStatus: 'VERIFIED_PILOT_PARTNER',
    verificationEvidenceNote:
      'Synthetic pilot fixture: kitchen hygiene inspection & FSSAI doc placeholder verified in sandbox.',
    menuItems: [
      {
        id: 'item_paneer_tikka',
        name: 'Charcoal Paneer Tikka Skewers',
        category: 'Starter',
        dietaryType: 'jain_adaptable',
        perGuestPaise: 22000,
        declaredAllergens: ['Dairy'],
        customizationOptions: ['Jain (no onion/garlic)', 'Low spice']
      },
      {
        id: 'item_avial_stew',
        name: 'Heirloom Vegetable Avial & Appam',
        category: 'Main',
        dietaryType: 'veg',
        perGuestPaise: 34000,
        declaredAllergens: ['Coconut', 'Dairy'],
        customizationOptions: ['Dairy-free coconut curd']
      },
      {
        id: 'item_dal_makhani',
        name: 'Slow-Simmered Black Dal & Saffron Pulao',
        category: 'Bread & Rice',
        dietaryType: 'veg',
        perGuestPaise: 24000,
        declaredAllergens: ['Dairy'],
        customizationOptions: ['Ghee on side']
      },
      {
        id: 'item_elaneer_payasam',
        name: 'Tender Coconut Payasam (Nut-Free Option)',
        category: 'Dessert',
        dietaryType: 'veg',
        perGuestPaise: 15000,
        declaredAllergens: ['Dairy', 'Tree Nuts (optional garnish)'],
        customizationOptions: ['Omit all tree nuts / garnish strictly separate']
      }
    ]
  },
  {
    id: 'demo_vendor_coastal',
    displayName: 'Konkan Leaf & Heritage Caterers (Synthetic Fixture)',
    city: 'Pilot City — India (TBD)',
    cuisines: ['Coastal Indian', 'Contemporary Regional'],
    pureVegOnly: false,
    minGuests: 25,
    maxGuests: 180,
    leadTimeHours: 72,
    verificationStatus: 'DOCUMENTS_UNDER_REVIEW',
    verificationEvidenceNote:
      'Synthetic fixture: FSSAI & fire-safety certificate renewal awaiting admin sign-off (unverified badge shown honestly).',
    menuItems: [
      {
        id: 'item_solkadhi_bites',
        name: 'Kokum Solkadhi & Crispy Lotus Stem',
        category: 'Starter',
        dietaryType: 'veg',
        perGuestPaise: 21000,
        declaredAllergens: ['Coconut'],
        customizationOptions: ['No green chili']
      },
      {
        id: 'item_malabar_curry',
        name: 'Malabar Roast Vegetable Curry & Parotta',
        category: 'Main',
        dietaryType: 'veg',
        perGuestPaise: 36000,
        declaredAllergens: ['Gluten', 'Coconut'],
        customizationOptions: ['Rice flour bhakri substitute']
      },
      {
        id: 'item_moong_halwa',
        name: 'Warm Moong Dal Halwa',
        category: 'Dessert',
        dietaryType: 'veg',
        perGuestPaise: 18000,
        declaredAllergens: ['Dairy', 'Tree Nuts'],
        customizationOptions: ['Nut-free batch']
      }
    ]
  }
];

export function createInitialDemoBookings(): BookingRecord[] {
  return [
    {
      id: 'DEMO-BK-101',
      clientId: 'demo_client_1',
      requestedAt: '2026-12-04T08:10:00.000Z',
      vendorId: 'demo_vendor_spice',
      assignedFieldWorkerIds: ['demo_fw_1'],
      assignedSupervisorId: 'demo_sup_1',
      assignedVehicleLabel: 'CC-VAN-04 (Insulated)',
      status: 'OPERATIONS_ASSIGNED',
      paymentStatus: 'DEPOSIT_RECORDED_SANDBOX',
      guestCount: 80,
      eventDateIso: '2026-12-18T13:00:00.000Z',
      venueSummary: 'Hall B, Indiranagar Club Courtyard (Synthetic Venue)',
      city: 'Pilot City — India (TBD)',
      selectedMenuItemIds: [
        'item_paneer_tikka',
        'item_avial_stew',
        'item_dal_makhani',
        'item_elaneer_payasam'
      ],
      safetyBrief: {
        hasAllergies: true,
        allergens: ['Peanuts', 'Tree Nuts'],
        dietaryPreferences: ['Jain-friendly counter (20 guests)'],
        freeTextNotes:
          'Strict nut-free preparation; omit cashew garnish on payasam; separate serving spoons for Jain counter.',
        vendorAcknowledgedAt: '2026-12-04T08:15:00.000Z',
        vendorAcknowledgedBy: 'demo_vendor_user_1'
      },
      equipment: {
        chafingDishesSent: 8,
        platesSent: 100,
        servingUtensilsSent: 16
      },
      checkpoints: [],
      quoteSnapshot: calculateQuoteSnapshot(
        { menuSubtotalPaise: 7600000, guestCount: 80 },
        PILOT_SANDBOX_QUOTE_CONFIG
      ),
      auditLog: [
        {
          id: 'evt_1',
          bookingId: 'DEMO-BK-101',
          actorId: 'demo_vendor_user_1',
          actorRole: 'vendor',
          action: 'safety:vendor_acknowledged_allergy_brief',
          timestamp: '2026-12-04T08:14:00.000Z',
          note: 'Confirmed nut-free batch and separate Jain counter prep.'
        },
        {
          id: 'evt_2',
          bookingId: 'DEMO-BK-101',
          actorId: 'demo_vendor_user_1',
          actorRole: 'vendor',
          action: 'status_transition:REQUESTED->VENDOR_ACCEPTED',
          fromStatus: 'REQUESTED',
          toStatus: 'VENDOR_ACCEPTED',
          timestamp: '2026-12-04T08:15:00.000Z',
          note: 'Accepted 80-guest lunch menu.'
        },
        {
          id: 'evt_3',
          bookingId: 'DEMO-BK-101',
          actorId: 'demo_admin_1',
          actorRole: 'admin',
          action: 'status_transition:VENDOR_ACCEPTED->OPERATIONS_ASSIGNED',
          fromStatus: 'VENDOR_ACCEPTED',
          toStatus: 'OPERATIONS_ASSIGNED',
          timestamp: '2026-12-04T09:00:00.000Z',
          note: 'Assigned field crew demo_fw_1, supervisor demo_sup_1, vehicle CC-VAN-04.'
        }
      ]
    },
    {
      id: 'DEMO-BK-102',
      clientId: 'demo_client_2',
      requestedAt: '2026-12-04T09:30:00.000Z',
      vendorId: 'demo_vendor_spice',
      assignedFieldWorkerIds: [],
      status: 'REQUESTED',
      paymentStatus: 'QUOTE_ONLY_SANDBOX',
      guestCount: 50,
      eventDateIso: '2026-12-22T19:00:00.000Z',
      venueSummary: 'Terrace Pavilion, Sector 4 (Synthetic Venue)',
      city: 'Pilot City — India (TBD)',
      selectedMenuItemIds: ['item_paneer_tikka', 'item_dal_makhani', 'item_elaneer_payasam'],
      safetyBrief: {
        hasAllergies: true,
        allergens: ['Shellfish', 'Peanuts'],
        dietaryPreferences: ['Pure Vegetarian'],
        freeTextNotes:
          'Host family member has severe peanut allergy. Vendor must explicitly acknowledge before accepting.'
      },
      equipment: {
        chafingDishesSent: 6,
        platesSent: 65,
        servingUtensilsSent: 12
      },
      checkpoints: [],
      quoteSnapshot: calculateQuoteSnapshot(
        { menuSubtotalPaise: 3050000, guestCount: 50 },
        PILOT_SANDBOX_QUOTE_CONFIG
      ),
      auditLog: [
        {
          id: 'evt_1',
          bookingId: 'DEMO-BK-102',
          actorId: 'demo_client_2',
          actorRole: 'client',
          action: 'status_transition:DRAFT->REQUESTED',
          fromStatus: 'DRAFT',
          toStatus: 'REQUESTED',
          timestamp: '2026-12-04T09:30:00.000Z',
          note: 'Submitted booking request with peanut & shellfish allergy brief.'
        }
      ]
    }
  ];
}

export function formatInrFromPaise(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(paise / 100);
}
