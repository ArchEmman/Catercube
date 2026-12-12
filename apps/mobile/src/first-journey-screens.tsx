import React from 'react';
import { StyleSheet, Text, View, Pressable } from 'react-native';
import {
  FIRST_RUN_ACK,
  FIRST_RUN_BODY,
  FIRST_RUN_HEADLINE,
  PREVIEW_MARKER,
  type EventOverviewModel
} from './first-journey';
import { tokens } from './tokens';

/**
 * Presentational surfaces for the redesigned pilot first journey.
 *
 * Pure components: props in, JSX out, zero side effects and zero data access. `App.tsx` wires them
 * to real fixture state; `.rendercheck/render-firstjourney.mjs` renders the SAME components with the
 * SAME fixture-derived models for visual evidence — so what the owner approves is what ships.
 * All colours come from the existing brand tokens; no gradients, no glow, no invented palette.
 */

/** The quiet, persistent disclosure marker. Visible on every demo screen, never more than a chip. */
export function PreviewChip(): React.JSX.Element {
  return (
    <View style={previewStyles.bar}>
      <View style={previewStyles.chip}>
        <Text style={previewStyles.chipText}>{PREVIEW_MARKER}</Text>
      </View>
    </View>
  );
}

/** First-run explanation — shown once per launch instead of a permanent sandbox wall of text. */
export function FirstRunCard({ onAck }: { onAck: () => void }): React.JSX.Element {
  return (
    <View style={firstRunStyles.card}>
      <Text style={firstRunStyles.headline}>{FIRST_RUN_HEADLINE}</Text>
      <Text style={firstRunStyles.body}>{FIRST_RUN_BODY}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={FIRST_RUN_ACK}
        onPress={onAck}
        style={({ pressed }) => [firstRunStyles.ackBtn, pressed && firstRunStyles.ackBtnPressed]}
      >
        <Text style={firstRunStyles.ackBtnText}>{FIRST_RUN_ACK}</Text>
      </Pressable>
    </View>
  );
}

/** The pilot's first useful screen: the synthetic event workspace, derived from fixture facts. */
export function EventOverviewCard({ model }: { model: EventOverviewModel }): React.JSX.Element {
  return (
    <View style={overviewStyles.card}>
      <Text style={overviewStyles.eventTitle}>{model.dateLabel}</Text>
      <Text style={overviewStyles.eventSub}>{model.guestCount} guests · {model.venue}</Text>
      <Text style={overviewStyles.eventSub}>Catered by {model.catererName}</Text>

      <View style={overviewStyles.statusRow}>
        <View style={overviewStyles.statusChip}>
          <Text style={overviewStyles.statusChipText}>{model.statusLabel}</Text>
        </View>
      </View>

      <View style={overviewStyles.section}>
        <Text style={overviewStyles.sectionTitle}>Menu for this event</Text>
        {model.menuHighlights.map((item) => (
          <View key={item.key} style={overviewStyles.menuRow}>
            <Text style={overviewStyles.menuName}>
              {item.name} <Text style={overviewStyles.menuCategory}>({item.category})</Text>
            </Text>
            <Text style={overviewStyles.menuMeta}>{item.allergenNote}</Text>
          </View>
        ))}
      </View>

      <View style={overviewStyles.section}>
        <Text style={overviewStyles.sectionTitle}>Quote</Text>
        <Text style={overviewStyles.quoteTotal}>{model.totalEstimateLabel}</Text>
        {model.rateNotice ? (
          <Text style={overviewStyles.rateNotice}>{model.rateNotice}</Text>
        ) : null}
      </View>

      <View style={overviewStyles.section}>
        <Text style={overviewStyles.sectionTitle}>Allergy &amp; dietary safety</Text>
        <Text style={overviewStyles.safetyLine}>Allergens on site: {model.allergensLabel}</Text>
        {model.dietaryLabel ? (
          <Text style={overviewStyles.safetyLine}>Dietary: {model.dietaryLabel}</Text>
        ) : null}
        {model.hostNotesLabel ? (
          <Text style={overviewStyles.safetyLine}>Host notes: {model.hostNotesLabel}</Text>
        ) : null}
        <Text style={overviewStyles.safetyLine}>{model.vendorAckLabel}</Text>
        <Text style={overviewStyles.safetyLine}>{model.fieldReadLabel}</Text>
      </View>

      <View style={overviewStyles.section}>
        <Text style={overviewStyles.sectionTitle}>Equipment dispatched</Text>
        <Text style={overviewStyles.safetyLine}>{model.equipmentLine}</Text>
      </View>
    </View>
  );
}

const previewStyles = StyleSheet.create({
  bar: {
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.xs,
    backgroundColor: tokens.colors.canvas
  },
  chip: {
    alignSelf: 'flex-start',
    backgroundColor: tokens.colors.subtle,
    borderRadius: tokens.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3
  },
  chipText: {
    color: tokens.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600'
  }
});

const firstRunStyles = StyleSheet.create({
  card: {
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    gap: tokens.spacing.sm,
    padding: tokens.spacing.md
  },
  headline: {
    color: tokens.colors.textPrimary,
    fontSize: 18,
    fontWeight: '700'
  },
  body: {
    color: tokens.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19
  },
  ackBtn: {
    alignSelf: 'flex-start',
    backgroundColor: tokens.colors.brand,
    borderRadius: tokens.radius.sm,
    minHeight: tokens.touchTargetMin,
    justifyContent: 'center',
    paddingHorizontal: tokens.spacing.lg
  },
  ackBtnPressed: {
    backgroundColor: '#2b2b26'
  },
  ackBtnText: {
    color: tokens.colors.textOnBrand,
    fontSize: 15,
    fontWeight: '700'
  }
});

const overviewStyles = StyleSheet.create({
  card: {
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    padding: tokens.spacing.md
  },
  eventTitle: {
    color: tokens.colors.textPrimary,
    fontSize: 20,
    fontWeight: '700'
  },
  eventSub: {
    color: tokens.colors.textSecondary,
    fontSize: 13,
    marginTop: 2
  },
  statusRow: {
    flexDirection: 'row',
    marginTop: tokens.spacing.sm
  },
  statusChip: {
    backgroundColor: tokens.colors.safeBg,
    borderRadius: tokens.radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4
  },
  statusChipText: {
    color: tokens.colors.safe,
    fontSize: 12,
    fontWeight: '700'
  },
  section: {
    borderTopColor: tokens.colors.border,
    borderTopWidth: 1,
    gap: 4,
    marginTop: tokens.spacing.md,
    paddingTop: tokens.spacing.sm
  },
  sectionTitle: {
    color: tokens.colors.textPrimary,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2
  },
  menuRow: {
    gap: 1
  },
  menuName: {
    color: tokens.colors.textPrimary,
    fontSize: 14
  },
  menuCategory: {
    color: tokens.colors.textSecondary,
    fontSize: 13,
    fontWeight: '400'
  },
  menuMeta: {
    color: tokens.colors.textSecondary,
    fontSize: 12
  },
  quoteTotal: {
    color: tokens.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700'
  },
  rateNotice: {
    color: tokens.colors.textSecondary,
    fontSize: 12
  },
  safetyLine: {
    color: tokens.colors.textSecondary,
    fontSize: 13
  }
});
