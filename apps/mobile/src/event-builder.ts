import {
  BOOKING_TERMS_TEXT,
  BOOKING_TERMS_VERSION,
  CUSTOM_ENTRY_MAX_COUNT,
  CUSTOM_ENTRY_MAX_LENGTH,
  KNOWN_ALLERGEN_LABELS,
  SPECIAL_REQUEST_MAX_LENGTH,
  assignOperationsTeam,
  calculateQuoteSnapshot,
  transitionBookingStatus,
  createBookingRequest,
  DEMO_PRINCIPALS,
  evaluateDietarySafety,
  PILOT_SANDBOX_QUOTE_CONFIG,
  type BookingRecord,
  type BookingStatus,
  type EquipmentChecklist,
  type Principal,
  type QuoteSnapshot,
  type TransitionResult,
  type VendorCatalogRecord
} from '@catercube/core';

/**
 * S29 event-builder slice — the host plans a synthetic event locally.
 *
 * Implements product-brief §3 steps 2–6 (pick caterer → items + guests → customization/allergies →
 * event details → vendor decision) against the REAL core rules: `createBookingRequest` validates
 * and materializes the request exactly as the server route does (48-hour floor, verified vendor,
 * on-menu dishes, allergen lexicon, safety-conflict acknowledgement, terms version, recomputed
 * quote). Everything stays local — no network anywhere. Skill ledger:
 * `docs/SKILL_LEDGER_S29_EVENT_BUILDER.md`.
 */

/** Dietary choices the UI offers; `createBookingRequest` remains the only validator of this list. */
export const DIETARY_PREFERENCE_OPTIONS: readonly string[] = [
  'Pure Vegetarian',
  'Vegan',
  'Jain',
  'Halal',
  'No Beef',
  'No Pork'
];

export { BOOKING_TERMS_TEXT, BOOKING_TERMS_VERSION, KNOWN_ALLERGEN_LABELS };
export { CUSTOM_ENTRY_MAX_COUNT, CUSTOM_ENTRY_MAX_LENGTH, SPECIAL_REQUEST_MAX_LENGTH };

export interface EventBuilderDraft {
  vendorId: string | null;
  selectedItemIds: readonly string[];
  /**
   * Per-dish customization choices (V2-A): itemId → chosen options from that dish's declared
   * `customizationOptions`. Only non-empty entries are stored; the core engine — not this UI —
   * is the sole validator (`menuSelections[].customizations` must be on-menu).
   */
  selectedCustomizations: Readonly<Record<string, readonly string[]>>;
  /**
   * Per-dish FREE-TEXT special requests (V1 findings round 2), e.g. "no garnish". Separate from
   * `selectedCustomizations`: these are requests the caterer must confirm, validated by the core
   * for length only (never against the declared options). Deselecting a dish or switching
   * caterers drops them so no stale request can ride along.
   */
  specialRequests: Readonly<Record<string, string>>;
  guestCount: number;
  /** Days ahead of "now" for the event; the core enforces its own 48-hour floor on submit. */
  daysAhead: number;
  venueSummary: string;
  hasAllergies: boolean;
  allergens: readonly string[];
  dietaryPreferences: readonly string[];
  /**
   * User-reported allergy entries in the host's own words (V1 findings round 2). Kept apart from
   * `allergens` — the core never canonicalizes these, and they never satisfy the structured
   * allergen requirement. Persist on the safety brief as user-reported, unverified detail.
   */
  customReportedAllergies: readonly string[];
  /** User-reported dietary entries in the host's own words — separate from `dietaryPreferences`. */
  customReportedDietary: readonly string[];
  freeTextNotes: string;
  acceptedTerms: boolean;
  acknowledgedFlagIds: readonly string[];
}

export function createEmptyDraft(): EventBuilderDraft {
  return {
    vendorId: null,
    selectedItemIds: [],
    selectedCustomizations: {},
    specialRequests: {},
    guestCount: 80,
    daysAhead: 7,
    venueSummary: '',
    hasAllergies: false,
    allergens: [],
    dietaryPreferences: [],
    customReportedAllergies: [],
    customReportedDietary: [],
    freeTextNotes: '',
    acceptedTerms: false,
    acknowledgedFlagIds: []
  };
}

/** Choosing a different caterer resets the parts of the draft that belong to the old caterer. */
export function selectVendor(draft: EventBuilderDraft, vendorId: string): EventBuilderDraft {
  if (draft.vendorId === vendorId) return draft;
  return {
    ...draft,
    vendorId,
    selectedItemIds: [],
    selectedCustomizations: {},
    // Dish-level requests belong to the old caterer's menu — never carry them to a new one.
    specialRequests: {},
    acknowledgedFlagIds: []
  };
}

/** Toggle one dish selection; deselecting a dish drops its customization choices too. */
export function toggleMenuItem(draft: EventBuilderDraft, itemId: string): EventBuilderDraft {
  if (draft.selectedItemIds.includes(itemId)) {
    const { [itemId]: _dropped, ...restCustomizations } = draft.selectedCustomizations;
    const { [itemId]: _droppedRequest, ...restRequests } = draft.specialRequests;
    void _dropped;
    void _droppedRequest;
    return {
      ...draft,
      selectedItemIds: draft.selectedItemIds.filter((id) => id !== itemId),
      selectedCustomizations: restCustomizations,
      specialRequests: restRequests
    };
  }
  return { ...draft, selectedItemIds: [...draft.selectedItemIds, itemId] };
}

