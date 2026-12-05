/**
 * D-012 — the mobile client for CaterCube's own API.
 *
 * ## The rule this file exists to enforce
 *
 * The app sends **one credential**: the short-lived access token, as `Authorization: Bearer …`. The
 * refresh token is never part of a request, a URL, a header or a log. It exists only inside
 * `SecureSessionManager` and is spent by the provider when a refresh is needed.
 *
 * Why this matters beyond tidiness: a refresh token in a header is a long-lived credential that any
 * proxy, CDN or crash reporter along the path may record. The access token is short-lived and
 * scoped; the refresh token is neither. The type below makes the mistake hard to make — the request
 * function takes a `StoredSession` and picks the access token out of it, so there is no parameter
 * through which a caller could pass a refresh token.
 *
 * ## What it does not do
 *
 * It does not decide roles. `/api/v1/auth/me` returns a server-resolved `Principal` or an explicit
 * `unassigned` marker, and this client passes that through unchanged. There is no local role logic
 * and no fallback to a fixtures identity.
 */

import type { StoredSession } from './secure-session';

/** What the server said about this token. */
export type WhoAmIResult =
  /** The subject is mapped server-side to a role and tenant. */
  | {
      kind: 'assigned';
      principal: {
        id: string;
        name: string;
        role: string;
        vendorId?: string;
        assignedBookingIds?: readonly string[];
      };
      /** True when the server resolved from a non-production fixture directory. */
      fixtureDirectory: boolean;
    }
  /**
   * The token verified, but the subject is unknown, unmapped or suspended. This is **not** an error:
   * it is the expected state of a user who has not been enrolled. The app stays on pending-role.
   */
  | { kind: 'unassigned'; reason: string; fixtureDirectory: boolean }
  /** The credential was refused. The app must clear the session and return to sign-in. */
  | { kind: 'unauthorized'; code: string }
  /** The deployment cannot authenticate yet, or the API is unreachable. Retryable. */
  | { kind: 'unavailable'; retryable: boolean; code: string; message: string };

export interface ApiClientOptions {
  /** API origin, e.g. `https://console.example.com`. No trailing slash required. */
  baseUrl: string;
  /** Injected so tests never touch the network. */
  fetchImpl?: FetchLike;
  /** Request timeout. A hung request must not leave the UI spinning forever. */
  timeoutMs?: number;
}

/** Minimal `fetch` shape, so a test double does not need the whole DOM type. */
export type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; signal?: AbortSignal }
) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}>;

const DEFAULT_TIMEOUT_MS = 10_000;

/**
 * Pull the access token out of a stored session.
 *
 * Exported so the property can be tested directly: it is the one place a refresh token could leak
 * into a request, and the test asserts it cannot.
 */
export function bearerHeader(session: StoredSession): string {
  // Only `accessToken`. Never `refreshToken`, never both, never a joined string.
  return `Bearer ${session.accessToken}`;
}

/** Strip a trailing slash so paths do not double up. */
function joinUrl(baseUrl: string, path: string): string {
  return `${baseUrl.replace(/\/+$/, '')}${path}`;
}

/**
 * Ask the server which principal this token belongs to.
 *
 * `GET /api/v1/auth/me`. The response is mapped onto a closed set of outcomes so the UI never
 * interprets a raw body, and an unexpected shape is treated as unavailable rather than trusted.
 *
 * `session` is passed whole only so the access token can be read from it; the refresh token is not
 * reachable from here — see `bearerHeader`.
 */
