import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { BOOKING_TERMS_VERSION, normalizeAllergenInput } from '@catercube/core';
import { SESSION_COOKIE_NAME, verifySignedSessionToken } from '@/lib/session';
import { resolveRequestPrincipal } from '@/lib/request-principal';
import { accessErrorResponse } from '@/lib/request-access';
import {
  createClientBookingRequest,
  getQuoteConfig,
  listScopedBookingsForPrincipal,
  listVendorsForPrincipal,
  previewBookingSafety,
  type PreviewInput
} from '@/lib/store';

/** Bounded request body size: a booking request is a few KB of JSON, never more. */
const MAX_BODY_BYTES = 32 * 1024;

const MAX_MENU_SELECTIONS = 40;
const MAX_ALLERGENS = 20;
const MAX_PREFERENCES = 8;
const MAX_CUSTOMIZATIONS = 6;

function jsonError(message: string, status: number, fieldErrors?: Record<string, string>) {
  return NextResponse.json(
    { error: message, ...(fieldErrors ? { fieldErrors } : {}) },
    { status, headers: { 'Cache-Control': 'no-store' } }
  );
}

function asStringArray(raw: unknown, max: number): string[] | null {
  if (!Array.isArray(raw)) return null;
  if (raw.length > max) return null;
  if (!raw.every((v) => typeof v === 'string' && v.length <= 200)) return null;
  return raw as string[];
}

interface ParsedCreateBody {
  vendorId: string;
  eventDateIso: string;
  guestCount: number;
  venueSummary: string;
  city?: string;
  menuSelections: Array<{ menuItemId: string; customizations: string[] }>;
  hasAllergies: boolean;
  allergens: string[];
  dietaryPreferences: string[];
  freeTextNotes: string;
  acceptedTermsVersion: string;
  acknowledgedFlagIds: string[];
  requestKey: string;
}

/**
 * Parses with strict types and bounds. Returns null on any shape violation so the route can
 * answer 400 without leaning on the domain layer for transport-level correctness.
 */
function parseCreateBody(raw: unknown): ParsedCreateBody | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const obj = raw as Record<string, unknown>;

  if (typeof obj.vendorId !== 'string' || !obj.vendorId.trim()) return null;
  if (typeof obj.eventDateIso !== 'string' || !obj.eventDateIso.trim()) return null;
  if (typeof obj.guestCount !== 'number' || !Number.isInteger(obj.guestCount)) return null;
  if (typeof obj.venueSummary !== 'string') return null;
  if (obj.city !== undefined && typeof obj.city !== 'string') return null;
  if (typeof obj.hasAllergies !== 'boolean') return null;
  if (typeof obj.freeTextNotes !== 'string' || obj.freeTextNotes.length > 4000) return null;
  if (typeof obj.acceptedTermsVersion !== 'string') return null;
  if (typeof obj.requestKey !== 'string') return null;

  const allergens = asStringArray(obj.allergens, MAX_ALLERGENS);
  const dietaryPreferences = asStringArray(obj.dietaryPreferences, MAX_PREFERENCES);
  if (!allergens || !dietaryPreferences) return null;

  if (!Array.isArray(obj.menuSelections) || obj.menuSelections.length > MAX_MENU_SELECTIONS) {
    return null;
  }
  const menuSelections: ParsedCreateBody['menuSelections'] = [];
  for (const selection of obj.menuSelections) {
    if (typeof selection !== 'object' || selection === null) return null;
    const sel = selection as Record<string, unknown>;
    if (typeof sel.menuItemId !== 'string' || !sel.menuItemId.trim()) return null;
    const customizations =
      sel.customizations === undefined ? [] : asStringArray(sel.customizations, MAX_CUSTOMIZATIONS);
    if (!customizations) return null;
    menuSelections.push({ menuItemId: sel.menuItemId, customizations });
  }

  let acknowledgedFlagIds: string[] = [];
  if (obj.safetyAcknowledgement !== undefined) {
    if (typeof obj.safetyAcknowledgement !== 'object' || obj.safetyAcknowledgement === null) {
      return null;
    }
    const ack = obj.safetyAcknowledgement as Record<string, unknown>;
    const ids = asStringArray(ack.acknowledgedFlagIds, 40);
    if (!ids) return null;
    acknowledgedFlagIds = ids;
  }

  return {
    vendorId: obj.vendorId,
    eventDateIso: obj.eventDateIso,
    guestCount: obj.guestCount,
    venueSummary: obj.venueSummary,
    ...(typeof obj.city === 'string' ? { city: obj.city } : {}),
    menuSelections,
    hasAllergies: obj.hasAllergies,
    allergens,
    dietaryPreferences,
    freeTextNotes: obj.freeTextNotes,
    acceptedTermsVersion: obj.acceptedTermsVersion,
    acknowledgedFlagIds,
    requestKey: obj.requestKey
  };
}

