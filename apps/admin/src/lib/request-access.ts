/**
 * D-012 — the shared, pure request-access decision.
 *
 * This is the **core of `resolveRequestPrincipal()`** (see `request-principal.ts`, its Next-coupled
 * wrapper). It exists as its own module so the decision is unit-testable: it imports nothing from
 * `next/*`, and every input — the `Authorization` header value and the cookie principal — is a plain
 * value the wrapper extracts.
 *
 * ## The one rule callers must internalise
 *
 * **A request that presents an `Authorization` header is bearer-authoritative.** Whatever the
 * outcome — verified, refused, or a deployment that cannot verify tokens at all — the session cookie
 * is never consulted. Letting a failed bearer fall through to a cookie would mean an attacker who
 * cannot forge a token could still ride in on a browser cookie the request happens to carry, and a
 * native client could silently receive the wrong principal's data. The outcome union encodes this:
 * there is no "bearer failed, try cookie" state to reach.
 *
 * ## Outcomes and who maps them to HTTP
 *
 * - `authenticated` — a principal, either mechanism. The caller runs its existing authorization
 *   (`authorizeAction()`, scoped projections). This module performs no authorization itself.
 * - `unauthenticated` — no `Authorization` header and no valid cookie. Callers map this to their
 *   existing 401 body, so the web cookie path is byte-identical to before this module existed.
 * - `refused` — a bearer was supplied and failed: 401, never a cookie fallback.
 * - `unassigned` — the token verified but the subject is unknown, unmapped or suspended: 403, no
 *   booking data, never a cookie fallback. Deliberately a different status from `refused`: the
 *   credential was fine, the account simply has no role.
 * - `unavailable` — a bearer was supplied but this deployment cannot verify tokens (no provider, no
 *   usable keys, no directory): 503, never a cookie fallback. Same codes as `/api/v1/auth/me`.
 */

import type { Principal } from '@catercube/core';
import {
  buildJwtConfig,
  describeProvider,
  revocationStore,
  verifyCredential,
  type InMemoryPrincipalDirectory,
  type JwtVerificationConfig,
  type SessionRevocationStore
} from './identity-provider.ts';
import {
  resolveDirectoryForDeployment,
  type DirectoryFixtureLabel
} from './principal-directory.ts';

/** Which mechanism authenticated the request. Audit/telemetry only — never an authorization input. */
export type AuthMechanism = 'sandbox_cookie' | 'bearer_token';

export type RequestAccessOutcome =
  | {
      kind: 'authenticated';
      principal: Principal;
      mechanism: AuthMechanism;
      /** Set only for the bearer path — lets responses carry the (non-production) directory label. */
      directoryLabel: DirectoryFixtureLabel | null;
    }
  | { kind: 'unauthenticated' }
  | { kind: 'refused'; code: 'BEARER_REQUIRED' | 'INVALID_TOKEN' }
  | { kind: 'unassigned'; reason: 'unknown_or_suspended' }
  | {
      kind: 'unavailable';
      code:
        | 'IDENTITY_PROVIDER_NOT_CONFIGURED'
        | 'IDENTITY_PROVIDER_INCOMPLETE'
        | 'DIRECTORY_NOT_CONFIGURED';
    };

export interface RequestAccessDeps {
  /** The raw `Authorization` header value, exactly as received (`null` when absent). */
  authorizationHeader: string | null;
  /**
   * The cookie principal if one was resolved, `null` if the cookie was absent/invalid, or
   * `undefined` if the caller did not resolve a cookie at all. All three mean "no cookie access"
   * for the outcome; the distinction is the wrapper's concern, not the decision's.
   */
  cookiePrincipal?: Principal | null | undefined;
  directory?: InMemoryPrincipalDirectory | null | undefined;
  directoryLabel?: DirectoryFixtureLabel | null | undefined;
  jwtConfig?: JwtVerificationConfig | null | undefined;
  revocations?: SessionRevocationStore | undefined;
  nowEpochSeconds?: number | undefined;
  env?: Record<string, string | undefined> | undefined;
}

/**
 * Decide how a request may act. Pure and synchronous — see the module comment for the rules.
 */