export async function fetchWhoAmI(
  session: StoredSession,
  options: ApiClientOptions
): Promise<WhoAmIResult> {
  const fetchImpl: FetchLike = options.fetchImpl ?? (fetch as unknown as FetchLike);
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  let response: Awaited<ReturnType<FetchLike>>;
  try {
    response = await fetchImpl(joinUrl(options.baseUrl, '/api/v1/auth/me'), {
      method: 'GET',
      headers: {
        authorization: bearerHeader(session),
        accept: 'application/json'
      },
      ...(controller ? { signal: controller.signal } : {})
    });
  } catch {
    // Transport failure: no status, nothing verified. Retryable — the session may still be good.
    return {
      kind: 'unavailable',
      retryable: true,
      code: 'NETWORK_ERROR',
      message: 'Could not reach CaterCube. Check your connection and try again.'
    };
  } finally {
    if (timer) clearTimeout(timer);
  }

  // ---- credential refused ----------------------------------------------------------------
  if (response.status === 401) {
    return { kind: 'unauthorized', code: 'INVALID_TOKEN' };
  }

  // ---- deployment not ready, or a server fault -------------------------------------------
  if (response.status === 503) {
    return {
      kind: 'unavailable',
      retryable: true,
      code: 'AUTH_NOT_CONFIGURED',
      message: 'Sign-in is not available on this deployment yet. Please try again later.'
    };
  }
  if (!response.ok) {
    return {
      kind: 'unavailable',
      retryable: response.status >= 500,
      code: `HTTP_${response.status}`,
      message: 'CaterCube could not answer that request. Please try again.'
    };
  }

  // ---- a verified caller -----------------------------------------------------------------
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    // A 200 we cannot parse must not be interpreted as an assignment.
    return {
      kind: 'unavailable',
      retryable: true,
      code: 'MALFORMED_RESPONSE',
      message: 'CaterCube returned an unexpected response. Please try again.'
    };
  }

  return interpretWhoAmI(body);
}

/**
 * Interpret a 200 body.
 *
 * Deliberately strict: an unknown shape is `unavailable`, never `assigned`. Reading a role out of an
 * unexpected payload is how a client ends up showing data on a malformed response.
 */
export function interpretWhoAmI(body: unknown): WhoAmIResult {
  if (typeof body !== 'object' || body === null) {
    return {
      kind: 'unavailable',
      retryable: true,
      code: 'MALFORMED_RESPONSE',
      message: 'CaterCube returned an unexpected response. Please try again.'
    };
  }
  const record = body as Record<string, unknown>;
  const directory = (record.directory ?? {}) as Record<string, unknown>;
  const fixtureDirectory = directory.fixture === true;

  if (record.unassigned === true) {
    return {
      kind: 'unassigned',
      reason: typeof record.reason === 'string' ? record.reason : 'unknown',
      fixtureDirectory
    };
  }

  const principal = record.principal;
  if (typeof principal === 'object' && principal !== null) {
    const p = principal as Record<string, unknown>;
    // A principal without an id or a role is not a principal. Refuse rather than render "undefined".
    if (typeof p.id === 'string' && p.id && typeof p.name === 'string' && typeof p.role === 'string' && p.role) {
      return {
        kind: 'assigned',
        principal: {
          id: p.id,
          name: p.name,
          role: p.role,
          ...(typeof p.vendorId === 'string' ? { vendorId: p.vendorId } : {}),
          ...(Array.isArray(p.assignedBookingIds)
            ? { assignedBookingIds: p.assignedBookingIds.filter((x): x is string => typeof x === 'string') }
            : {})
        },
        fixtureDirectory
      };
    }
  }

  // `authenticated: true` with neither a principal nor an unassigned marker is a server bug we must
  // not paper over by assuming a role.
  return {
    kind: 'unavailable',
    retryable: true,
    code: 'MALFORMED_RESPONSE',
    message: 'CaterCube returned an unexpected response. Please try again.'
  };
}

/**
 * Copy shown on the pending-role screen, per outcome.
 *
 * Kept next to the client so the wording cannot drift from the case it describes, and so a test can
 * assert that no message implies an account exists for an unassigned user.
 */
export function whoAmICopy(result: WhoAmIResult): string {
  switch (result.kind) {
    case 'assigned':
      return result.fixtureDirectory
        ? 'Signed in with a non-production test mapping.'
        : 'Signed in.';
    case 'unassigned':
      return (
        'Your account is not yet enrolled for any events. CaterCube staff resolve access on the ' +
        'server; there is nothing to do on this device until that is set up.'
      );
    case 'unauthorized':
      return 'Your session is no longer valid. Sign in again to continue.';
    case 'unavailable':
      return result.message;
  }
}
