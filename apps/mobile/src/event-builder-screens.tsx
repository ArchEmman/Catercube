import { StageMark, StateWord } from './motif';
import React, { useEffect, useRef, useState } from 'react';
import { findNodeHandle, Image, StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import {
  formatInrFromPaise,
  type BookingRecord,
  type Principal,
  type SafetyFlag,
  type VendorCatalogRecord,
  type VendorMenuItem
} from '@catercube/core';
import {
  BOOKING_TERMS_TEXT,
  CUSTOM_ENTRY_MAX_COUNT,
  CUSTOM_ENTRY_MAX_LENGTH,
  DIETARY_PREFERENCE_OPTIONS,
  KNOWN_ALLERGEN_LABELS,
  VENUE_REQUIREMENT_HINT,
  addCustomAllergyEntry,
  addCustomDietaryEntry,
  builderFieldSection,
  builderQuote,
  builderSafetyReview,
  demoDispatchPlan,
  demoReturnDefaults,
  equipmentCountGroups,
  equipmentReturnFormState,
  errorSummaryEntries,
  eventDateIsoFromDraft,
  firstInvalidFieldKey,
  removeCustomAllergyEntry,
  removeCustomDietaryEntry,
  setSpecialRequest,
  stepEquipmentCount,
  toggleCustomization,
  toggleHasAllergies,
  toggleMenuItem,
  equipmentReconciliationLines,
  equipmentReconciliationModel,
  customEntryAddFailure,
  PLAN_ACTS,
  planProgress,
  planStepCompletion,
  planStepStates,
  type PlanStepState,
  type BuilderFieldSection,
  type DemoEquipmentReturnInput,
  type EquipmentItemCounts,
  type EquipmentItemKey,
  type EventBuilderDraft
} from './event-builder';
import { eventTimelineModel } from './event-builder';
import { dishImageFor } from './dish-images';
import { formatEventDate } from './first-journey';
import { tokens } from './tokens';
import { Icon } from './icon';
import { GuestCountControl } from './guest-count-control';
import { vendorEmblemFor } from './vendor-identities';

/**
 * S29 event-builder screens (see `docs/SKILL_LEDGER_S29_EVENT_BUILDER.md`).
 *
 * Presentational only: draft in, JSX + callbacks out. Every control works or explains why it is
 * unavailable; status/feedback copy states the simulated truth ("requested, not confirmed").
 * All colours are existing tokens; touch targets ≥ `tokens.touchTargetMin`.
 */

/**
 * Selectable chip. The selected state is carried by FILL, BORDER WIDTH and TEXT WEIGHT — never by a
 * tick: session 42 removed the inline check because a checkmark outside a consent box reads as
 * punctuation. `aria-checked` still states the truth to assistive tech.
 *
 * Selection reads through THREE token channels at once — fill (ivory `subtle`), border
 * (1px `border` → 2px `borderStrong`), and typography (600 → 700) — so it never depends on
 * colour alone. The accessibility role and `checked` state are unchanged and remain the
 * authoritative signal for screen readers.
 */
function Chip({
  label,
  selected,
  onPress,
  selectedStyle
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  selectedStyle?: object;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      /* RNW ≥0.18 no longer derives aria-checked from accessibilityState; native RN maps
         aria-checked back onto the same state, so both channels stay truthful. */
      aria-checked={selected}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        builderStyles.chip,
        selected ? [builderStyles.chipSelected, selectedStyle] : null,
        pressed && builderStyles.chipPressed
      ]}
    >
      <Text style={[builderStyles.chipText, selected ? builderStyles.chipTextSelected : null]}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * An acceptance control, not a chip.
 *
 * The old pill put the tick inside the label, so the label shifted when the state changed and the
 * tick read as decoration. Here the box is a fixed 22 dp square that never resizes, the row border
 * width never changes (no reflow), the label is aligned to the box's first line, and the state is
 * carried three ways: box fill, tick glyph, and the words "Accepted" / "Not accepted yet".
 */
function ConsentRow({
  label,
  selected,
  onPress,
  hint
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  hint?: string;
}): React.JSX.Element {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: selected }}
      aria-checked={selected}
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [
        consentStyles.row,
        selected && consentStyles.rowSelected,
        pressed && builderStyles.chipPressed
      ]}
    >
      <View style={[consentStyles.box, selected && consentStyles.boxSelected]}>
        {selected ? (
          <View accessibilityElementsHidden importantForAccessibility="no">
            <Icon name="check" size={13} strokeWidth={2.8} color={tokens.colors.textOnBrand} />
          </View>
        ) : null}
      </View>
      <View style={consentStyles.textCol}>
        <Text style={builderStyles.body}>{label}</Text>
        <Text style={[consentStyles.state, selected && consentStyles.stateOn]}>
          {selected ? 'Accepted' : 'Not accepted yet'}
        </Text>
      </View>
    </Pressable>
  );
}

function FieldError({ message }: { message: string | undefined }): React.JSX.Element | null {
  if (!message) return null;
  return <Text style={builderStyles.fieldError}>{message}</Text>;
}

/**
 * The prominent "Plan an event" entry (V1 usability remediation).
 *
 * Rendered on the host's Overview tab (always) and on My Events when it is empty, so a first-time
 * user can find the planner from either host surface without hunting through the Caterers tab —
 * which now stays focused on browsing. One action, one destination: the step-by-step planner.
 */
export function PlanEventActionCard({
  onOpen,
  heading = 'Plan a new event',
  body = 'Pick a verified caterer, choose dishes with allergen information, set the guest count and day, review the safety brief, and send a simulated request. Nothing leaves this device.'
}: {
  onOpen: () => void;
  heading?: string;
  body?: string;
}): React.JSX.Element {
  return (
    <View style={builderStyles.card}>
      <Text style={builderStyles.title}>{heading}</Text>
      <Text style={builderStyles.body}>{body}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Plan an event"
        accessibilityHint="Opens the step-by-step event planner"
        onPress={onOpen}
        style={({ pressed }) => [
          builderStyles.submitButton,
          pressed && builderStyles.chipPressed
        ]}
      >
        <Text style={builderStyles.submitButtonText}>Plan an event</Text>
      </Pressable>
    </View>
  );
}

