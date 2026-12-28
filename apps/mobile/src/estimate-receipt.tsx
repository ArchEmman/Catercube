/**
 * The estimate, set as a receipt — not an invoice.
 *
 * Owner direction (finishing pass): the sandbox estimate already had exact guest entry, ±1 / ±10
 * actions, itemized rates, a tax estimate, a total and a non-binding caveat. This component keeps
 * every one of those behaviours and changes only the composition:
 *
 *   · a restrained burnt-orange perforation along the TOP edge only (no border fence, no orange
 *     fill behind small labels, no ticket barcode that could read as a payable document);
 *   · the guest count in a tactile ticket panel with the count as the strongest element;
 *   · labels and amounts on a two-column grid with tabular figures;
 *   · one heavier rule at the total, and the caveat under it in caption type.
 *
 * Nothing here is a payment surface: no receipt number, due date, GST claim, checkout or "paid"
 * state exists in this build, and the caller supplies the caveat text.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tokens } from './tokens';
import { GuestCountControl } from './guest-count-control';

export interface EstimateLine {
  readonly label: string;
  readonly amount: string;
}

export function EstimateReceipt({
  guestCount,
  min,
  max,
  onGuestCountChange,
  lines,
  totalLabel,
  total,
  caveat,
  guestHint
}: {
  guestCount: number;
  min: number;
  max: number;
  onGuestCountChange: (next: number) => void;
  lines: readonly EstimateLine[];
  totalLabel: string;
  total: string;
  caveat: string;
  guestHint?: string;
}): React.JSX.Element {
  return (
    <View style={styles.receipt}>
      {/* Perforation: sparse brand dashes along the top edge only — the chosen treatment after
          comparing it with a solid band (docs/ux-audit/finishing-s43/receipt-variant-*). The band
          read as a ticket stub and competed with the title, so it was deleted. Decorative,
          aria-hidden. */}
      <View style={styles.perforation} accessibilityElementsHidden importantForAccessibility="no">
        <View style={[styles.perforationEnd, { backgroundColor: tokens.colors.brand }]} />
        {Array.from({ length: 16 }).map((_, i) => (
          <View
            key={i}
            style={[
              styles.perforationDash,
              { backgroundColor: tokens.colors.brand, opacity: i % 3 === 0 ? 0.45 : 0.25 }
            ]}
          />
        ))}
        <View style={[styles.perforationEnd, { backgroundColor: tokens.colors.brand }]} />
      </View>

      <Text style={styles.title}>Estimate a quote</Text>
      <Text style={styles.caveatInline}>
        Sandbox rates for planning only, not a commercial offer. Change the guest count to see how
        the estimate moves.
      </Text>

      {/* The tactile control: brand outline, notch marks, count centred and strongest. */}
      <View style={styles.ticket}>
        <View style={styles.ticketNotchRow} accessibilityElementsHidden importantForAccessibility="no">
          <View style={styles.ticketNotch} />
          <View style={styles.ticketRule} />
          <View style={styles.ticketNotch} />
        </View>
        <GuestCountControl
          value={guestCount}
          min={min}
          max={max}
          onChange={onGuestCountChange}
          accessibilityLabelPrefix="Estimator guest count"
        />
        {guestHint ? <Text style={styles.hint}>{guestHint}</Text> : null}
      </View>

      <View style={styles.table}>
        {lines.map((line, index) => (
          <View key={line.label} style={[styles.row, index === 0 && styles.firstRow]}>
            <Text style={styles.rowLabel}>{line.label}</Text>
            <Text style={styles.rowValue}>{line.amount}</Text>
          </View>
        ))}
      </View>

      <View style={styles.totalRow}>
        <Text style={styles.totalLabel}>{totalLabel}</Text>
        <Text style={styles.totalValue}>{total}</Text>
      </View>
      <Text style={styles.caveat}>{caveat}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  receipt: {
    backgroundColor: tokens.colors.paper,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.lg,
    paddingHorizontal: tokens.spacing.md,
    paddingTop: tokens.spacing.sm,
    paddingBottom: tokens.spacing.md,
    gap: tokens.spacing.sm
  },
  perforation: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2
  },
  perforationDash: {
    flex: 1,
    height: 3,
    borderRadius: 1
  },
  perforationEnd: {
    width: 14,
    height: 3,
    borderRadius: 1
  },
  title: {
    ...tokens.type.section,
    color: tokens.colors.textPrimary
  },
  caveatInline: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  },
  ticket: {
    borderWidth: 1,
    borderColor: tokens.colors.brand,
    borderRadius: tokens.radius.md,
    backgroundColor: tokens.colors.paper,
    paddingHorizontal: tokens.spacing.sm,
    paddingTop: 6,
    paddingBottom: tokens.spacing.sm,
    gap: 6
  },
  ticketNotchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 2
  },
  ticketNotch: {
    width: 8,
    height: 2,
    borderRadius: 1,
    backgroundColor: tokens.colors.brand
  },
  ticketRule: {
    flex: 1,
    height: 1,
    backgroundColor: tokens.colors.border
  },
  hint: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary,
    textAlign: 'center'
  },
  table: {
    marginTop: 2
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 7,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: tokens.colors.border
  },
  firstRow: {
    borderTopWidth: 0,
    paddingTop: 2
  },
  rowLabel: {
    ...tokens.type.body,
    color: tokens.colors.textSecondary,
    flex: 1,
    flexShrink: 1
  },
  rowValue: {
    ...tokens.type.bodyStrong,
    color: tokens.colors.textPrimary,
    fontVariant: ['tabular-nums'],
    textAlign: 'right'
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
    borderTopWidth: 1.5,
    borderTopColor: tokens.colors.textPrimary,
    paddingTop: tokens.spacing.sm,
    marginTop: 2
  },
  totalLabel: {
    ...tokens.type.bodyStrong,
    color: tokens.colors.textPrimary
  },
  totalValue: {
    ...tokens.type.numeric,
    color: tokens.colors.textPrimary,
    fontVariant: ['tabular-nums']
  },
  caveat: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary
  }
});
