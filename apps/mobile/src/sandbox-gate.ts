/**
 * D-012 — may this build offer synthetic demo identities?
 *
 * ## Why this is a copy and not an import
 *
 * The web console decides this in `apps/admin/src/lib/auth-strategy.ts` from server-side environment
 * variables (`CATERCUBE_ALLOW_SANDBOX_AUTH`, `VERCEL_ENV`, `NODE_ENV`). A native app bundle has **no
 * server environment**: `process.env` is inlined at build time and everything reachable by the
 * bundler is public. So the same policy is restated here against explicitly supplied inputs, and the
 * decision is made by the app at build/launch time.
 *
 * Restating a rule is a duplication risk, so the *behaviour* is pinned by tests on both sides:
 * the admin tests pin the server rule, and `sandbox-gate.test.ts` pins this one to the same table.
 *
 * ## The default that matters
 *
 * Everything is **deny**. A production build with no explicit flag gets `false`, which lands the
 * user on `not_configured` — a screen that says real sign-in is not configured. It does not get a
 * list of people they can sign in as.
 */

export interface SandboxGateInput {
  /**
   * Explicit opt-in. On native this is `EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED === 'true'`; it is the
   * native equivalent of the console's `CATERCUBE_ALLOW_SANDBOX_AUTH`.
   */
  allowDemoIdentities: boolean;
  /** `__DEV__` in a React Native runtime. A development build is a sandbox by definition. */
  isDevelopmentBuild: boolean;
  /**
   * Whether the build is identifiable as a preview/sandbox artifact. Native apps have no Vercel
   * equivalent, so this is false unless a build explicitly says so; it exists so the two gates can
   * be reasoned about in one place.
   */
  isPreviewDeployment: boolean;
  /** True for an app-store/`--no-dev` production binary. */
  isProductionBuild: boolean;
}

/**
 * `true` only when the build is demonstrably a sandbox.
 *
 * Order matters: an explicit production build is refused **even if** a development flag leaked in,
 * because that is exactly the misconfiguration this gate exists to survive.
 */
export function demoIdentitiesAllowed(input: SandboxGateInput): boolean {
  if (input.isProductionBuild) return false;
  if (input.allowDemoIdentities) return true;
  if (input.isPreviewDeployment) return true;
  return input.isDevelopmentBuild;
}

/**
 * Read the gate from the values Expo actually exposes.
 *
 * `__DEV__` is React Native's own flag; the rest come from `EXPO_PUBLIC_*`, which are public by
 * design. Nothing here is a secret and nothing here decides authorization — it only chooses whether
 * a synthetic chooser is drawn.
 */
export function demoGateFromEnvironment(
  env: Record<string, string | undefined>,
  isDevelopmentBuild: boolean
): boolean {
  const flag = env.EXPO_PUBLIC_DEMO_IDENTITIES_ENABLED?.trim().toLowerCase() === 'true';
  const preview = env.EXPO_PUBLIC_DEPLOYMENT?.trim().toLowerCase() === 'preview';
  // Expo sets this when building a production binary (`expo build` / EAS production profile).
  const production = env.EXPO_PUBLIC_DEPLOYMENT?.trim().toLowerCase() === 'production';
  return demoIdentitiesAllowed({
    allowDemoIdentities: flag,
    isDevelopmentBuild,
    isPreviewDeployment: preview,
    isProductionBuild: production
  });
}

/** Shown on the sign-in screen when neither surface is available. Never offers an identity. */
export const AUTH_UNAVAILABLE_COPY = {
  title: 'Sign-in is not configured on this build',
  body:
    'This build has no authentication provider configured, and it is not a recognised sandbox, so ' +
    'no sign-in method is available. This is intentional: the app will not fall back to shared ' +
    'fixtures. Contact the CaterCube team if you expected to be able to sign in.',
  detail: 'D-012 · production authentication is not configured'
} as const;