/**
 * Set (or clear) one dish's free-text special request. Only a selected dish can carry one —
 * an unselected dish returns the draft unchanged, and blank text removes the entry so empty
 * requests are never stored.
 */
export function setSpecialRequest(
  draft: EventBuilderDraft,
  itemId: string,
  text: string
): EventBuilderDraft {
  if (!draft.selectedItemIds.includes(itemId)) return draft;
  const value = text.trim();
  if (!value) {
    if (!(itemId in draft.specialRequests)) return draft;
    const { [itemId]: _dropped, ...rest } = draft.specialRequests;
    void _dropped;
    return { ...draft, specialRequests: rest };
  }
  return { ...draft, specialRequests: { ...draft.specialRequests, [itemId]: value } };
}

/** Why an attempted custom-entry add would not stick — the UI shows this instead of silently no-op. */
export type CustomEntryAddFailure = 'blank' | 'duplicate' | 'tooLong' | 'atLimit';

/**
 * Explains why `addCustomAllergyEntry` / `addCustomDietaryEntry` would not add `raw`:
 * blank input, a case-insensitive duplicate, an over-length entry, or the count limit.
 * Returns null when the entry will be added. Same rules as the core's
 * `normalizeCustomReportedEntries`, so the message can never contradict the engine.
 */
export function customEntryAddFailure(
  entries: readonly string[],
  raw: string
): CustomEntryAddFailure | null {
  const value = raw.trim();
  if (!value) return 'blank';
  if (entries.some((e) => e.trim().toLowerCase() === value.toLowerCase())) return 'duplicate';
  if (value.length > CUSTOM_ENTRY_MAX_LENGTH) return 'tooLong';
  if (entries.length >= CUSTOM_ENTRY_MAX_COUNT) return 'atLimit';
  return null;
}

/** One user-reported entry list (allergy or dietary) after add/remove, with the shared limits. */
function updateCustomEntries(
  entries: readonly string[],
  action: { add: string } | { remove: string }
): readonly string[] {
  if ('remove' in action) {
    const needle = action.remove.trim().toLowerCase();
    return entries.filter((e) => e.trim().toLowerCase() !== needle);
  }
  const value = action.add.trim();
  if (!value) return entries;
  const dedupeKey = value.toLowerCase();
  if (entries.some((e) => e.trim().toLowerCase() === dedupeKey)) return entries;
  if (entries.length >= CUSTOM_ENTRY_MAX_COUNT) return entries;
  if (value.length > CUSTOM_ENTRY_MAX_LENGTH) return entries;
  return [...entries, value];
}

/** Add one user-reported ALLERGY entry (trimmed, de-duplicated, limit-enforced; blank = no-op). */
export function addCustomAllergyEntry(
  draft: EventBuilderDraft,
  raw: string
): EventBuilderDraft {
  const next = updateCustomEntries(draft.customReportedAllergies, { add: raw });
  if (next === draft.customReportedAllergies) return draft;
  return { ...draft, customReportedAllergies: next };
}

/** Remove one user-reported ALLERGY entry (case-insensitive match). */
export function removeCustomAllergyEntry(
  draft: EventBuilderDraft,
  entry: string
): EventBuilderDraft {
  return { ...draft, customReportedAllergies: updateCustomEntries(draft.customReportedAllergies, { remove: entry }) };
}

/** Add one user-reported DIETARY entry (same rules as the allergy channel). */
export function addCustomDietaryEntry(draft: EventBuilderDraft, raw: string): EventBuilderDraft {
  const next = updateCustomEntries(draft.customReportedDietary, { add: raw });
  if (next === draft.customReportedDietary) return draft;
  return { ...draft, customReportedDietary: next };
}

/** Remove one user-reported DIETARY entry (case-insensitive match). */
export function removeCustomDietaryEntry(draft: EventBuilderDraft, entry: string): EventBuilderDraft {
  return { ...draft, customReportedDietary: updateCustomEntries(draft.customReportedDietary, { remove: entry }) };
}

/**
 * Flip the "Guests with allergies expected" gate. Turning it OFF clears BOTH channels that only
 * exist because the gate is on — the structured allergens and the user-reported allergy entries —
 * so nothing allergy-related can linger behind an "off" gate.
 */
export function toggleHasAllergies(draft: EventBuilderDraft): EventBuilderDraft {
  if (draft.hasAllergies) {
    return {
      ...draft,
      hasAllergies: false,
      allergens: [],
      customReportedAllergies: []
    };
  }
  return { ...draft, hasAllergies: true };
}

/**
 * Toggle one customization option on one selected dish.
 *
 * The ONLY guard here is selection: a dish that is not selected is returned unchanged (and an
 * unselected dish can never carry choices — deselecting drops them). This function deliberately
 * does NOT check the option against the dish's declared `customizationOptions`: the core engine
 * is the authoritative validator — `createBookingRequest` rejects off-menu options at submit with
 * `fieldErrors.customizations.{itemId}` (pinned by the engine-rejection test), and duplicating
 * that validation here would risk the two disagreeing. The UI layer offers only declared options
 * (see PlanEventCard), so in practice every choice comes from the dish's declared list.
 * Empty entries are never stored.
 */
export function toggleCustomization(
  draft: EventBuilderDraft,
  itemId: string,
  option: string
): EventBuilderDraft {
  if (!draft.selectedItemIds.includes(itemId)) return draft;
  const current = draft.selectedCustomizations[itemId] ?? [];
  const next = current.includes(option)
    ? current.filter((o) => o !== option)
    : [...current, option];
  const { [itemId]: _entry, ...rest } = draft.selectedCustomizations;
  void _entry;
  return {
    ...draft,
    selectedCustomizations:
      next.length > 0 ? { ...rest, [itemId]: next } : rest
  };
}

