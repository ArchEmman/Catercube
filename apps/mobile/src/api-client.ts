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
  init: { method: string; headers: Record<string, string>; body?: string; signal?: AbortSignal }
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

// ================================================================================================
// Bookings — GET /api/v1/bookings (the Session-15 bearer-protected read route)
// ================================================================================================

/**
 * One booking exactly as the server projected it for this principal.
 *
 * Deliberately a small, closed shape: the client renders these fields and nothing else. It never
 * widens the list, never invents a booking, and never re-derives what the scoped projection already
 * decided — the server's `listScopedBookingsForPrincipal` is the only authority on what this caller
 * may see.
 */
export interface BookingListItem {
  id: string;
  status: string;
  guestCount: number;
  eventDateIso: string;
  venueSummary: string;
  /**
   * Session 21: present in the server projection (`safetyBrief.vendorAcknowledgedAt`) and used ONLY
   * to guide which existing action the UI offers next (ack before accept). `null` means the server
   * did not include it — the client never guesses a value, and the server remains the authority on
   * whether an action is valid.
   */
  vendorAllergyAckedAtIso: string | null;
}

/** What the server said about this caller's bookings. */
export type BookingsResult =
  /**
   * A 200 from `GET /api/v1/bookings`. `bookings` is exactly what the server returned, in the
   * server's order — an empty array is a real answer (the empty state), not an error.
   */
  | { kind: 'loaded'; bookings: readonly BookingListItem[]; fixtureDirectory: boolean }
  /**
   * 403 `UNASSIGNED`: the token verified at request time but the caller is unknown, unmapped or
   * suspended. No booking data exists in this outcome — not an empty list, nothing.
   */
  | { kind: 'unassigned' }
  /** The credential was refused. The app must clear the session and return to sign-in. */
  | { kind: 'unauthorized'; code: string }
  /** The API is unreachable, not configured, or answered with an unusable body. Retryable. */
  | { kind: 'unavailable'; retryable: boolean; code: string; message: string };

/**
 * Fetch the caller's scoped bookings.
 *
 * Same rules as `fetchWhoAmI`: the request carries **only** `Authorization: Bearer <accessToken>`
 * plus `Accept`, has no body, and the refresh token is not reachable from this path. There is no
 * cookie and no demo fallback anywhere in this client — a refused token is refused.
 */
export async function fetchBookings(
  session: StoredSession,
  options: ApiClientOptions
): Promise<BookingsResult> {
  const fetchImpl: FetchLike = options.fetchImpl ?? (fetch as unknown as FetchLike);
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  let response: Awaited<ReturnType<FetchLike>>;
  try {
    response = await fetchImpl(joinUrl(options.baseUrl, '/api/v1/bookings'), {
      method: 'GET',
      headers: {
        authorization: bearerHeader(session),
        accept: 'application/json'
      },
      ...(controller ? { signal: controller.signal } : {})
    });
  } catch {
    return {
      kind: 'unavailable',
      retryable: true,
      code: 'NETWORK_ERROR',
      message: 'Could not reach CaterCube. Check your connection and try again.'
    };
  } finally {
    if (timer) clearTimeout(timer);
  }

  if (response.status === 401) {
    return { kind: 'unauthorized', code: 'INVALID_TOKEN' };
  }
  // 403 is reserved on this route for "verified but unassigned". No data leaves the server and none
  // is synthesised here.
  if (response.status === 403) {
    return { kind: 'unassigned' };
  }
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

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return {
      kind: 'unavailable',
      retryable: true,
      code: 'MALFORMED_RESPONSE',
      message: 'CaterCube returned an unexpected response. Please try again.'
    };
  }

  return interpretBookings(body);
}

/**
 * Interpret a 200 bookings body.
 *
 * Strict and additive: the list is copied item-by-item in the server's order; an item missing a
 * required field is dropped (never filled in); a body with no array is `unavailable`, never an
 * empty list. An unparseable principal-shaped body must not become "no bookings" — that would
 * disguise a server fault as an honest empty state.
 */
