import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getDestinationsForRole } from './navigation.ts';

describe('mobile role-separated navigation', () => {
  it('keeps primary mobile navigation within 3–5 destinations and isolates role journeys', () => {
    const clientTabs = getDestinationsForRole('client');
    const vendorTabs = getDestinationsForRole('vendor');
    const crewTabs = getDestinationsForRole('field_worker');
    const supTabs = getDestinationsForRole('supervisor');

    assert.equal(clientTabs.length, 3);
    assert.equal(vendorTabs.length, 3);
    assert.equal(crewTabs.length, 3);
    assert.equal(supTabs.length, 3);

    // Client never sees vendor payout tab or field equipment tab
    assert.equal(
      clientTabs.some((t) => t.id === 'settlement' || t.id === 'equipment'),
      false
    );
    // Vendor never sees client discovery tab
    assert.equal(
      vendorTabs.some((t) => t.id === 'discover'),
      false
    );
  });
});