/** Per-guest subtotal for the current selection, computed exactly as the core computes it. */
export function menuSubtotalPaise(
  draft: EventBuilderDraft,
  vendors: readonly VendorCatalogRecord[]
): number {
  const vendor = vendors.find((v) => v.id === draft.vendorId);
  if (!vendor) return 0;
  return vendor.menuItems
    .filter((item) => draft.selectedItemIds.includes(item.id))
    .reduce((sum, item) => sum + item.perGuestPaise * draft.guestCount, 0);
}

/**
 * The live, non-binding quote for the draft: same engine + pilot rate config as the real request,
 * including the configured-rate notice that keeps the numbers clearly provisional.
 */
export function builderQuote(
  draft: EventBuilderDraft,
  vendors: readonly VendorCatalogRecord[]
): QuoteSnapshot | null {
  // No estimate before a caterer is chosen: fixed logistics/equipment fees would otherwise show a
  // misleading "total" for an empty plan.
  if (draft.vendorId === null) return null;
  const vendor = vendors.find((v) => v.id === draft.vendorId);
  if (!vendor) return null;
  return calculateQuoteSnapshot(
    { menuSubtotalPaise: menuSubtotalPaise(draft, vendors), guestCount: draft.guestCount },
    PILOT_SANDBOX_QUOTE_CONFIG
  );
}

/** The live dietary-safety review for the draft — the same rule engine the submit runs. */
export function builderSafetyReview(
  draft: EventBuilderDraft,
  vendors: readonly VendorCatalogRecord[]
) {
  const vendor = vendors.find((v) => v.id === draft.vendorId);
  const dishRequestTexts = Object.values(draft.specialRequests);
  return evaluateDietarySafety({
    vendorPureVegOnly: vendor?.pureVegOnly ?? false,
    selectedMenuItems: (vendor?.menuItems ?? []).filter((item) =>
      draft.selectedItemIds.includes(item.id)
    ),
    hasAllergies: draft.hasAllergies,
    declaredAllergens: draft.allergens,
    dietaryPreferences: draft.dietaryPreferences,
    freeTextNotes: draft.freeTextNotes,
    // Live warnings BEFORE send: user-reported entries raise the unverified-report
    // acknowledgement, and allergen text in a dish request raises the mention warning —
    // exactly what the submit will demand (V1 blockers fix).
    ...(draft.customReportedAllergies.length > 0
      ? { customReportedAllergies: draft.customReportedAllergies }
      : {}),
    ...(dishRequestTexts.length > 0 ? { dishSpecialRequestTexts: dishRequestTexts } : {})
  });
}

/**
 * Readiness PREVIEW of the draft (still useful as a progress hint and pinned by tests).
 *
 * The Send button no longer uses this to disable itself (V1 findings round 2): a disabled
 * button with no explanation is how users got silently stuck. The button stays enabled and a
 * send attempt runs the real core validation, reveals every field error, and focuses/scrolls
 * to the first invalid field — `firstInvalidFieldKey` + `errorSummaryEntries` below drive that.
 */
export function builderReady(draft: EventBuilderDraft): boolean {
  return (
    draft.vendorId !== null &&
    draft.selectedItemIds.length > 0 &&
    draft.guestCount > 0 &&
    draft.venueSummary.trim().length >= 6 &&
    draft.acceptedTerms
  );
}

/**
 * The planner's grouping and its step states (Session 38).
 *
 * The owner's finding was that eight numbered sections of equal weight read as one long page with
 * no shape. The fix is not a wizard — the host's real task is to review one document, jump back to
 * the venue, then send — but three named acts, each stating how much of itself is done, plus a
 * per-step state the eye can follow: done, current (the first thing still missing), upcoming.
 *
 * State is DERIVED from the same draft the engine validates, so the progress the host sees can
 * never disagree with what a send attempt would complain about.
 */
export type PlanStepState = 'done' | 'current' | 'upcoming';

export interface PlanAct {
  readonly title: string;
  readonly support: string;
  /** Inclusive step numbers, 1-based. */
  readonly from: number;
  readonly to: number;
}

export const PLAN_ACTS: readonly PlanAct[] = [
  { title: 'The kitchen', support: 'Who cooks, and what is on the table.', from: 1, to: 2 },
  {
    title: 'The event',
    support: 'How many guests, the room, and what they cannot eat.',
    from: 3,
    to: 5
  },
  {
    title: 'Safety, cost and send',
    support: 'Read the review, check the quote, accept the terms.',
    from: 6,
    to: 8
  }
];

/** One boolean per step, in step order: has this step's required input been supplied? */
export function planStepCompletion(
  draft: EventBuilderDraft,
  pendingAcknowledgements: number
): readonly boolean[] {
  return [
    draft.vendorId !== null,
    draft.selectedItemIds.length > 0,
    draft.guestCount > 0,
    draft.venueSummary.trim().length >= 6,
    !draft.hasAllergies ||
      draft.allergens.length + draft.customReportedAllergies.length > 0,
    pendingAcknowledgements === 0,
    draft.vendorId !== null && draft.selectedItemIds.length > 0,
    draft.acceptedTerms
  ];
}

