/**
 * The CaterCube "setting" motif (Session 40).
 *
 * A single, composed ornament — not a scatter of icons. The vocabulary is three catering marks
 * drawn from the same stroke grid as the icon family: a plate (ring), a glass (smaller ring on a
 * stem), and a place marker (short rule). They repeat in a strict rhythm — plate, cutlery rule,
 * glass — so the band reads as a laid table seen edge-on: a frieze, the way a menu card or a
 * place setting is bordered in print.
 *
 * Rules for use:
 *   one frieze per screen, always horizontal, always at a surface edge (never behind text);
 *   one rule glyph as a section divider; nowhere else.
 * Drawn with Views only (no SVG dependency), at 1 dp stroke, in a low-contrast line tone, so it can
 * never be mistaken for content or for a status colour.
 */
import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { tokens } from './tokens';

function mark(tone: 'light' | 'dark') {
  // On the deep field the ornament takes the brand's own lilac at decorative weight (6.76:1 on
  // ink): a composed edge, never loud enough to read as status.
  return tone === 'dark' ? tokens.colors.brandBright : tokens.colors.border;
}

/** A ring: the plate, and (smaller) the glass bowl. */
function Ring({
  size,
  color,
  strokeWidth = 1
}: {
  size: number;
  color: string;
  strokeWidth?: number;
}): React.JSX.Element {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: strokeWidth,
        borderColor: color
      }}
    />
  );
}

/** One laid place: plate dot · cutlery rule · glass dot. */
function PlaceSetting({ tone }: { tone: 'light' | 'dark' }): React.JSX.Element {
  const color = mark(tone);
  return (
    <View style={styles.place} accessibilityElementsHidden importantForAccessibility="no">
      <View style={[styles.plate, { backgroundColor: color }]} />
      <View style={[styles.cutlery, { backgroundColor: color }]} />
      <View style={[styles.glassDot, { backgroundColor: color }]} />
    </View>
  );
}

/**
 * The frieze itself: a repeating row of place settings, clipped by its container so it always ends
 * flush with the surface it belongs to (no half-places, no ragged edge).
 */
export function SettingFrieze({
  tone = 'light',
  count = 6,
  style
}: {
  tone?: 'light' | 'dark';
  count?: number;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  return (
    <View
      style={[styles.frieze, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      {Array.from({ length: count }).map((_, i) => (
        <PlaceSetting key={i} tone={tone} />
      ))}
    </View>
  );
}

/** A divider: one place setting centred between two hairlines. */
export function MotifRule({
  tone = 'light',
  style
}: {
  tone?: 'light' | 'dark';
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const color = mark(tone);
  return (
    <View
      style={[styles.rule, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    >
      <View style={[styles.ruleLine, { backgroundColor: color }]} />
      <PlaceSetting tone={tone} />
      <View style={[styles.ruleLine, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  frieze: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    overflow: 'hidden',
    height: 20,
    alignSelf: 'stretch',
    gap: 18
  },
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5
  },
  plate: {
    width: 6,
    height: 6,
    borderRadius: 3
  },
  cutlery: {
    width: 1,
    height: 11,
    opacity: 0.9
  },
  glassDot: {
    width: 3,
    height: 3,
    borderRadius: 2
  },
  rule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    alignSelf: 'stretch'
  },
  ruleLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth
  }
});
