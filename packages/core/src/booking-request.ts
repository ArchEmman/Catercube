import { authorizeAction } from './authz.js';
import { calculateQuoteSnapshot } from './pricing.js';
import {
  canonicalizeAllergenLabel,
  evaluateDietarySafety,
  KNOWN_ALLERGEN_LABELS,
  type DietarySafetyEvaluation
} from './safety.js';
import type {
  AuditEvent,
  BookingRecord,
  DietarySafetyBrief,
  Principal,
  QuoteConfig,
  SafetyConflictAcknowledgement,
  TermsAcceptance,
  VendorCatalogRecord,
  VendorMenuItem
} from './types.js';

/**
 * Version of the client-facing booking terms acknowledgement.
 * Bump this when the wording in `apps/admin`/`apps/mobile` changes so accepted versions stay auditable.
 */
export const BOOKING_TERMS_VERSION = 'pilot-2026-12-draft-3';

export const BOOKING_TERMS_TEXT =
  'I understand this is a sandbox pilot request, not a confirmed booking. Payment may be collected ' +
  'before capacity is checked; paying does not confirm the booking, and my order stays under review ' +
  'after payment. It becomes confirmed only once the caterer accepts and CaterCube confirms it has ' +
  'field-team capacity for my venue and date; submitting a request does not reserve capacity. If ' +
  'capacity is unavailable or CaterCube cannot fulfil the order, I will be refunded. Final prices, ' +
  'taxes, payment schedule, refund timing and service terms are not yet approved. I understand the ' +
  'caterer must acknowledge my dietary/allergy brief before accepting, and that partner kitchens are ' +
  'not certified allergen-free facilities.';

export interface BookingRequestInput {
  clientId: string;
  vendorId: string;
  eventDateIso: string;
  guestCount: number;
  venueSummary: string;
  /** Required: the client states in their own words where the event is. */
  city?: string;
  menuSelections: ReadonlyArray<{
    menuItemId: string;
    customizations?: readonly string[];
    /**
     * Optional per-dish FREE-TEXT request in the client's own words (e., "no garnish").
     * Validated for length only — deliberately NOT checked against the dish's declared
     * `customizationOptions`, because it is a REQUEST for the caterer to confirm, not an agreed
     * customization. Stored separately from `customizations` so the two can never be confused.
     */
    specialRequest?: string;
  }>;
  hasAllergies: boolean;
  allergens: readonly string[];
  dietaryPreferences: readonly string[];
  /**
   * User-reported allergy entries in the client's own words. Never canonicalized, never merged
   * into `allergens`, and never able to satisfy the structured-allergen requirement — the
   * recognized lexicon stays the only channel the rule engine treats as a declaration.
   */
  customReportedAllergies?: readonly string[];
  /** User-reported dietary entries in the client's own words — separate from `dietaryPreferences`. */
  customReportedDietary?: readonly string[];
  freeTextNotes: string;
  acceptedTermsVersion: string;
  safetyAcknowledgement?: {
    acknowledgedFlagIds: readonly string[];
  };
  /** Client-generated idempotency key so a retried submission cannot double-book. */
  requestKey: string;
}

export interface BookingRequestValidation {
  fieldErrors: Readonly<Record<string, string>>;
  isValid: boolean;
}

export interface CreatedBookingResult {
  ok: boolean;
  /** `true` when this call created the booking; `false` when an existing one was returned. */
  created?: boolean;
  error?: string;
  booking?: BookingRecord;
  fieldErrors?: Readonly<Record<string, string>>;
}

export interface CreateBookingContext {
  principal: Principal;
  vendor: VendorCatalogRecord | undefined;
  quoteConfig: QuoteConfig;
  nowIso: string;
  bookingId: string;
  /** Allergen labels already declared by this client in a different, earlier booking. */
  previousDeclaredAllergens?: readonly string[];
  /** Looks up an already-created booking for this idempotency key, if any. */
  findExistingByRequestKey?: (clientId: string, requestKey: string) => BookingRecord | undefined;
}