/**
 * States are POSITIONAL, not per-field. A step counts as done only when every step before it is
 * done too, because the planner is one guided sequence: when the Session-38 build counted each
 * field independently, a fresh planner showed "3 of 8 steps done" (the guest count and the two
 * zero-input safety steps were pre-satisfied) beside "Now on step 1" — a contradiction the owner
 * caught in a screenshot. Whatever a later step already holds still counts once the prefix
 * catches up, so no entry is lost; the count simply cannot outrun the sequence.
 */
export function planStepStates(completion: readonly boolean[]): readonly PlanStepState[] {
  const firstOpen = completion.findIndex((done) => !done);
  if (firstOpen === -1) return completion.map(() => 'done' as PlanStepState);
  return completion.map((_, index) =>
    index < firstOpen ? 'done' : index === firstOpen ? 'current' : 'upcoming'
  );
}

export function planProgress(states: readonly PlanStepState[]): {
  done: number;
  total: number;
  /** 1-based number of the current step, or null when every step is complete. */
  currentStep: number | null;
} {
  return {
    done: states.filter((state) => state === 'done').length,
    total: states.length,
    currentStep: states.indexOf('current') === -1 ? null : states.indexOf('current') + 1
  };
}

/**
 * Venue requirement shown BESIDE the field. The bounds and the example must match exactly what
 * `createBookingRequest` accepts (≥6 and ≤240 characters) — pinned by test so copy and engine
 * can never drift apart.
 */
export const VENUE_REQUIREMENT_HINT =
  'Required — 6 to 240 characters. Describe where the event happens so the crew can plan pickup ' +
  'and setup (e.g. "Community hall, 3rd cross, Indiranagar").';

/**
 * The order fields are checked when a send attempt reveals errors: the FIRST key present in the
 * core's fieldErrors is what gets focused/scrolled to. Keys map to a section anchor in the form.
 */
export const FIELD_ERROR_ORDER: readonly string[] = [
  'menuSelections',
  'guestCount',
  'eventDateIso',
  'venueSummary',
  'allergens',
  'hasAllergies',
  'customReportedAllergies',
  'dietaryPreferences',
  'customReportedDietary',
  'freeTextNotes',
  'safetyAcknowledgement',
  'acceptedTermsVersion'
];

/** Section anchors the error summary and scroll-to logic can target. */
export type BuilderFieldSection =
  | 'menu'
  | 'guests'
  | 'venue'
  | 'allergies'
  | 'dietary'
  | 'notes'
  | 'safety'
  | 'terms';

const FIELD_ERROR_SECTIONS: Readonly<Record<string, BuilderFieldSection>> = {
  menuSelections: 'menu',
  guestCount: 'guests',
  eventDateIso: 'guests',
  venueSummary: 'venue',
  allergens: 'allergies',
  hasAllergies: 'allergies',
  customReportedAllergies: 'allergies',
  dietaryPreferences: 'dietary',
  customReportedDietary: 'dietary',
  freeTextNotes: 'notes',
  safetyAcknowledgement: 'safety',
  acceptedTermsVersion: 'terms'
};

/** Section for any fieldErrors key (per-dish `customizations.*` / `specialRequests.*` → menu). */
export function builderFieldSection(key: string): BuilderFieldSection {
  if (key.startsWith('customizations.') || key.startsWith('specialRequests.')) return 'menu';
  if (key.startsWith('menuSelections.')) return 'menu';
  return FIELD_ERROR_SECTIONS[key] ?? 'menu';
}

const SECTION_ORDER: readonly BuilderFieldSection[] = [
  'menu',
  'guests',
  'venue',
  'allergies',
  'dietary',
  'notes',
  'safety',
  'terms'
];

/** One shared ranking: focus order and summary order can never disagree. */
function builderFieldRank(key: string): number {
  const section = SECTION_ORDER.indexOf(builderFieldSection(key));
  const within = FIELD_ERROR_ORDER.indexOf(key);
  return section * 100 + (within >= 0 ? within : 0);
}

/**
 * The first invalid field in the designed order — what a failed send focuses/scrolls to.
 * Per-dish `customizations.*` / `specialRequests.*` keys rank with the menu section.
 * Returns null when there are no field errors.
 */
export function firstInvalidFieldKey(
  fieldErrors: Readonly<Record<string, string>> | null | undefined
): string | null {
  if (!fieldErrors) return null;
  const keys = Object.keys(fieldErrors);
  if (keys.length === 0) return null;
  return keys.reduce((best, key) => (builderFieldRank(key) < builderFieldRank(best) ? key : best), keys[0]!);
}

export interface BuilderErrorSummaryEntry {
  /** The fieldErrors key (or key prefix) this line came from. */
  readonly key: string;
  /** Product-language section name shown in the summary. */
  readonly section: string;
  readonly message: string;
}

const ERROR_SECTION_LABELS: Readonly<Record<BuilderFieldSection, string>> = {
  menu: 'Dishes',
  guests: 'Guests and day',
  venue: 'Venue',
  allergies: 'Allergies',
  dietary: 'Dietary needs',
  notes: 'Notes',
  safety: 'Safety review',
  terms: 'Pilot terms'
};

/**
 * The visible error summary for a failed send: one line per field error, grouped under its
 * section name, in the designed field order (not object-key order).
 */
