import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTH_UNAVAILABLE_COPY,
  demoGateFromEnvironment,
  demoIdentitiesAllowed
} from './sandbox-gate.ts';

/**
 * These tests pin the native sandbox gate to the same *behaviour* as the web console's
 * `sandboxAuthRefusalReason()`. The console has its own tests; this file exists because the app
 * cannot import server environment code, so the rule is restated and must be proven separately.
 */

const base = {
  allowDemoIdentities: false,
  isDevelopmentBuild: false,
  isPreviewDeployment: false,
  isProductionBuild: false
};

describe('demo identity gate', () => {
  it('defaults to refused when nothing says this is a sandbox', () => {
    assert.equal(demoIdentitiesAllowed(base), false);
    assert.equal(
      demoIdentitiesAllowed({ ...base, allowDemoIdentities: false }),
      false,
      'absence of a flag must never be a yes'
    );
  });

  it('refuses a production build even when a development flag leaked in', () => {
    // The exact misconfiguration the gate exists to survive: a stale preview flag in a release.
    assert.equal(
      demoIdentitiesAllowed({
        ...base,
        allowDemoIdentities: true,
        isDevelopmentBuild: true,
        isPreviewDeployment: true,
        isProductionBuild: true
      }),
      false
    );
  });

  it('allows an explicit preview deployment', () => {
    assert.equal(demoIdentitiesAllowed({ ...base, isPreviewDeployment: true }), true);
  });

  it('allows a development build', () => {
    assert.equal(demoIdentitiesAllowed({ ...base, isDevelopmentBuild: true }), true);
  });

  it('allows an explicit opt-in on a non-production build', () => {
    assert.equal(demoIdentitiesAllowed({ ...base, allowDemoIdentities: true }), true);
  });
});

describe('reading the gate from Expo environment values', () => {
  it('is refused with no environment at all', () => {
    assert.equal(demoGateFromEnvironment({}, false), false);
  });

  it('accepts only the exact string "true"', () => {
    for (const value of ['true', 'TRUE', ' True ']) {
      assert.equal(
        demoGateFromEnvironment({ EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED: value }, false),
        true,
        `should accept ${JSON.stringify(value)}`
      );
    }
    for (const value of ['1', 'yes', 'on', 'false', '']) {
      assert.equal(
        demoGateFromEnvironment({ EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED: value }, false),
        false,
        `must refuse ${JSON.stringify(value)}`
      );
    }
  });

  it('refuses a production deployment declaration regardless of the flag', () => {
    assert.equal(
      demoGateFromEnvironment(
        {
          EXPO_PUBLIC_DEPLOYMENT: 'production',
          EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED: 'true'
        },
        true
      ),
      false
    );
  });

  it('allows a preview deployment declaration', () => {
    assert.equal(demoGateFromEnvironment({ EXPO_PUBLIC_DEPLOYMENT: 'preview' }, false), true);
  });

  it('treats an unknown deployment value as "no claim", not as a sandbox', () => {
    assert.equal(demoGateFromEnvironment({ EXPO_PUBLIC_DEPLOYMENT: 'staging' }, false), false);
  });
});

describe('the unavailable screen', () => {
  it('says sign-in is not configured and never offers an account', () => {
    const text = `${AUTH_UNAVAILABLE_COPY.title} ${AUTH_UNAVAILABLE_COPY.body} ${AUTH_UNAVAILABLE_COPY.detail}`;
    assert.match(text, /not configured/i);
    // The failure mode this guards: an empty list looks broken, a populated one is a downgrade.
    assert.doesNotMatch(text, /choose|sign in as|demo|test account|synthetic/i);
  });

  it('explains that the refusal is intentional rather than a bug', () => {
    assert.match(AUTH_UNAVAILABLE_COPY.body, /intentional/i);
    assert.match(AUTH_UNAVAILABLE_COPY.body, /will not fall back|not fall back/i);
  });
});