export function interpretBookings(body: unknown): BookingsResult {
  if (typeof body !== 'object' || body === null) {
    return unavailableBookings();
  }
  const record = body as Record<string, unknown>;
  const directory = (record.directory ?? (record.access as Record<string, unknown> | undefined)?.directory ??
    {}) as Record<string, unknown>;
  const fixtureDirectory = directory.fixture === true;

  if (!Array.isArray(record.bookings)) {
    return unavailableBookings();
  }

  const bookings: BookingListItem[] = [];
  for (const item of record.bookings) {
    if (typeof item !== 'object' || item === null) continue;
    const b = item as Record<string, unknown>;
    // Every rendered field must be present and correctly typed. A missing field drops the item —
    // it is never defaulted, because a defaulted value is a synthesized booking.
    if (
      typeof b.id === 'string' && b.id &&
      typeof b.status === 'string' && b.status &&
      typeof b.guestCount === 'number' && Number.isFinite(b.guestCount) &&
      typeof b.eventDateIso === 'string' && b.eventDateIso &&
      typeof b.venueSummary === 'string'
    ) {
      const safetyBrief = (b.safetyBrief ?? {}) as Record<string, unknown>;
      bookings.push({
        id: b.id,
        status: b.status,
        guestCount: b.guestCount,
        eventDateIso: b.eventDateIso,
        venueSummary: b.venueSummary,
        vendorAllergyAckedAtIso: typeof safetyBrief.vendorAcknowledgedAt === 'string'
          ? safetyBrief.vendorAcknowledgedAt
          : null
      });
    }
  }

  return { kind: 'loaded', bookings, fixtureDirectory };
}

function unavailableBookings(): BookingsResult {
  return {
    kind: 'unavailable',
    retryable: true,
    code: 'MALFORMED_RESPONSE',
    message: 'CaterCube returned an unexpected response. Please try again.'
  };
}

/** Copy for the bookings screen, per outcome — same discipline as `whoAmICopy`. */
export function bookingsCopy(result: BookingsResult): string {
  switch (result.kind) {
    case 'loaded':
      return result.fixtureDirectory
        ? 'Synthetic fixture data from a non-production test mapping. Not real events.'
        : 'Live data from CaterCube.';
    case 'unassigned':
      return (
        'Your account is not yet enrolled for any events, so there is nothing to show. ' +
        'CaterCube staff resolve access on the server.'
      );
    case 'unauthorized':
      return 'Your session is no longer valid. Sign in again to continue.';
    case 'unavailable':
      return result.message;
  }
}

// ================================================================================================
// Booking actions — POST /api/v1/bookings/[id]/actions (the Session-17 bearer-protected write route)
// ================================================================================================

/**
 * The only payloads this client sends. Each mirrors one existing server command (the schema in
 * `booking-commands.ts`); there is deliberately no way to express `assign_operations`, a payment
 * command, a role, an actor id, a tenant or an assignment from here — the server resolves all of
 * those from the bearer token and refuses anything else.
 */
export type BookingActionPayload =
  | { command: 'acknowledge_vendor_allergy' }
  | { command: 'transition_status'; toStatus: 'VENDOR_ACCEPTED' }
  | { command: 'confirm_field_safety_brief' };

/** The post-write booking view the server projected for this principal. */
export interface BookingActionView {
  id: string;
  status: string;
  /** Present when the executed action was (or already was) the vendor allergy acknowledgement. */
  vendorAllergyAckedAtIso: string | null;
}

/**
 * What the server said about one write attempt.
 *
 * The set is closed so the UI cannot invent a state. `'ambiguous'` deserves its own kind: a
 * transport failure on a **write** means the server may or may not have applied the action — that
 * is a different situation from a read's retryable failure, and the UI must refresh the server
 * state and show a clear outcome before offering another attempt. The client never auto-retries a
 * write.
 */
export type BookingActionOutcome =
  /** 200 with the server's projected booking. The caller must still refetch before claiming anything. */
  | { kind: 'succeeded'; booking: BookingActionView }
  /** 403 `Denied: …` — the server's role/assignment/lifecycle denial, text verbatim. */
  | { kind: 'forbidden'; message: string }
  /** 403 `UNASSIGNED` — the token verified but the subject is unknown, unmapped or suspended. */
  | { kind: 'unassigned' }
  /** 422 — the server's transition/safety invariant rejection, text verbatim. */
  | { kind: 'invalidTransition'; message: string }
  /** 400 — the server could not understand the command (a client bug, not a retry situation). */
  | { kind: 'rejected'; message: string }
  /** 404 — masked: the booking does not exist or is not visible to this caller. */
  | { kind: 'notFound'; message: string }
  /** 401 — the credential was refused. No fallback: the app must return to sign-in. */
  | { kind: 'unauthorized'; code: string }
  /** The request never got a response. The write MAY have been applied. Refresh before retrying. */
  | { kind: 'ambiguous'; message: string }
  /** The deployment answered but could not serve the write, or answered unusably. */
  | { kind: 'unavailable'; retryable: boolean; code: string; message: string };

/**
 * Submit one booking action.
 *
 * Same discipline as every other call in this file: **only** the access token goes out (`bearerHeader`
 * reads it from the stored session; the refresh token is unreachable here), there is no cookie and
 * no demo-identity fallback, and a refused credential is refused — the caller decides what to show.
 */