export function errorSummaryEntries(
  fieldErrors: Readonly<Record<string, string>> | null | undefined
): BuilderErrorSummaryEntry[] {
  if (!fieldErrors) return [];
  const keys = Object.keys(fieldErrors);
  if (keys.length === 0) return [];
  // Same ranking as firstInvalidFieldKey, so the summary reads in the order fields get focus.
  const orderedKeys = [...keys].sort((a, b) => builderFieldRank(a) - builderFieldRank(b));
  return orderedKeys.map((key) => ({
    key,
    section: ERROR_SECTION_LABELS[builderFieldSection(key)],
    message: fieldErrors[key] ?? ''
  }));
}

export interface SubmittedEventResult {
  ok: boolean;
  booking?: BookingRecord;
  error?: string;
  fieldErrors?: Readonly<Record<string, string>>;
}

/** Sequential local id after the highest existing DEMO booking number. */
export function nextDemoBookingId(bookings: readonly BookingRecord[]): string {
  let max = 100;
  for (const booking of bookings) {
    const match = /^DEMO-BK-(\d+)$/.exec(booking.id);
    if (match) max = Math.max(max, parseInt(match[1] ?? '100', 10));
  }
  return `DEMO-BK-${max + 1}`;
}

/**
 * Validate + materialize the draft into a REQUESTED booking through the core rule engine.
 * Pure: takes the current state, returns the outcome; the caller owns state updates.
 */
export function submitEventRequest(
  draft: EventBuilderDraft,
  principal: Principal,
  bookings: readonly BookingRecord[],
  vendors: readonly VendorCatalogRecord[],
  nowIso: string
): SubmittedEventResult {
  const vendor = vendors.find((v) => v.id === draft.vendorId);
  const result = createBookingRequest(
    {
      clientId: principal.id,
      vendorId: draft.vendorId ?? '',
      eventDateIso: eventDateIsoFromDraft(draft, nowIso),
      guestCount: draft.guestCount,
      venueSummary: draft.venueSummary,
      // V2-A: per-dish customization choices ride the real core seam; createBookingRequest
      // validates every option against the dish's declared customizationOptions. Special
      // requests ride beside them as their own field — length-checked by the core, never
      // checked against the declared options (they are requests, not agreed choices).
      menuSelections: draft.selectedItemIds.map((id) => ({
        menuItemId: id,
        ...(draft.selectedCustomizations[id]?.length
          ? { customizations: draft.selectedCustomizations[id] }
          : {}),
        ...(draft.specialRequests[id]?.trim()
          ? { specialRequest: draft.specialRequests[id].trim() }
          : {})
      })),
      hasAllergies: draft.hasAllergies,
      allergens: draft.allergens,
      customReportedAllergies: draft.customReportedAllergies,
      customReportedDietary: draft.customReportedDietary,
      dietaryPreferences: draft.dietaryPreferences,
      freeTextNotes: draft.freeTextNotes,
      // The checkbox decides what the client actually accepted: with it off we submit an empty
      // version so the CORE raises the terms error (the Send button no longer gates on this —
      // a draft that skipped terms must fail validation visibly, not silently succeed).
      acceptedTermsVersion: draft.acceptedTerms ? BOOKING_TERMS_VERSION : '',
      requestKey: `demo-${nextDemoBookingId(bookings)}-${draft.vendorId ?? 'none'}`,
      ...(draft.acknowledgedFlagIds.length > 0
        ? { safetyAcknowledgement: { acknowledgedFlagIds: draft.acknowledgedFlagIds } }
        : {})
    },
    {
      principal,
      vendor,
      quoteConfig: PILOT_SANDBOX_QUOTE_CONFIG,
      nowIso,
      bookingId: nextDemoBookingId(bookings)
    }
  );
  if (!result.ok) {
    const outcome: SubmittedEventResult = { ok: false };
    if (result.error !== undefined) outcome.error = result.error;
    if (result.fieldErrors !== undefined) outcome.fieldErrors = result.fieldErrors;
    return outcome;
  }
  if (result.booking === undefined) {
    return { ok: false, error: 'The rule engine returned no booking.' };
  }
  return { ok: true, booking: result.booking };
}

/** The event instant: `daysAhead` days from `now`, fixed 6:30 pm IST (18:30 UTC+5:30 → 13:00 UTC). */
export function eventDateIsoFromDraft(draft: EventBuilderDraft, nowIso: string): string {
  const base = new Date(nowIso);
  if (Number.isNaN(base.getTime())) return nowIso;
  const event = new Date(base.getTime() + draft.daysAhead * 24 * 60 * 60 * 1000);
  // Re-anchor to 13:00Z (6:30 pm IST) on the shifted calendar day so DST-free IST stays stable.
  const day = new Date(
    Date.UTC(
      event.getUTCFullYear(),
      event.getUTCMonth(),
      event.getUTCDate(),
      13,
      0,
      0,
      0
    )
  );
  return day.toISOString();
}

/**
 * The simulated request timeline. The stages and their order come from the core's own transition
 * table (`ALLOWED_TRANSITIONS`); a stage is "done" when the booking's status is at or past it,
 * "current" when it equals it, "pending" otherwise. Rejected/cancelled statuses render their own
 * terminal stage instead of a path the booking never took.
 */
const STAGE_ORDER: readonly BookingStatus[] = [
  'REQUESTED',
  'VENDOR_ACCEPTED',
  'OPERATIONS_ASSIGNED',
  'PICKUP_COMPLETED',
  'ARRIVED_AT_VENUE',
  'SERVING_STARTED',
  'EQUIPMENT_RETURNED',
  'CLOSED'
];

export interface TimelineStage {
  readonly status: BookingStatus;
  readonly label: string;
  readonly state: 'done' | 'current' | 'pending';
}

