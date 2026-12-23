/**
 * CaterCube icon family — one geometric, View-drawn set at a single stroke weight.
 *
 * No icon-font or SVG dependency (the app ships neither): every glyph is built from
 * Views so it renders identically on native and react-native-web, scales with the
 * `size` prop, and inherits `color`. Used for meaning-bearing glyphs only (progress
 * checks, chevrons, steppers); text labels always accompany status meaning — the icon
 * is never the only cue.
 */
import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

export type IconName = 'check' | 'chevron' | 'plus' | 'minus' | 'ring' | 'dot' | 'bang';

export function Icon({
  name,
  size = 16,
  color = '#17181c',
  strokeWidth = 2,
  style
}: {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  style?: StyleProp<ViewStyle>;
}): React.JSX.Element {
  const box: ViewStyle = { width: size, height: size, alignItems: 'center', justifyContent: 'center' };

  if (name === 'ring') {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, { borderWidth: strokeWidth, borderColor: color, borderRadius: size / 2 }, style]}
      />
    );
  }
  if (name === 'dot') {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style]}
      >
        <View style={{ width: size * 0.55, height: size * 0.55, backgroundColor: color, borderRadius: size }} />
      </View>
    );
  }
  if (name === 'check') {
    // L-shaped corner rotated 45° — the standard geometric tick.
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style]}
      >
        <View
          style={{
            width: size * 0.52,
            height: size * 0.28,
            borderBottomWidth: strokeWidth,
            borderRightWidth: strokeWidth,
            borderColor: color,
            transform: [{ rotate: '45deg' }],
            marginTop: -size * 0.06
          }}
        />
      </View>
    );
  }
  if (name === 'chevron') {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style]}
      >
        <View
          style={{
            width: size * 0.38,
            height: size * 0.38,
            borderBottomWidth: strokeWidth,
            borderRightWidth: strokeWidth,
            borderColor: color,
            transform: [{ rotate: '-45deg' }],
            marginLeft: -size * 0.1
          }}
        />
      </View>
    );
  }
  if (name === 'minus' || name === 'plus') {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style]}
      >
        <View style={{ width: size * 0.62, height: strokeWidth, backgroundColor: color }} />
        {name === 'plus' ? (
          <View
            style={{
              position: 'absolute',
              width: strokeWidth,
              height: size * 0.62,
              backgroundColor: color
            }}
          />
        ) : null}
      </View>
    );
  }
  // bang — warning glyph: stem + dot.
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[box, style]}
    >
      <View style={{ width: strokeWidth, height: size * 0.4, backgroundColor: color, marginTop: -size * 0.12 }} />
      <View
        style={{
          position: 'absolute',
          bottom: size * 0.14,
          width: strokeWidth,
          height: strokeWidth,
          backgroundColor: color,
          borderRadius: strokeWidth
        }}
      />
    </View>
  );
}
