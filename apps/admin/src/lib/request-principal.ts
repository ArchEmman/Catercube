/**
 * D-012 — request-level principal resolution (Next-coupled wrapper).
 *
 * Bridges the two credential mechanisms onto the **same** `Principal`:
 *   - browsers  → `HttpOnly` HMAC-signed cookie (unchanged, see `session.ts` / `session-cookie.ts`)
 *   - native    → `Authorization: Bearer <provider access token>`
 *
 * The decision itself lives in `request-access.ts` (pure, unit-tested). This wrapper only extracts
 * the two inputs — the `Authorization` header and, when there is none, the session cookie — and
 * delegates. Authorization is not performed here and is not changed by this file: callers receive a
 * principal and pass it to `authorizeAction()`, exactly as before. If this module ever needs to know
 * a role, something has gone wrong.
 *
 * **Bearer-authoritative:** when an `Authorization` header is present the cookie is never read —
 * not on failure, not on a deployment without a provider, never. See `request-access.ts` for why.
 *
 * Deny by default: with no credential at all the outcome is `unauthenticated`, and each caller maps
 * that to its own pre-existing 401 body.
 */

import { cookies } from 'next/headers.js';
import type { Principal } from '@catercube/core';
import { SESSION_COOKIE_NAME, verifySignedSessionToken } from './session.ts';
import type { DirectoryFixtureLabel } from './principal-directory.ts';
import type { InMemoryPrincipalDirectory, JwtVerificationConfig, SessionRevocationStore } from './identity-provider.ts';
import {
  resolveRequestAccess,
  type RequestAccessOutcome,
  type AuthMechanism
} from './request-access.ts';

export type { RequestAccessOutcome, AuthMechanism };

/**
 * Resolve the caller from whichever credential is present.
 *
 * Returns a discriminated outcome — never a bare `Principal | null` — so a caller cannot
 * accidentally treat "bearer failed" as "no credential" and fall through to the cookie.
 */
export async function resolveRequestPrincipal(
  request: Request,
  deps: {
    cookiePrincipal?: Principal | null;
    directory?: InMemoryPrincipalDirectory | null;
    directoryLabel?: DirectoryFixtureLabel | null;
    jwtConfig?: JwtVerificationConfig | null;
    revocations?: SessionRevocationStore;
    nowEpochSeconds?: number;
    env?: Record<string, string | undefined>;
  } = {}
): Promise<RequestAccessOutcome> {
  const authHeader = request.headers.get('authorization');

  // Bearer-authoritative: with a header present the cookie is not even read. Without one, resolve
  // the sandbox cookie exactly as every route did before this module existed.
  let cookiePrincipal: Principal | null | undefined = deps.cookiePrincipal;
  if (!authHeader && cookiePrincipal === undefined) {
    const cookieStore = await cookies();
    cookiePrincipal = verifySignedSessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);
  }

  return resolveRequestAccess({
    authorizationHeader: authHeader,
    cookiePrincipal,
    directory: deps.directory,
    directoryLabel: deps.directoryLabel,
    jwtConfig: deps.jwtConfig,
    revocations: deps.revocations,
    nowEpochSeconds: deps.nowEpochSeconds,
    env: deps.env
  });
}
