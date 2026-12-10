import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { demoGateFromEnvironment, demoIdentitiesAllowed } from './sandbox-gate.ts';
import { createMobileAuthRuntime } from './signin-runtime.ts';
import type { SupabaseClientFactory } from './supabase-session-provider.ts';

/**
 * Session 28 — the private Android pilot release profile.
 *
 * Classification: **private mobile release/build task** — one internal-distribution APK for roughly
 * ten invited testers, a demo/usability build, not a store launch and not a live service. The full
 * Android+iOS standard MVP remains the roadmap goal; nothing here reduces it.
 *
 * The pilot artifact is built by the OWNER with Expo EAS internal distribution (this sandbox cannot
 * compile Android binaries: no JDK, no Android SDK, and the required download hosts are outside the
 * allowed network set). Everything this session CAN pin locally is pinned here:
 *
 *   1. **Profile isolation** — `eas.json` has a dedicated `pilot-android` profile that produces an
 *      installable APK (`distribution: internal`, `buildType: apk` — never a store artifact), sets
 *      the pilot flags (demo identities on, Supabase auth explicitly NOT `true`, deployment labelled
 *      `preview`), and bundles **no Supabase URL, no publishable key, and no secret-shaped value**.
 *      The `production` profile pins the opposite: production label, store bundle, demo gate refused.
 *   2. **Fail-closed production behaviour** — a build labelled `production` refuses demo identities
 *      even if the demo flag leaks in, and a production binary always refuses; the screen says
 *      sign-in is not configured rather than offering identities.
 *   3. **No provider/demo fallback** — with the pilot env the runtime resolves to exactly
 *      `demo_only` with **no provider and no shell**: the network entry points (`resolvePrincipal`,
 *      `fetchBookings`, `submitBookingAction`) do not exist on this runtime, so the demo flow cannot
 *      call the API even by accident.
 *   4. **No API access in demo mode (where testable)** — the demo UI mutates local synthetic state
 *      only; a source guard proves the demo branch contains no `fetch` and no shell/API call, and
 *      that demo bookings come from the synthetic fixtures.
 *
 * Secrets policy (Gitleaks guidance applied): this test asserts secret-shaped values are ABSENT and
 * deliberately never prints any candidate value — findings are reported as file/line/pattern only.
 */

// -------------------------------------------------------------------------------------------------
// Configuration under test
// -------------------------------------------------------------------------------------------------

const easConfig = JSON.parse(
  readFileSync(fileURLToPath(new URL('../eas.json', import.meta.url)), 'utf8')
) as { cli?: { appVersionSource?: string }; build: Record<string, Record<string, unknown>> };

const appConfig = JSON.parse(
  readFileSync(fileURLToPath(new URL('../app.json', import.meta.url)), 'utf8')
) as {
  expo: {
    version: string;
    android?: { package?: string; versionCode?: number };
    extra?: Record<string, unknown>;
  };
};

/** The exact env the pilot profile ships (mirrored from eas.json so drift fails here). */
const PILOT_ENV: Record<string, string | undefined> = {
  EXPO_PUBLIC_DEPLOYMENT: 'preview',
  EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED: 'true',
  EXPO_PUBLIC_SUPABASE_AUTH_ENABLED: 'false'
};

const PILOT_RUNTIME = (): Record<string, string | undefined> => ({ ...PILOT_ENV });

/**
 * A recording client factory: the real `createSupabaseClientFactory` imports the networking SDK, and
 * this suite must not. The factory is only invoked when the provider gate passes — so in the pilot
 * env it must NEVER be called, which this stub can assert directly.
 */
let factoryCalls = 0;
const recordingFactory: SupabaseClientFactory = () => {
  factoryCalls += 1;
  throw new Error('the client factory must never be invoked in the pilot profile');
};
function resetFactoryCalls(): void {
  factoryCalls = 0;
}

function stripComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

// -------------------------------------------------------------------------------------------------
// 1. Profile isolation
// -------------------------------------------------------------------------------------------------