export function PlanEventCard({
  draft,
  vendors,
  onDraft,
  onSubmit,
  onClose,
  submitting,
  error,
  fieldErrors,
  validationNonce = 0,
  onFieldErrorsChange,
  scrollRef
}: {
  draft: EventBuilderDraft;
  vendors: readonly VendorCatalogRecord[];
  onDraft: (patch: Partial<EventBuilderDraft>) => void;
  onSubmit: () => void;
  /** Close the planner without sending; the draft is kept (Android Back does the same). */
  onClose: () => void;
  submitting: boolean;
  error?: string | null;
  fieldErrors?: Readonly<Record<string, string>> | null;
  /**
   * Increments on every failed send attempt (V1 findings round 2). The focus/scroll effect
   * runs off this nonce so correcting one field never yanks focus back to another.
   */
  validationNonce?: number;
  /** Clears corrected field errors as the user edits — errors die when they are fixed. */
  onFieldErrorsChange?: (errors: Readonly<Record<string, string>> | null) => void;
  /** The app's content ScrollView, so a failed send can scroll to the first invalid section. */
  scrollRef?: React.RefObject<unknown>;
}): React.JSX.Element {
  const vendor = vendors.find((v) => v.id === draft.vendorId) ?? null;
  const quote = vendor ? builderQuote(draft, vendors) : null;
  const review = builderSafetyReview(draft, vendors);
  // Progress is derived from the same draft the engine validates, so it cannot disagree with a
  // send attempt. `pendingAcknowledgements` counts only flags that actually demand a tick.
  const pendingAcknowledgements = review.flags.filter(
    (flag: SafetyFlag) =>
      flag.requiresClientAcknowledgement &&
      !draft.acknowledgedFlagIds.includes(flag.id)
  ).length;
  const stepStates = planStepStates(planStepCompletion(draft, pendingAcknowledgements));
  const progress = planProgress(stepStates);
  const dateLabel = formatEventDate(eventDateIsoFromDraft(draft, new Date().toISOString()));

  // Focus/scroll targets for a failed send attempt.
  const venueRef = useRef<React.ElementRef<typeof TextInput> | null>(null);
  const notesRef = useRef<React.ElementRef<typeof TextInput> | null>(null);
  const sectionRefs = useRef<Partial<Record<BuilderFieldSection, unknown>>>({});

  // User-reported entry composers (V1 findings round 2): the draft owns the entries; these
  // inputs own only the in-progress text and the explanation if an add would not stick.
  const [allergyDraftText, setAllergyDraftText] = useState('');
  const [allergyAddError, setAllergyAddError] = useState<string | null>(null);
  const [dietaryDraftText, setDietaryDraftText] = useState('');
  const [dietaryAddError, setDietaryAddError] = useState<string | null>(null);

  const ADD_FAILURE_MESSAGES: Readonly<Record<string, string>> = {
    blank: 'Type an entry first.',
    duplicate: 'That entry is already on your list.',
    tooLong: `Keep each entry under ${CUSTOM_ENTRY_MAX_LENGTH} characters.`,
    atLimit: `Up to ${CUSTOM_ENTRY_MAX_COUNT} custom entries — remove one before adding another.`
  };

  const tryAddEntry = (
    kind: 'allergy' | 'dietary',
    raw: string
  ): void => {
    const entries =
      kind === 'allergy' ? draft.customReportedAllergies : draft.customReportedDietary;
    const failure = customEntryAddFailure(entries, raw);
    if (failure) {
      const message = ADD_FAILURE_MESSAGES[failure] ?? 'That entry could not be added.';
      if (kind === 'allergy') setAllergyAddError(message);
      else setDietaryAddError(message);
      return;
    }
    const next =
      kind === 'allergy'
        ? addCustomAllergyEntry(draft, raw)
        : addCustomDietaryEntry(draft, raw);
    if (kind === 'allergy') {
      setAllergyDraftText('');
      setAllergyAddError(null);
      handleDraft({ customReportedAllergies: next.customReportedAllergies });
    } else {
      setDietaryDraftText('');
      setDietaryAddError(null);
      handleDraft({ customReportedDietary: next.customReportedDietary });
    }
  };

  /**
   * After a failed send (new validationNonce): show the summary (rendered above the button),
   * focus the first invalid TEXT field when there is one, and scroll its section into view.
   * Focus and scroll are best-effort per platform: text fields take real focus; sections
   * scroll via the app ScrollView. The visible error summary and inline field errors are the
   * guaranteed, non-motion channel.
   */
  useEffect(() => {
    if (validationNonce === 0) return;
    const first = firstInvalidFieldKey(fieldErrors);
    if (!first) return;
    if (first === 'venueSummary' && venueRef.current) {
      try {
        venueRef.current.focus();
      } catch {
        /* focus is best-effort; the inline error still shows */
      }
    } else if (first === 'freeTextNotes' && notesRef.current) {
      try {
        notesRef.current.focus();
      } catch {
        /* best-effort */
      }
    }
    const section = builderFieldSection(first);
    const node = sectionRefs.current[section];
    const scroller = scrollRef?.current as
      | { scrollTo?: (opts: { y: number; animated?: boolean }) => void }
      | null
      | undefined;
    if (!node || !scroller?.scrollTo) return;
    try {
      const target = scroller as unknown as object;
      const handle = findNodeHandle(target as never);
      const measureNode = node as {
        measureLayout?: (
          relativeTo: number,
          onSucceed: (x: number, y: number) => void,
          onFail: () => void
        ) => void;
      };
      if (handle != null && typeof measureNode.measureLayout === 'function') {
        measureNode.measureLayout(
          handle,
          (_x, y) => scroller.scrollTo?.({ y: Math.max(0, y - 64), animated: true }),
          () => scroller.scrollTo?.({ y: 0, animated: true })
        );
      }
    } catch {
      /* measurement unavailable (evidence harness): summary + focus still stand */
    }
    // fieldErrors is read intentionally; the nonce is the trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [validationNonce]);

  /**
   * Every edit clears the errors it could have corrected — the summary shrinks as the user
   * works through it, and the top-level attempt error clears with any change (see App's
   * patchBuilderDraft). Changing caterer clears everything: the old vendor's menu errors
   * cannot apply to the new one.
   */
  const handleDraft = (patch: Partial<EventBuilderDraft>): void => {
    onDraft(patch);
    if (!fieldErrors || !onFieldErrorsChange) return;
    if (patch.vendorId !== undefined) {
      onFieldErrorsChange(null);
      return;
    }
    const touched = new Set<string>();
    const touch = (...keys: string[]) => keys.forEach((k) => touched.add(k));
    if ('venueSummary' in patch) touch('venueSummary');
    if ('acceptedTerms' in patch) touch('acceptedTermsVersion');
    if ('hasAllergies' in patch || 'allergens' in patch)
      touch('allergens', 'hasAllergies', 'customReportedAllergies');
    if ('dietaryPreferences' in patch) touch('dietaryPreferences');
    if ('customReportedAllergies' in patch) touch('customReportedAllergies');
    if ('customReportedDietary' in patch) touch('customReportedDietary');
    if ('freeTextNotes' in patch) touch('freeTextNotes');
    if ('guestCount' in patch) touch('guestCount');
    if ('daysAhead' in patch) touch('eventDateIso');
    if ('acknowledgedFlagIds' in patch) touch('safetyAcknowledgement');
    if ('selectedItemIds' in patch || 'selectedCustomizations' in patch || 'specialRequests' in patch) {
      touch('menuSelections');
      for (const key of Object.keys(fieldErrors)) {
        if (key.startsWith('customizations.') || key.startsWith('specialRequests.')) {
          touched.add(key);
        }
      }
    }
    if (touched.size === 0) return;
    const remaining: Record<string, string> = {};
    for (const [key, message] of Object.entries(fieldErrors)) {
      if (!touched.has(key)) remaining[key] = message;
    }
    onFieldErrorsChange(Object.keys(remaining).length > 0 ? remaining : null);
  };

  const errorSummary = errorSummaryEntries(fieldErrors);

  const setSectionRef =
    (section: BuilderFieldSection) =>
    (node: unknown): void => {
      sectionRefs.current[section] = node;
    };

  return (
    <View style={builderStyles.card}>
      {/* Close lives in the header (V1 remediation): visible from the very first step — the old
          placement only appeared after a caterer was chosen, leaving no close affordance there. */}
      <View style={builderStyles.titleRow}>
        <Text style={builderStyles.title} numberOfLines={2}>Plan a new event</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close the event planner (your draft is kept)"
          accessibilityHint="Returns to the previous screen; nothing is sent"
          onPress={onClose}
          style={({ pressed }) => [
            { ...builderStyles.secondaryButton, marginTop: 0 },
            pressed && builderStyles.chipPressed
          ]}
        >
          <Text style={builderStyles.secondaryButtonText}>Close</Text>
        </Pressable>
      </View>
      <Text style={builderStyles.body}>
        Build the request step by step. This is a simulated pilot: the request stays on this device,
        uses the same rules as the real product, and the caterer decides next.
      </Text>

      {/* Progress in words AND marks: the count is the fact, the meter is the shape. */}
      <View style={builderStyles.progressBlock}>
        <View style={builderStyles.progressHead}>
          <Text style={builderStyles.progressCount}>
            {progress.done} of {progress.total} steps done
          </Text>
        </View>
        {/* Eight steps on one connected rail, grouped 2 + 3 + 3 by act. Shapes carry the state
            (square / haloed disc / hollow ring), the line carries the order, and the sentence under
            it names where you are in words. */}
        <View
          style={builderStyles.progressRail}
          accessibilityElementsHidden
          importantForAccessibility="no"
        >
          {stepStates.map((state, index) => (
            <React.Fragment key={index}>
              {index > 0 ? (
                <View
                  style={[
                    builderStyles.progressLink,
                    (index === 2 || index === 5) && builderStyles.progressLinkActGap,
                    state === 'done' || stepStates[index - 1] === 'done'
                      ? builderStyles.progressLinkDone
                      : null
                  ]}
                />
              ) : null}
              <StageMark
                state={state === 'done' ? 'done' : state === 'current' ? 'current' : 'upcoming'}
                size={9}
              />
            </React.Fragment>
          ))}
        </View>
        <Text style={builderStyles.progressNow}>
          {progress.currentStep === null
            ? `All ${progress.total} steps done · ready to send`
            : `Step ${progress.currentStep} of ${progress.total} · ${
                PLAN_ACTS.find(
                  (act) => progress.currentStep! >= act.from && progress.currentStep! <= act.to
                )?.title ?? 'This act'
              }`}
        </Text>
      </View>

      <ActHeader act={PLAN_ACTS[0]!} states={stepStates} />
      <View style={builderStyles.section}>
        <StepHeader step="1" title="Choose the caterer" state={stepStates[0]} />
        {vendors.map((option) => (
          <Pressable
            key={option.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: draft.vendorId === option.id }}
            aria-selected={draft.vendorId === option.id}
            accessibilityLabel={`Choose ${option.displayName.replace(' (Synthetic Fixture)', '')}`}
            onPress={() => handleDraft({ vendorId: option.id })}
            style={({ pressed }) => [
              builderStyles.vendorRow,
              draft.vendorId === option.id && builderStyles.vendorRowSelected,
              pressed && builderStyles.chipPressed
            ]}
          >
            {(() => {
              const emblem =
                vendorEmblemFor(option.id) ?? vendorEmblemFor(option.displayName);
              return emblem ? (
                <Image
                  source={emblem.source}
                  accessibilityLabel={emblem.label}
                  style={builderStyles.vendorEmblem}
                />
              ) : null;
            })()}
            <View style={builderStyles.vendorText}>
              <View style={builderStyles.vendorNameRow}>
                <Text
                  style={[
                    builderStyles.vendorName,
                    draft.vendorId === option.id && builderStyles.vendorNameSelected
                  ]}
                >
                  {option.displayName.replace(' (Synthetic Fixture)', '')}
                </Text>
                {draft.vendorId === option.id ? (
                  <View style={builderStyles.selectedTag}>
                    <View accessibilityElementsHidden importantForAccessibility="no">
                      <Icon name="check" size={12} strokeWidth={2.4} color={tokens.colors.brand} />
                    </View>
                    <Text style={builderStyles.selectedTagText}>Selected</Text>
                  </View>
                ) : null}
              </View>
              <Text style={builderStyles.body}>
                {option.cuisines.join(', ')}. Serves {option.minGuests}–{option.maxGuests} guests.
                {'\n'}
                Sample menu: {option.menuItems.length} dishes.
              </Text>
              {/* Truth beside the identity: these kitchens are fixtures in a pilot, and the row
                  says so before the host invests attention in it. Never a verification claim. */}
              <Text style={builderStyles.syntheticNote}>
                Synthetic demo record: sample menu, not a real kitchen
              </Text>
            </View>
          </Pressable>
        ))}
      </View>

      {vendor ? (
        <>
          <View
            ref={setSectionRef('menu')}
            style={builderStyles.section}
          >
            <StepHeader step="2" title="Pick the dishes" state={stepStates[1]} />
            <Text style={builderStyles.body}>
              Per-plate price and allergen information come from the caterer's declared menu.
            </Text>
            {/* The photo decision (docs/UX_FINISHING_PASS_S44_PLAN.md §3): images are
                illustrative assets, never a claim about this kitchen's food. Said in words, once,
                rather than apologised for on every row. */}
            <Text style={builderStyles.syntheticNote}>
              Photos are illustrative only — not the caterer's own dishes.
            </Text>
            {vendor.menuItems.map((item, itemIndex) => {
              const selected = draft.selectedItemIds.includes(item.id);
              const isLastDish = itemIndex === vendor.menuItems.length - 1;
              return (
                <View
                  key={item.id}
                  style={[builderStyles.dishCard, selected && builderStyles.dishCardSelected]}
                >
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  aria-checked={selected}
                  accessibilityLabel={`Select ${item.name}`}
                  onPress={() =>
                    handleDraft({
                      ...toggleMenuItem(draft, item.id),
                      acknowledgedFlagIds: []
                    })
                  }
                  style={({ pressed }) => [
                    builderStyles.dishRow,
                    isLastDish && !selected && builderStyles.dishRowLast,
                    pressed && builderStyles.chipPressed
                  ]}
                >
                  {dishImageFor(item.name) ? (
                    <Image
                      source={dishImageFor(item.name)!}
                      accessibilityLabel={`${item.name} — illustrative photo`}
                      style={builderStyles.dishThumb}
                    />
                  ) : null}
                  <View style={builderStyles.dishText}>
                    <View style={builderStyles.dishNameRow}>
                      <Text
                        style={[
                          builderStyles.dishName,
                          selected && builderStyles.dishNameSelected
                        ]}
                      >
                        {item.name}
                      </Text>
                      {selected ? (
                        <Text style={builderStyles.dishSelectedWord}>Selected</Text>
                      ) : null}
                    </View>
                    <Text style={[builderStyles.dishMeta, selected && builderStyles.dishMetaSelected]}>
                      {formatInrFromPaise(item.perGuestPaise)} per plate.{' '}
                      {item.dietaryType === 'non_veg'
                        ? 'Non-vegetarian'
                        : item.dietaryType === 'jain_adaptable'
                          ? 'Vegetarian, Jain-adaptable'
                          : 'Vegetarian'}
                      {item.declaredAllergens.length > 0
                        ? `. Contains ${item.declaredAllergens.join(', ')}.`
                        : '. No declared allergens.'}
                    </Text>
                    {item.customizationOptions.length > 0 && !selected ? (
                      <Text style={builderStyles.body}>
                        Options: {item.customizationOptions.join(', ')}
                      </Text>
                    ) : null}
                  </View>
                  <View
                    style={[builderStyles.dishRing, selected && builderStyles.dishRingSelected]}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  >
                    {selected ? (
                      <Icon name="check" size={14} strokeWidth={2.6} color={tokens.colors.inkText} />
                    ) : null}
                  </View>
                </Pressable>
                {selected ? (
                  /* Inside the chosen card, the options and the free-text request sit on a paper
                     inset: dark ink labels on ink would be unreadable, and the inset keeps the
                     dish and its instructions one object without breaking contrast. */
                  <View style={builderStyles.customizationBlock}>
                    {item.customizationOptions.length > 0 ? (
                      <>
                        <Text style={builderStyles.entryLabel}>Options for this dish</Text>
                        <View style={builderStyles.chipWrap}>
                          {item.customizationOptions.map((option) => {
                            const chosen = draft.selectedCustomizations[item.id]?.includes(option);
                            return (
                              <Chip
                                key={option}
                                label={option}
                                selected={chosen ?? false}
                                onPress={() =>
                                  handleDraft({ ...toggleCustomization(draft, item.id, option) })
                                }
                              />
                            );
                          })}
                        </View>
                        <FieldError
                          message={fieldErrors?.[`customizations.${item.id}`]}
                        />
                      </>
                    ) : null}
                    {/* Per-dish FREE-TEXT request (V1 findings round 2): a request the caterer
                        must confirm — kept apart from the declared-option chips above and
                        validated by the core for length only. */}
                    <Text style={builderStyles.entryLabel}>Special request (optional)</Text>
                    <TextInput
                      accessibilityLabel={`Special request for ${item.name}`}
                      accessibilityHint="A request for the caterer, for example no garnish; it is not agreed until they confirm"
                      value={draft.specialRequests[item.id] ?? ''}
                      onChangeText={(value) =>
                        handleDraft({ ...setSpecialRequest(draft, item.id, value) })
                      }
                      placeholder="e.g. no garnish"
                      placeholderTextColor={tokens.colors.textSecondary}
                      style={builderStyles.input}
                    />
                    <Text style={builderStyles.body}>
                      Sent as a request — the caterer must confirm it before it is agreed. It never
                      changes the price or the caterer's declared options.
                    </Text>
                    <FieldError message={fieldErrors?.[`specialRequests.${item.id}`]} />
                  </View>
                ) : null}
                </View>
              );
            })}
            <FieldError message={fieldErrors?.menuSelections} />
          </View>

          <ActHeader act={PLAN_ACTS[1]!} states={stepStates} />
          <View ref={setSectionRef('guests')} style={builderStyles.section}>
            <StepHeader step="3" title="Guests and day" state={stepStates[2]} />
            {/* Precision + speed: type the exact count (numeric keypad), ±1 for nudges,
                secondary ±10 for big moves — clamped to this vendor's real bounds. */}
            <GuestCountControl
              value={draft.guestCount}
              min={vendor.minGuests}
              max={vendor.maxGuests}
              onChange={(guestCount) => handleDraft({ guestCount })}
            />
            <View style={builderStyles.stepperRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="One day earlier"
                onPress={() => handleDraft({ daysAhead: Math.max(3, draft.daysAhead - 1) })}
                style={builderStyles.stepperButton}
              >
                <Text style={builderStyles.stepperButtonText}>− 1 day</Text>
              </Pressable>
              <Text style={builderStyles.stepperValue}>{draft.daysAhead} days ahead</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="One day later"
                onPress={() => handleDraft({ daysAhead: Math.min(60, draft.daysAhead + 1) })}
                style={builderStyles.stepperButton}
              >
                <Text style={builderStyles.stepperButtonText}>+ 1 day</Text>
              </Pressable>
            </View>
            <Text style={builderStyles.valueLine}>{dateLabel}</Text>
            {quote ? (
              <Text style={builderStyles.body}>
                Estimate for this count: {formatInrFromPaise(quote.clientTotalPaise)}
              </Text>
            ) : null}
            <FieldError message={fieldErrors?.guestCount} />
            <FieldError message={fieldErrors?.eventDateIso} />
          </View>

          <View ref={setSectionRef('venue')} style={builderStyles.section}>
            <StepHeader step="4" title="Where" state={stepStates[3]} />
            {/* The requirement sits BESIDE the field (V1 findings round 2): the same bounds
                and example the engine enforces, stated before any send attempt. */}
            <Text style={builderStyles.body}>{VENUE_REQUIREMENT_HINT}</Text>
            <TextInput
              ref={venueRef}
              accessibilityLabel="Venue description"
              accessibilityHint="Where the crew should set up and serve; 6 to 240 characters"
              value={draft.venueSummary}
              onChangeText={(value) => handleDraft({ venueSummary: value })}
              placeholder="e.g. Community hall, 3rd cross, Indiranagar (synthetic)"
              placeholderTextColor={tokens.colors.textSecondary}
              multiline
              style={builderStyles.input}
            />
            <FieldError message={fieldErrors?.venueSummary} />
          </View>

          <View
            ref={(node) => {
              // One section anchors three field-error groups (allergies, dietary, notes).
              sectionRefs.current.allergies = node;
              sectionRefs.current.dietary = node;
              sectionRefs.current.notes = node;
            }}
            style={builderStyles.section}
          >
            <StepHeader step="5" title="Allergies and dietary needs" state={stepStates[4]} />
            <Chip
              label="Guests with allergies expected"
              selected={draft.hasAllergies}
              onPress={() => handleDraft(toggleHasAllergies(draft))}
            />
            {draft.hasAllergies ? (
              <>
                <View style={builderStyles.chipWrap}>
                  {KNOWN_ALLERGEN_LABELS.map((label) => (
                    <Chip
                      key={label}
                      label={label}
                      selected={draft.allergens.includes(label)}
                      onPress={() =>
                        handleDraft({
                          allergens: draft.allergens.includes(label)
                            ? draft.allergens.filter((a) => a !== label)
                            : [...draft.allergens, label]
                        })
                      }
                    />
                  ))}
                </View>
                {/* User-reported allergy entries (V1 findings round 2): the recognized list
                    above stays the only channel the safety engine treats as a declaration;
                    these ride the brief as clearly-labelled, unverified host text. */}
                <Text style={builderStyles.entryLabel}>Your own allergy entries</Text>
                {draft.customReportedAllergies.length > 0 ? (
                  <View style={builderStyles.chipWrap}>
                    {draft.customReportedAllergies.map((entry) => (
                      <Pressable
                        key={entry}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove your allergy entry: ${entry}`}
                        onPress={() =>
                          handleDraft({
                            customReportedAllergies: removeCustomAllergyEntry(
                              draft,
                              entry
                            ).customReportedAllergies
                          })
                        }
                        style={({ pressed }) => [
                          builderStyles.customEntryChip,
                          pressed && builderStyles.chipPressed
                        ]}
                      >
                        <Text style={builderStyles.customEntryText}>
                          {entry} (your words)
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
                <View style={builderStyles.entryAddRow}>
                  <TextInput
                    accessibilityLabel="Add your own allergy entry"
                    accessibilityHint="Type an allergy in your own words, then tap Add entry"
                    value={allergyDraftText}
                    onChangeText={(value) => {
                      setAllergyDraftText(value);
                      if (allergyAddError) setAllergyAddError(null);
                    }}
                    placeholder="e.g. kiwi — guest-reported"
                    placeholderTextColor={tokens.colors.textSecondary}
                    style={[builderStyles.input, builderStyles.entryInput]}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Add allergy entry"
                    onPress={() => tryAddEntry('allergy', allergyDraftText)}
                    style={({ pressed }) => [
                      builderStyles.entryAddButton,
                      pressed && builderStyles.chipPressed
                    ]}
                  >
                    <Text style={builderStyles.entryAddButtonText}>Add entry</Text>
                  </Pressable>
                </View>
                {allergyAddError ? (
                  <Text style={builderStyles.fieldError}>{allergyAddError}</Text>
                ) : null}
                <Text style={builderStyles.body}>
                  User-reported: your own words, not verified and not on the caterer's recognized
                  list — the caterer reviews each entry. This is never an allergen-free guarantee
                  and no automatic menu-safety check runs on it.{' '}
                  {draft.customReportedAllergies.length} of {CUSTOM_ENTRY_MAX_COUNT} used.
                </Text>
              </>
            ) : null}
            <FieldError message={fieldErrors?.allergens} />
            <FieldError message={fieldErrors?.hasAllergies} />
            <FieldError message={fieldErrors?.customReportedAllergies} />
            <View style={builderStyles.chipWrap}>
              {DIETARY_PREFERENCE_OPTIONS.map((label) => (
                <Chip
                  key={label}
                  label={label}
                  selected={draft.dietaryPreferences.includes(label)}
                  onPress={() =>
                    handleDraft({
                      dietaryPreferences: draft.dietaryPreferences.includes(label)
                        ? draft.dietaryPreferences.filter((p) => p !== label)
                        : [...draft.dietaryPreferences, label]
                    })
                  }
                />
              ))}
            </View>
            <FieldError message={fieldErrors?.dietaryPreferences} />
            <Text style={builderStyles.entryLabel}>Your own dietary entries</Text>
            {draft.customReportedDietary.length > 0 ? (
              <View style={builderStyles.chipWrap}>
                {draft.customReportedDietary.map((entry) => (
                  <Pressable
                    key={entry}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove your dietary entry: ${entry}`}
                    onPress={() =>
                      handleDraft({
                        customReportedDietary: removeCustomDietaryEntry(draft, entry)
                          .customReportedDietary
                      })
                    }
                    style={({ pressed }) => [
                      builderStyles.customEntryChip,
                      pressed && builderStyles.chipPressed
                    ]}
                  >
                    <Text style={builderStyles.customEntryText}>{entry} (your words)</Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <View style={builderStyles.entryAddRow}>
              <TextInput
                accessibilityLabel="Add your own dietary entry"
                accessibilityHint="Type a dietary need in your own words, then tap Add entry"
                value={dietaryDraftText}
                onChangeText={(value) => {
                  setDietaryDraftText(value);
                  if (dietaryAddError) setDietaryAddError(null);
                }}
                placeholder="e.g. low-sodium — guest-reported"
                placeholderTextColor={tokens.colors.textSecondary}
                style={[builderStyles.input, builderStyles.entryInput]}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Add dietary entry"
                onPress={() => tryAddEntry('dietary', dietaryDraftText)}
                style={({ pressed }) => [
                  builderStyles.entryAddButton,
                  pressed && builderStyles.chipPressed
                ]}
              >
                <Text style={builderStyles.entryAddButtonText}>Add entry</Text>
              </Pressable>
            </View>
            {dietaryAddError ? (
              <Text style={builderStyles.fieldError}>{dietaryAddError}</Text>
            ) : null}
            <FieldError message={fieldErrors?.customReportedDietary} />
            <TextInput
              ref={notesRef}
              accessibilityLabel="Notes for the caterer and serving team"
              accessibilityHint="Free-text safety notes; selecting allergens is still required"
              value={draft.freeTextNotes}
              onChangeText={(value) => handleDraft({ freeTextNotes: value })}
              placeholder="e.g. Strict nut-free preparation; separate serving spoons"
              placeholderTextColor={tokens.colors.textSecondary}
              multiline
              style={builderStyles.input}
            />
            <FieldError message={fieldErrors?.freeTextNotes} />
          </View>

          <ActHeader act={PLAN_ACTS[2]!} states={stepStates} />
          <View ref={setSectionRef('safety')} style={builderStyles.section}>
            <StepHeader step="6" title="Safety review" state={stepStates[5]} />
            {review.flags.length === 0 ? (
              <Text style={builderStyles.body}>
                No dietary conflicts detected so far. The review runs again when you send the
                request.
              </Text>
            ) : (
              <View style={builderStyles.safetyFrame}>
                {review.flags.map((flag: SafetyFlag) => (
                  <View key={flag.id} style={builderStyles.flagRow}>
                    {flag.severity === 'critical' ? (
                      <View style={builderStyles.flagIcon} accessibilityElementsHidden importantForAccessibility="no">
                        <Icon name="bang" size={14} color={tokens.colors.warn} />
                      </View>
                    ) : null}
                    <View style={builderStyles.flagCol}>
                      <Text style={builderStyles.flagText}>{flag.message}</Text>
                      {flag.requiresClientAcknowledgement ? (
                        <ConsentRow
                          label="I have read this"
                          selected={draft.acknowledgedFlagIds.includes(flag.id)}
                          onPress={() =>
                            handleDraft({
                              acknowledgedFlagIds: draft.acknowledgedFlagIds.includes(flag.id)
                                ? draft.acknowledgedFlagIds.filter((id) => id !== flag.id)
                                : [...draft.acknowledgedFlagIds, flag.id]
                            })
                          }
                        />
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            )}
            <FieldError message={fieldErrors?.safetyAcknowledgement} />
          </View>

          {quote ? (
            <View style={builderStyles.section}>
              <StepHeader step="7" title="Quote" support="An estimate, not a bill." state={stepStates[6]} />
              <View style={builderStyles.quoteTable}>
                <View style={builderStyles.quoteRow}>
                  <Text style={builderStyles.quoteRowLabel}>Menu subtotal</Text>
                  <Text style={builderStyles.quoteRowValue}>
                    {formatInrFromPaise(quote.menuSubtotalPaise)}
                  </Text>
                </View>
                <View style={builderStyles.quoteRow}>
                  <Text style={builderStyles.quoteRowLabel}>Pickup and logistics</Text>
                  <Text style={builderStyles.quoteRowValue}>
                    {formatInrFromPaise(quote.logisticsPaise)}
                  </Text>
                </View>
                <View style={builderStyles.quoteRow}>
                  <Text style={builderStyles.quoteRowLabel}>Serving team</Text>
                  <Text style={builderStyles.quoteRowValue}>
                    {formatInrFromPaise(quote.servingTeamPaise)}
                  </Text>
                </View>
                <View style={builderStyles.quoteRow}>
                  <Text style={builderStyles.quoteRowLabel}>Plates and chafing equipment</Text>
                  <Text style={builderStyles.quoteRowValue}>
                    {formatInrFromPaise(quote.equipmentPaise)}
                  </Text>
                </View>
                <View style={builderStyles.quoteRow}>
                  <Text style={builderStyles.quoteRowLabel}>Configurable tax estimate</Text>
                  <Text style={builderStyles.quoteRowValue}>
                    {formatInrFromPaise(quote.taxPaise)}
                  </Text>
                </View>
              </View>
              <View style={builderStyles.quoteTotalRow}>
                <Text style={builderStyles.quoteTotalLabel}>Total estimate</Text>
                <Text style={builderStyles.quoteTotal}>
                  {formatInrFromPaise(quote.clientTotalPaise)}
                </Text>
              </View>
              <Text style={builderStyles.body}>{quote.isConfiguredRateNotice}</Text>
            </View>
          ) : null}

          <View ref={setSectionRef('terms')} style={builderStyles.section}>
            <StepHeader step="8" title="Pilot terms" state={stepStates[7]} />
            <Text style={builderStyles.termsText}>{BOOKING_TERMS_TEXT}</Text>
            <ConsentRow
              label="I accept the pilot booking terms"
              hint="Required before the request can be sent"
              selected={draft.acceptedTerms}
              onPress={() => handleDraft({ acceptedTerms: !draft.acceptedTerms })}
            />
            <FieldError message={fieldErrors?.acceptedTermsVersion} />
          </View>

          {/* Visible error summary (V1 findings round 2): a failed send reveals EVERY problem
              in one announced block above the button — no silently disabled send, ever. */}
          {errorSummary.length > 0 ? (
            <View
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              accessibilityLabel={`Fix ${errorSummary.length} before sending`}
              style={builderStyles.errorSummary}
            >
              <Text style={builderStyles.errorSummaryTitle}>
                Fix {errorSummary.length} {errorSummary.length === 1 ? 'item' : 'items'} before
                sending:
              </Text>
              {errorSummary.map((entry) => (
                <Text key={entry.key} style={builderStyles.fieldError}>
                  {entry.section}: {entry.message}
                </Text>
              ))}
            </View>
          ) : null}

          {/* Enabled at all times except while a send is actually in progress: pressing it with
              an incomplete plan RUNS the real validation and reveals the errors above. */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send the booking request to the caterer (simulated)"
            accessibilityHint={
              errorSummary.length > 0
                ? 'Reviews your entries and shows what still needs fixing'
                : 'Creates the request on this device only; the caterer still has to accept'
            }
            disabled={submitting}
            onPress={onSubmit}
            style={({ pressed }) => [
              builderStyles.submitButton,
              submitting && builderStyles.submitButtonDisabled,
              pressed && !submitting && builderStyles.chipPressed
            ]}
          >
            <Text
              style={[
                builderStyles.submitButtonText,
                submitting && builderStyles.submitButtonTextDisabled
              ]}
            >
              {submitting ? 'Sending…' : 'Send request to caterer'}
            </Text>
          </Pressable>
          {error ? <Text style={builderStyles.fieldError}>{error}</Text> : null}
          <Text style={builderStyles.body}>
            Sending does not contact anyone: the request is stored on this device and marked
            REQUESTED until the caterer responds in this preview.
          </Text>
        </>
      ) : (
        <Text style={builderStyles.body}>Pick a caterer above to start choosing dishes.</Text>
      )}
    </View>
  );
}

/** The simulated request timeline shown on a host's booking card. */
export function EventTimeline({ status }: { status: string }): React.JSX.Element | null {
  const stages = eventTimelineModel(status as Parameters<typeof eventTimelineModel>[0]);
  if (stages.length === 0) return null;
  return (
    <View
      style={builderStyles.timeline}
      accessibilityLabel={`Request timeline: ${stages
        .map((s) => `${s.label} (${s.state})`)
        .join(', ')}`}
    >
      {stages.map((stage, index) => (
        <View key={stage.status} style={builderStyles.timelineRow}>
          <View style={builderStyles.timelineRail}>
          <View
            style={builderStyles.timelineDot}
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            <StageMark
              state={
                stage.state === 'done'
                  ? 'done'
                  : stage.state === 'current'
                    ? 'current'
                    : 'upcoming'
              }
              size={9}
            />
          </View>
          {index < stages.length - 1 ? (
            <View
              style={[
                builderStyles.timelineConnector,
                stage.state === 'done' && builderStyles.timelineConnectorDone
              ]}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          ) : null}
          </View>
          <View style={builderStyles.timelineText}>
            <Text
              style={[
                builderStyles.timelineLabel,
                stage.state === 'current' && builderStyles.timelineLabelCurrent,
                stage.state === 'pending' && builderStyles.timelineLabelPending
              ]}
            >
              {stage.label}
            </Text>
            <StateWord
              state={
                stage.state === 'done' ? 'done' : stage.state === 'current' ? 'current' : 'upcoming'
              }
            />
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * Real step header: the number is part of the sequence (this planner is a linear 8-step job), the
 * title names the step, and the support line says what the step is for. No uppercase eyebrow.
 */
/**
 * A step's state is carried three ways at once — the marker's fill, the glyph inside it, and the
 * words beside the title — so progress never depends on colour alone:
 *   done      brand-subtle marker, tick glyph
 *   current   solid brand marker, the number, and the words "You are here"
 *   upcoming  hairline marker, the number, no word
 */
function StepHeader({
  step,
  title,
  support,
  state
}: {
  step: string;
  title: string;
  support?: string;
  state?: PlanStepState | undefined;
}): React.JSX.Element {
  /* A step header is a heading, not a badge: "Step 1" is sequence text, the state is a word
     (Now / Done / nothing), and the title leads. No disc, no stripe, no tick. */
  return (
    <View
      style={stepStyles.header}
      accessibilityLabel={`Step ${step}, ${title}${
        state === 'done' ? ', done' : state === 'current' ? ', you are here' : ''
      }`}
    >
      <View style={stepStyles.seqRow}>
        <Text style={[stepStyles.seq, state === 'current' && stepStyles.seqNow]}>Step {step}</Text>
        {state === 'current' ? (
          <Text style={stepStyles.nowTag}>You are here</Text>
        ) : state === 'done' ? (
          <Text style={stepStyles.doneTag}>Done</Text>
        ) : null}
      </View>
      <Text style={builderStyles.sectionTitle}>{title}</Text>
      {support ? <Text style={builderStyles.body}>{support}</Text> : null}
    </View>
  );
}

/** One of the planner's three acts: a named span of steps and how much of it is done. */
function ActHeader({
  act,
  states
}: {
  act: (typeof PLAN_ACTS)[number];
  states: readonly PlanStepState[];
}): React.JSX.Element {
  const span = states.slice(act.from - 1, act.to);
  const done = span.filter((state) => state === 'done').length;
  const live = span.some((state) => state === 'current');
  const range = act.from === act.to ? `Step ${act.from}` : `Steps ${act.from}–${act.to}`;
  const ordinal = PLAN_ACTS.findIndex((entry) => entry.from === act.from) + 1;
  return (
    /* A quiet act heading: no tinted band, no leading stripe, no numbered disc. The active act is
       marked by one brand rule across its top edge and the words "You are here". */
    <View style={[actStyles.block, live && actStyles.blockLive]}>
      <View style={actStyles.metaRow}>
        <Text style={[actStyles.actLabel, live && actStyles.actLabelLive]}>Act {ordinal}</Text>
        <Text style={[actStyles.count, live && actStyles.countLive]}>
          {done} of {span.length} done
        </Text>
      </View>
      <Text style={actStyles.title}>{act.title}</Text>
      <Text style={actStyles.support}>
        {range}. {act.support}
      </Text>
      {live ? <Text style={actStyles.live}>You are here</Text> : null}
    </View>
  );
}

const stepStyles = StyleSheet.create({
  header: {
    gap: 2
  },
  seqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  seq: {
    ...tokens.type.labelSmall,
    color: tokens.colors.textSecondary
  },
  seqNow: {
    color: tokens.colors.brand
  },
  nowTag: {
    ...tokens.type.labelSmall,
    color: tokens.colors.brand
  },
  doneTag: {
    ...tokens.type.labelSmall,
    color: tokens.colors.textSecondary
  },
  textCol: {
    flexShrink: 1,
    gap: 2
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8
  }
});

const consentStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    minHeight: tokens.touchTargetMin,
    paddingVertical: tokens.spacing.sm + 2,
    paddingHorizontal: tokens.spacing.sm + 2,
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radius.md
  },
  rowSelected: {
    backgroundColor: tokens.colors.brandSubtle,
    borderColor: tokens.colors.brand
  },
  box: {
    width: 22,
    height: 22,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: tokens.colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1
  },
  boxSelected: {
    backgroundColor: tokens.colors.brand,
    borderColor: tokens.colors.brand
  },
  textCol: {
    flex: 1,
    gap: 1
  },
  state: {
    ...tokens.type.labelSmall,
    color: tokens.colors.textSecondary
  },
  stateOn: {
    color: tokens.colors.brand
  }
});

const actStyles = StyleSheet.create({
  block: {
    marginTop: tokens.spacing.lg,
    paddingTop: tokens.spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.border,
    gap: 2
  },
  blockLive: {
    // The one active cue: a 2 dp brand rule across the top edge of the act that holds "now".
    borderTopWidth: 2,
    borderTopColor: tokens.colors.brand
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10
  },
  actLabel: {
    ...tokens.type.labelSmall,
    color: tokens.colors.textSecondary
  },
  actLabelLive: {
    color: tokens.colors.brand
  },
  title: {
    ...tokens.type.title,
    fontSize: 21,
    lineHeight: 27,
    color: tokens.colors.textPrimary
  },
  count: {
    ...tokens.type.labelSmall,
    color: tokens.colors.textSecondary
  },
  countLive: {
    color: tokens.colors.brand
  },
  support: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  },
  live: {
    ...tokens.type.labelSmall,
    color: tokens.colors.brand,
    marginTop: 2
  }
});

const builderStyles = StyleSheet.create({
  card: {
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    gap: tokens.spacing.sm,
    padding: tokens.spacing.md
  },
  title: {
    ...tokens.type.title,
    flexShrink: 1,
    color: tokens.colors.textPrimary
  },
  titleRow: {
    // Title + Close planner on one line: the close affordance is visible from step 1.
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    justifyContent: 'space-between'
  },
  body: {
    ...tokens.type.body,
    color: tokens.colors.textSecondary
  },
  valueLine: {
    ...tokens.type.numeric,
    color: tokens.colors.textPrimary
  },
  section: {
    borderTopColor: tokens.colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: tokens.spacing.sm + 2,
    marginTop: tokens.spacing.md,
    paddingTop: tokens.spacing.md + 4
  },
  sectionTitle: {
    // Section role: Newsreader — hospitality voice on structure; data stays Plex.
    ...tokens.type.section,
    color: tokens.colors.textPrimary
  },
  syntheticNote: {
    ...tokens.type.labelSmall,
    color: tokens.colors.textSecondary
  },
  progressBlock: {
    gap: 8,
    paddingTop: tokens.spacing.sm
  },
  progressHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10
  },
  progressCount: {
    ...tokens.type.bodyStrong,
    color: tokens.colors.textPrimary
  },
  progressNow: {
    ...tokens.type.labelSmall,
    color: tokens.colors.brandBrightInk,
    flexShrink: 1,
    textAlign: 'right'
  },
  progressRail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2
  },
  progressLink: {
    flex: 1,
    height: 1.5,
    backgroundColor: tokens.colors.border
  },
  progressLinkDone: {
    backgroundColor: tokens.colors.brand
  },
  progressLinkActGap: {
    marginLeft: 6
  },
  vendorRow: {
    alignItems: 'flex-start',
    backgroundColor: tokens.colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.md,
    flexDirection: 'row',
    gap: 12,
    minHeight: tokens.touchTargetMin + 12,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  vendorRowSelected: {
    backgroundColor: tokens.colors.brandSubtle,
    borderColor: tokens.colors.brand,
    borderWidth: 1
  },
  selectedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0
  },
  selectedTagText: {
    ...tokens.type.label,
    fontSize: 12,
    color: tokens.colors.brand
  },
  vendorText: {
    flex: 1,
    gap: 2
  },
  vendorNameRow: {
    // Name and Selected tag share a line until the name needs the width; then the tag wraps under
    // it rather than being clipped at 320 dp.
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  vendorName: {
    ...tokens.type.bodyStrong,
    flex: 1,
    color: tokens.colors.textPrimary
  },
  vendorNameSelected: {
    color: tokens.colors.brand
  },
  vendorEmblem: {
    width: 48,
    height: 48,
    borderRadius: tokens.radius.sm
  },
  dishCard: {
    // Each dish is one selectable card. Unselected cards are quiet (no outline), so the list
    // never becomes a wall of identical boxes; the chosen dish flips to the ink field with a
    // filled brand check and the word "Selected" — weight, word and colour, not colour alone.
    borderRadius: tokens.radius.lg,
    marginBottom: 2
  },
  dishCardSelected: {
    backgroundColor: tokens.colors.ink,
    marginBottom: tokens.spacing.xs,
    paddingBottom: tokens.spacing.sm,
    paddingHorizontal: tokens.spacing.sm + 2,
    paddingTop: tokens.spacing.sm
  },
  dishRow: {
    alignItems: 'center',
    borderBottomColor: tokens.colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    minHeight: 72,
    paddingVertical: tokens.spacing.sm
  },
  dishRowLast: {
    borderBottomWidth: 0
  },
  dishRing: {
    alignItems: 'center',
    borderColor: tokens.colors.borderStrong,
    borderRadius: 13,
    borderWidth: 1.5,
    height: 26,
    justifyContent: 'center',
    marginLeft: 'auto',
    width: 26
  },
  dishRingSelected: {
    backgroundColor: tokens.colors.brandBright,
    borderColor: tokens.colors.brandBright
  },
  dishThumb: {
    // Illustrative only — the step says so in words. See docs/UX_FINISHING_PASS_S44_PLAN.md.
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    height: 56,
    width: 56
  },
  dishNameRow: {
    alignItems: 'baseline',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8
  },
  dishSelectedWord: {
    ...tokens.type.caption,
    color: tokens.colors.brandBright,
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase'
  },
  dishText: {
    flex: 1,
    gap: 2
  },
  dishMeta: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  },
  dishName: {
    ...tokens.type.bodyStrong,
    flexShrink: 1,
    color: tokens.colors.textPrimary
  },
  dishNameSelected: {
    color: tokens.colors.inkText
  },
  dishMetaSelected: {
    color: tokens.colors.inkMuted
  },

  stepperRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm
  },
  stepperButton: {
    alignItems: 'center',
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    flex: 1,
    justifyContent: 'center',
    minHeight: tokens.touchTargetMin,
    paddingHorizontal: tokens.spacing.sm
  },
  stepperButtonText: {
    color: tokens.colors.textPrimary,
    fontSize: 13,
    fontWeight: '600'
  },
  stepperValue: {
    color: tokens.colors.textPrimary,
    flex: 1.4,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center'
  },
  input: {
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    color: tokens.colors.textPrimary,
    ...tokens.type.body,
    minHeight: tokens.touchTargetMin + 4,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: tokens.spacing.xs
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: tokens.touchTargetMin,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: 4
  },
  chipSelected: {
    /* Selected = tint + stronger border + a leading check glyph in the label. Never colour alone. */
    backgroundColor: tokens.colors.brandSubtle,
    borderColor: tokens.colors.brand,
    borderWidth: 2
  },
  chipPressed: {
    backgroundColor: tokens.colors.subtle,
    transform: [{ scale: 0.98 }]
  },
  chipText: {
    ...tokens.type.label,
    fontSize: 13,
    color: tokens.colors.textPrimary
  },
  chipTextSelected: {
    color: tokens.colors.textPrimary
  },
  flagRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: tokens.spacing.sm
  },
  flagIcon: {
    marginTop: 2
  },
  flagCol: {
    flex: 1,
    gap: tokens.spacing.xs
  },
  safetyFrame: {
    // Careful, not alarming: a bordered review block on the canvas tint.
    backgroundColor: tokens.colors.canvas,
    borderColor: tokens.colors.borderStrong,
    borderWidth: 1,
    borderRadius: tokens.radius.md,
    gap: 12,
    padding: 14
  },
  flagText: {
    ...tokens.type.body,
    color: tokens.colors.textPrimary
  },
  quoteTable: {
    gap: 8,
    marginTop: 2
  },
  quoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12
  },
  // The label owns the leftover width so a long one wraps beside the figure instead of pushing the
  // figure past the card edge; the figure itself never shrinks or truncates a money value.
  quoteRowLabel: {
    ...tokens.type.body,
    color: tokens.colors.textSecondary,
    flex: 1
  },
  quoteRowValue: {
    ...tokens.type.numeric,
    flexShrink: 0,
    color: tokens.colors.textPrimary
  },
  quoteTotalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.borderStrong
  },
  quoteTotalLabel: {
    ...tokens.type.bodyStrong,
    color: tokens.colors.textPrimary
  },
  quoteTotal: {
    ...tokens.type.numericLarge,
    color: tokens.colors.textPrimary
  },
  termsText: {
    ...tokens.type.caption,
    fontSize: 13,
    lineHeight: 19,
    color: tokens.colors.textSecondary
  },
  fieldError: {
    ...tokens.type.caption,
    fontSize: 13,
    lineHeight: 19,
    color: tokens.colors.danger
  },
  submitButton: {
    alignItems: 'center',
    backgroundColor: tokens.colors.brand,
    borderRadius: tokens.radius.md,
    justifyContent: 'center',
    minHeight: tokens.primaryControlHeight,
    paddingHorizontal: tokens.spacing.lg,
    marginTop: tokens.spacing.sm
  },
  submitButtonDisabled: {
    backgroundColor: tokens.colors.border
  },
  submitButtonText: {
    color: tokens.colors.textOnBrand,
    fontSize: 15,
    fontWeight: '700'
  },
  submitButtonTextDisabled: {
    color: tokens.colors.textSecondary
  },
  nestedCard: {
    backgroundColor: tokens.colors.subtle,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    gap: tokens.spacing.xs,
    padding: tokens.spacing.sm
  },
  surfaceGroup: {
    backgroundColor: tokens.colors.canvas,
    borderRadius: tokens.radius.md,
    padding: 16,
    gap: 10,
    marginTop: tokens.spacing.sm
  },
  reviewBlock: {
    backgroundColor: tokens.colors.canvas,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong,
    padding: 16,
    gap: 10,
    marginTop: tokens.spacing.sm
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10
  },
  priceRowLabel: {
    ...tokens.type.bodyStrong,
    flex: 1,
    color: tokens.colors.textPrimary
  },
  priceRowValue: {
    ...tokens.type.numeric,
    flexShrink: 0,
    color: tokens.colors.textPrimary
  },
  priceRowUnit: {
    ...tokens.type.caption,
    fontSize: 12,
    color: tokens.colors.textSecondary
  },
  planLine: {
    ...tokens.type.bodyStrong,
    flexShrink: 1,
    color: tokens.colors.textPrimary
  },
  secondaryButton: {
    alignItems: 'center',
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    justifyContent: 'center',
    marginTop: 4,
    minHeight: tokens.touchTargetMin,
    paddingHorizontal: tokens.spacing.md
  },
  secondaryButtonText: {
    color: tokens.colors.textPrimary,
    fontSize: 13,
    fontWeight: '700'
  },
  customizationBlock: {
    backgroundColor: tokens.colors.paper,
    borderRadius: tokens.radius.md,
    gap: 6,
    marginTop: tokens.spacing.xs,
    padding: tokens.spacing.sm
  },
  returnRow: {
    gap: 4
  },
  /* ---- Equipment return: grouped, non-splitting count controls (V1 remediation) ---- */
  itemGroup: {
    gap: 6,
    marginTop: tokens.spacing.xs,
    paddingTop: tokens.spacing.xs,
    borderTopWidth: 1,
    borderTopColor: tokens.colors.border
  },
  itemHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    justifyContent: 'space-between'
  },
  /* Row of count GROUPS: wraps between groups only — a group is one flex child. */
  countWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.spacing.sm
  },
  /* Label directly above its own control cluster; grows/stacks as a single unit. */
  countGroup: {
    gap: 4,
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 148
  },
  countGroupLabel: {
    color: tokens.colors.textPrimary,
    fontSize: 13,
    fontWeight: '600'
  },
  /* The − value + cluster. Deliberately NO flexWrap: controls never split from each other. */
  countControls: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 6
  },
  notice: {
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    padding: tokens.spacing.sm
  },
  noticeWarn: {
    backgroundColor: tokens.colors.warnBg,
    borderColor: tokens.colors.warn
  },
  noticeSafe: {
    backgroundColor: tokens.colors.safeBg,
    borderColor: tokens.colors.safe
  },
  noticeText: {
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18
  },
  noticeTextWarn: {
    color: tokens.colors.warn
  },
  noticeTextSafe: {
    color: tokens.colors.safe
  },
  requiredNote: {
    color: tokens.colors.warn,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17
  },
  stepButton: {
    alignItems: 'center',
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: tokens.touchTargetMin,
    minWidth: tokens.touchTargetMin,
    paddingHorizontal: 10
  },
  stepButtonDisabled: {
    backgroundColor: tokens.colors.subtle,
    borderColor: tokens.colors.border
  },
  stepButtonText: {
    color: tokens.colors.textPrimary,
    fontSize: 15,
    fontWeight: '700'
  },
  stepValue: {
    ...tokens.type.numeric,
    color: tokens.colors.textPrimary,
    minWidth: 40,
    textAlign: 'center'
  },
  /* ---- User-reported entries + validation summary (V1 findings round 2) ---- */
  entryLabel: {
    color: tokens.colors.textPrimary,
    fontSize: 13,
    fontWeight: '700'
  },
  entryAddRow: {
    flexDirection: 'row',
    gap: tokens.spacing.xs
  },
  entryInput: {
    flex: 1,
    minHeight: tokens.touchTargetMin
  },
  entryAddButton: {
    alignItems: 'center',
    borderColor: tokens.colors.borderStrong,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: tokens.touchTargetMin,
    paddingHorizontal: tokens.spacing.sm
  },
  entryAddButtonText: {
    color: tokens.colors.textPrimary,
    fontSize: 13,
    fontWeight: '700'
  },
  /* Dashed border + "· your entry" suffix mark these as host text, visually and textually
     distinct from the caterer's recognized chips. */
  customEntryChip: {
    alignItems: 'center',
    backgroundColor: tokens.colors.subtle,
    borderColor: tokens.colors.borderStrong,
    borderStyle: 'dashed',
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: tokens.touchTargetMin,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: 4
  },
  customEntryText: {
    color: tokens.colors.textPrimary,
    fontSize: 12,
    fontWeight: '600'
  },
  errorSummary: {
    backgroundColor: tokens.colors.dangerBg,
    borderColor: tokens.colors.danger,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    gap: 6,
    padding: 14
  },
  errorSummaryTitle: {
    color: tokens.colors.danger,
    fontSize: 13,
    fontWeight: '700'
  },
  timeline: {
    marginTop: tokens.spacing.sm
  },
  timelineRow: {
    alignItems: 'stretch',
    flexDirection: 'row',
    gap: 10
  },
  timelineRail: {
    alignItems: 'center',
    width: 18
  },
  timelineDot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: 18,
    minHeight: 18
  },
  timelineLabel: {
    color: tokens.colors.textPrimary,
    flex: 1,
    fontSize: 13,
    lineHeight: 20
  },
  timelineText: {
    flex: 1,
    gap: 2
  },
  timelineLabelCurrent: {
    fontWeight: '700'
  },
  timelineLabelPending: {
    color: tokens.colors.textSecondary
  },
  timelineConnector: {
    // The rail between stages: hairline neutral, brand only where the stage is complete.
    width: 2,
    flex: 1,
    minHeight: 10,
    marginVertical: 2,
    backgroundColor: tokens.colors.border
  },
  timelineConnectorDone: {
    backgroundColor: tokens.colors.brand
  }
});

/**
 * The host's simulated operations-dispatch card (S30 journey completion).
 *
 * Core authz keeps field-team assignment ops-only, and the demo persona switcher deliberately
 * never offers internal-ops identities — so after the caterer accepts, the host (the demo
 * narrator) sees exactly what the simulated dispatch will assign BEFORE tapping, and the tap runs
 * the real core transition via `onDispatch`. The copy states the simulation plainly.
 */
export function OpsDispatchCard({
  booking,
  principals,
  onDispatch
}: {
  booking: BookingRecord;
  principals: readonly Principal[];
  onDispatch: () => void;
}): React.JSX.Element | null {
  const plan = demoDispatchPlan(booking, principals);
  if (!plan) return null;
  return (
    <View style={builderStyles.surfaceGroup}>
      <Text style={builderStyles.sectionTitle}>Field team dispatch</Text>
      <Text style={builderStyles.body}>
        In the real product, CaterCube operations assigns the crew from the Ops Web Console. This
        preview runs on your device only — the simulated dispatch below uses the demo crew so the
        event can continue through supervisor and field-team steps.
      </Text>
      <Text style={builderStyles.planLine}>
        Field supervisor: {shortPrincipalName(plan.supervisorName)}
      </Text>
      <Text style={builderStyles.planLine}>
        Field crew: {plan.fieldWorkerNames.map((n) => shortPrincipalName(n)).join(', ')}
      </Text>
      <Text style={builderStyles.planLine}>Vehicle: {plan.vehicleLabel}</Text>
      <Text style={builderStyles.body}>
        Equipment for {booking.guestCount} guests: {plan.equipment.chafingDishesSent} chafing
        dishes, {plan.equipment.platesSent} plates and {plan.equipment.servingUtensilsSent} serving
        utensil sets.
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Simulate CaterCube operations dispatch (demo)"
        accessibilityHint="Assigns the demo field team so supervisor and crew steps can continue; nothing is sent anywhere"
        onPress={onDispatch}
        style={({ pressed }) => [
          builderStyles.secondaryButton,
          pressed && builderStyles.chipPressed
        ]}
      >
        <Text style={builderStyles.secondaryButtonText}>Simulate ops dispatch (demo)</Text>
      </Pressable>
    </View>
  );
}

/** Shared helper: the fixture names are "Full Name (Descriptor)" — show the person, not the tag. */
function shortPrincipalName(name: string): string {
  const match = /^(.*?)\s*\(/.exec(name);
  const base = (match?.[1] ?? '').trim();
  return base.length > 0 ? base : name;
}

/**
 * The crew's equipment return form (S30 round 8, redesigned in the V1 usability remediation):
 * what came back, what is damaged, what went missing. Starts from "everything came back"; the
 * crew edits only what differs.
 *
 * Layout contract (the owner's device report: a damaged-count cluster wrapped away from its
 * label at narrow width): each item is one block — a header (name + sent count), then the
 * Returned and Damaged COUNT GROUPS. Each group is a single flex child (label directly above its
 * own − value + cluster); the cluster row itself never wraps, so controls can only move as a
 * whole unit with their label, never apart from it. Groups wrap BETWEEN each other, not within.
 * Every control carries an accessible name, the count is announced against its bound, and every
 * disabled control explains WHY it cannot move.
 *
 * A discrepancy demands a note before the record action unlocks, and both the requirement and
 * the "Record equipment return" action are stated in visible, warn-styled copy — not implied.
 * Demo-only: counts are stored with the local record, never as stock levels.
 */
export function EquipmentReturnCard({
  booking,
  onLog
}: {
  booking: BookingRecord;
  /** Receives the form input; the caller applies it as the signed-in principal (never a synthetic actor). */
  onLog: (input: DemoEquipmentReturnInput) => void;
}): React.JSX.Element | null {
  const [returned, setReturned] = useState<Record<EquipmentItemKey, number>>(() =>
    demoReturnDefaults(booking)
  );
  const [damaged, setDamaged] = useState<Record<EquipmentItemKey, number>>(() => ({
    chafingDishes: 0,
    plates: 0,
    servingUtensils: 0
  }));
  const [note, setNote] = useState<string>('');

  const sent: Record<EquipmentItemKey, number> = {
    chafingDishes: booking.equipment.chafingDishesSent,
    plates: booking.equipment.platesSent,
    servingUtensils: booking.equipment.servingUtensilsSent
  };
  const itemDefs: ReadonlyArray<{ key: EquipmentItemKey; label: string }> = [
    { key: 'chafingDishes', label: 'Chafing dishes' },
    { key: 'plates', label: 'Plates' },
    { key: 'servingUtensils', label: 'Serving utensil sets' }
  ];
  const items: EquipmentItemCounts[] = itemDefs.map(({ key, label }) => ({
    key,
    label,
    sent: sent[key],
    returned: returned[key],
    damaged: damaged[key]
  }));
  const form = equipmentReturnFormState(items, note);

  const stepReturned = (key: EquipmentItemKey, delta: number) => {
    const next = stepEquipmentCount(returned[key], delta, 0, sent[key]);
    setReturned((prev) => ({
      ...prev,
      [key]: stepEquipmentCount(prev[key], delta, 0, sent[key])
    }));
    // Damaged items are a subset of returned: keep the damaged count legal when returns shrink.
    setDamaged((prev) => ({ ...prev, [key]: Math.min(prev[key], next) }));
  };

  const stepDamaged = (key: EquipmentItemKey, delta: number) => {
    setDamaged((prev) => ({
      ...prev,
      [key]: stepEquipmentCount(prev[key], delta, 0, returned[key])
    }));
  };

  const log = () => {
    onLog({ returned, damaged, note });
  };

  return (
    <View style={builderStyles.surfaceGroup}>
      <Text style={builderStyles.sectionTitle}>Record equipment return</Text>
      <Text style={builderStyles.body}>
        Counts are recorded with this event on your device only (demo) — CaterCube operations
        reconciles real stock elsewhere. CaterCube plates &amp; chafing dishes, per the pickup
        checklist.
      </Text>
      {items.map((item) => {
        const groups = equipmentCountGroups(item);
        return (
          <View key={item.key} style={builderStyles.itemGroup}>
            <View style={builderStyles.itemHeader}>
              <Text style={builderStyles.planLine}>{item.label}</Text>
              <Text style={builderStyles.body}>Sent {item.sent}</Text>
            </View>
            {/* Wraps BETWEEN groups only: a count group moves as one unit, never splits. */}
            <View style={builderStyles.countWrap}>
              {[groups.returned, groups.damaged].map((group) => {
                const isReturned = group.label === 'Returned';
                const step = isReturned ? stepReturned : stepDamaged;
                return (
                  <View key={group.label} style={builderStyles.countGroup}>
                    <Text style={builderStyles.countGroupLabel}>{group.label}</Text>
                    {/* No flexWrap here: label + cluster stay together at any width or text size. */}
                    <View style={builderStyles.countControls}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`One fewer ${item.label.toLowerCase()} ${group.label.toLowerCase()}`}
                        {...(group.decrementDisabledReason
                          ? { accessibilityHint: group.decrementDisabledReason }
                          : {})}
                        disabled={group.decrementDisabled}
                        onPress={() => step(item.key, -1)}
                        style={[
                          builderStyles.stepButton,
                          group.decrementDisabled && builderStyles.stepButtonDisabled
                        ]}
                      >
                        <Icon name="minus" size={16} color={tokens.colors.textPrimary} />
                      </Pressable>
                      <Text
                        style={builderStyles.stepValue}
                        accessibilityLabel={`${item.label} ${group.label.toLowerCase()} count`}
                        accessibilityValue={{ text: group.valueAccessibilityText }}
                      >
                        {group.value}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`One more ${item.label.toLowerCase()} ${group.label.toLowerCase()}`}
                        {...(group.incrementDisabledReason
                          ? { accessibilityHint: group.incrementDisabledReason }
                          : {})}
                        disabled={group.incrementDisabled}
                        onPress={() => step(item.key, 1)}
                        style={[
                          builderStyles.stepButton,
                          group.incrementDisabled && builderStyles.stepButtonDisabled
                        ]}
                      >
                        <Icon name="plus" size={16} color={tokens.colors.textPrimary} />
                      </Pressable>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        );
      })}
      <Text style={builderStyles.body}>
        Damaged is counted out of the returned total. Anything missing or damaged needs a note
        before the return can be recorded.
      </Text>
      <View
        style={[
          builderStyles.notice,
          form.hasDiscrepancy ? builderStyles.noticeWarn : builderStyles.noticeSafe
        ]}
      >
        <Text
          style={[
            builderStyles.noticeText,
            form.hasDiscrepancy ? builderStyles.noticeTextWarn : builderStyles.noticeTextSafe
          ]}
        >
          {form.hasDiscrepancy
            ? `${form.missingTotal} missing and ${form.damagedTotal} damaged. Describe what happened below before recording — the supervisor reviews it before closeout.`
            : 'All items accounted for so far.'}
        </Text>
      </View>
      <Text style={builderStyles.countGroupLabel}>
        {form.hasDiscrepancy ? 'What happened? (required)' : 'What happened? (optional)'}
      </Text>
      <TextInput
        accessibilityLabel="What happened to the missing or damaged items"
        accessibilityHint={
          form.hasDiscrepancy
            ? 'Required before the return can be recorded'
            : 'Optional unless items are missing or damaged'
        }
        value={note}
        onChangeText={setNote}
        placeholder={
          form.hasDiscrepancy ? 'e.g. two plates left at the venue; one lid cracked' : 'Optional note'
        }
        placeholderTextColor={tokens.colors.textSecondary}
        multiline
        style={builderStyles.input}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          form.submitDisabled
            ? 'Describe the missing or damaged items to enable recording the return'
            : 'Record the equipment return (demo)'
        }
        accessibilityHint={
          form.submitDisabled
            ? 'A discrepancy note is required before the return can be recorded'
            : 'Saves these counts with this event on this device only'
        }
        disabled={form.submitDisabled}
        onPress={log}
        style={({ pressed }) => [
          builderStyles.submitButton,
          form.submitDisabled && builderStyles.submitButtonDisabled,
          pressed && !form.submitDisabled && builderStyles.chipPressed
        ]}
      >
        <Text
          style={[
            builderStyles.submitButtonText,
            form.submitDisabled && builderStyles.submitButtonTextDisabled
          ]}
        >
          Record equipment return (demo)
        </Text>
      </Pressable>
      {form.submitDisabled ? (
        <Text style={builderStyles.requiredNote}>
          Add the note above to record the return — the supervisor reads it before signing off the
          closeout.
        </Text>
      ) : null}
    </View>
  );
}

/**
 * The supervisor's discrepancy review, shown on an EQUIPMENT_RETURNED card when counts do not
 * balance. The sign-off itself follows the existing supervisor rule; the review note rides the
 * existing SUPERVISOR_SIGNOFF checkpoint. Demo-only: no stock update, no charge, no claim.
 */
export function EquipmentDiscrepancyReviewCard({
  booking,
  onSignOff
}: {
  booking: BookingRecord;
  onSignOff: () => void;
}): React.JSX.Element | null {
  const reconciliation = equipmentReconciliationModel(booking);
  if (!reconciliation.hasDiscrepancy) return null;
  return (
    <View style={builderStyles.reviewBlock}>
      <Text style={builderStyles.sectionTitle}>Equipment discrepancy review</Text>
      {equipmentReconciliationLines(reconciliation).map((line) => (
        <Text key={line} style={builderStyles.planLine}>
          {line}
        </Text>
      ))}
      <Text style={builderStyles.body}>
        Crew note: {booking.equipment.discrepancyNote || 'not provided'}
      </Text>
      <Text style={builderStyles.body}>
        Recorded on this device for the demo — no stock update, charge, or replacement is implied.
        Your sign-off records this review in the event's audit trail.
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Acknowledge the equipment discrepancy and sign off the closeout (demo)"
        accessibilityHint="Closes the event using the supervisor sign-off rule; the review is recorded in the audit trail"
        onPress={onSignOff}
        style={({ pressed }) => [
          builderStyles.submitButton,
          pressed && builderStyles.chipPressed
        ]}
      >
        <Text style={builderStyles.submitButtonText}>
          Sign off the closeout (demo)
        </Text>
      </Pressable>
    </View>
  );
}

/**
 * The caterer's (or host's) ordered-menu card (V2-A): every ordered dish with its chosen
 * customization options, resolved from the booking's least-privilege projection
 * (`selectedMenuItemIds` + `selectedCustomizations`) against the declared vendor catalog — no
 * invented dishes. Rendered on the vendor order card so the caterer can actually cook what the
 * host chose.
 */
export function OrderedMenuCard({
  orderedItemIds,
  selectedCustomizations,
  vendor
}: {
  orderedItemIds: readonly string[];
  selectedCustomizations?: Readonly<Record<string, readonly string[]>>;
  vendor: VendorCatalogRecord;
}): React.JSX.Element | null {
  const items: VendorMenuItem[] = [];
  for (const id of orderedItemIds) {
    const item = vendor.menuItems.find((m) => m.id === id);
    if (item) items.push(item);
  }
  if (items.length === 0) return null;
  return (
    <View style={builderStyles.nestedCard}>
      <Text style={builderStyles.sectionTitle}>Ordered dishes</Text>
      {items.map((item) => {
        const options = selectedCustomizations?.[item.id] ?? [];
        return (
          <View key={item.id} style={builderStyles.returnRow}>
            <View style={builderStyles.priceRow}>
              <Text style={builderStyles.priceRowLabel}>{item.name}</Text>
              <Text style={builderStyles.priceRowValue}>
                {formatInrFromPaise(item.perGuestPaise)}
                <Text style={builderStyles.priceRowUnit}>/plate</Text>
              </Text>
            </View>
            {options.length > 0 ? (
              <Text style={builderStyles.body}>
                Host choices: {options.join('; ')}
              </Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/**
 * The caterer's and host's per-dish SPECIAL REQUESTS card (V1 findings round 2).
 *
 * Requests the host typed for specific dishes ("no garnish") — shown with wording that makes
 * the status unmistakable: a REQUEST awaiting the caterer's confirmation, never an agreed or
 * guaranteed modification. Least privilege by task need: rendered for the client (who sent
 * them) and the vendor (who must confirm them); field roles read the safety brief, not the
 * menu-request channel.
 */
export function SpecialRequestsCard({
  requests,
  vendor,
  audience
}: {
  requests: Readonly<Record<string, string>>;
  vendor: VendorCatalogRecord;
  audience: 'client' | 'vendor';
}): React.JSX.Element | null {
  const lines = Object.entries(requests)
    .map(([itemId, request]) => {
      const item = vendor.menuItems.find((m) => m.id === itemId);
      return { name: item?.name ?? 'Ordered dish', request };
    })
    .filter((line) => line.request.trim().length > 0);
  if (lines.length === 0) return null;
  return (
    <View style={builderStyles.nestedCard}>
      <Text style={builderStyles.sectionTitle}>Dish special requests</Text>
      {lines.map((line) => (
        <View key={line.name} style={builderStyles.returnRow}>
          <Text style={builderStyles.planLine}>{line.name}</Text>
          <Text style={builderStyles.body}>“{line.request}”</Text>
        </View>
      ))}
      <Text style={builderStyles.body}>
        {audience === 'vendor'
          ? 'Sent by the host as a request — confirm or decline before treating it as agreed. It never changed the price or your declared options.'
          : 'Sent to the caterer as a request — not agreed until they confirm it. It never changed the price or the caterer’s declared options.'}
      </Text>
    </View>
  );
}
