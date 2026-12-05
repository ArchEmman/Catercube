/** Proves the deployment mode for the env values actually committed in .env.example. */
import { register } from 'node:module';
register('./rn-alias.mjs', import.meta.url);

const { createMobileAuthRuntime } = await import('../apps/mobile/src/signin-runtime.ts');
const { readFileSync } = await import('node:fs');

// Parse .env.example (names + committed defaults only; there are no values).
const env = {};
for (const line of readFileSync(new URL('../.env.example', import.meta.url), 'utf8').split('\n')) {
  const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
  if (m) env[m[1]] = m[2];
}

const scenarios = [
  ['committed defaults, production build', env, false, 'noop-factory'],
  ['committed defaults, dev build', env, true, 'noop-factory'],
  ['production build + stale demo flag', { ...env, EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED: 'true', EXPO_PUBLIC_DEPLOYMENT: 'production' }, true, 'noop-factory'],
  ['dev build + demo flag', { ...env, EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED: 'true' }, true, 'noop-factory'],
  ['auth enabled but no URL/key', { ...env, EXPO_PUBLIC_SUPABASE_AUTH_ENABLED: 'true' }, false, 'noop-factory'],
  ['auth enabled + config (provider wins over demo)', {
    ...env,
    EXPO_PUBLIC_SUPABASE_AUTH_ENABLED: 'true',
    EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x',
    EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED: 'true'
  }, true, 'fake-client'],
  ['factory throws', {
    ...env,
    EXPO_PUBLIC_SUPABASE_AUTH_ENABLED: 'true',
    EXPO_PUBLIC_SUPABASE_URL: 'https://example.supabase.co',
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x'
  }, false, 'throwing-factory']
];

const factories = {
  'noop-factory': () => ({}),                  // a client that simply has no auth methods
  'fake-client': () => ({}),
  'throwing-factory': () => { throw new Error('boom'); }
};

const rows = scenarios.map(([name, e, dev, f]) => {
  const rt = createMobileAuthRuntime({ env: e, clientFactory: factories[f], isDevelopmentBuild: dev });
  return {
    scenario: name,
    mode: rt.mode.kind,
    shell: rt.shell !== null,
    demoAllowed: rt.diagnostics.demoIdentitiesAllowed
  };
});
console.log(JSON.stringify(rows, null, 1));
