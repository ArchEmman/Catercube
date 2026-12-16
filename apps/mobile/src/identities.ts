import { DEMO_VENDORS, type Principal, type Role } from '@catercube/core';

/**
 * Presentational helpers for the sandbox identity chooser.
 *
 * Kept out of `App.tsx` so they can be unit-tested without a React Native renderer, and so the
 * display rules stay in one place. Nothing here grants or checks permission: ordering and labelling
 * are cosmetic, and role authorization remains in `@catercube/core` plus the server-side API.
 */

export interface IdentityGroup {
  role: Role;
  label: string;
  /**
   * What stepping into this persona DOES in the pilot (V1 usability remediation): one line the
   * switcher shows under the group heading so each demo persona is explained before it is picked.
   * Derived from the actions these roles actually have in this build — no invented capabilities.
   */
  task: string;
}

/**
 * Display order for the chooser.
 *
 * The event Host comes first because an evaluator almost always starts there, and on a 360px phone
 * the Host identity should be reachable without scrolling past internal operations identities.
 */
export const IDENTITY_GROUPS: readonly IdentityGroup[] = [
  {
    role: 'client',
    label: 'Event host',
    task: 'Plans events and reviews the menu, quote, and safety brief.'
  },
  {
    role: 'vendor',
    label: 'Partner caterer',
    task: 'Reviews incoming requests, acknowledges the allergy brief, and accepts orders.'
  },
  {
    role: 'field_worker',
    label: 'Field crew',
    task: 'Records pickup, arrival, serving, and the equipment return counts.'
  },
  {
    role: 'supervisor',
    label: 'Field supervisor',
    task: 'Reviews equipment discrepancies and signs off the event closeout.'
  }
];

/** The task line for a role's personas, or null for a role the mobile switcher never offers. */
export function personaTask(role: Role): string | null {
  return IDENTITY_GROUPS.find((group) => group.role === role)?.task ?? null;
}

/**
 * Fixture names are written as "Full Name (Descriptor)". Splitting lets the chooser show the person
 * prominently and move the descriptor to a secondary line, instead of repeating "Role: …".
 */
export function splitPrincipalName(name: string): { name: string; descriptor: string | null } {
  const match = /^(.*?)\s*\((.+)\)\s*$/.exec(name);
  if (!match) return { name, descriptor: null };
  const base = (match[1] ?? '').trim();
  const descriptor = (match[2] ?? '').trim();
  if (base === '') return { name, descriptor: descriptor === '' ? null : descriptor };
  return { name: base, descriptor: descriptor === '' ? null : descriptor };
}

export function shortName(name: string): string {
  return splitPrincipalName(name).name;
}

/** Group label for a role ("Event host", "Partner caterer", …); falls back to the raw role. */
export function roleLabel(role: Role): string {
  return IDENTITY_GROUPS.find((g) => g.role === role)?.label ?? role;
}

/** Fixture vendor names carry a "(Synthetic Fixture)" suffix that the notice already states. */
function stripFixtureSuffix(displayName: string): string {
  return displayName.replace(/\s*\(Synthetic Fixture\)\s*$/, '').trim();
}

/**
 * Secondary line for an identity row.
 *
 * A vendor identity resolves to its caterer organisation from real fixture data. Everyone else falls
 * back to the descriptor already present in the fixture name — never to invented copy.
 *
 * Returns `null` when the only candidate would be repetitive: the two-line layout is
 * name / descriptor / id, and printing the same value twice in one narrow row is noise. On a row
 * whose descriptor merely restates the group heading ("Event Host" under "Event host"), the caller
 * simply renders no subtitle, leaving the name and test id.
 */
export function identitySubtitle(principal: Principal, groupLabel?: string): string | null {
  if (principal.vendorId) {
    const vendor = DEMO_VENDORS.find((v) => v.id === principal.vendorId);
    if (vendor) return stripFixtureSuffix(vendor.displayName);
  }
  const descriptor = splitPrincipalName(principal.name).descriptor;
  if (!descriptor) return principal.role;
  if (groupLabel && descriptor.toLowerCase() === groupLabel.toLowerCase()) {
    return null;
  }
  return descriptor;
}

/** Groups a principal list for display, preserving IDENTITY_GROUPS order and dropping empty groups. */
export function groupPrincipalsForDisplay(
  principals: readonly Principal[]
): { group: IdentityGroup; members: readonly Principal[] }[] {
  return IDENTITY_GROUPS.map((group) => ({
    group,
    members: principals.filter((p) => p.role === group.role)
  })).filter((entry) => entry.members.length > 0);
}
