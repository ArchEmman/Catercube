import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getAppDestinationsForRole, getDestinationsForRole } from './navigation.ts';

describe('mobile role-separated navigation', () => {
  it('keeps primary mobile navigation within 3–5 destinations and isolates role journeys', () => {
    const clientTabs = getDestinationsForRole('client');
    const vendorTabs = getDestinationsForRole('vendor');
    const crewTabs = getDestinationsForRole('field_worker');
    const supTabs = getDestinationsForRole('supervisor');

    assert.equal(clientTabs.length, 2, 'host: caterers + requests (safety is per event)');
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

describe('app destinations (tab bar AND role-switch landing, one source of truth)', () => {
  it('the host gets the event-first Overview tab ahead of discovery', () => {
    const tabs = getAppDestinationsForRole('client');
    assert.equal(tabs.length, 3, 'Overview + the host\'s two job destinations');
    assert.equal(tabs[0]?.id, 'overview');
    assert.equal(tabs[1]?.id, 'discover');
    assert.match(tabs[0]?.description ?? '', /Plan an event/);
    // The base function is untouched — existing role-isolation tests still pin it.
    assert.equal(getDestinationsForRole('client').some((t) => t.id === 'overview'), false);
  });

  it('every persona lands on its primary work area as tabs[0] after a switch', () => {
    assert.equal(getAppDestinationsForRole('client')[0]?.id, 'overview');
    assert.equal(getAppDestinationsForRole('vendor')[0]?.id, 'incoming');
    assert.equal(getAppDestinationsForRole('field_worker')[0]?.id, 'jobs');
    assert.equal(getAppDestinationsForRole('supervisor')[0]?.id, 'jobs');
  });

  it('admin keeps its single web-console destination and never gains mobile tabs', () => {
    const tabs = getAppDestinationsForRole('admin');
    assert.equal(tabs.length, 1);
    assert.equal(tabs[0]?.id, 'admin_notice');
    assert.equal(tabs.some((t) => t.id === 'overview' || t.id === 'bookings'), false);
  });

  it('descriptions match what their tab actually shows (no overpromising copy)', () => {
    const byId = (role: Parameters<typeof getDestinationsForRole>[0], id: string) =>
      getDestinationsForRole(role).find((t) => t.id === id)?.description ?? '';
    // Payouts and incident reporting are honestly unavailable in this pilot build.
    assert.match(byId('vendor', 'settlement'), /not enabled in this pilot/);
    assert.match(byId('field_worker', 'escalation'), /not enabled in this build/);
    // The host has no notice-only destination: safety lives on the event, limits live on Overview.
    assert.equal(getDestinationsForRole('client').some((t) => t.id === 'support'), false);
    // Requests promises a tracker — the client booking cards render one.
    assert.match(byId('client', 'bookings'), /tracker/);
  });
});
