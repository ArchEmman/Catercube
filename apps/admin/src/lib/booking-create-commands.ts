/**
 * D-012 — booking create/preview request parsing (moved verbatim from the bookings route, Session 18).
 *
 * `parseCreateBody` and its bounds are byte-identical to what shipped with the route; the move exists
 * only so the API boundary is unit-testable without a Next request scope (the route imports
 * `next/server` and `cookies()`, which `node --test` cannot load). Schema rules, array bounds,
 * string-length caps and field sets are unchanged — and anything a client sends beyond the fields
 * read here (role, tenant, actor, assignment, price, clientId) is dropped.
 */

/** Bounded request body size: a booking request is a few KB of JSON, never more. */
export const MAX_BODY_BYTES = 32 * 1024;

export const MAX_MENU_SELECTIONS = 40;
export const MAX_ALLERGENS = 20;
export const MAX_PREFERENCES = 8;
export const MAX_CUSTOMIZATIONS = 6;

export function asStringArray(raw: unknown, max: number): string[] | null {
  if (!Array.isArray(raw)) return null;
  if (raw.length > max) return null;
  if (!raw.every((v) => typeof v === 'string' && v.length <= 200)) return null;
  return raw as string[];
}

export interface ParsedCreateBody {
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
export function parseCreateBody(raw: unknown): ParsedCreateBody | null {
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