const MIN_LEAD_TIME_GRACE_MS = 0;

/**
 * Platform-wide advance-booking floor, independent of any caterer's own setting.
 *
 * The owner confirmed "at least 48 hours' advance booking" as product direction. Per-vendor
 * `leadTimeHours` remains a *stricter* caterer-specific preference, but it must never fall below this
 * floor: a vendor configured for 6 hours would otherwise silently contradict published policy. Like the
 * confirmed intent itself, the number is a product rule pending operational validation — see `D-020`.
 */
export const MIN_ADVANCE_BOOKING_HOURS = 48;
const MAX_GUESTS_HARD_LIMIT = 5000;

/**
 * Limits for the V1-findings free-text channels. Shared with the mobile UI (single source) so the
 * hint copy the user sees can never drift from what the engine accepts.
 */
export const SPECIAL_REQUEST_MAX_LENGTH = 200;
export const CUSTOM_ENTRY_MAX_LENGTH = 120;
export const CUSTOM_ENTRY_MAX_COUNT = 8;

/**
 * Normalizes user-reported free-text entries (custom allergies / dietary needs): trim, drop
 * blanks, de-duplicate case-insensitively (first spelling wins), then enforce the per-entry and
 * count limits. Returns the cleaned list plus a field error when a limit is exceeded — these
 * entries are NEVER canonicalized against the allergen lexicon or the dietary preference list;
 * that distinction is the point of the channel.
 */
export function normalizeCustomReportedEntries(
  entries: readonly string[] | undefined
): { clean: string[]; error?: string } {
  const clean: string[] = [];
  const seen = new Set<string>();
  for (const raw of entries ?? []) {
    const value = raw.trim();
    if (!value) continue;
    const dedupeKey = value.toLowerCase();
    if (seen.has(dedupeKey)) continue;
    if (value.length > CUSTOM_ENTRY_MAX_LENGTH) {
      return {
        clean: [],
        error: `Keep each entry under ${CUSTOM_ENTRY_MAX_LENGTH} characters: "${value.slice(0, 40)}…".`
      };
    }
    seen.add(dedupeKey);
    clean.push(value);
  }
  if (clean.length > CUSTOM_ENTRY_MAX_COUNT) {
    return {
      clean: [],
      error: `Up to ${CUSTOM_ENTRY_MAX_COUNT} custom entries — remove ${clean.length - CUSTOM_ENTRY_MAX_COUNT} before sending.`
    };
  }
  return { clean };
}

export function normalizeAllergenInput(allergens: readonly string[]): {
  accepted: string[];
  rejected: string[];
} {
  const accepted = new Set<string>();
  const rejected = new Set<string>();
  for (const raw of allergens) {
    const canonical = canonicalizeAllergenLabel(raw);
    if (canonical) accepted.add(canonical);
    else if (raw.trim()) rejected.add(raw.trim());
  }
  return { accepted: [...accepted], rejected: [...rejected] };
}