export function resolveRequestAccess(deps: RequestAccessDeps): RequestAccessOutcome {
  const env = deps.env ?? process.env;
  const authHeader = deps.authorizationHeader;

  // ---- bearer-authoritative path: any Authorization header at all -----------------------
  if (authHeader) {
    const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
    if (!match || !match[1]!.trim()) {
      // Supplied but unusable — the caller intended a token, so the cookie is not consulted.
      return { kind: 'refused', code: 'BEARER_REQUIRED' };
    }
    const token = match[1]!.trim();

    // An injected verification config *is* the deployment's key material (tests, and any caller that
    // owns its own JWKS), so it participates in the configured-check too. With no injection the
    // provider must stand on the environment alone — exactly like `/api/v1/auth/me`.
    const injectedProviderConfig = deps.jwtConfig
      ? {
          supabaseJwtIssuer: deps.jwtConfig.issuer,
          supabaseJwtAudience: deps.jwtConfig.audience,
          signingKeys: deps.jwtConfig.keys
        }
      : undefined;
    const provider = describeProvider(env, injectedProviderConfig);
    if (!provider.configured) {
      // A bearer token cannot be verified here. Refusing (503) rather than falling back to the
      // cookie is the fail-closed reading of "never fall back on an invalid bearer".
      return { kind: 'unavailable', code: 'IDENTITY_PROVIDER_NOT_CONFIGURED' };
    }

    const config = deps.jwtConfig ?? buildJwtConfig(env);
    if (!config) {
      return { kind: 'unavailable', code: 'IDENTITY_PROVIDER_INCOMPLETE' };
    }

    const resolved =
      deps.directory !== undefined
        ? { directory: deps.directory, label: deps.directoryLabel ?? null }
        : resolveDirectoryForDeployment(env);
    if (!resolved || !resolved.directory) {
      return { kind: 'unavailable', code: 'DIRECTORY_NOT_CONFIGURED' };
    }

    const result = verifyCredential(
      token,
      {
        config,
        directory: resolved.directory,
        revocations: deps.revocations ?? revocationStore,
      },
      deps.nowEpochSeconds ?? Math.floor(Date.now() / 1000)
    );

    if (!result.ok) {
      // Verified-but-not-enrolled is a different state from a bad credential: the token is real,
      // the account simply has no role. Everything else is one indistinguishable refusal.
      if (result.reason === 'unknown_principal') {
        return { kind: 'unassigned', reason: 'unknown_or_suspended' };
      }
      return { kind: 'refused', code: 'INVALID_TOKEN' };
    }
    if (!result.principal) {
      // Defensive: verifyCredential promises a principal on success. Never invent one.
      return { kind: 'refused', code: 'INVALID_TOKEN' };
    }
    return {
      kind: 'authenticated',
      principal: result.principal,
      mechanism: 'bearer_token',
      directoryLabel: resolved.label
    };
  }

  // ---- cookie path: unchanged behaviour, reached only when no Authorization header was sent ----
  if (deps.cookiePrincipal) {
    return {
      kind: 'authenticated',
      principal: deps.cookiePrincipal,
      mechanism: 'sandbox_cookie',
      directoryLabel: null
    };
  }
  return { kind: 'unauthenticated' };
}

/**
 * Map a non-authenticated outcome to its HTTP response body, so the status/code matrix is unit-tested
 * rather than re-derived in a route. The error texts match `/api/v1/auth/me` exactly.
 *
 * Returns `null` for `authenticated` (the caller builds its 200 payload) and for `unauthenticated`
 * (each route keeps its own pre-existing 401 body, so the web cookie path is untouched).
 */
export function accessErrorResponse(
  outcome: RequestAccessOutcome
): { status: number; body: Record<string, string> } | null {
  switch (outcome.kind) {
    case 'authenticated':
    case 'unauthenticated':
      return null;
    case 'refused':
      return outcome.code === 'BEARER_REQUIRED'
        ? { status: 401, body: { error: 'A bearer token is required.', code: 'BEARER_REQUIRED' } }
        : { status: 401, body: { error: 'That session is not valid.', code: 'INVALID_TOKEN' } };
    case 'unassigned':
      // 403, not 200-empty: "you have no bookings" and "you are not enrolled" must not be
      // indistinguishable to the caller, and no scoped payload is built at all.
      return {
        status: 403,
        body: {
          error: 'This account is not enrolled for any events yet.',
          code: 'UNASSIGNED'
        }
      };
    case 'unavailable':
      return outcome.code === 'IDENTITY_PROVIDER_NOT_CONFIGURED'
        ? {
            status: 503,
            body: {
              error: 'Authentication is not configured on this deployment.',
              code: 'IDENTITY_PROVIDER_NOT_CONFIGURED'
            }
          }
        : outcome.code === 'IDENTITY_PROVIDER_INCOMPLETE'
          ? {
              status: 503,
              body: {
                error: 'Authentication is not fully configured on this deployment.',
                code: 'IDENTITY_PROVIDER_INCOMPLETE'
              }
            }
          : {
              status: 503,
              body: {
                error: 'No principal directory is configured for this deployment.',
                code: 'DIRECTORY_NOT_CONFIGURED'
              }
            };
  }
}
