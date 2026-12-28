/**
 * D-012 — the one place the app reads its authentication environment.
 *
 * Everything downstream (the shell, the screens) receives constructed objects. Concentrating the
 * decisions here means "can this build sign anyone in?" has exactly one answer in the codebase, and
 * it can be tested by passing a plain object instead of mutating `process.env`.
 *
 * ## Fail-closed order
 *
 * 1. **Provider** — built only by `createSupabaseSessionProvider`, which itself requires
 *    `EXPO_PUBLIC_SUPABASE_AUTH_ENABLED === 'true'` *and* a valid https URL/key *and* a factory.
 * 2. **Demo identities** — allowed only by the sandbox gate, and only when no provider exists.
 * 3. **Neither** — `AuthUnavailable`. This is the Production state today, and it stays that way
 *    until the owner completes D-012.
 *
 * Step 2 deliberately cannot run when step 1 succeeded: a deployment with real auth configured can
 * never be downgraded to synthetic accounts by flipping a sandbox flag.
 */

import { createSecureStoreAdapter, resolveProviderConfig, SecureSessionManager } from './secure-session.ts';
import { createSupabaseSessionProvider, type SupabaseClientFactory } from './supabase-session-provider.ts';
import { createSessionShell, type SessionShell } from './session-shell.ts';
import { demoGateFromEnvironment } from './sandbox-gate.ts';
import { resolveSignInMode, type ProviderAvailability, type SignInProvider } from './signin-flow.ts';

export interface MobileAuthRuntime {
  /** Which sign-in surface to draw. */
  mode: ProviderAvailability;
  /**
   * The shell, or `null` when there is nothing to sign in *with*. `null` is not a failure: it is the
   * honest state of a build without configuration, and the screen renders `AuthUnavailable`.
   */
  shell: SessionShell | null;
  /** The provider instance, exposed so the UI can distinguish it from a demo identity label. */
  provider: SignInProvider | null;
  /** Diagnostic only — variable *names*, never values, and never shown to end users. */
  diagnostics: {
    supabaseAuthEnabled: boolean;
    providerConfigured: boolean;
    demoIdentitiesAllowed: boolean;
  };
}

export interface RuntimeOptions {
  env: Record<string, string | undefined>;
  /** Real client factory. Injected so tests never build an SDK client. */
  clientFactory: SupabaseClientFactory | null;
  /** `__DEV__` from React Native; `true` in a development build. */
  isDevelopmentBuild: boolean;
  /** Injectable clock for deterministic expiry in tests. */
  now?: () => number;
}

/**
 * Build the runtime.
 *
 * Never throws: a client factory that explodes, a corrupt environment or an unavailable keychain all
 * resolve to "no sign-in", which the UI renders as a dead end rather than a demo chooser.
 */
export function createMobileAuthRuntime(options: RuntimeOptions): MobileAuthRuntime {
  const { env, clientFactory, isDevelopmentBuild } = options;
  const now = options.now ?? Date.now;

  // One gate, read once. `demoGateFromEnvironment` already applies the production refusal.
  const demoAllowed = demoGateFromEnvironment(env, isDevelopmentBuild);

  let provider: SignInProvider | null = null;
  let manager: SecureSessionManager | null = null;

  try {
    const supabase = createSupabaseSessionProvider(env, resolveProviderConfig, clientFactory);
    if (supabase) {
      provider = supabase;
      manager = new SecureSessionManager({
        store: createSecureStoreAdapter(),
        provider: supabase,
        // One clock for the manager and the shell, so expiry cannot be judged two different ways.
        now
      });
    }
  } catch {
    // Construction must never take the app down; treat it as "not configured".
    provider = null;
    manager = null;
  }

  const providerConfigured = provider !== null && manager !== null;

  // `resolveSignInMode` encodes the precedence (provider wins, demo needs the sandbox gate), so the
  // screen and this runtime cannot disagree about which surface exists.
  const mode = resolveSignInMode({
    providerConfigured,
    demoIdentitiesAllowed: demoAllowed
  });

  const shell =
    providerConfigured && manager
      ? createSessionShell({ manager, provider, now })
      : null;

  return {
    mode,
    shell,
    provider,
    diagnostics: {
      supabaseAuthEnabled: env.EXPO_PUBLIC_SUPABASE_AUTH_ENABLED?.trim().toLowerCase() === 'true',
      providerConfigured,
      demoIdentitiesAllowed: demoAllowed
    }
  };
}
