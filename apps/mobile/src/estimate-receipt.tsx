/**
 * Estimate as a designed receipt + tactile guest-count ticket (UX finishing brief 4.C).
 *
 * Presentation only. Every amount comes from the caller's `calculateQuoteSnapshot` result; the
 * component never computes money, never adds payment/invoice/receipt-number language, and always
 * carries the non-binding estimate disclosure. The burnt-orange perforation runs only along the
 * receipt's top perimeter and the ticket's outline; calm surfaces carry all text and amounts.
 */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { formatInrFromPaise } from '@catercube/core';
import { tokens } from './tokens';
import { parseGuestEntry, stepGuestCount, GUEST_STEP_LARGE, GUEST_STEP_SMALL } from './guest-estimate';

export interface ReceiptLine {
  label: string;
  paise: number;
}

/** Tactile guest-count ticket: exact entry, ±1, ±10, with independent accessible names. */
export function GuestCountTicket({
  count,
  min,
  max,
  onChange
}: {
  count: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
}): React.JSX.Element {
  const [entry, setEntry] = useState(String(count));
  const [focused, setFocused] = useState(false);

  // Keep the typed text in step with the count when the count changes from a button.
  useEffect(() => {
    if (!focused) setEntry(String(count));
  }, [count, focused]);

  const commitEntry = (): void => {
    const parsed = parseGuestEntry(entry);
    if (parsed === null) {
      setEntry(String(count));
      return;
    }
    const next = stepGuestCount(parsed, 0, min, max);
    onChange(next);
    setEntry(String(next));
  };

  const stepBtn = (delta: number, label: string) => {
    const disabled = delta < 0 ? count <= min : count >= max;
    const short = `${delta > 0 ? '+' : '−'} ${Math.abs(delta)}`;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${delta > 0 ? 'Increase' : 'Decrease'} guest count by ${Math.abs(delta)}`}
        accessibilityHint={disabled ? `Already at ${delta > 0 ? 'the maximum' : 'the minimum'} of ${delta > 0 ? max : min} guests` : `Now ${stepGuestCount(count, delta, min, max)} guests`}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => onChange(stepGuestCount(count, delta, min, max))}
        style={({ pressed }) => [
          ticketStyles.stepBtn,
          pressed && !disabled && ticketStyles.stepBtnPressed,
          disabled && ticketStyles.stepBtnDisabled
        ]}
      >
        <Text style={[ticketStyles.stepText, disabled && ticketStyles.stepTextDisabled]}>
          {short}
          {label ? ` ${label}` : ''}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={ticketStyles.ticket} accessibilityLabel={`Guest count ticket, ${count} guests`}>
      {/* Side notches: the cut-out "tear" detail at mid-height. Canvas-coloured, decorative. */}
      <View style={[ticketStyles.notch, ticketStyles.notchLeft]} accessibilityElementsHidden importantForAccessibility="no" />
      <View style={[ticketStyles.notch, ticketStyles.notchRight]} accessibilityElementsHidden importantForAccessibility="no" />

      <View style={ticketStyles.row}>
        {stepBtn(-GUEST_STEP_SMALL, '')}
        <View style={ticketStyles.countCell}>
          <Text style={ticketStyles.countCaption}>Guests</Text>
          <TextInput
            accessibilityLabel={`Exact guest count, ${min} to ${max}`}
            accessibilityHint="Type an exact number; it is kept within the range and applied when you leave the field"
            value={entry}
            onChangeText={(v) => setEntry(v.replace(/[^\d,\s]/g, '').slice(0, 7))}
            onFocus={() => setFocused(true)}
            onBlur={() => {
              setFocused(false);
              commitEntry();
            }}
            onSubmitEditing={commitEntry}
            keyboardType="number-pad"
            returnKeyType="done"
            maxLength={7}
            style={ticketStyles.countInput}
          />
        </View>
        {stepBtn(GUEST_STEP_SMALL, '')}
      </View>

      <View style={ticketStyles.rowSmall}>
        {stepBtn(-GUEST_STEP_LARGE, '')}
        {stepBtn(GUEST_STEP_LARGE, '')}
      </View>

      <Text style={ticketStyles.range}>
        {min}–{max} guests. Tap the number to type an exact count; ±1 and ±10 move it step by step.
      </Text>
    </View>
  );
}

/** Receipt: itemised lines, a stronger total row, the tax-estimate wording, and the disclosure. */
export function EstimateReceipt({
  title,
  disclosure,
  lines,
  totalLabel,
  totalPaise,
  caveat,
  children
}: {
  title: string;
  disclosure: string;
  lines: readonly ReceiptLine[];
  totalLabel: string;
  totalPaise: number;
  caveat: string;
  children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <View style={receiptStyles.receipt}>
      {/* Burnt-orange perforation along the top perimeter only. */}
      <View style={receiptStyles.perforation} accessibilityElementsHidden importantForAccessibility="no" />
      <Text style={receiptStyles.title}>{title}</Text>
      <Text style={receiptStyles.disclosure}>{disclosure}</Text>
      {children}
      <View style={receiptStyles.lines}>
        {lines.map((line) => (
          <View key={line.label} style={receiptStyles.lineRow}>
            <Text style={receiptStyles.lineLabel}>{line.label}</Text>
            <Text style={receiptStyles.lineAmount}>{formatInrFromPaise(line.paise)}</Text>
          </View>
        ))}
      </View>
      <View style={receiptStyles.totalRow}>
        <Text style={receiptStyles.totalLabel}>{totalLabel}</Text>
        <Text style={receiptStyles.totalAmount} accessibilityLabel={`${totalLabel} ${formatInrFromPaise(totalPaise)}`}>
          {formatInrFromPaise(totalPaise)}
        </Text>
      </View>
      <Text style={receiptStyles.caveat}>{caveat}</Text>
    </View>
  );
}

const ticketStyles = StyleSheet.create({
  ticket: {
    alignSelf: 'stretch',
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.accent,
    borderRadius: tokens.radius.lg,
    borderWidth: 1.5,
    gap: tokens.spacing.sm,
    paddingHorizontal: tokens.spacing.md,
    paddingVertical: tokens.spacing.md,
    position: 'relative'
  },
  notch: {
    backgroundColor: tokens.colors.canvas,
    borderColor: tokens.colors.accent,
    borderWidth: 1.5,
    height: 16,
    position: 'absolute',
    top: '50%',
    marginTop: -8,
    width: 16,
    borderRadius: 8
  },
  notchLeft: { left: -9 },
  notchRight: { right: -9 },
  row: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    justifyContent: 'space-between'
  },
  rowSmall: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    justifyContent: 'center'
  },
  stepBtn: {
    alignItems: 'center',
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.accent,
    borderRadius: tokens.radius.md,
    borderWidth: 1.5,
    justifyContent: 'center',
    minHeight: tokens.touchTargetMin,
    minWidth: 72,
    paddingHorizontal: tokens.spacing.sm
  },
  stepBtnPressed: {
    backgroundColor: tokens.colors.accentSoft
  },
  stepBtnDisabled: {
    borderColor: tokens.colors.border
  },
  stepText: {
    color: tokens.colors.accentText,
    fontSize: 15,
    fontWeight: '700'
  },
  stepTextDisabled: {
    color: tokens.colors.textSecondary
  },
  countCell: {
    alignItems: 'center',
    flex: 1,
    minHeight: tokens.touchTargetMin
  },
  countCaption: {
    color: tokens.colors.textSecondary,
    fontSize: 12,
    lineHeight: 16
  },
  countInput: {
    color: tokens.colors.textPrimary,
    fontSize: 30,
    fontWeight: '700',
    lineHeight: 36,
    minHeight: tokens.touchTargetMin,
    minWidth: 96,
    textAlign: 'center',
    paddingVertical: 0
  },
  range: {
    color: tokens.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center'
  }
});

const receiptStyles = StyleSheet.create({
  receipt: {
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    gap: tokens.spacing.sm,
    overflow: 'hidden',
    padding: tokens.spacing.md,
    paddingTop: tokens.spacing.md + 4
  },
  perforation: {
    borderTopColor: tokens.colors.accent,
    borderTopWidth: 2,
    borderStyle: 'dashed',
    left: 0,
    position: 'absolute',
    right: 0,
    top: 0
  },
  title: {
    color: tokens.colors.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24
  },
  disclosure: {
    color: tokens.colors.textSecondary,
    fontSize: 13,
    lineHeight: 19
  },
  lines: {
    gap: 10,
    marginTop: tokens.spacing.xs
  },
  lineRow: {
    alignItems: 'flex-start',
    flexDirection: 'row',
    gap: tokens.spacing.sm,
    justifyContent: 'space-between'
  },
  lineLabel: {
    color: tokens.colors.textPrimary,
    flex: 1,
    fontSize: 14,
    lineHeight: 20
  },
  lineAmount: {
    color: tokens.colors.textPrimary,
    fontSize: 14,
    fontVariant: ['tabular-nums'],
    fontWeight: '600',
    lineHeight: 20
  },
  totalRow: {
    alignItems: 'center',
    borderTopColor: tokens.colors.borderStrong,
    borderTopWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: tokens.spacing.xs,
    paddingTop: tokens.spacing.sm
  },
  totalLabel: {
    color: tokens.colors.textPrimary,
    fontSize: 16,
    fontWeight: '700'
  },
  totalAmount: {
    color: tokens.colors.textPrimary,
    fontSize: 22,
    fontVariant: ['tabular-nums'],
    fontWeight: '700'
  },
  caveat: {
    color: tokens.colors.textSecondary,
    fontSize: 12,
    lineHeight: 17
  }
});
