import type { Role } from '@catercube/core';

export interface MobileTabDestination {
  id: string;
  label: string;
  description: string;
}

/**
 * Role-separated primary mobile navigation (3 destinations per role, well within the 3–5 limit).
 * Internal admin operations use the responsive web console (`apps/admin`).
 */
export function getDestinationsForRole(role: Role): readonly MobileTabDestination[] {
  switch (role) {
    case 'client':
      return [
        {
          id: 'discover',
          label: 'Caterers',
          description: 'Verified partner caterers, menus, and transparent quote builder.'
        },
        {
          id: 'bookings',
          label: 'My Events',
          description: 'Safety brief status, stage progress, and quote snapshot.'
        },
        {
          id: 'support',
          label: 'Safety & Support',
          description: 'Allergy policy, escalation contacts, and pilot status.'
        }
      ];
    case 'vendor':
      return [
        {
          id: 'incoming',
          label: 'Orders',
          description: 'Incoming requests requiring mandatory allergy acknowledgment.'
        },
        {
          id: 'catalog',
          label: 'My Kitchen',
          description: 'Menu items, allergen declarations, and verification status.'
        },
        {
          id: 'settlement',
          label: 'Payouts',
          description: 'Transparent net settlement view (sandbox).'
        }
      ];
    case 'field_worker':
    case 'supervisor':
      return [
        {
          id: 'jobs',
          label: 'Assigned Jobs',
          description: 'Pickup, venue arrival, safety read-confirmation, and serving stages.'
        },
        {
          id: 'equipment',
          label: 'Equipment',
          description: 'CaterCube plates, chafing dishes, and utensil return counts.'
        },
        {
          id: 'escalation',
          label: 'Incident & SOP',
          description: 'Allergy conflict escalation and privacy-safe stage evidence rules.'
        }
      ];
    case 'admin':
      return [
        {
          id: 'admin_notice',
          label: 'Ops Web Console',
          description: 'Dense queue dispatch & verification run in the authenticated web console.'
        }
      ];
  }
}
