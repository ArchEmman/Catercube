/**
 * D-012 — the POST /api/v1/bookings decision (create + preview_safety), as a pure core (Session 18).
 *
 * Same pattern as `booking-actions.ts`: the route cannot be unit-tested (`next/server`,
 * `cookies()`), so the decision lives here and the route is a thin wrapper. The sequence is
 * **exactly** what the route has always done, with one change — *who* is resolved:
 *
 *   1. resolve the caller (shared `resolveRequestAccess()` — bearer-authoritative; the cookie is
 *      only consulted when no `Authorization` header was sent),
 *   2. refuse non-authenticated outcomes through the shared table (the route's own long-standing
 *      401 text for no-header/no-cookie),
 *   3. the unchanged body-size guard (413), JSON parse (400) and action dispatch (400),
 *   4. `preview_safety` — client-only, parsed with the verbatim parser, evaluated by the unchanged
 *      `previewBookingSafety()` scoped to the **resolved** principal's id; persists nothing,
 *   5. `create` — client-only, parsed with the verbatim parser, executed by the unchanged
 *      `createClientBookingRequest()` with `clientId` taken from the **resolved** principal (never
 *      the body); pricing, terms, safety acknowledgement, idempotency and audit are the store's,
 *      untouched.
 *
 * This file performs no authorization beyond the route's own pre-existing client-only gates, and it
 * never reads a role, tenant, actor, assignment or price from the body — those fields are dropped by
 * the parser (or never read at all).
 */

import { BOOKING_TERMS_VERSION, normalizeAllergenInput } from '@catercube/core';
import type { RequestAccessOutcome } from './request-access.ts';
import { accessErrorResponse } from './request-access.ts';
import {
  createClientBookingRequest,
  previewBookingSafety,
  type PreviewInput
} from './store.ts';
import { parseCreateBody, MAX_BODY_BYTES } from './booking-create-commands.ts';

export interface BookingCreateResponse {
  status: number;
  body: Record<string, unknown>;
}

export interface BookingCreateRequest {
  /** The outcome of the shared resolver for this request. */
  access: RequestAccessOutcome;
  /**
   * The raw request body text, or `null` when absent (treated as empty — an empty body fails JSON
   * parsing exactly as an empty string always did).
   */
  bodyText: string | null;
  /** The raw `content-length` header value, exactly as received (`null` when absent). */
  contentLengthHeader: string | null;
  /**
   * Injectable clock forwarded to the store (which defaults to the real clock). Production leaves
   * this undefined; tests pass a fixed instant so date rules are deterministic.
   */
  nowIso?: string;
}

/**
 * Handle one create/preview request. Pure and synchronous; the route wraps the result in a
 * `NextResponse` with `Cache-Control: no-store` (every branch of this route always sent no-store).
 */
export function handleBookingCreate(req: BookingCreateRequest): BookingCreateResponse {
  const { access } = req;

  // ---- 1. Refuse anything that is not an authenticated principal -------------------------
  if (access.kind !== 'authenticated') {
    if (access.kind === 'unauthenticated') {
      // The POST path's long-standing 401 body — deliberately different from the GET path's text,
      // which named the sandbox operator session. Both are preserved verbatim.
      return { status: 401, body: { error: 'Authentication required.' } };
    }
    const rejection = accessErrorResponse(access)!;
    return { status: rejection.status, body: rejection.body };
  }
  const principal = access.principal;

  // ---- 2. The unchanged body-size guard (runs before parsing, exactly as before) ----------
  const contentLength = Number(req.contentLengthHeader ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return { status: 413, body: { error: 'Request body is too large.' } };
  }
  const rawText = req.bodyText ?? '';
  if (rawText.length > MAX_BODY_BYTES) {
    return { status: 413, body: { error: 'Request body is too large.' } };
  }

  // ---- 3. The unchanged JSON parse and action dispatch ------------------------------------
  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return { status: 400, body: { error: 'Invalid JSON request body.' } };
  }

  const action =
    typeof body === 'object' && body !== null && 'action' in body
      ? (body as { action?: unknown }).action
      : undefined;

  // ---- 4. preview_safety — no persistence, scoped to the resolved principal ---------------
  if (action === 'preview_safety') {
    if (principal.role !== 'client') {
      return { status: 403, body: { error: 'Denied: only a client may request a safety preview.' } };
    }
    const obj = body as Record<string, unknown>;
    const preview = parseCreateBody({
      ...obj,
      eventDateIso: '2030-01-01T00:00:00.000Z',
      guestCount: 1,
      venueSummary: 'preview',
      acceptedTermsVersion: 'preview',
      requestKey: 'preview-key'
    });
    if (!preview) {
      return { status: 400, body: { error: 'Invalid safety preview payload.' } };
    }
    const previewInput: PreviewInput = {
      vendorId: preview.vendorId,
      menuSelections: preview.menuSelections,
      hasAllergies: preview.hasAllergies,
      allergens: preview.allergens,
      dietaryPreferences: preview.dietaryPreferences,
      freeTextNotes: preview.freeTextNotes
    };
    const result = previewBookingSafety(previewInput, principal.id);
    if (!result) {
      return { status: 404, body: { error: 'Selected caterer was not found.' } };
    }
    return {
      status: 200,
      body: {
        ...result,
        normalizedAllergens: normalizeAllergenInput(preview.allergens).accepted,
        bookingTermsVersion: BOOKING_TERMS_VERSION
      }
    };
  }

  if (action !== 'create') {
    return {
      status: 400,
      body: { error: 'Unsupported action. Use "create" or "preview_safety".' }
    };
  }

  // ---- 5. create — the resolved principal is the client; the body is never the identity ----
  if (principal.role !== 'client') {
    return {
      status: 403,
      body: {
        error: `Denied: only an authenticated client account may create a booking request (current role: ${principal.role}).`
      }
    };
  }

  const parsed = parseCreateBody(body);
  if (!parsed) {
    return { status: 400, body: { error: 'Booking request payload failed schema validation.' } };
  }

  // `clientId` is the resolved principal's id — a `clientId` in the body is not read. Pricing,
  // terms-version checks, the 48-hour floor, vendor verification, safety acknowledgement and the
  // idempotency index all live in `createClientBookingRequest()` and are untouched.
  const outcome = createClientBookingRequest(
    principal,
    {
    clientId: principal.id,
    vendorId: parsed.vendorId,
    eventDateIso: parsed.eventDateIso,
    guestCount: parsed.guestCount,
    venueSummary: parsed.venueSummary,
    ...(parsed.city !== undefined ? { city: parsed.city } : {}),
    menuSelections: parsed.menuSelections,
    hasAllergies: parsed.hasAllergies,
    allergens: parsed.allergens,
    dietaryPreferences: parsed.dietaryPreferences,
    freeTextNotes: parsed.freeTextNotes,
    acceptedTermsVersion: parsed.acceptedTermsVersion,
    safetyAcknowledgement: { acknowledgedFlagIds: parsed.acknowledgedFlagIds },
    requestKey: parsed.requestKey
    },
    req.nowIso
  );

  if (!outcome.ok || !outcome.booking) {
    // The pre-existing `jsonError` contract: field errors nest under a `fieldErrors` key —
    // `{ error, fieldErrors: { … } }` — never spread at the top level.
    return {
      status: outcome.statusHttp,
      body: {
        error: outcome.error ?? 'Booking request rejected.',
        ...(outcome.fieldErrors ? { fieldErrors: { ...outcome.fieldErrors } } : {})
      }
    };
  }

  return {
    status: outcome.statusHttp,
    body: { created: outcome.created ?? true, booking: outcome.booking }
  };
}