export function eventTimelineModel(status: BookingStatus): readonly TimelineStage[] {
  if (status === 'VENDOR_REJECTED' || status === 'CANCELLED') {
    return [
      {
        status,
        label: status === 'VENDOR_REJECTED' ? 'Declined by the caterer' : 'Event cancelled',
        state: 'current'
      }
    ];
  }
  const currentIndex = STAGE_ORDER.indexOf(status);
  // CLOSED is the end of the ladder: every stage reads done, not "current" — an event that closed
  // is finished, never awaiting itself.
  const isCompleted = status === 'CLOSED';
  return STAGE_ORDER.map((stage, index) => ({
    status: stage,
    label: humanStageLabel(stage),
    state:
      isCompleted || index < currentIndex
        ? 'done'
        : index === currentIndex
          ? 'current'
          : 'pending'
  }));
}

/** Product-language stage labels (single source: `humanStatus` lives in first-journey). */
import { humanStatus } from './first-journey.ts';
function humanStageLabel(status: BookingStatus): string {
  return humanStatus(status);
}

// ---------------------------------------------------------------------------
// Journey completion (S30 round 7): simulated CaterCube operations dispatch.
//
// Core `authz.ts` grants `booking:assign_operations` ONLY to the internal ops role — deliberate
// separation of duties (the closeout sign-off supervisor must not dispatch their own crew), and
// the demo persona switcher deliberately never offers internal-ops identities (web console is the
// ops surface). Left as-is, a builder-created booking would be a silent dead end after vendor
// acceptance: no field team is ever assigned, so supervisor/field personas can never see it.
//
// The resolution keeps every rule intact: the HOST (the demo narrator) triggers a clearly-labelled
// simulated dispatch that runs the REAL core `assignOperationsTeam`. The recorded actor is the
// fixture internal-ops principal, and the audit note states it is a demo simulation on this device
// only. No core change, no new persona, no network.
// ---------------------------------------------------------------------------

const DEMO_VEHICLE_LABEL = 'CC-VAN-04 (Insulated)';

/** What the simulated dispatch will assign, shown to the host BEFORE the tap. */
export interface DemoDispatchPlan {
  supervisorName: string;
  fieldWorkerNames: readonly string[];
  vehicleLabel: string;
  equipment: {
    chafingDishesSent: number;
    platesSent: number;
    servingUtensilsSent: number;
  };
}

function fixtureCrew(principals: readonly Principal[]): {
  supervisor: Principal;
  fieldWorkers: readonly Principal[];
} | null {
  const supervisor = principals.find((p) => p.role === 'supervisor');
  const fieldWorkers = principals.filter((p) => p.role === 'field_worker');
  if (!supervisor || fieldWorkers.length === 0) return null;
  return { supervisor, fieldWorkers };
}

/**
 * Equipment baseline for the simulated dispatch, derived from the guest count and stated as a
 * derivation, not a rule of the business: 1 plate per guest, one chafing dish per ~12 guests
 * (minimum 2), two serving utensil sets per dish. The real dispatch decision belongs to CaterCube
 * operations; these numbers are synthetic and visible before the tap.
 */
export function demoDispatchEquipment(guestCount: number): {
  chafingDishesSent: number;
  platesSent: number;
  servingUtensilsSent: number;
} {
  const chafingDishesSent = Math.max(2, Math.ceil(guestCount / 12));
  return {
    chafingDishesSent,
    platesSent: guestCount,
    servingUtensilsSent: chafingDishesSent * 2
  };
}

/** The full plan for a vendor-accepted booking, or null when dispatch is not applicable. */
export function demoDispatchPlan(
  booking: BookingRecord,
  principals: readonly Principal[]
): DemoDispatchPlan | null {
  if (booking.status !== 'VENDOR_ACCEPTED') return null;
  const crew = fixtureCrew(principals);
  if (!crew) return null;
  return {
    supervisorName: crew.supervisor.name,
    fieldWorkerNames: crew.fieldWorkers.map((p) => p.name),
    vehicleLabel: DEMO_VEHICLE_LABEL,
    equipment: demoDispatchEquipment(booking.guestCount)
  };
}

/**
 * The host's simulated "CaterCube operations dispatches the field team" step. Runs the real core
 * transition (authz unchanged — the recorded actor is the fixture internal-ops principal) and
 * refuses anything that is not a vendor-accepted booking, so the control can never fake progress.
 */
export function simulateOpsDispatch(
  booking: BookingRecord,
  principals: readonly Principal[],
  nowIso: string
): TransitionResult {
  if (booking.status !== 'VENDOR_ACCEPTED') {
    return {
      ok: false,
      error: 'Field teams are dispatched only after the caterer accepts the request.'
    };
  }
  const crew = fixtureCrew(principals);
  const opsActor = principals.find((p) => p.role === 'admin');
  if (!crew || !opsActor) {
    return { ok: false, error: 'The demo crew roster is missing; dispatch is unavailable.' };
  }
  return assignOperationsTeam(
    booking,
    {
      fieldWorkerIds: crew.fieldWorkers.map((p) => p.id),
      supervisorId: crew.supervisor.id,
      vehicleLabel: DEMO_VEHICLE_LABEL,
      equipment: demoDispatchEquipment(booking.guestCount)
    },
    opsActor,
    nowIso,
    'Demo simulation: CaterCube operations dispatched the field team (synthetic actor, local preview only).'
  );
}

