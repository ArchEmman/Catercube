import type { Role } from '@catercube/core';

export interface MobileTabDestination {
  id: string;
  label: string;
  description: string;
}

/**
 * Role-separated primary mobile navigation (3 destinations per role, well within the 3–5 limit).
 * Internal admin operations use the responsive web console (`apps/admin`).
 *
 * These are the role's BASE destinations. The app renders `getAppDestinationsForRole()`, which
 * prepends the event-first Overview tab for the host — keeping one source of truth for both the
 * tab bar and where a persona lands after a role switch (V1 usability remediation).
 */
export function getDestinationsForRole(role: Role): readonly MobileTabDestination[] {
  switch (role) {
    case 'client':
      return [
        {
          id: 'discover',
          label: 'Caterers',
          description:
            'Browse the verified pilot caterers and estimate a quote. Plan an event from the Overview tab.'
        },
        {
          id: 'bookings',
          label: 'My Events',
          description:
            'Your event requests with their timeline, safety brief, and current status.'
        },
        {
          id: 'support',
          label: 'Safety & Support',
          description:
            'Pilot privacy & integration status; each event carries its own allergy safety brief.'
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
          description:
            'Sandbox payout view — not enabled in this pilot; settlement terms are unapproved.'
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
          description:
            'Pilot privacy & integration status; incident reporting is not enabled in this build.'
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

/**
 * The tab set the APP renders for a role — `getDestinationsForRole` plus the event-first
 * Overview tab prepended for the host (S29 polish).
 *
 * One source of truth for two things that used to drift: the tab bar and the tab a persona
 * lands on after a role switch. `App.tsx` renders from this and lands a newly switched persona
 * on `tabs[0]` — the host opens on Overview (the Plan an event action lives there), the caterer
 * on Orders, the crew and supervisor on Assigned Jobs. Admin never reaches this function from
 * the mobile persona switcher (the switcher filters `role !== 'admin'` before rendering).
 */
export function getAppDestinationsForRole(role: Role): readonly MobileTabDestination[] {
  const tabs = [...getDestinationsForRole(role)];
  if (role === 'client') {
    tabs.unshift({
      id: 'overview',
      label: 'Overview',
      description:
        'Your event in focus — menu, quote, safety brief, and the Plan an event action.'
    });
  }
  return tabs;
}
