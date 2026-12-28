import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { FIXTURE_DISCLOSURE, fixtureApprovalLabel } from './discovery-model.ts';

describe('caterer discovery wording (brief 4.B)', () => {
  it('always carries the synthetic no-verification disclosure', () => {
    assert.match(FIXTURE_DISCLOSURE, /^Synthetic demo fixture · no real verification, rating, booking or fulfillment\.$/);
  });

  it('labels every approval state as simulated, never as real vetting', () => {
    for (const status of ['VERIFIED_PILOT_PARTNER', 'DOCUMENTS_UNDER_REVIEW', 'SOMETHING_ELSE']) {
      const label = fixtureApprovalLabel(status);
      assert.match(label, /^Simulated approval state:/, status);
      assert.doesNotMatch(label, /VERIFIED|verified/, `${status} must not read as verified`);
    }
  });
});
