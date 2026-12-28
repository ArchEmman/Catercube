/**
 * The estimate, set as a literal receipt.
 *
 * Owner direction (S44): the earlier "receipt" was a card with a broken perforation line, and the
 * golden-ticket language in burnt orange had been dropped without a replacement. This component
 * rebuilds the block as an actual slip:
 *
 *   · a warm paper slip inside a fine burnt-orange frame (the ticket/menu frame, one hairline,
 *     never a fill);
 *   · an ornate flourish at the head and foot of the slip — hairlines, curls and a diamond, all
 *     drawn in the brand colour at small scale, decorative and hidden from assistive tech;
 *   · a serrated bottom edge, so the slip reads as torn from a pad rather than as another card;
 *   · a real ledger: dotted leaders between label and amount, a double rule above the total, and
 *     the caveat printed beneath it like receipt small print.
 *
 * Every behaviour is preserved: exact guest entry, ±1 / ±10, the caller's bounds, the caller's
 * lines, total and caveat. Nothing here is a payment surface — no receipt number, due date, GST
 * claim, checkout or "paid" state exists in this build.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { tokens } from './tokens';
import { GuestCountControl } from './guest-count-control';

export interface EstimateLine {
  readonly label: string;
  readonly amount: string;
}

/** Ornate head/foot rule: curls, dots and a diamond, centred and small. Decorative. */
function Flourish(): React.JSX.Element {
  return (
    <View style={styles.flourish} accessibilityElementsHidden importantForAccessibility="no">
      <View style={styles.flourishCurlLeft} />
      <View style={styles.flourishHair} />
      <View style={styles.flourishDot} />
      <View style={styles.flourishDiamond} />
      <View style={styles.flourishDot} />
      <View style={styles.flourishHair} />
      <View style={styles.flourishCurlRight} />
    </View>
  );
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
    <View style={styles.slip}>
      <View style={styles.frame}>
        <Flourish />
        <Text style={styles.kicker}>CaterCube · event kitchen</Text>
        <Text style={styles.title}>Estimate</Text>
        <Text style={styles.byline}>Prepared on this device · simulated rates</Text>

        <View style={styles.section}>
          <View style={styles.sectionRule} />
          <Text style={styles.sectionLabel}>Guests</Text>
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
          {lines.map((line) => {
            // Long descriptions take their own line, with the amount led to on the next one:
            // that is how a till prints a long item, and it means no engine has to shrink a
            // label to keep the amount on the slip.
            const stacked = line.label.length > 24;
            return (
              <View key={line.label} style={styles.rowGroup}>
                <View style={styles.row}>
                  <Text style={[styles.rowLabel, stacked && styles.rowLabelFull]}>
                    {line.label}
                  </Text>
                  {!stacked ? (
                    <>
                      <View
                        style={styles.leader}
                        accessibilityElementsHidden
                        importantForAccessibility="no"
                      />
                      <Text style={styles.rowValue}>{line.amount}</Text>
                    </>
                  ) : null}
                </View>
                {stacked ? (
                  <View style={styles.row}>
                    <View
                      style={styles.leader}
                      accessibilityElementsHidden
                      importantForAccessibility="no"
                    />
                    <Text style={styles.rowValue}>{line.amount}</Text>
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        <View style={styles.doubleRule} accessibilityElementsHidden importantForAccessibility="no">
          <View style={styles.ruleHeavy} />
          <View style={styles.ruleHair} />
        </View>
        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>{totalLabel.toUpperCase()}</Text>
          <Text style={styles.totalValue}>{total}</Text>
        </View>
        <Text style={styles.caveat}>{caveat}</Text>
        <Flourish />
      </View>

      {/* Torn edge: notches of the canvas colour biting into the foot of the slip. */}
      <View style={styles.tear} accessibilityElementsHidden importantForAccessibility="no">
        {Array.from({ length: 22 }).map((_, i) => (
          <View key={i} style={styles.tooth} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  slip: {
    backgroundColor: tokens.colors.paper,
    borderColor: tokens.colors.border,
    borderRadius: 6,
    borderWidth: 1,
    overflow: 'hidden'
  },
  frame: {
    borderColor: 'rgba(178, 63, 20, 0.34)',
    borderRadius: 3,
    borderWidth: 1,
    gap: 3,
    margin: 5,
    paddingBottom: tokens.spacing.sm,
    paddingHorizontal: tokens.spacing.md,
    paddingTop: tokens.spacing.sm
  },
  flourish: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: 4,
    justifyContent: 'center',
    marginVertical: 5
  },
  flourishHair: {
    backgroundColor: 'rgba(178, 63, 20, 0.55)',
    height: 1,
    width: 26
  },
  flourishCurlLeft: {
    backgroundColor: 'rgba(178, 63, 20, 0.55)',
    height: 1,
    transform: [{ rotate: '32deg' }],
    width: 12
  },
  flourishCurlRight: {
    backgroundColor: 'rgba(178, 63, 20, 0.55)',
    height: 1,
    transform: [{ rotate: '-32deg' }],
    width: 12
  },
  flourishDot: {
    backgroundColor: tokens.colors.brand,
    borderRadius: 2,
    height: 3,
    width: 3
  },
  flourishDiamond: {
    backgroundColor: tokens.colors.brand,
    height: 7,
    transform: [{ rotate: '45deg' }],
    width: 7
  },
  kicker: {
    ...tokens.type.caption,
    color: tokens.colors.brand,
    letterSpacing: 1.6,
    textAlign: 'center',
    textTransform: 'uppercase'
  },
  title: {
    ...tokens.type.section,
    color: tokens.colors.textPrimary,
    letterSpacing: 2.4,
    textAlign: 'center',
    textTransform: 'uppercase'
  },
  byline: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary,
    textAlign: 'center'
  },
  section: {
    marginTop: tokens.spacing.xs
  },
  sectionRule: {
    borderColor: tokens.colors.border,
    borderStyle: 'dotted',
    borderTopWidth: 1,
    marginBottom: tokens.spacing.sm
  },
  sectionLabel: {
    ...tokens.type.label,
    color: tokens.colors.textSecondary,
    marginBottom: 2,
    textAlign: 'center'
  },
  hint: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary,
    marginTop: 4,
    textAlign: 'center'
  },
  table: {
    marginTop: tokens.spacing.sm
  },
  rowGroup: {
    paddingVertical: 4
  },
  row: {
    alignItems: 'flex-end',
    flexDirection: 'row',
    gap: 6
  },
  rowLabel: {
    ...tokens.type.body,
    color: tokens.colors.textSecondary,
    flexShrink: 1
  },
  rowLabelFull: {
    flexShrink: 1,
    flexGrow: 1
  },
  leader: {
    borderBottomColor: tokens.colors.borderStrong,
    borderBottomWidth: 1,
    borderStyle: 'dotted',
    flexGrow: 1,
    marginBottom: 4,
    minWidth: 8
  },
  rowValue: {
    ...tokens.type.bodyStrong,
    color: tokens.colors.textPrimary,
    flexShrink: 0,
    fontVariant: ['tabular-nums'],
    textAlign: 'right'
  },
  doubleRule: {
    gap: 2,
    marginTop: tokens.spacing.xs,
    paddingTop: 2
  },
  ruleHeavy: {
    backgroundColor: tokens.colors.textPrimary,
    height: 1.5
  },
  ruleHair: {
    backgroundColor: tokens.colors.textSecondary,
    height: StyleSheet.hairlineWidth
  },
  totalRow: {
    alignItems: 'baseline',
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'space-between',
    paddingTop: 6
  },
  totalLabel: {
    ...tokens.type.label,
    color: tokens.colors.textPrimary,
    flexShrink: 1,
    letterSpacing: 1.1
  },
  totalValue: {
    ...tokens.type.numeric,
    color: tokens.colors.textPrimary,
    fontVariant: ['tabular-nums']
  },
  caveat: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary,
    marginTop: 6
  },
  tear: {
    alignItems: 'flex-start',
    backgroundColor: tokens.colors.paper,
    flexDirection: 'row',
    height: 5,
    justifyContent: 'space-between',
    overflow: 'hidden'
  },
  tooth: {
    borderLeftColor: 'transparent',
    borderLeftWidth: 4,
    borderRightColor: 'transparent',
    borderRightWidth: 4,
    borderTopColor: tokens.colors.canvas,
    borderTopWidth: 5,
    height: 0,
    width: 0
  }
});