// ---------------------------------------------------------------------------
// Equipment discrepancy reconciliation (S30 round 8): the crew records what actually came back —
// including items that went missing or came back damaged — and the assigned supervisor reviews the
// discrepancy before the closeout sign-off. Everything runs through the real core transition
// (authz unchanged: `booking:update_field_stage` for the log, `booking:supervisor_signoff` for the
// closeout). Counts are recorded on this device only; nothing implies a stock or inventory update.
// ---------------------------------------------------------------------------

export type EquipmentItemKey = 'chafingDishes' | 'plates' | 'servingUtensils';

export interface EquipmentLineItem {
  key: EquipmentItemKey;
  label: string;
  sent: number;
  returned: number;
  damaged: number;
  missing: number;
}

export interface EquipmentReconciliation {
  items: readonly EquipmentLineItem[];
  hasDiscrepancy: boolean;
  missingTotal: number;
  damagedTotal: number;
}

const EQUIPMENT_ITEMS: ReadonlyArray<{ key: EquipmentItemKey; label: string }> = [
  { key: 'chafingDishes', label: 'Chafing dishes' },
  { key: 'plates', label: 'Plates' },
  { key: 'servingUtensils', label: 'Serving utensil sets' }
];

function sentCount(booking: BookingRecord, key: EquipmentItemKey): number {
  if (key === 'chafingDishes') return booking.equipment.chafingDishesSent;
  if (key === 'plates') return booking.equipment.platesSent;
  return booking.equipment.servingUtensilsSent;
}

function returnedCount(booking: BookingRecord, key: EquipmentItemKey): number | undefined {
  if (key === 'chafingDishes') return booking.equipment.chafingDishesReturned;
  if (key === 'plates') return booking.equipment.platesReturned;
  return booking.equipment.servingUtensilsReturned;
}

function damagedCount(booking: BookingRecord, key: EquipmentItemKey): number | undefined {
  if (key === 'chafingDishes') return booking.equipment.chafingDishesDamaged;
  if (key === 'plates') return booking.equipment.platesDamaged;
  return booking.equipment.servingUtensilsDamaged;
}

/** Sent-vs-returned comparison for a booking that has passed EQUIPMENT_RETURNED (or later). */
export function equipmentReconciliationModel(booking: BookingRecord): EquipmentReconciliation {
  const items = EQUIPMENT_ITEMS.map(({ key, label }) => {
    const sent = sentCount(booking, key);
    const returned = returnedCount(booking, key) ?? sent;
    const damaged = damagedCount(booking, key) ?? 0;
    return { key, label, sent, returned, damaged, missing: Math.max(0, sent - returned) };
  });
  const missingTotal = items.reduce((sum, item) => sum + item.missing, 0);
  const damagedTotal = items.reduce((sum, item) => sum + item.damaged, 0);
  return {
    items,
    hasDiscrepancy: missingTotal > 0 || damagedTotal > 0,
    missingTotal,
    damagedTotal
  };
}

/** One human line per item: "Plates — sent 100 · returned 98 · 2 missing". */
export function equipmentReconciliationLines(reconciliation: EquipmentReconciliation): readonly string[] {
  return reconciliation.items.map((item) => {
    const parts = [`sent ${item.sent}`, `returned ${item.returned}`];
    if (item.missing > 0) parts.push(`${item.missing} missing`);
    if (item.damaged > 0) parts.push(`${item.damaged} damaged`);
    return `${item.label} — ${parts.join(', ')}`;
  });
}

/** The return form starts from "everything came back" — the crew only edits what differs. */
export function demoReturnDefaults(booking: BookingRecord): Record<EquipmentItemKey, number> {
  return {
    chafingDishes: booking.equipment.chafingDishesSent,
    plates: booking.equipment.platesSent,
    servingUtensils: booking.equipment.servingUtensilsSent
  };
}

// ---------------------------------------------------------------------------
// Equipment return FORM model (V1 usability remediation): the per-item count
// groups, their bounds, and their disabled-state explanations as pure functions,
// so the control behaviour is unit-testable without a renderer and the screen
// can never disagree with the tests.
// ---------------------------------------------------------------------------

/** One item's counts as the form holds them. */
export interface EquipmentItemCounts {
  /** The equipment key — ties the form row back to the booking's equipment fields. */
  readonly key: EquipmentItemKey;
  readonly label: string;
  readonly sent: number;
  readonly returned: number;
  readonly damaged: number;
}

/** One count group ("Returned" or "Damaged") for one item, with bound explanations. */
export interface EquipmentCountGroupModel {
  readonly label: string;
  readonly value: number;
  readonly decrementDisabled: boolean;
  readonly incrementDisabled: boolean;
  /** Why the minus control cannot move, while it is disabled (null while enabled). */
  readonly decrementDisabledReason: string | null;
  /** Why the plus control cannot move, while it is disabled (null while enabled). */
  readonly incrementDisabledReason: string | null;
  /** The count announced to a screen reader: value against its bound ("99 of 100 sent"). */
  readonly valueAccessibilityText: string;
}

/** Clamp one stepper press into `[min, max]` (defense in depth — the UI also disables at bounds). */
export function stepEquipmentCount(value: number, delta: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value + delta));
}

/**
 * The two count groups for one item.
 *
 * Bounds: Returned ∈ [0, sent]; Damaged ⊆ Returned (an item must come back before it can be
 * recorded damaged). Each disabled control carries the REASON it is disabled, which the screen
 * renders as its accessibility hint — a disabled stepper that just does nothing is exactly the
 * confusion this remediation removes.
 */
