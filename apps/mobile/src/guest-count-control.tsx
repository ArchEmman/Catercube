/**
 * Guest-count control — precision and speed in one control (owner spec, 2026-12).
 *
 * - Tap the count itself to type an exact number (numeric keypad on device via
 *   `inputMode`/`keyboardType`); the raw entry is committed on blur/return, clamped to
 *   the caller's real bounds (vendor.minGuests–maxGuests in the planner, the
 *   estimator's own bounds on the browse tab — never replaced with presets).
 * −1 / +1 for small corrections; secondary −10 / +10 for large jumps, so entering
 *   100 guests never means 100 taps.
 *
 * Pure presentational: bounds and the resulting value flow through `value`/`onChange`;
 * quote behaviour stays with the caller (menu subtotal derives from guestCount there).
 */
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { tokens } from './tokens';
import { Icon } from './icon';

export function GuestCountControl({
  value,
  min,
  max,
  onChange,
  accessibilityLabelPrefix = 'Guest count'
}: {
  value: number;
  min: number;
  max: number;
  onChange: (next: number) => void;
  accessibilityLabelPrefix?: string;
}): React.JSX.Element {
  const [draft, setDraft] = useState(String(value));
  const [editing, setEditing] = useState(false);

  // Keep the field in sync while the user is not typing (button edits, external resets).
  useEffect(() => {
    if (!editing) setDraft(String(value));
  }, [value, editing]);

  const clamp = (n: number): number => Math.min(max, Math.max(min, n));
  const commit = (raw: string): void => {
    const parsed = Number.parseInt(raw.replace(/[^0-9]/g, ''), 10);
    setEditing(false);
    if (Number.isFinite(parsed)) onChange(clamp(parsed));
    else setDraft(String(value));
  };
  const step = (delta: number): void => {
    setEditing(false);
    onChange(clamp(value + delta));
  };

  const atMin = value <= min;
  const atMax = value >= max;
  const stepBtn = (delta: number, label: string, glyphs: 'minus' | 'plus') => {
    const disabled = delta < 0 ? atMin : atMax;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => step(delta)}
        style={({ pressed }) => [
          styles.stepBtn,
          pressed && styles.stepBtnPressed,
          disabled && styles.stepBtnDisabled
        ]}
      >
        <Icon name={glyphs} size={20} strokeWidth={2} color={tokens.colors.brand} />
      </Pressable>
    );
  };
  const jumpBtn = (delta: number, label: string, text: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => step(delta)}
      style={({ pressed }) => [styles.jumpBtn, pressed && styles.jumpBtnPressed]}
    >
      <Text style={styles.jumpBtnText}>{text}</Text>
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      {/* An invitation, not a form field: the party size is the headline, the two round
          controls sit either side of it, and the ten-at-a-time shortcuts read as words. */}
      <Text style={styles.lead}>A table for</Text>
      <View style={styles.row}>
        {stepBtn(-1, `Decrease ${accessibilityLabelPrefix.toLowerCase()} by 1`, 'minus')}
        <View style={styles.fieldWrap}>
          <TextInput
            accessibilityLabel={`${accessibilityLabelPrefix}, ${value} guests. Type an exact number.`}
            accessibilityRole="text"
            inputMode="numeric"
            keyboardType="numeric"
            maxLength={4}
            enterKeyHint="done"
            selectTextOnFocus
            value={editing ? draft : String(value)}
            onChangeText={(t) => setDraft(t)}
            onFocus={() => {
              setEditing(true);
              setDraft(String(value));
            }}
            onBlur={() => commit(draft)}
            onSubmitEditing={() => commit(draft)}
            style={styles.countField}
          />
          {/* The rule marks the number as editable without boxing it. */}
          <View style={styles.fieldRule} />
          <Text style={styles.unit}>guests</Text>
        </View>
        {stepBtn(1, `Increase ${accessibilityLabelPrefix.toLowerCase()} by 1`, 'plus')}
      </View>
      <View style={styles.rowSecondary}>
        {jumpBtn(-10, `Decrease ${accessibilityLabelPrefix.toLowerCase()} by 10`, '\u2212 10')}
        {jumpBtn(10, `Increase ${accessibilityLabelPrefix.toLowerCase()} by 10`, '+ 10')}
      </View>
      <Text style={styles.bounds}>
        {min}–{max} guests accepted. Type an exact count, or move ten at a time.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: tokens.spacing.sm,
    paddingVertical: tokens.spacing.xs
  },
  lead: {
    ...tokens.type.label,
    color: tokens.colors.brand,
    textAlign: 'center'
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacing.md
  },
  rowSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacing.sm,
    marginTop: 2
  },
  fieldWrap: {
    alignItems: 'center',
    minWidth: 120
  },
  countField: {
    // The typed count is the strongest element: 46 dp tabular figures on paper, no border, no
    // fill block. A 56 dp touch target, centred on its own rule.
    ...tokens.type.numericLarge,
    fontSize: 46,
    lineHeight: 54,
    minWidth: 120,
    minHeight: 56,
    textAlign: 'center',
    textAlignVertical: 'center',
    color: tokens.colors.textPrimary,
    backgroundColor: 'transparent',
    paddingHorizontal: 4,
    paddingVertical: 0
  },
  fieldRule: {
    backgroundColor: tokens.colors.brand,
    borderRadius: 1,
    height: 2,
    marginTop: 2,
    width: 84
  },
  unit: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary,
    marginTop: 4
  },
  stepBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: tokens.touchTargetMin,
    minWidth: tokens.touchTargetMin,
    height: 52,
    width: 52,
    borderRadius: 26,
    backgroundColor: tokens.colors.paper,
    borderWidth: 1.5,
    borderColor: tokens.colors.brand
  },
  stepBtnPressed: {
    backgroundColor: tokens.colors.brandSubtle
  },
  stepBtnDisabled: {
    opacity: 0.4
  },
  jumpBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: tokens.touchTargetMin,
    paddingHorizontal: tokens.spacing.md,
    borderRadius: tokens.radius.md,
    backgroundColor: tokens.colors.surface,
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong
  },
  jumpBtnPressed: {
    backgroundColor: tokens.colors.pressOverlay
  },
  jumpBtnText: {
    ...tokens.type.control,
    color: tokens.colors.textPrimary
  },
  bounds: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary,
    textAlign: 'center'
  }
});