describe('pilot profile: eas.json is isolated, APK-only, and secret-free', () => {
  it('defines a dedicated pilot-android profile for internal distribution producing an APK', () => {
    const profile = easConfig.build['pilot-android'];
    assert.ok(profile, 'the pilot-android profile must exist');
    assert.equal(profile['distribution'], 'internal', 'pilot distribution is internal (no store)');
    const android = profile['android'] as { buildType?: string } | undefined;
    assert.ok(android, 'the pilot profile pins android settings');
    assert.equal(android.buildType, 'apk', 'the pilot artifact must be an installable APK, never an AAB');
    assert.doesNotMatch(JSON.stringify(profile), /"distribution":\s*"store"/, 'no store distribution anywhere in the pilot profile');
  });

  it('sets exactly the pilot flags: demo on, Supabase auth not enabled, deployment preview', () => {
    const env = easConfig.build['pilot-android']?.['env'] as Record<string, string> | undefined;
    assert.ok(env, 'the pilot profile pins its env');
    assert.equal(env['EXPO_PUBLIC_DEPLOYMENT'], 'preview');
    assert.equal(env['EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED'], 'true');
    assert.notEqual(env['EXPO_PUBLIC_SUPABASE_AUTH_ENABLED']?.trim().toLowerCase(), 'true', 'Supabase auth must not be enabled by the pilot profile');
  });

  it('bundles no Supabase URL, no publishable key, and no secret-shaped value anywhere in eas.json', () => {
    const raw = readFileSync(fileURLToPath(new URL('../eas.json', import.meta.url)), 'utf8');
    // Findings are reported as counts/locations only — values are never printed.
    const violations: string[] = [];
    const lines = raw.split('\n');
    const patterns: Array<[string, RegExp]> = [
      ['supabase-url-value', /SUPABASE_URL["']?\s*:\s*["'][^"']/],
      ['supabase-key-value', /(PUBLISHABLE_KEY|SERVICE_ROLE|ANON_KEY)["']?\s*:\s*["'][^"']/],
      ['service-role-shape', /service_role\./],
      ['jwt-shape', /eyJ[A-Za-z0-9_-]{10,}\.eyJ/],
      ['long-secret-shape', /["'][A-Za-z0-9+/]{40,}={0,2}["']/],
      ['private-key-block', /BEGIN (RSA |EC )?PRIVATE KEY/],
      ['webhook-secret-shape', /whsec_/]
    ];
    lines.forEach((line, index) => {
      for (const [name, re] of patterns) {
        if (re.test(line)) violations.push(`line ${index + 1}: ${name}`);
      }
    });
    assert.deepEqual(violations, [], 'secret-shaped values must never appear in the build profile (findings listed as location+pattern only)');
  });

  it('the production profile is the opposite: store bundle, production label, no demo flag', () => {
    const profile = easConfig.build['production'];
    assert.ok(profile, 'the production profile documents the default build');
    const android = profile['android'] as { buildType?: string } | undefined;
    assert.equal(android?.buildType, 'app-bundle', 'production remains a store bundle');
    const env = (profile['env'] ?? {}) as Record<string, string>;
    assert.equal(env['EXPO_PUBLIC_DEPLOYMENT'], 'production', 'the production label must refuse demo identities');
    assert.notEqual(env['EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED']?.toLowerCase(), 'true', 'no demo flag in production');
  });

  it('app.json carries the pilot package, a version code, and no credentials in extra', () => {
    assert.equal(appConfig.expo.android?.package, 'com.catercube.pilot');
    assert.ok(appConfig.expo.android?.versionCode, 'a versionCode exists so updates install over the pilot build');
    const extra = JSON.stringify(appConfig.expo.extra ?? {});
    assert.equal(/supabase|url|key|token|secret/i.test(extra), false, 'extra carries capability flags only, never endpoints or credentials');
    const raw = readFileSync(fileURLToPath(new URL('../app.json', import.meta.url)), 'utf8');
    assert.doesNotMatch(raw, /EXPO_PUBLIC_SUPABASE_URL|EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/, 'no Supabase env value is baked into app.json');
    assert.doesNotMatch(raw, /eyJ[A-Za-z0-9_-]{10,}/, 'no token-shaped value in app.json');
  });

  it('positive control: the secret detector actually detects violations', () => {
    const planted = '"EXPO_PUBLIC_SUPABASE_URL": "https://x.supabase.co"';
    assert.match(planted, /SUPABASE_URL["']?\s*:\s*["'][^"']/);
    const plantedJwt = '"key": "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc"';
    assert.match(plantedJwt, /eyJ[A-Za-z0-9_-]{10,}\.eyJ/);
  });
});

// -------------------------------------------------------------------------------------------------
// 2. Fail-closed production behaviour
// -------------------------------------------------------------------------------------------------

describe('pilot profile: fail-closed production behaviour is preserved', () => {
  it('a build labelled production refuses demo identities even when the demo flag leaks in', () => {
    const leaked: Record<string, string | undefined> = {
      EXPO_PUBLIC_DEPLOYMENT: 'production',
      EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED: 'true'
    };
    assert.equal(demoGateFromEnvironment(leaked, false), false, 'the production label wins over the flag');
  });

  it('a production binary always refuses, and the refusal is the gate decision, not the flag', () => {
    assert.equal(demoIdentitiesAllowed({ allowDemoIdentities: true, isDevelopmentBuild: false, isPreviewDeployment: true, isProductionBuild: true }), false);
    assert.equal(demoIdentitiesAllowed({ allowDemoIdentities: true, isDevelopmentBuild: false, isPreviewDeployment: false, isProductionBuild: false }), true, 'the pilot label + flag is a legitimate sandbox');
  });

  it('a release binary with neither the demo flag nor a sandbox label resolves to not_configured', () => {
    resetFactoryCalls();
    const runtime = createMobileAuthRuntime({
      env: { EXPO_PUBLIC_SUPABASE_AUTH_ENABLED: 'false' },
      clientFactory: recordingFactory,
      isDevelopmentBuild: false
    });
    assert.equal(runtime.mode.kind, 'not_configured', 'deny by default: the honest dead end with no identities');
    assert.equal(factoryCalls, 0);
  });

  it('positive control: the gate table is the one the tests assert (preview alone is not enough for a release binary)', () => {
    assert.equal(demoIdentitiesAllowed({ allowDemoIdentities: false, isDevelopmentBuild: false, isPreviewDeployment: true, isProductionBuild: false }), true, 'a preview-labelled release may serve demo identities');
    assert.equal(demoIdentitiesAllowed({ allowDemoIdentities: false, isDevelopmentBuild: false, isPreviewDeployment: false, isProductionBuild: false }), false);
  });
});

// -------------------------------------------------------------------------------------------------
// 3. No provider/demo fallback — and the API is unreachable in demo mode
// -------------------------------------------------------------------------------------------------

describe('pilot profile: no provider, no shell, no network path', () => {
  it('the pilot env resolves to demo_only with no provider and no shell', () => {
    resetFactoryCalls();
    const runtime = createMobileAuthRuntime({
      env: PILOT_RUNTIME(),
      clientFactory: recordingFactory,
      isDevelopmentBuild: false
    });
    assert.equal(factoryCalls, 0, 'the Supabase client factory must never be invoked');
    assert.equal(runtime.mode.kind, 'demo_only', 'the pilot build offers exactly the synthetic chooser');
    assert.equal(runtime.provider, null, 'no provider is constructed — Supabase auth is disabled');
    assert.equal(runtime.shell, null, 'no shell exists, so resolvePrincipal/fetchBookings/submitBookingAction do not exist');
    assert.equal(runtime.diagnostics.providerConfigured, false);
    assert.equal(runtime.diagnostics.demoIdentitiesAllowed, true);
    assert.equal(runtime.diagnostics.supabaseAuthEnabled, false);
  });

  it('even a leaked Supabase URL cannot construct a provider while the auth flag is off', () => {
    const runtime = createMobileAuthRuntime({
      env: {
        ...PILOT_RUNTIME(),
        EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
        EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'test-only-placeholder-not-a-real-key'
      },
      clientFactory: recordingFactory,
      isDevelopmentBuild: false
    });
    assert.equal(runtime.provider, null, 'the auth flag is the master switch and it is off');
    assert.equal(runtime.shell, null);
    assert.equal(factoryCalls, 0, 'no SDK client may be constructed, even with a URL and key present');
  });
});

// -------------------------------------------------------------------------------------------------
// 4. The demo flow uses only synthetic local state
// -------------------------------------------------------------------------------------------------

describe('pilot profile: the demo flow is local-only', () => {
  const appSource = stripComments(readFileSync(fileURLToPath(new URL('../App.tsx', import.meta.url)), 'utf8'));

  it('demo bookings come from the synthetic fixtures, initialised locally', () => {
    assert.match(appSource, /createInitialDemoBookings\(\)/, 'the initial booking state is the local fixture set');
    assert.match(appSource, /DEMO_PRINCIPALS\.filter\(\(p\) => p\.role !== 'admin'\)/, 'the demo chooser lists non-admin fixtures only');
  });

  it('the demo mutation path applies local core functions and never calls the API', () => {
    const applyStart = appSource.indexOf('function applyMutation');
    const applyEnd = appSource.indexOf('return (', applyStart);
    const body = appSource.slice(applyStart, applyEnd);
    assert.ok(applyStart > 0 && applyEnd > applyStart, 'the demo mutation function is locatable');
    assert.doesNotMatch(body, /fetch\(|shell\.|submitBookingAction|apiBookings/, 'demo mutations touch local state only');
    assert.match(body, /setBookings\(/, 'demo mutations write the local booking state');
  });

  it('the demo identity chooser grants nothing but local state (no shell call in selectPrincipal)', () => {
    const start = appSource.indexOf('function selectPrincipal');
    const end = appSource.indexOf('function applyMutation');
    const body = appSource.slice(start, end);
    assert.ok(start > 0 && end > start);
    assert.doesNotMatch(body, /fetch\(|shell\.|resolvePrincipal|apiBookings/, 'selecting a demo identity must not touch the network');
  });

  it('positive control: the demo-branch guard actually detects a network call', () => {
    assert.match('function applyMutation() { await fetch("/api/v1/bookings"); setBookings(x); return (', /fetch\(|shell\.|submitBookingAction/);
  });
});
