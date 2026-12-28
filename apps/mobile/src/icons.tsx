/**
 * CaterCube line-icon family (UX finishing candidate).
 *
 * Icons are pre-rendered PNGs generated from one SVG source (.rendercheck/gen-line-icons.mjs):
 * 24-unit grid, 1.8 stroke, round caps. Each icon is available in four tones that match the
 * design tokens. No runtime icon dependency. Icons are decorative: adjacent text names the content,
 * so the image is hidden from assistive technology.
 */
import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { LINE_ICON_ASSETS } from './line-icon-assets';

export type LineIconName =
  | 'calendar'
  | 'shield'
  | 'send'
  | 'route'
  | 'guests'
  | 'venue'
  | 'cloche'
  | 'plate'
  | 'utensils'
  | 'box'
  | 'check'
  | 'chevron';

/** accent = burnt orange (selected/done/current), muted = secondary text, ink = primary text, light = on dark. */
export type LineIconTone = 'accent' | 'muted' | 'ink' | 'light';

export interface LineIconProps {
  name: LineIconName;
  size?: number;
  tone: LineIconTone;
}

export function LineIcon({ name, size = 22, tone }: LineIconProps): React.JSX.Element {
  const source = LINE_ICON_ASSETS[`${name}-${tone}` as keyof typeof LINE_ICON_ASSETS];
  return (
    <View style={[styles.wrap, { width: size, height: size }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={source} style={{ width: size, height: size }} accessibilityIgnoresInvertColors />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' }
});
