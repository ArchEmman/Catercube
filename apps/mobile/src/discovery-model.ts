/**
 * Discovery wording for the synthetic caterer fixtures (UX finishing brief 4.B).
 *
 * Maps the fixture's EXISTING verificationStatus to plain simulated wording. It never upgrades a
 * status and never adds a rating, review, licence, photo, booking count or availability.
 */

export const FIXTURE_DISCLOSURE =
  'Synthetic demo fixture · no real verification, rating, booking or fulfillment.';

export function fixtureApprovalLabel(verificationStatus: string): string {
  switch (verificationStatus) {
    case 'VERIFIED_PILOT_PARTNER':
      return 'Simulated approval state: demo approval (synthetic)';
    case 'DOCUMENTS_UNDER_REVIEW':
      return 'Simulated approval state: documents under review (synthetic)';
    default:
      return 'Simulated approval state: not approved in this demo';
  }
}
