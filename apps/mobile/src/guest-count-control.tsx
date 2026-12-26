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

  const stepBtn = (delta: number, label: string, glyphs: 'minus' | 'plus', secondary?: boolean) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={secondary ? false : delta < 0 ? value <= min : value >= max}
      onPress={() => step(delta)}
      style={({ pressed }) => [
        styles.stepBtn,
        secondary ? styles.stepBtnSecondary : styles.stepBtnPrimary,
        pressed && (secondary ? styles.stepBtnPressedSecondary : styles.stepBtnPressedPrimary),
        (secondary ? false : delta < 0 ? value <= min : value >= max) && styles.stepBtnDisabled
      ]}
    >
      <Icon
        name={glyphs}
        size={16}
        color={
          secondary
            ? tokens.colors.textPrimary
            : tokens.colors.textOnBrand
        }
      />
      <Text
        style={[
          styles.stepBtnText,
          secondary ? styles.stepBtnTextSecondary : styles.stepBtnTextPrimary
        ]}
      >
        {Math.abs(delta)}
      </Text>
    </Pressable>
  );

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        {stepBtn(-1, `Decrease ${accessibilityLabelPrefix.toLowerCase()} by 1`, 'minus')}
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
        {stepBtn(1, `Increase ${accessibilityLabelPrefix.toLowerCase()} by 1`, 'plus')}
      </View>
      <View style={styles.rowSecondary}>
        {stepBtn(-10, `Decrease ${accessibilityLabelPrefix.toLowerCase()} by 10`, 'minus', true)}
        {stepBtn(10, `Increase ${accessibilityLabelPrefix.toLowerCase()} by 10`, 'plus', true)}
      </View>
      <Text style={styles.bounds}>
        {min}–{max} guests. Tap the number to type an exact count; −10 and +10 move it quickly.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: tokens.spacing.sm
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacing.sm
  },
  rowSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: tokens.spacing.sm,
    marginTop: 2
  },
  countField: {
    // The tappable/typed count — the biggest number on the step, visibly a field.
    ...tokens.type.numericLarge,
    fontSize: 24,
    lineHeight: 30,
    minWidth: 104,
    minHeight: 56,
    textAlign: 'center',
    textAlignVertical: 'center',
    color: tokens.colors.textPrimary,
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.borderStrong,
    borderWidth: 1,
    borderRadius: tokens.radius.md,
    paddingHorizontal: 8,
    paddingVertical: 8
  },
  stepBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minHeight: 56,
    minWidth: tokens.touchTargetMin,
    paddingHorizontal: 10,
    borderRadius: tokens.radius.md
  },
  stepBtnPrimary: {
    backgroundColor: tokens.colors.brand
  },
  stepBtnSecondary: {
    backgroundColor: tokens.colors.surface,
    borderWidth: 1,
    borderColor: tokens.colors.borderStrong
  },
  stepBtnPressedPrimary: {
    backgroundColor: tokens.colors.brandPressed
  },
  stepBtnPressedSecondary: {
    backgroundColor: tokens.colors.pressOverlay
  },
  stepBtnDisabled: {
    opacity: 0.4
  },
  stepBtnText: {
    ...tokens.type.control,
    fontSize: 14
  },
  stepBtnTextPrimary: {
    color: tokens.colors.textOnBrand
  },
  stepBtnTextSecondary: {
    color: tokens.colors.textPrimary
  },
  bounds: {
    ...tokens.type.caption,
    color: tokens.colors.textSecondary,
    textAlign: 'center'
  }
});
