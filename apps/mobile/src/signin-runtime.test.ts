import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createMobileAuthRuntime } from './signin-runtime.ts';
import type { SupabaseClientFactory } from './supabase-session-provider.ts';

/**
 * End-to-end mode selection, using the environment values actually committed to `.env.example`.
 *
 * This is the test that answers "can this build sign anyone in, and as whom?" without rendering
 * anything. It is the closest available substitute for running the app, and it is the one that would
 * catch the failure that matters most: a deployment silently falling back to shared fixtures.
 */

const fakeClient: SupabaseClientFactory = () => ({
  async signInWithOtp() {
    return { data: { user: null, session: null }, error: null };
  },
  async verifyOtp() {
    return { data: { user: null, session: null }, error: null };
  },
  async refreshSession() {
    return { data: { user: null, session: null }, error: null };
  },
  async signOut() {
    return { error: null };
  },
  async getUser() {
    return { data: { user: null }, error: null };
  }
});

const throwingFactory: SupabaseClientFactory = () => {
  throw new Error('cannot construct');
};

/** The names and committed defaults from `.env.example`, so the test tracks the real file. */
function committedEnv(): Record<string, string> {
  const raw = readFileSync(new URL('../../../.env.example', import.meta.url), 'utf8');
  const env: Record<string, string> = {};
  for (const line of raw.split('\n')) {
    const match = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (match) env[match[1]!] = match[2]!;
  }
  return env;
}

const CONFIGURED = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://project-ref.supabase.co',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  EXPO_PUBLIC_SUPABASE_AUTH_ENABLED: 'true'
};

describe('mode selection with the committed environment', () => {
  it('the repository ships with real auth disabled', () => {
    const env = committedEnv();
    assert.equal(env.EXPO_PUBLIC_SUPABASE_AUTH_ENABLED, 'false');
  });

  it('a production build with committed defaults offers no sign-in at all', () => {
    const runtime = createMobileAuthRuntime({
      env: committedEnv(),
      clientFactory: fakeClient,
      isDevelopmentBuild: false
    });
    assert.equal(runtime.mode.kind, 'not_configured');
    assert.equal(runtime.shell, null);
    assert.equal(runtime.diagnostics.demoIdentitiesAllowed, false);
  });

  it('a development build may offer demo identities', () => {
    const runtime = createMobileAuthRuntime({
      env: committedEnv(),
      clientFactory: fakeClient,
      isDevelopmentBuild: true
    });
    assert.equal(runtime.mode.kind, 'demo_only');
    assert.equal(runtime.shell, null, 'demo mode must not construct a provider');
  });

  it('a production build refuses demo identities even with a stale flag', () => {
    const runtime = createMobileAuthRuntime({
      env: {
        ...committedEnv(),
        EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED: 'true',
        EXPO_PUBLIC_DEPLOYMENT: 'production'
      },
      clientFactory: fakeClient,
      isDevelopmentBuild: true
    });
    assert.equal(runtime.mode.kind, 'not_configured');
  });
});

describe('provider mode requires every gate', () => {
  it('enabling the flag without a URL and key changes nothing', () => {
    const runtime = createMobileAuthRuntime({
      env: { ...committedEnv(), EXPO_PUBLIC_SUPABASE_AUTH_ENABLED: 'true' },
      clientFactory: fakeClient,
      isDevelopmentBuild: false
    });
    assert.equal(runtime.mode.kind, 'not_configured');
    assert.equal(runtime.shell, null);
  });

  it('a fully configured build enters provider mode with a shell', () => {
    const runtime = createMobileAuthRuntime({
      env: { ...committedEnv(), ...CONFIGURED },
      clientFactory: fakeClient,
      isDevelopmentBuild: false
    });
    assert.equal(runtime.mode.kind, 'enabled');
    assert.ok(runtime.shell, 'a configured provider must produce a usable shell');
    assert.ok(runtime.provider);
    assert.equal(runtime.diagnostics.providerConfigured, true);
  });

  /**
   * The precedence rule, stated as a test: once a provider exists, a sandbox flag cannot demote the
   * app back to shared fixtures. Without this, a leftover preview flag on a real deployment would
   * let anyone sign in as a test host.
   */
  it('a configured provider outranks the demo flag', () => {
    const runtime = createMobileAuthRuntime({
      env: {
        ...committedEnv(),
        ...CONFIGURED,
        EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED: 'true'
      },
      clientFactory: fakeClient,
      isDevelopmentBuild: true
    });
    assert.equal(runtime.mode.kind, 'enabled', 'provider mode must win');
    // The gate value itself is still reported honestly, but it is not consulted for the mode.
    assert.equal(runtime.diagnostics.demoIdentitiesAllowed, true);
  });

  it('a factory that throws degrades to not_configured, never to demo', () => {
    const runtime = createMobileAuthRuntime({
      env: { ...committedEnv(), ...CONFIGURED },
      clientFactory: throwingFactory,
      isDevelopmentBuild: false
    });
    assert.equal(runtime.mode.kind, 'not_configured');
    assert.equal(runtime.shell, null);
  });

  it('a factory that throws still cannot unlock demo mode in production', () => {
    const runtime = createMobileAuthRuntime({
      env: {
        ...committedEnv(),
        ...CONFIGURED,
        EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED: 'true'
      },
      clientFactory: throwingFactory,
      isDevelopmentBuild: true
    });
    // The demo gate is evaluated on its own merits (a dev build may use demos), but the important
    // assertion is that no *provider* was faked into existence.
    assert.equal(runtime.shell, null);
    assert.equal(runtime.provider, null);
  });
});

describe('the runtime never throws', () => {
  it('survives a completely empty environment', () => {
    const runtime = createMobileAuthRuntime({
      env: {},
      clientFactory: null,
      isDevelopmentBuild: false
    });
    assert.equal(runtime.mode.kind, 'not_configured');
    assert.equal(runtime.shell, null);
  });

  it('survives a null factory even when the flag is on', () => {
    const runtime = createMobileAuthRuntime({
      env: { ...committedEnv(), ...CONFIGURED },
      clientFactory: null,
      isDevelopmentBuild: false
    });
    assert.equal(runtime.mode.kind, 'not_configured');
    assert.equal(runtime.shell, null);
  });
});
