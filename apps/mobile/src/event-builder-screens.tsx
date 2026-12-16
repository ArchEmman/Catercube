import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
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
  DIETARY_PREFERENCE_OPTIONS,
  KNOWN_ALLERGEN_LABELS,
  builderQuote,
  builderSafetyReview,
  builderReady,
  demoDispatchPlan,
  demoReturnDefaults,
  equipmentCountGroups,
  equipmentReturnFormState,
  eventDateIsoFromDraft,
  stepEquipmentCount,
  toggleCustomization,
  toggleMenuItem,
  equipmentReconciliationLines,
  equipmentReconciliationModel,
  type DemoEquipmentReturnInput,
  type EquipmentItemCounts,
  type EquipmentItemKey,
  type EventBuilderDraft
} from './event-builder';
import { eventTimelineModel } from './event-builder';
import { formatEventDate } from './first-journey';
import { tokens } from './tokens';

/**
 * S29 event-builder screens (see `docs/SKILL_LEDGER_S29_EVENT_BUILDER.md`).
 *
 * Presentational only: draft in, JSX + callbacks out. Every control works or explains why it is
 * unavailable; status/feedback copy states the simulated truth ("requested, not confirmed").
 * All colours are existing tokens; touch targets ≥ `tokens.touchTargetMin`.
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
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        builderStyles.chip,
        selected ? [builderStyles.chipSelected, selectedStyle] : null,
        pressed && builderStyles.chipPressed
      ]}
    >
      <Text style={[builderStyles.chipText, selected ? builderStyles.chipTextSelected : null]}>
        {selected ? '✓ ' : ''}
        {label}
      </Text>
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
  fieldErrors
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
}): React.JSX.Element {
  const vendor = vendors.find((v) => v.id === draft.vendorId) ?? null;
  const quote = vendor ? builderQuote(draft, vendors) : null;
  const review = builderSafetyReview(draft, vendors);
  const dateLabel = formatEventDate(eventDateIsoFromDraft(draft, new Date().toISOString()));
  const ready = builderReady(draft) && !submitting;

  return (
    <View style={builderStyles.card}>
      {/* Close lives in the header (V1 remediation): visible from the very first step — the old
          placement only appeared after a caterer was chosen, leaving no close affordance there. */}
      <View style={builderStyles.titleRow}>
        <Text style={builderStyles.title}>Plan a new event</Text>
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
          <Text style={builderStyles.secondaryButtonText}>Close planner</Text>
        </Pressable>
      </View>
      <Text style={builderStyles.body}>
        Build the request step by step. This is a simulated pilot: the request stays on this device,
        uses the same rules as the real product, and the caterer decides next.
      </Text>

      <View style={builderStyles.section}>
        <Text style={builderStyles.sectionTitle}>1 · Choose the caterer</Text>
        {vendors.map((option) => (
          <Pressable
            key={option.id}
            accessibilityRole="radio"
            accessibilityState={{ selected: draft.vendorId === option.id }}
            accessibilityLabel={`Choose ${option.displayName.replace(' (Synthetic Fixture)', '')}`}
            onPress={() => onDraft({ vendorId: option.id })}
            style={({ pressed }) => [
              builderStyles.vendorRow,
              draft.vendorId === option.id && builderStyles.vendorRowSelected,
              pressed && builderStyles.chipPressed
            ]}
          >
            <View style={builderStyles.vendorText}>
              <Text style={builderStyles.vendorName}>
                {option.displayName.replace(' (Synthetic Fixture)', '')}
              </Text>
              <Text style={builderStyles.body}>
                {option.cuisines.join(' · ')} · serves {option.minGuests}–{option.maxGuests} guests
              </Text>
            </View>
            <Text
              style={builderStyles.vendorMark}
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              {draft.vendorId === option.id ? '✓' : ''}
            </Text>
          </Pressable>
        ))}
      </View>

      {vendor ? (
        <>
          <View style={builderStyles.section}>
            <Text style={builderStyles.sectionTitle}>2 · Pick the dishes</Text>
            <Text style={builderStyles.body}>
              Per-plate price and allergen information come from the caterer's declared menu.
            </Text>
            {vendor.menuItems.map((item) => {
              const selected = draft.selectedItemIds.includes(item.id);
              return (
                <React.Fragment key={item.id}>
                <Pressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={`Select ${item.name}`}
                  onPress={() =>
                    onDraft({
                      ...toggleMenuItem(draft, item.id),
                      acknowledgedFlagIds: []
                    })
                  }
                  style={({ pressed }) => [
                    builderStyles.dishRow,
                    selected && builderStyles.dishRowSelected,
                    pressed && builderStyles.chipPressed
                  ]}
                >
                  <View style={builderStyles.dishText}>
                    <Text style={builderStyles.dishName}>
                      {item.name} · {formatInrFromPaise(item.perGuestPaise)}/plate
                    </Text>
                    <Text style={builderStyles.body}>
                      {item.dietaryType === 'non_veg'
                        ? 'Non-vegetarian'
                        : item.dietaryType === 'jain_adaptable'
                          ? 'Vegetarian · Jain-adaptable'
                          : 'Vegetarian'}
                      {item.declaredAllergens.length > 0
                        ? ` · contains: ${item.declaredAllergens.join(', ')}`
                        : ' · no declared allergens'}
                    </Text>
                    {item.customizationOptions.length > 0 && !selected ? (
                      <Text style={builderStyles.body}>
                        Options: {item.customizationOptions.join(', ')}
                      </Text>
                    ) : null}
                  </View>
                  <Text
                    style={builderStyles.vendorMark}
                    accessibilityElementsHidden
                    importantForAccessibility="no"
                  >
                    {selected ? '✓' : ''}
                  </Text>
                </Pressable>
                {selected && item.customizationOptions.length > 0 ? (
                  <View style={builderStyles.customizationBlock}>
                    <Text style={builderStyles.body}>Options for {item.name}:</Text>
                    <View style={builderStyles.chipWrap}>
                      {item.customizationOptions.map((option) => {
                        const chosen = draft.selectedCustomizations[item.id]?.includes(option);
                        return (
                          <Chip
                            key={option}
                            label={option}
                            selected={chosen ?? false}
                            onPress={() =>
                              onDraft({ ...toggleCustomization(draft, item.id, option) })
                            }
                          />
                        );
                      })}
                    </View>
                    <FieldError
                      message={fieldErrors?.[`customizations.${item.id}`]}
                    />
                  </View>
                ) : null}
              </React.Fragment>
              );
            })}
            <FieldError message={fieldErrors?.menuSelections} />
          </View>

          <View style={builderStyles.section}>
            <Text style={builderStyles.sectionTitle}>3 · Guests and day</Text>
            <View style={builderStyles.stepperRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Decrease guest count by 10"
                onPress={() =>
                  onDraft({ guestCount: Math.max(vendor.minGuests, draft.guestCount - 10) })
                }
                style={builderStyles.stepperButton}
              >
                <Text style={builderStyles.stepperButtonText}>− 10</Text>
              </Pressable>
              <Text style={builderStyles.stepperValue}>{draft.guestCount} guests</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Increase guest count by 10"
                onPress={() =>
                  onDraft({ guestCount: Math.min(vendor.maxGuests, draft.guestCount + 10) })
                }
                style={builderStyles.stepperButton}
              >
                <Text style={builderStyles.stepperButtonText}>+ 10</Text>
              </Pressable>
            </View>
            <View style={builderStyles.stepperRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="One day earlier"
                onPress={() => onDraft({ daysAhead: Math.max(3, draft.daysAhead - 1) })}
                style={builderStyles.stepperButton}
              >
                <Text style={builderStyles.stepperButtonText}>− 1 day</Text>
              </Pressable>
              <Text style={builderStyles.stepperValue}>{draft.daysAhead} days ahead</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="One day later"
                onPress={() => onDraft({ daysAhead: Math.min(60, draft.daysAhead + 1) })}
                style={builderStyles.stepperButton}
              >
                <Text style={builderStyles.stepperButtonText}>+ 1 day</Text>
              </Pressable>
            </View>
            <Text style={builderStyles.body}>
              {dateLabel}
              {quote ? ` · ${formatInrFromPaise(quote.clientTotalPaise)} estimate` : ''}
            </Text>
            <FieldError message={fieldErrors?.guestCount} />
            <FieldError message={fieldErrors?.eventDateIso} />
          </View>

          <View style={builderStyles.section}>
            <Text style={builderStyles.sectionTitle}>4 · Where</Text>
            <TextInput
              accessibilityLabel="Venue description"
              accessibilityHint="Where the crew should set up and serve"
              value={draft.venueSummary}
              onChangeText={(value) => onDraft({ venueSummary: value })}
              placeholder="e.g. Community hall, 3rd cross, Indiranagar (synthetic)"
              placeholderTextColor={tokens.colors.textSecondary}
              multiline
              style={builderStyles.input}
            />
            <FieldError message={fieldErrors?.venueSummary} />
          </View>

          <View style={builderStyles.section}>
            <Text style={builderStyles.sectionTitle}>5 · Allergies and dietary needs</Text>
            <Chip
              label="Guests with allergies expected"
              selected={draft.hasAllergies}
              onPress={() =>
                onDraft({
                  hasAllergies: !draft.hasAllergies,
                  allergens: draft.hasAllergies ? [] : draft.allergens
                })
              }
            />
            {draft.hasAllergies ? (
              <View style={builderStyles.chipWrap}>
                {KNOWN_ALLERGEN_LABELS.map((label) => (
                  <Chip
                    key={label}
                    label={label}
                    selected={draft.allergens.includes(label)}
                    onPress={() =>
                      onDraft({
                        allergens: draft.allergens.includes(label)
                          ? draft.allergens.filter((a) => a !== label)
                          : [...draft.allergens, label]
                      })
                    }
                  />
                ))}
              </View>
            ) : null}
            <FieldError message={fieldErrors?.allergens} />
            <FieldError message={fieldErrors?.hasAllergies} />
            <View style={builderStyles.chipWrap}>
              {DIETARY_PREFERENCE_OPTIONS.map((label) => (
                <Chip
                  key={label}
                  label={label}
                  selected={draft.dietaryPreferences.includes(label)}
                  onPress={() =>
                    onDraft({
                      dietaryPreferences: draft.dietaryPreferences.includes(label)
                        ? draft.dietaryPreferences.filter((p) => p !== label)
                        : [...draft.dietaryPreferences, label]
                    })
                  }
                />
              ))}
            </View>
            <FieldError message={fieldErrors?.dietaryPreferences} />
            <TextInput
              accessibilityLabel="Notes for the caterer and serving team"
              accessibilityHint="Free-text safety notes; selecting allergens is still required"
              value={draft.freeTextNotes}
              onChangeText={(value) => onDraft({ freeTextNotes: value })}
              placeholder="e.g. Strict nut-free preparation; separate serving spoons"
              placeholderTextColor={tokens.colors.textSecondary}
              multiline
              style={builderStyles.input}
            />
            <FieldError message={fieldErrors?.freeTextNotes} />
          </View>

          <View style={builderStyles.section}>
            <Text style={builderStyles.sectionTitle}>6 · Safety review</Text>
            {review.flags.length === 0 ? (
              <Text style={builderStyles.body}>
                No dietary conflicts detected so far. The review runs again when you send the
                request.
              </Text>
            ) : (
              review.flags.map((flag: SafetyFlag) => (
                <View key={flag.id} style={builderStyles.flagRow}>
                  <Text style={builderStyles.flagText}>
                    {flag.severity === 'critical' ? '⚠ ' : ''}
                    {flag.message}
                  </Text>
                  {flag.requiresClientAcknowledgement ? (
                    <Chip
                      label="I have read this"
                      selected={draft.acknowledgedFlagIds.includes(flag.id)}
                      onPress={() =>
                        onDraft({
                          acknowledgedFlagIds: draft.acknowledgedFlagIds.includes(flag.id)
                            ? draft.acknowledgedFlagIds.filter((id) => id !== flag.id)
                            : [...draft.acknowledgedFlagIds, flag.id]
                        })
                      }
                    />
                  ) : null}
                </View>
              ))
            )}
            <FieldError message={fieldErrors?.safetyAcknowledgement} />
          </View>

          {quote ? (
            <View style={builderStyles.section}>
              <Text style={builderStyles.sectionTitle}>7 · Quote (estimate, not a bill)</Text>
              <Text style={builderStyles.quoteTotal}>
                Total estimate: {formatInrFromPaise(quote.clientTotalPaise)}
              </Text>
              <Text style={builderStyles.body}>{quote.isConfiguredRateNotice}</Text>
              <Text style={builderStyles.body}>
                Menu subtotal {formatInrFromPaise(quote.menuSubtotalPaise)} · logistics{' '}
                {formatInrFromPaise(quote.logisticsPaise)} · serving team{' '}
                {formatInrFromPaise(quote.servingTeamPaise)} · equipment{' '}
                {formatInrFromPaise(quote.equipmentPaise)} · tax estimate{' '}
                {formatInrFromPaise(quote.taxPaise)}
              </Text>
            </View>
          ) : null}

          <View style={builderStyles.section}>
            <Text style={builderStyles.sectionTitle}>8 · Pilot terms</Text>
            <Text style={builderStyles.termsText}>{BOOKING_TERMS_TEXT}</Text>
            <Chip
              label="I accept the pilot booking terms"
              selected={draft.acceptedTerms}
              onPress={() => onDraft({ acceptedTerms: !draft.acceptedTerms })}
            />
            <FieldError message={fieldErrors?.acceptedTermsVersion} />
          </View>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              ready
                ? 'Send the booking request to the caterer (simulated)'
                : 'Complete every step above to enable sending the request'
            }
            accessibilityHint="Creates the request on this device only; the caterer still has to accept"
            disabled={!ready}
            onPress={onSubmit}
            style={({ pressed }) => [
              builderStyles.submitButton,
              !ready && builderStyles.submitButtonDisabled,
              pressed && ready && builderStyles.chipPressed
            ]}
          >
            <Text
              style={[
                builderStyles.submitButtonText,
                !ready && builderStyles.submitButtonTextDisabled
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
          <Text
            style={[
              builderStyles.timelineDot,
              stage.state === 'done' && builderStyles.timelineDotDone,
              stage.state === 'current' && builderStyles.timelineDotCurrent
            ]}
            accessibilityElementsHidden
            importantForAccessibility="no"
          >
            {stage.state === 'done' ? '✓' : stage.state === 'current' ? '●' : '○'}
          </Text>
          <Text
            style={[
              builderStyles.timelineLabel,
              stage.state === 'current' && builderStyles.timelineLabelCurrent,
              stage.state === 'pending' && builderStyles.timelineLabelPending
            ]}
          >
            {stage.label}
            {stage.state === 'current' ? ' — now' : ''}
          </Text>
          {index < stages.length - 1 ? (
            <View
              style={builderStyles.timelineConnector}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          ) : null}
        </View>
      ))}
    </View>
  );
}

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
    color: tokens.colors.textPrimary,
    fontSize: 18,
    fontWeight: '700'
  },
  titleRow: {
    // Title + Close planner on one line: the close affordance is visible from step 1.
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    justifyContent: 'space-between'
  },
  body: {
    color: tokens.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19
  },
  section: {
    borderTopColor: tokens.colors.border,
    borderTopWidth: 1,
    gap: tokens.spacing.sm,
    marginTop: tokens.spacing.xs,
    paddingTop: tokens.spacing.sm
  },
  sectionTitle: {
    color: tokens.colors.textPrimary,
    fontSize: 15,
    fontWeight: '700'
  },
  vendorRow: {
    alignItems: 'center',
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    minHeight: tokens.touchTargetMin,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: tokens.spacing.xs
  },
  vendorRowSelected: {
    borderColor: tokens.colors.borderStrong,
    backgroundColor: tokens.colors.subtle
  },
  vendorText: {
    flex: 1
  },
  vendorName: {
    color: tokens.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700'
  },
  vendorMark: {
    color: tokens.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700'
  },
  dishRow: {
    alignItems: 'center',
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    minHeight: tokens.touchTargetMin,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: tokens.spacing.xs
  },
  dishRowSelected: {
    borderColor: tokens.colors.borderStrong,
    backgroundColor: tokens.colors.subtle
  },
  dishText: {
    flex: 1
  },
  dishName: {
    color: tokens.colors.textPrimary,
    fontSize: 14,
    fontWeight: '600'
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
    backgroundColor: tokens.colors.subtle,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    color: tokens.colors.textPrimary,
    fontSize: 14,
    minHeight: tokens.touchTargetMin,
    padding: tokens.spacing.sm
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: tokens.spacing.xs
  },
  chip: {
    alignItems: 'center',
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.pill,
    borderWidth: 1,
    justifyContent: 'center',
    minHeight: tokens.touchTargetMin,
    paddingHorizontal: tokens.spacing.sm,
    paddingVertical: 4
  },
  chipSelected: {
    backgroundColor: tokens.colors.brand,
    borderColor: tokens.colors.brand
  },
  chipPressed: {
    backgroundColor: tokens.colors.subtle
  },
  chipText: {
    color: tokens.colors.textPrimary,
    fontSize: 12,
    fontWeight: '600'
  },
  chipTextSelected: {
    color: tokens.colors.textOnBrand
  },
  flagRow: {
    gap: tokens.spacing.xs
  },
  flagText: {
    color: tokens.colors.textPrimary,
    fontSize: 13,
    lineHeight: 18
  },
  quoteTotal: {
    color: tokens.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700'
  },
  termsText: {
    color: tokens.colors.textSecondary,
    fontSize: 11,
    lineHeight: 15
  },
  fieldError: {
    color: tokens.colors.danger,
    fontSize: 12,
    lineHeight: 16
  },
  submitButton: {
    alignItems: 'center',
    backgroundColor: tokens.colors.brand,
    borderRadius: tokens.radius.md,
    justifyContent: 'center',
    minHeight: tokens.touchTargetMin,
    paddingHorizontal: tokens.spacing.lg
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
  planLine: {
    color: tokens.colors.textPrimary,
    fontSize: 13,
    fontWeight: '600'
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
    gap: 6,
    marginLeft: 10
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
    color: tokens.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    minWidth: 34,
    textAlign: 'center'
  },
  timeline: {
    gap: 2,
    marginTop: 4
  },
  timelineRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: tokens.spacing.sm
  },
  timelineDot: {
    color: tokens.colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    width: 16
  },
  timelineDotDone: {
    color: tokens.colors.safe
  },
  timelineDotCurrent: {
    color: tokens.colors.textPrimary
  },
  timelineLabel: {
    color: tokens.colors.textPrimary,
    flex: 1,
    fontSize: 13,
    lineHeight: 20
  },
  timelineLabelCurrent: {
    fontWeight: '700'
  },
  timelineLabelPending: {
    color: tokens.colors.textSecondary
  },
  timelineConnector: {
    display: 'none'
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
    <View style={builderStyles.nestedCard}>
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
        Equipment from {booking.guestCount} guests: {plan.equipment.chafingDishesSent} chafing
        dishes · {plan.equipment.platesSent} plates · {plan.equipment.servingUtensilsSent} serving
        utensil sets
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
    <View style={builderStyles.nestedCard}>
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
                        <Text style={builderStyles.stepButtonText}>−</Text>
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
                        <Text style={builderStyles.stepButtonText}>+</Text>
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
            ? `Discrepancy: ${form.missingTotal} missing · ${form.damagedTotal} damaged — describe what happened below before recording. The supervisor reviews it before closeout.`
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
    <View style={builderStyles.nestedCard}>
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
          builderStyles.secondaryButton,
          pressed && builderStyles.chipPressed
        ]}
      >
        <Text style={builderStyles.secondaryButtonText}>
          Acknowledge discrepancy &amp; sign off closeout (demo)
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
            <Text style={builderStyles.planLine}>
              {item.name} · {formatInrFromPaise(item.perGuestPaise)}/plate
            </Text>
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
