import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_PRINCIPALS, DEMO_VENDORS, type Principal } from '@catercube/core';
import {
  IDENTITY_GROUPS,
  groupPrincipalsForDisplay,
  identitySubtitle,
  personaTask,
  shortName,
  splitPrincipalName
} from './identities.ts';

const MOBILE_PRINCIPALS = DEMO_PRINCIPALS.filter((p) => p.role !== 'admin');

describe('identity chooser display helpers', () => {
  it('splits "Name (Descriptor)" without destroying names that have no descriptor', () => {
    assert.deepEqual(splitPrincipalName('Priya Sharma (Event Host)'), {
      name: 'Priya Sharma',
      descriptor: 'Event Host'
    });
    // No parentheses at all -> keep the whole string as the name.
    assert.deepEqual(splitPrincipalName('Priya Sharma'), {
      name: 'Priya Sharma',
      descriptor: null
    });
    // Nested/unbalanced parentheses must not throw or truncate the name to nothing.
    assert.deepEqual(splitPrincipalName('Rao (Pickup (Night))'), {
      name: 'Rao',
      descriptor: 'Pickup (Night)'
    });
    // Degenerate input: a name that is only a parenthetical keeps the original text.
    assert.equal(splitPrincipalName('(Ops)').name, '(Ops)');
  });

  it('shows a short, scannable name for every mobile principal', () => {
    for (const principal of MOBILE_PRINCIPALS) {
      const short = shortName(principal.name);
      assert.ok(short.length > 0, 'short name must not be empty');
      assert.ok(
        short.length < principal.name.length,
        `${principal.id}: short name "${short}" should be shorter than the full fixture name`
      );
      // A phone-width row must not be fed a long parenthetical.
      assert.doesNotMatch(short, /\(/, `${principal.id}: short name must not keep the descriptor`);
    }
  });

  it('resolves vendor identities to their caterer organisation from fixture data', () => {
    const vendor = MOBILE_PRINCIPALS.find((p) => p.id === 'demo_vendor_user_1');
    assert.ok(vendor);
    const subtitle = identitySubtitle(vendor!);
    const fixture = DEMO_VENDORS.find((v) => v.id === vendor!.vendorId);
    assert.ok(fixture, 'vendor principal must reference a real fixture vendor');
    // Comes from the fixture, with the redundant "(Synthetic Fixture)" suffix removed.
    assert.equal(subtitle, 'Dakshin Hearth Kitchens');
    assert.doesNotMatch(subtitle, /Synthetic Fixture/i);
  });

  it('never invents copy for non-vendor identities', () => {
    for (const principal of MOBILE_PRINCIPALS) {
      if (principal.vendorId) continue;
      const subtitle = identitySubtitle(principal);
      assert.ok(subtitle !== null && subtitle.length > 0);
      // Either the fixture descriptor or the raw role — nothing fabricated.
      const descriptor = splitPrincipalName(principal.name).descriptor;
      assert.ok(
        subtitle === descriptor || subtitle === principal.role,
        `${principal.id}: unexpected subtitle "${subtitle}"`
      );
    }
  });

  it('returns null instead of repeating the group heading in the subtitle', () => {
    // "Event Host" under an "Event host" heading is pure repetition in a narrow row.
    const host = MOBILE_PRINCIPALS.find((p) => p.id === 'demo_client_1');
    assert.ok(host);
    assert.equal(identitySubtitle(host!, 'Event host'), null);
    // Without a heading it is still information, so it is kept.
    assert.equal(identitySubtitle(host!), 'Event Host');
  });

  it('keeps a genuinely different descriptor even when a group label is supplied', () => {
    const crew = MOBILE_PRINCIPALS.find((p) => p.id === 'demo_fw_1');
    assert.ok(crew);
    // "Pickup & Service Crew" differs from "Field crew", so it must survive.
    assert.equal(identitySubtitle(crew!, 'Field crew'), 'Pickup & Service Crew');
  });

  it('groups identities for display without losing or duplicating any principal', () => {
    const grouped = groupPrincipalsForDisplay(MOBILE_PRINCIPALS);
    const flattened = grouped.flatMap((entry) => entry.members.map((m: Principal) => m.id));
    assert.deepEqual(
      [...flattened].sort(),
      MOBILE_PRINCIPALS.map((p) => p.id).sort(),
      'every mobile principal must appear exactly once'
    );
    assert.equal(new Set(flattened).size, flattened.length, 'no duplicates');
  });

  it('puts the event Host first so it is reachable without scrolling', () => {
    const grouped = groupPrincipalsForDisplay(MOBILE_PRINCIPALS);
    assert.ok(grouped.length > 0);
    assert.equal(grouped[0]!.group.role, 'client');
    assert.equal(grouped[0]!.group.label, 'Event host');
  });

  it('drops empty groups instead of rendering bare headings', () => {
    const clientsOnly = MOBILE_PRINCIPALS.filter((p) => p.role === 'client');
    const grouped = groupPrincipalsForDisplay(clientsOnly);
    assert.equal(grouped.length, 1);
    assert.equal(grouped[0]!.group.role, 'client');
  });

  it('keeps every display group mapped to a real mobile role', () => {
    const mobileRoles = new Set(MOBILE_PRINCIPALS.map((p) => p.role));
    for (const group of IDENTITY_GROUPS) {
      assert.ok(mobileRoles.has(group.role), `group ${group.role} must exist among mobile roles`);
    }
    // Admin is a web-console role and must never be offered in the mobile chooser.
    assert.equal(
      IDENTITY_GROUPS.some((g) => (g.role as string) === 'admin'),
      false
    );
    assert.equal(
      MOBILE_PRINCIPALS.some((p) => p.role === 'admin'),
      false,
      'admin identities must stay out of the mobile app'
    );
  });

  it('every chooser row has a distinct accessible name', () => {
    const labels = groupPrincipalsForDisplay(MOBILE_PRINCIPALS).flatMap(({ group, members }) =>
      members.map((p) => `Sign in as ${p.name}, ${group.label}. Test identity ${p.id}`)
    );
    assert.equal(new Set(labels).size, labels.length, 'accessible names must be unique');
  });
});

describe('persona task orientation (V1 usability remediation)', () => {
  it('every mobile persona group explains what stepping into it does', () => {
    for (const group of IDENTITY_GROUPS) {
      assert.ok(
        group.task.trim().length > 15,
        `${group.role} needs a real task description, got "${group.task}"`
      );
      // The task must describe work this build actually offers — the switcher copies it verbatim.
      assert.match(group.task, /(plans|reviews|records|accepts|acknowledges|signs off)/i);
    }
  });

  it('personaTask resolves for every mobile role and refuses admin', () => {
    for (const role of ['client', 'vendor', 'field_worker', 'supervisor'] as const) {
      const task = personaTask(role);
      assert.ok(task && task.length > 15, `${role} must have a task line`);
    }
    // Admin is a web-console role: the mobile switcher never explains it because it never shows it.
    assert.equal(personaTask('admin'), null);
  });

  it('no task promises features this pilot keeps off (payments, messaging, live tracking)', () => {
    for (const group of IDENTITY_GROUPS) {
      for (const forbidden of [/payment/i, /refund/i, /message/i, /chat/i, /GPS/i, /tracking/i]) {
        assert.doesNotMatch(
          group.task,
          forbidden,
          `${group.role} task must not promise "${forbidden.source}"`
        );
      }
    }
  });
});