function resolveSelectedItems(
  vendor: VendorCatalogRecord,
  selections: BookingRequestInput['menuSelections']
):
  | {
      ok: true;
      items: VendorMenuItem[];
      customizations: Record<string, readonly string[]>;
      specialRequests: Record<string, string>;
    }
  | { ok: false; fieldErrors: Record<string, string> } {
  const fieldErrors: Record<string, string> = {};
  const items: VendorMenuItem[] = [];
  const customizations: Record<string, readonly string[]> = {};
  const specialRequests: Record<string, string> = {};
  const seen = new Set<string>();

  if (selections.length === 0) {
    fieldErrors['menuSelections'] = 'Select at least one dish from the caterer menu.';
    return { ok: false, fieldErrors };
  }

  for (const selection of selections) {
    if (seen.has(selection.menuItemId)) {
      fieldErrors['menuSelections'] = `Dish ${selection.menuItemId} was selected more than once.`;
      continue;
    }
    seen.add(selection.menuItemId);

    const item = vendor.menuItems.find((m) => m.id === selection.menuItemId);
    if (!item) {
      fieldErrors[`menuSelections.${selection.menuItemId}`] =
        'This dish is not on the selected caterer menu.';
      continue;
    }
    items.push(item);

    const requested = selection.customizations ?? [];
    const unknown = requested.filter((c) => !item.customizationOptions.includes(c));
    if (unknown.length > 0) {
      fieldErrors[`customizations.${item.id}`] =
        `Unsupported customization for ${item.name}: ${unknown.join(', ')}.`;
      continue;
    }
    if (requested.length > 0) {
      customizations[item.id] = [...requested];
    }

    // Special requests: length-checked free text, deliberately NOT validated against the
    // declared options — it stays a request the caterer confirms, stored apart from
    // `customizations` so an agreed choice and a pending request can never be confused.
    const special = (selection.specialRequest ?? '').trim();
    if (special.length > SPECIAL_REQUEST_MAX_LENGTH) {
      fieldErrors[`specialRequests.${item.id}`] =
        `Special request for ${item.name} must be under ${SPECIAL_REQUEST_MAX_LENGTH} characters.`;
      continue;
    }
    if (special) {
      specialRequests[item.id] = special;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { ok: false, fieldErrors };
  }
  return { ok: true, items, customizations, specialRequests };
}

/**
 * Validates and materializes a client booking request into a REQUESTED booking.
 *
 * Trust rules enforced here (server is the only source of truth):
 * - The `clientId` must equal the authenticated principal (no spoofing another client).
 * - Prices are never taken from input; they are recomputed from the vendor catalog + rate config.
 * - Only verified pilot vendors can be booked, and only their own menu items.
 * - Allergen labels must be from the known lexicon; free text alone can never satisfy the allergy field.
 * - Safety conflicts detected by the rule engine require explicit acknowledgement.
 */
export function createBookingRequest(
  input: BookingRequestInput,
  context: CreateBookingContext
): CreatedBookingResult {
  const { principal, vendor, quoteConfig, nowIso, bookingId } = context;

  // --- Authorization: only the authenticated client may create their own booking.
  if (principal.role !== 'client') {
    return {
      ok: false,
      error: `Denied: only a client account may create a booking request (current role: ${principal.role}).`
    };
  }
  if (input.clientId !== principal.id) {
    return {
      ok: false,
      error: 'Denied: clientId does not match the authenticated client.'
    };
  }

  // --- Idempotency: a retried submission returns the original booking.
  const existing = context.findExistingByRequestKey?.(principal.id, input.requestKey);
  if (existing) {
    const canRead = authorizeAction(principal, 'booking:read', existing);
    if (!canRead.allowed) {
      return { ok: false, error: canRead.reason };
    }
    return { ok: true, created: false, booking: existing };
  }

  const fieldErrors: Record<string, string> = {};

  // --- Structural validation
  if (!vendor) {
    return { ok: false, error: 'Selected caterer was not found.' };
  }
  if (vendor.verificationStatus !== 'VERIFIED_PILOT_PARTNER') {
    return {
      ok: false,
      error:
        'This caterer is not a verified pilot partner yet and cannot receive booking requests.'
    };
  }

  const requestKey = input.requestKey.trim();
  if (!requestKey || requestKey.length < 8 || requestKey.length > 120) {
    fieldErrors['requestKey'] = 'A request reference between 8 and 120 characters is required.';
  }

  if (!Number.isInteger(input.guestCount) || input.guestCount <= 0) {
    fieldErrors['guestCount'] = 'Guest count must be a whole number greater than zero.';
  } else if (input.guestCount < vendor.minGuests) {
    fieldErrors['guestCount'] = `This caterer accepts at least ${vendor.minGuests} guests.`;
  } else if (input.guestCount > vendor.maxGuests) {
    fieldErrors['guestCount'] = `This caterer can serve up to ${vendor.maxGuests} guests.`;
  } else if (input.guestCount > MAX_GUESTS_HARD_LIMIT) {
    fieldErrors['guestCount'] = `Guest count above ${MAX_GUESTS_HARD_LIMIT} is out of pilot scope.`;
  }

  const eventTime = Date.parse(input.eventDateIso);
  if (Number.isNaN(eventTime)) {
    fieldErrors['eventDateIso'] = 'Enter a valid event date and time.';
  } else {
    // Take the stricter of the platform floor and the caterer's own requirement. Never trust the
    // vendor record to be at or above the published minimum.
    const requiredHours = Math.max(MIN_ADVANCE_BOOKING_HOURS, vendor.leadTimeHours);
    const earliest = Date.parse(nowIso) + requiredHours * 60 * 60 * 1000 - MIN_LEAD_TIME_GRACE_MS;
    if (eventTime <= Date.parse(nowIso)) {
      fieldErrors['eventDateIso'] = 'The event date must be in the future.';
    } else if (eventTime < earliest) {
      fieldErrors['eventDateIso'] =
        vendor.leadTimeHours > MIN_ADVANCE_BOOKING_HOURS
          ? `This caterer needs at least ${requiredHours} hours notice.`
          : `CaterCube needs at least ${MIN_ADVANCE_BOOKING_HOURS} hours notice to arrange a confirmed booking.`;
    }
  }

  const venue = input.venueSummary.trim();
  if (venue.length < 6) {
    fieldErrors['venueSummary'] = 'Describe the venue so the crew can plan pickup and setup.';
  } else if (venue.length > 240) {
    fieldErrors['venueSummary'] = 'Keep the venue description under 240 characters.';
  }

  if (input.acceptedTermsVersion.trim() !== BOOKING_TERMS_VERSION) {
    fieldErrors['acceptedTermsVersion'] =
      'Accept the current booking terms to submit a request. Terms may have changed since the page loaded.';
  }

  const resolvedMenu = resolveSelectedItems(vendor, input.menuSelections);
  if (!resolvedMenu.ok) {
    Object.assign(fieldErrors, resolvedMenu.fieldErrors);
  }

  // --- Safety validation
  const { accepted: allergens, rejected: rejectedAllergens } = normalizeAllergenInput(
    input.allergens
  );
  if (rejectedAllergens.length > 0) {
    fieldErrors['allergens'] = `Unknown allergen label(s): ${rejectedAllergens.join(
      ', '
    )}. Select from the supported allergy list.`;
  }

  const freeText = input.freeTextNotes.trim();
  if (freeText.length > 1000) {
    fieldErrors['freeTextNotes'] = 'Safety notes must be under 1000 characters.';
  }

  // --- User-reported custom entries (V1 findings round 2). Validated on their own terms
  // (trim, de-dupe, length/count limits) and NEVER merged into the canonical channels above:
  // they are never run through `normalizeAllergenInput`, so the engine keeps treating only the
  // lexicon as declarations. A custom-only allergy (entries, no known allergen) is a valid
  // submission channel — it carries a required unverified-report acknowledgement instead of
  // forcing a known allergen the guest does not have.
  const customAllergiesResult = normalizeCustomReportedEntries(input.customReportedAllergies);
  if (customAllergiesResult.error) {
    fieldErrors['customReportedAllergies'] = customAllergiesResult.error;
  }
  const customAllergies = customAllergiesResult.clean;
  if (
    !input.hasAllergies &&
    customAllergies.length > 0 &&
    fieldErrors['customReportedAllergies'] === undefined
  ) {
    fieldErrors['customReportedAllergies'] =
      'Custom allergy entries are present but "has allergies" is off. Mark the allergy or remove the entries.';
  }
  const customDietaryResult = normalizeCustomReportedEntries(input.customReportedDietary);
  if (customDietaryResult.error) {
    fieldErrors['customReportedDietary'] = customDietaryResult.error;
  }
  const customDietary = customDietaryResult.clean;

  // Report the specific problem when labels are unsupported; otherwise report the missing
  // selection — a custom-only allergy (user-reported entries, no known allergen) now satisfies
  // this gate: the client must not select a known allergen they do not have. Free-text NOTES
  // alone still do not count (they are not an allergy report); custom entries are their own
  // labelled channel and carry a required unverified-report acknowledgement instead.
  if (
    input.hasAllergies &&
    allergens.length === 0 &&
    rejectedAllergens.length === 0 &&
    customAllergies.length === 0
  ) {
    fieldErrors['allergens'] =
      'Select at least one allergen, or add a user-reported allergy entry. Free-text notes alone are not enough to protect a guest with an allergy.';
  }
  if (!input.hasAllergies && allergens.length > 0) {
    fieldErrors['hasAllergies'] =
      'Allergens are selected but "has allergies" is off. Mark the allergy or remove the allergens.';
  }

  const unknownPreference = input.dietaryPreferences.find(
    (p) => !['Pure Vegetarian', 'Vegan', 'Jain', 'Halal', 'No Beef', 'No Pork'].includes(p)
  );
  if (unknownPreference) {
    fieldErrors['dietaryPreferences'] = `Unsupported dietary preference: ${unknownPreference}.`;
  }

  const items = resolvedMenu.ok ? resolvedMenu.items : [];
  const evaluation: DietarySafetyEvaluation = evaluateDietarySafety({
    vendorPureVegOnly: vendor.pureVegOnly,
    selectedMenuItems: items,
    hasAllergies: input.hasAllergies,
    declaredAllergens: allergens,
    dietaryPreferences: input.dietaryPreferences,
    freeTextNotes: freeText,
    // Safety-review inputs (additive): user-reported entries raise the required unverified
    // acknowledgement; dish special-request texts run through mention detection so allergen
    // text in a request can never bypass this review. Neither channel becomes a canonical
    // allergen — `allergens` above stays the only declared channel.
    ...(customAllergies.length > 0 ? { customReportedAllergies: customAllergies } : {}),
    ...(resolvedMenu.ok && Object.keys(resolvedMenu.specialRequests).length > 0
      ? { dishSpecialRequestTexts: Object.values(resolvedMenu.specialRequests) }
      : {}),
    ...(context.previousDeclaredAllergens
      ? { previouslyDeclaredAllergens: context.previousDeclaredAllergens }
      : {})
  });

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      error: 'The booking request did not pass validation.',
      fieldErrors
    };
  }

  const acknowledgedIds = new Set(
    (input.safetyAcknowledgement?.acknowledgedFlagIds ?? []).map((id) => id.trim())
  );
  const missingAcknowledgements = evaluation.acknowledgementFlagIds.filter(
    (id) => !acknowledgedIds.has(id)
  );
  if (missingAcknowledgements.length > 0) {
    return {
      ok: false,
      error:
        'Review and acknowledge the dietary safety conflicts below before submitting the request.',
      fieldErrors: {
        safetyAcknowledgement:
          'At least one safety conflict needs your acknowledgement. Refresh the safety review and tick each item.'
      }
    };
  }

  // --- Pricing: recomputed server-side from catalog + rate config; client input is never used.
  const menuSubtotalPaise = items.reduce(
    (sum, item) => sum + item.perGuestPaise * input.guestCount,
    0
  );
  const quoteSnapshot = calculateQuoteSnapshot(
    { menuSubtotalPaise, guestCount: input.guestCount },
    quoteConfig
  );

  const safetyBrief: DietarySafetyBrief = {
    hasAllergies: input.hasAllergies,
    allergens,
    dietaryPreferences: [...input.dietaryPreferences],
    freeTextNotes: freeText,
    ...(customAllergies.length > 0 ? { customReportedAllergies: customAllergies } : {}),
    ...(customDietary.length > 0 ? { customReportedDietary: customDietary } : {}),
    isAmbiguousOrConflictFlagged: evaluation.flags.some((f) => f.requiresClientAcknowledgement)
  };

  const termsAcceptance: TermsAcceptance = {
    version: BOOKING_TERMS_VERSION,
    acceptedAt: nowIso,
    acceptedBy: principal.id
  };

  const safetyConflictAcknowledgement: SafetyConflictAcknowledgement | undefined =
    evaluation.acknowledgementFlagIds.length > 0
      ? {
          acknowledgedBy: principal.id,
          acknowledgedAt: nowIso,
          acknowledgedFlagIds: evaluation.acknowledgementFlagIds
        }
      : undefined;

  const customNote =
    customAllergies.length > 0 || customDietary.length > 0
      ? ` User-reported (unverified): ${customAllergies.length} custom allergy / ${customDietary.length} custom dietary entries.`
      : '';
  const specialRequestNote =
    Object.keys(resolvedMenu.ok ? resolvedMenu.specialRequests : {}).length > 0
      ? ` ${
          Object.keys(resolvedMenu.ok ? resolvedMenu.specialRequests : {}).length
        } dish special request(s) await caterer confirmation (not agreed).`
      : '';
  const auditEvents: AuditEvent[] = [
    {
      id: `evt_1_${nowIso}`,
      bookingId,
      actorId: principal.id,
      actorRole: 'client',
      action: 'booking:requested',
      toStatus: 'REQUESTED',
      timestamp: nowIso,
      note: `Client submitted a ${input.guestCount}-guest request with ${
        items.length
      } dish(es). ${
        input.hasAllergies
          ? `Allergy brief declared: ${allergens.join(', ')}.`
          : 'No medical allergy declared.'
      }${customNote}${specialRequestNote} Terms ${BOOKING_TERMS_VERSION} accepted.`
    }
  ];
  if (safetyConflictAcknowledgement) {
    auditEvents.push({
      id: `evt_2_${nowIso}`,
      bookingId,
      actorId: principal.id,
      actorRole: 'client',
      action: 'safety:client_acknowledged_conflicts',
      timestamp: nowIso,
      note: `Acknowledged conflict(s): ${evaluation.acknowledgementFlagIds.join(', ')}.`
    });
  }

  const booking: BookingRecord = {
    id: bookingId,
    clientId: principal.id,
    vendorId: vendor.id,
    assignedFieldWorkerIds: [],
    status: 'REQUESTED',
    requestedAt: nowIso,
    paymentStatus: 'QUOTE_ONLY_SANDBOX',
    guestCount: input.guestCount,
    eventDateIso: input.eventDateIso,
    venueSummary: venue,
    city: input.city?.trim() || vendor.city,
    selectedMenuItemIds: items.map((item) => item.id),
    ...(Object.keys(resolvedMenu.ok ? resolvedMenu.customizations : {}).length > 0
      ? { selectedCustomizations: resolvedMenu.ok ? resolvedMenu.customizations : {} }
      : {}),
    ...(Object.keys(resolvedMenu.ok ? resolvedMenu.specialRequests : {}).length > 0
      ? { selectedSpecialRequests: resolvedMenu.ok ? resolvedMenu.specialRequests : {} }
      : {}),
    safetyBrief,
    termsAcceptance,
    ...(safetyConflictAcknowledgement ? { safetyConflictAcknowledgement } : {}),
    equipment: {
      // Equipment is planned by operations at assignment time; request stage records zero sent.
      chafingDishesSent: 0,
      platesSent: 0,
      servingUtensilsSent: 0
    },
    checkpoints: [],
    quoteSnapshot,
    auditLog: auditEvents
  };

  return { ok: true, created: true, booking };
}

export function describeKnownAllergens(): readonly string[] {
  return KNOWN_ALLERGEN_LABELS;
}