export async function submitBookingAction(
  session: StoredSession,
  bookingId: string,
  payload: BookingActionPayload,
  options: ApiClientOptions
): Promise<BookingActionOutcome> {
  const fetchImpl: FetchLike = options.fetchImpl ?? (fetch as unknown as FetchLike);
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  let response: Awaited<ReturnType<FetchLike>>;
  try {
    response = await fetchImpl(joinUrl(options.baseUrl, `/api/v1/bookings/${encodeURIComponent(bookingId)}/actions`), {
      method: 'POST',
      headers: {
        authorization: bearerHeader(session),
        accept: 'application/json',
        'content-type': 'application/json'
      },
      body: JSON.stringify(payload),
      ...(controller ? { signal: controller.signal } : {})
    });
  } catch {
    // No status, nothing verified — but this is a WRITE: the server may have applied it. Ambiguous
    // is deliberately not retryable-by-the-client; the flow refreshes state and asks the user.
    return {
      kind: 'ambiguous',
      message: 'The network dropped before CaterCube could confirm the result.'
    };
  } finally {
    if (timer) clearTimeout(timer);
  }

  if (response.status === 401) {
    return { kind: 'unauthorized', code: 'INVALID_TOKEN' };
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null; // handled per-status below; a bodyless 200 is malformed, a bodyless 4xx uses copy
  }

  if (response.status === 400) {
    return { kind: 'rejected', message: errorText(body, 'CaterCube could not process that command.') };
  }
  if (response.status === 403) {
    const record = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
    if (record.code === 'UNASSIGNED') {
      return { kind: 'unassigned' };
    }
    return { kind: 'forbidden', message: errorText(record, 'CaterCube denied that action.') };
  }
  if (response.status === 404) {
    return { kind: 'notFound', message: errorText(body, 'That booking could not be found.') };
  }
  if (response.status === 422) {
    return { kind: 'invalidTransition', message: errorText(body, 'CaterCube could not apply that change.') };
  }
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

  return interpretBookingAction(body);
}

/** The server's `error` text when it sent one; never a synthesized denial reason. */
function errorText(body: unknown, fallback: string): string {
  if (typeof body === 'object' && body !== null) {
    const error = (body as Record<string, unknown>).error;
    if (typeof error === 'string' && error.trim()) return error;
  }
  return fallback;
}

/**
 * Interpret a 200 action body. Strict like the readers: a 200 without a booking the client can
 * render is `unavailable`, never a success — "the server said 200 but sent nothing usable" must
 * not become "your action is recorded".
 */
export function interpretBookingAction(body: unknown): BookingActionOutcome {
  if (typeof body !== 'object' || body === null) {
    return unavailableAction();
  }
  const record = body as Record<string, unknown>;
  const booking = record.booking;
  if (typeof booking !== 'object' || booking === null) {
    return unavailableAction();
  }
  const b = booking as Record<string, unknown>;
  if (typeof b.id !== 'string' || !b.id || typeof b.status !== 'string' || !b.status) {
    return unavailableAction();
  }
  const safetyBrief = (b.safetyBrief ?? {}) as Record<string, unknown>;
  return {
    kind: 'succeeded',
    booking: {
      id: b.id,
      status: b.status,
      vendorAllergyAckedAtIso: typeof safetyBrief.vendorAcknowledgedAt === 'string'
        ? safetyBrief.vendorAcknowledgedAt
        : null
    }
  };
}

function unavailableAction(): BookingActionOutcome {
  return {
    kind: 'unavailable',
    retryable: true,
    code: 'MALFORMED_RESPONSE',
    message: 'CaterCube returned an unexpected response. Please try again.'
  };
}

/** Copy for one write outcome — the server's own words where it gave any, honest ones where not. */
export function bookingActionCopy(result: BookingActionOutcome): string {
  switch (result.kind) {
    case 'succeeded':
      return 'The server recorded that action.';
    case 'forbidden':
    case 'invalidTransition':
    case 'rejected':
    case 'notFound':
      return result.message;
    case 'unassigned':
      return (
        'Your account is not yet enrolled for any events. CaterCube staff resolve access on the ' +
        'server; there is nothing to do on this device until that is set up.'
      );
    case 'unauthorized':
      return 'Your session is no longer valid. Sign in again to continue.';
    case 'ambiguous':
      return (
        'The network dropped before CaterCube could confirm the result. The request may or may not ' +
        'have gone through — check the current status below before trying again.'
      );
    case 'unavailable':
      return result.message;
  }
}