export function equipmentCountGroups(item: EquipmentItemCounts): {
  readonly returned: EquipmentCountGroupModel;
  readonly damaged: EquipmentCountGroupModel;
} {
  const atZero = 'Already zero — nothing left to remove';
  return {
    returned: {
      label: 'Returned',
      value: item.returned,
      decrementDisabled: item.returned <= 0,
      incrementDisabled: item.returned >= item.sent,
      decrementDisabledReason: item.returned <= 0 ? atZero : null,
      incrementDisabledReason:
        item.returned >= item.sent ? `All ${item.sent} sent items are already marked returned` : null,
      valueAccessibilityText: `${item.returned} of ${item.sent} sent`
    },
    damaged: {
      label: 'Damaged',
      value: item.damaged,
      decrementDisabled: item.damaged <= 0,
      incrementDisabled: item.damaged >= item.returned,
      decrementDisabledReason: item.damaged <= 0 ? atZero : null,
      incrementDisabledReason:
        item.damaged >= item.returned
          ? `Cannot exceed the ${item.returned} returned`
          : null,
      valueAccessibilityText: `${item.damaged} of ${item.returned} returned`
    }
  };
}

/** Totals + the note gate for the whole form (one discrepancy note covers the event). */
export interface EquipmentReturnFormState {
  readonly missingTotal: number;
  readonly damagedTotal: number;
  readonly hasDiscrepancy: boolean;
  /** A discrepancy with a blank note: the record action stays disabled until it is described. */
  readonly noteMissing: boolean;
  readonly submitDisabled: boolean;
}

export function equipmentReturnFormState(
  items: readonly EquipmentItemCounts[],
  note: string
): EquipmentReturnFormState {
  const missingTotal = items.reduce((sum, item) => sum + Math.max(0, item.sent - item.returned), 0);
  const damagedTotal = items.reduce((sum, item) => sum + item.damaged, 0);
  const hasDiscrepancy = missingTotal > 0 || damagedTotal > 0;
  const noteMissing = hasDiscrepancy && note.trim().length === 0;
  return { missingTotal, damagedTotal, hasDiscrepancy, noteMissing, submitDisabled: noteMissing };
}

export interface DemoEquipmentReturnInput {
  returned: Record<EquipmentItemKey, number>;
  damaged: Record<EquipmentItemKey, number>;
  note: string;
}

/**
 * The crew's return log. Mirrors the core invariants with demo-level messages first (so the
 * UI explains itself), then runs the REAL core transition with the counts, damaged counts, and
 * (when something is missing or damaged) the required discrepancy note.
 */
export function logEquipmentReturn(
  booking: BookingRecord,
  actor: Principal,
  nowIso: string,
  input: DemoEquipmentReturnInput
): TransitionResult {
  if (booking.status !== 'SERVING_STARTED') {
    return {
      ok: false,
      error: 'Equipment is returned only after serving has started and finished.'
    };
  }
  for (const { key, label } of EQUIPMENT_ITEMS) {
    const sent = sentCount(booking, key);
    const returned = input.returned[key];
    const damaged = input.damaged[key];
    if (!Number.isInteger(returned) || returned < 0) {
      return { ok: false, error: `Returned ${label.toLowerCase()} count must be a whole number of 0 or more.` };
    }
    if (returned > sent) {
      return { ok: false, error: `Returned ${label.toLowerCase()} count cannot exceed the ${sent} sent.` };
    }
    if (!Number.isInteger(damaged) || damaged < 0) {
      return { ok: false, error: `Damaged ${label.toLowerCase()} count must be a whole number of 0 or more.` };
    }
    if (damaged > returned) {
      return { ok: false, error: `Damaged ${label.toLowerCase()} count cannot exceed the ${returned} returned.` };
    }
  }
  const missingTotal = EQUIPMENT_ITEMS.reduce(
    (sum, { key }) => sum + Math.max(0, sentCount(booking, key) - input.returned[key]),
    0
  );
  const damagedTotal = EQUIPMENT_ITEMS.reduce((sum, { key }) => sum + input.damaged[key], 0);
  const hasDiscrepancy = missingTotal > 0 || damagedTotal > 0;
  const note = input.note.trim();
  if (hasDiscrepancy && note.length === 0) {
    return {
      ok: false,
      error: 'Describe what happened to the missing or damaged items before logging the return.'
    };
  }
  const summary =
    hasDiscrepancy
      ? `Equipment return with discrepancy logged on mobile (demo): ${missingTotal} missing, ${damagedTotal} damaged.`
      : 'Equipment return logged on mobile (demo): all items accounted for.';
  const equipmentUpdate: Partial<EquipmentChecklist> = {
    chafingDishesReturned: input.returned.chafingDishes,
    platesReturned: input.returned.plates,
    servingUtensilsReturned: input.returned.servingUtensils,
    ...(input.damaged.chafingDishes > 0 ? { chafingDishesDamaged: input.damaged.chafingDishes } : {}),
    ...(input.damaged.plates > 0 ? { platesDamaged: input.damaged.plates } : {}),
    ...(input.damaged.servingUtensils > 0 ? { servingUtensilsDamaged: input.damaged.servingUtensils } : {}),
    ...(hasDiscrepancy ? { discrepancyNote: note } : {})
  };
  return transitionBookingStatus(booking, 'EQUIPMENT_RETURNED', actor, nowIso, summary, equipmentUpdate);
}
