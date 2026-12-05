/**
 * D-012 — request-level principal resolution.
 *
 * Bridges the two credential mechanisms onto the **same** `Principal`:
 *   - browsers  → `HttpOnly` HMAC-signed cookie (unchanged, see `session.ts` / `session-cookie.ts`)
 *   - native    → `Authorization: Bearer <provider access token>`
 *
 * Authorization is not performed here and is not changed by this file. Callers receive a `Principal`
 * and pass it to `authorizeAction()`, exactly as before. If this module ever needs to know a role,
 * something has gone wrong.
 *
 * Deny by default:
 *   - unknown/absent credential → null
 *   - provider configured but token invalid → null (never falls back to the cookie)
 *   - provider not configured → the bearer path is simply unavailable; cookie sessions behave as today
 */

import { cookies } from 'next/headers';
import type { Principal } from '@catercube/core';
import { SESSION_COOKIE_NAME, verifySignedSessionToken } from '@/lib/session';
import {
  SessionRevocationStore,
  describeProvider,
  verifyCredential,
  buildJwtConfig,
  type InMemoryPrincipalDirectory,
  type JwtVerificationConfig
} from '@/lib/identity-provider';

/**
 * Which mechanism authenticated the request. Recorded so audit/telemetry can distinguish them and
 * so a test can prove the bearer path was taken — but it is **never** an authorization input.
 */
export type AuthMechanism = 'sandbox_cookie' | 'bearer_token';

export interface ResolvedRequestPrincipal {
  principal: Principal;
  mechanism: AuthMechanism;
}

/**
 * Process-local instances for the development integration. Production replaces these with a durable
 * directory and revocation store; both are interfaces so the swap is mechanical.
 */
export const revocationStore = new SessionRevocationStore();

/**
 * Resolve the caller from whichever credential is present.
 *
 * Order: bearer token first (an explicit, unambiguous intent), then the sandbox cookie. A bad bearer
 * token does **not** fall through to the cookie — a request that presents a credential which fails
 * verification is treated as unauthenticated rather than quietly downgraded.
 */
export async function resolveRequestPrincipal(
  request: Request,
  deps: {
    cookiePrincipal?: Principal | null;
    directory?: InMemoryPrincipalDirectory;
    jwtConfig?: JwtVerificationConfig | null;
    revocations?: SessionRevocationStore;
    nowEpochSeconds?: number;
    env?: Record<string, string | undefined>;
  } = {}
): Promise<ResolvedRequestPrincipal | null> {
  const env = deps.env ?? process.env;
  const authHeader = request.headers.get('authorization');

  if (authHeader) {
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (!match) return null;
    const token = match[1]!.trim();

    const provider = describeProvider(env);
    // If the deployment has no provider, a bearer token cannot be trusted — refuse rather than
    // pretend. The caller may still use the cookie path.
    if (!provider.configured) return null;

    const config = deps.jwtConfig ?? buildJwtConfig(env);
    if (!config || !deps.directory) return null;

    const result = verifyCredential(
      token,
      {
        config,
        directory: deps.directory,
        revocations: deps.revocations ?? revocationStore
      },
      deps.nowEpochSeconds ?? Math.floor(Date.now() / 1000)
    );

    if (!result.ok || !result.principal) return null;
    return { principal: result.principal, mechanism: 'bearer_token' };
  }

  // Cookie path — unchanged behaviour from before this session.
  let principal = deps.cookiePrincipal;
  if (principal === undefined) {
    const cookieStore = await cookies();
    principal = verifySignedSessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  }
  if (!principal) return null;
  return { principal, mechanism: 'sandbox_cookie' };
}