export async function GET(request: Request) {
  /**
   * D-012 — the smallest read-only booking endpoint a native client can call.
   *
   * Resolution goes through the shared `resolveRequestPrincipal()` seam: a valid bearer access
   * token and a valid sandbox cookie reach the **same** `Principal` here, and everything below —
   * the scoped projections, `authorizeAction()` on later writes — is unchanged by mechanism.
   *
   * The bearer path is authoritative: a supplied-but-invalid token is refused (401) and a
   * deployment that cannot verify tokens is a 503 — in both cases the session cookie is never
   * consulted, so a failed bearer can never ride in on a browser cookie. Unknown, unmapped and
   * suspended subjects receive no booking data at all (403). Only when no `Authorization` header
   * was sent does the pre-existing cookie flow run, byte-identical to before.
   */
  const access = await resolveRequestPrincipal(request);

  if (access.kind === 'authenticated') {
    const principal = access.principal;
    return NextResponse.json(
      {
        principal,
        bookings: listScopedBookingsForPrincipal(principal),
        vendors: listVendorsForPrincipal(principal),
        quoteConfig: getQuoteConfig(),
        bookingTermsVersion: BOOKING_TERMS_VERSION,
        // Which mechanism answered, and — for the bearer path — the labelled directory it used.
        // Informational only; authorization was already done by the projections above.
        access: {
          mechanism: access.mechanism,
          ...(access.directoryLabel ? { directory: access.directoryLabel } : {})
        }
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  // No Authorization header and no valid cookie: the pre-existing cookie-path 401, unchanged.
  if (access.kind === 'unauthenticated') {
    return NextResponse.json(
      { error: 'Authentication required. Sign in with a sandbox operator session.' },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }

  // refused → 401, unassigned → 403, unavailable → 503. All bearer-path outcomes; the cookie was
  // never consulted. Statuses and bodies come from the tested mapping, not from this file.
  const rejection = accessErrorResponse(access)!;
  return NextResponse.json(rejection.body, {
    status: rejection.status,
    headers: { 'Cache-Control': 'no-store' }
  });
}

/**
 * Two supported actions, both authenticated:
 * - `preview_safety`: deterministic safety review of the current draft (no persistence).
 * - `create`: creates a REQUESTED booking for the signed-in client.
 */
export async function POST(request: Request) {
  const cookieStore = await cookies();
  const principal = verifySignedSessionToken(cookieStore.get(SESSION_COOKIE_NAME)?.value);

  if (!principal) {
    return jsonError('Authentication required.', 401);
  }

  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
    return jsonError('Request body is too large.', 413);
  }

  const rawText = await request.text();
  if (rawText.length > MAX_BODY_BYTES) {
    return jsonError('Request body is too large.', 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return jsonError('Invalid JSON request body.', 400);
  }

  const action =
    typeof body === 'object' && body !== null && 'action' in body
      ? (body as { action?: unknown }).action
      : undefined;

  if (action === 'preview_safety') {
    if (principal.role !== 'client') {
      return jsonError('Denied: only a client may request a safety preview.', 403);
    }
    const obj = body as Record<string, unknown>;
    const preview = parseCreateBody({ ...obj, eventDateIso: '2030-01-01T00:00:00.000Z', guestCount: 1, venueSummary: 'preview', acceptedTermsVersion: 'preview', requestKey: 'preview-key' });
    if (!preview) {
      return jsonError('Invalid safety preview payload.', 400);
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
      return jsonError('Selected caterer was not found.', 404);
    }
    return NextResponse.json(
      {
        ...result,
        normalizedAllergens: normalizeAllergenInput(preview.allergens).accepted,
        bookingTermsVersion: BOOKING_TERMS_VERSION
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  }

  if (action !== 'create') {
    return jsonError('Unsupported action. Use "create" or "preview_safety".', 400);
  }

  if (principal.role !== 'client') {
    return jsonError(
      `Denied: only an authenticated client account may create a booking request (current role: ${principal.role}).`,
      403
    );
  }

  const parsed = parseCreateBody(body);
  if (!parsed) {
    return jsonError('Booking request payload failed schema validation.', 400);
  }

  const outcome = createClientBookingRequest(principal, {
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
  });

  if (!outcome.ok || !outcome.booking) {
    return jsonError(
      outcome.error ?? 'Booking request rejected.',
      outcome.statusHttp,
      outcome.fieldErrors ? { ...outcome.fieldErrors } : undefined
    );
  }

  return NextResponse.json(
    { created: outcome.created ?? true, booking: outcome.booking },
    {
      status: outcome.statusHttp,
      headers: { 'Cache-Control': 'no-store' }
    }
  );
}
