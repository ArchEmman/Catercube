/**
 * Authentication strategy boundary (D-012).
 *
 * ## Why this file exists
 * The console authenticates browsers with an `HttpOnly` HMAC-signed cookie (`src/lib/session.ts`).
 * A native iOS/Android app cannot reuse that mechanism, so the mobile surface needs a second,
 * documented path. D-012 is **not decided** beyond "keep the sandbox synthetic and temporary", and
 * production authentication is an explicit production-release blocker.
 *
 * ## What is implemented today
 * Only the **sandbox** strategy, which issues sessions for clearly-labelled synthetic principals and
 * refuses to operate when the deployment is not demonstrably a sandbox.
 *
 * ## What is deliberately NOT implemented
 * - No OTP sending, no SMS/WhatsApp provider, no user accounts.
 * - No bearer-token issuance, refresh rotation, or revocation store.
 * - No `expo-secure-store` wiring in `apps/mobile`.
 * Adding any of these without owner sign-off (and, for OTP, without a contracted India provider
 * under `D-007`) would be a security and compliance regression, not progress.
 *
 * ## Target design (owner-approved direction, to be built later)
 * 1. Managed India-supported identity/OTP provider, selected after evaluating availability,
 *    security, privacy, terms and cost.
 * 2. Native app uses the provider's native login flow, receives **short-lived** bearer access tokens,
 *    and stores refresh credentials in Expo SecureStore. Expiry, rotation, revocation and logout are
 *    required behaviours, not nice-to-haves.
 * 3. Web admin keeps `HttpOnly` cookie sessions.
 * 4. The backend validates **both** mechanisms and then applies the *same* server-side identity,
 *    role, tenant and object authorization rules. Client-supplied roles are never trusted — the
 *    `Principal` is always resolved server-side from the verified credential.
 * 5. Required tests before release: token expiry, revocation, disabled account, role change,
 *    cross-tenant denial, and the native secure-storage flow.
 *
 * See `docs/DECISIONS.md` (D-012, D-007) and `docs/SECURITY/THREAT_MODEL.md`.
 */

export type AuthStrategy = 'web_http_only_cookie' | 'native_bearer_token';

export interface AuthStrategyDescriptor {
  strategy: AuthStrategy;
  /** Surface this mechanism serves. */
  surface: 'web_admin' | 'native_app';
  status: 'sandbox_only' | 'target_not_implemented';
  description: string;
  /** Populated only when the strategy is actually available for use. */
  enabled: boolean;
}

export const AUTH_STRATEGIES: readonly AuthStrategyDescriptor[] = [
  {
    strategy: 'web_http_only_cookie',
    surface: 'web_admin',
    status: 'sandbox_only',
    description:
      'HMAC-signed HttpOnly cookie issued to synthetic sandbox principals. SameSite=Lax, 8h expiry, timing-safe signature check.',
    enabled: true
  },
  {
    strategy: 'native_bearer_token',
    surface: 'native_app',
    status: 'target_not_implemented',
    description:
      'Short-lived bearer access token from a managed India identity/OTP provider, with refresh credentials in Expo SecureStore, rotation, revocation and logout. NOT built — requires D-012/D-007 decisions and owner approval.',
    enabled: false
  }
];

/**
 * The console is only allowed to run its synthetic sign-in when the deployment is clearly a
 * non-production sandbox. Production must supply a real identity provider; until one exists,
 * failing closed is the correct behaviour.
 *
 * Returns a human-readable reason when sandbox auth must be refused.
 */
export function sandboxAuthRefusalReason(
  env: Record<string, string | undefined> = process.env
): string | null {
  const explicitAllow = env.CATERCUBE_ALLOW_SANDBOX_AUTH?.trim().toLowerCase();

  if (explicitAllow === 'true') {
    return null;
  }
  // Vercel previews are sandbox deployments by definition, but they must be protected separately.
  if (env.VERCEL_ENV === 'preview') {
    return null;
  }
  if (env.NODE_ENV !== 'production') {
    return null;
  }
  return (
    'Sandbox sign-in is disabled because this looks like a production deployment. ' +
    'Configure a real identity provider (D-012) before serving authenticated users, or set ' +
    'CATERCUBE_ALLOW_SANDBOX_AUTH=true for a deliberately synthetic preview environment.'
  );
}

/** Machine-readable summary for the operations UI and for tests. */
export function describeAuthBoundary(
  env: Record<string, string | undefined> = process.env
): {
  sandboxAuthAllowed: boolean;
  refusalReason: string | null;
  productionAuthReady: false;
  blocker: string;
  strategies: readonly AuthStrategyDescriptor[];
} {
  const refusalReason = sandboxAuthRefusalReason(env);
  return {
    sandboxAuthAllowed: refusalReason === null,
    refusalReason,
    // Hard-coded false on purpose: this must not become true until a real provider is integrated
    // and its tests pass. A plan existing is not evidence.
    productionAuthReady: false,
    blocker:
      'D-012: production identity/OTP provider not selected or integrated. Sandbox authentication must be removed or disabled before any public release.',
    strategies: AUTH_STRATEGIES
  };
}
