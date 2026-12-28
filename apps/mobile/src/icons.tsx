/**
 * CaterCube line-icon family (UX finishing pass).
 *
 * The app ships no icon package; these primitives-based line icons are the installed icon family
 * for this pass: one visual language - 24dp optical size, ~2dp stroke, round caps, drawn with View
 * borders on a square grid. No new runtime dependency (react-native-svg is not installed), no
 * emoji, no filled blobs, no gradients. Every icon is decorative by default: adjacent text names
 * the content and the shapes carry no accessibility label.
 */
import React from 'react';
import { StyleSheet, View } from 'react-native';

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
  | 'check'
  | 'chevron';

export interface LineIconProps {
  name: LineIconName;
  size?: number;
  color: string;
}

export function LineIcon({ name, size = 22, color }: LineIconProps): React.JSX.Element {
  const stroke = Math.max(1.6, size * 0.09); // ~2dp at 22
  const half = size / 2;
  const styles = StyleSheet.create({
    wrap: { width: size, height: size, alignItems: 'center', justifyContent: 'center' },
    row: { position: 'absolute', backgroundColor: color, borderRadius: stroke },
    col: { position: 'absolute', backgroundColor: color, borderRadius: stroke },
    dot: { position: 'absolute', borderRadius: size, backgroundColor: color },
    arc: { position: 'absolute', borderWidth: stroke, borderColor: color }
  });
  const ring = (inset: number, radius: number) => ({
    position: 'absolute' as const,
    top: inset,
    left: inset,
    width: size - inset * 2,
    height: size - inset * 2,
    borderWidth: stroke,
    borderColor: color,
    borderRadius: radius
  });
  return (
    <View style={styles.wrap} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {name === 'calendar' ? (
        <>
          <View style={{ width: size * 0.78, height: size * 0.78, borderWidth: stroke, borderColor: color, borderRadius: size * 0.19 }} />
          <View style={[styles.row, { top: size * 0.22, left: size * 0.11, width: size * 0.78, height: stroke }]} />
          <View style={[styles.col, { top: size * 0.13, left: size * 0.28, width: stroke, height: size * 0.13 }]} />
          <View style={[styles.col, { top: size * 0.13, left: size * 0.68, width: stroke, height: size * 0.13 }]} />
        </>
      ) : null}
      {name === 'shield' ? (
        <>
          <View style={[styles.arc, { top: size * 0.1, left: size * 0.19, width: size * 0.62, height: size * 0.5, borderBottomLeftRadius: size * 0.31, borderBottomRightRadius: size * 0.31, borderTopLeftRadius: size * 0.09, borderTopRightRadius: size * 0.09 }]} />
          <View style={[styles.col, { top: size * 0.62, left: half - stroke / 2, width: stroke, height: size * 0.16 }]} />
          <View style={[styles.row, { top: size * 0.76, left: half - size * 0.09, width: size * 0.18, height: stroke }]} />
        </>
      ) : null}
      {name === 'send' ? (
        <>
          <View style={[styles.row, { top: size * 0.16, left: size * 0.2, width: size * 0.62, height: stroke, transform: [{ rotate: '-18deg' }] }]} />
          <View style={[styles.row, { top: size * 0.36, left: size * 0.2, width: size * 0.62, height: stroke, transform: [{ rotate: '18deg' }] }]} />
        </>
      ) : null}
      {name === 'route' ? (
        <>
          <View style={ring(size * 0.06, size)} />
          <View style={[styles.dot, { top: size * 0.12, left: size * 0.12, width: size * 0.16, height: size * 0.16 }]} />
          <View style={[styles.dot, { bottom: size * 0.12, right: size * 0.12, width: size * 0.16, height: size * 0.16 }]} />
        </>
      ) : null}
      {name === 'guests' ? (
        <>
          <View style={[styles.arc, { top: size * 0.1, left: size * 0.28, width: size * 0.44, height: size * 0.44, borderRadius: size * 0.22 }]} />
          <View style={[styles.row, { top: size * 0.62, left: size * 0.12, width: size * 0.76, height: stroke, borderRadius: stroke }]} />
          <View style={[styles.col, { top: size * 0.4, left: half - stroke / 2, width: stroke, height: size * 0.22 }]} />
        </>
      ) : null}
      {name === 'venue' ? (
        <>
          <View style={[styles.arc, { top: size * 0.08, left: size * 0.16, width: size * 0.68, height: size * 0.58, borderBottomLeftRadius: size * 0.34, borderBottomRightRadius: size * 0.34 }]} />
          <View style={[styles.dot, { top: size * 0.3, left: half - size * 0.09, width: size * 0.18, height: size * 0.18 }]} />
        </>
      ) : null}
      {name === 'cloche' ? (
        <>
          <View style={[styles.arc, { top: size * 0.32, left: size * 0.12, width: size * 0.76, height: size * 0.48, borderBottomLeftRadius: size * 0.38, borderBottomRightRadius: size * 0.38, borderBottomWidth: 0 }]} />
          <View style={[styles.row, { top: size * 0.8, left: size * 0.06, width: size * 0.88, height: stroke }]} />
          <View style={[styles.dot, { top: size * 0.2, left: half - stroke / 2, width: stroke * 1.6, height: stroke * 1.6 }]} />
        </>
      ) : null}
      {name === 'plate' ? (
        <>
          <View style={ring(size * 0.05, size)} />
          <View style={ring(size * 0.27, size)} />
        </>
      ) : null}
      {name === 'utensils' ? (
        <>
          <View style={[styles.col, { top: size * 0.14, left: size * 0.24, width: stroke, height: size * 0.72 }]} />
          <View style={[styles.arc, { top: size * 0.12, left: size * 0.16, width: size * 0.16, height: size * 0.24, borderRadius: size * 0.08 }]} />
          <View style={[styles.col, { top: size * 0.14, left: size * 0.64, width: stroke, height: size * 0.72 }]} />
          <View style={[styles.row, { top: size * 0.12, left: size * 0.6, width: size * 0.16, height: stroke }]} />
        </>
      ) : null}
      {name === 'check' ? (
        <>
          <View style={[styles.row, { top: size * 0.46, left: size * 0.16, width: size * 0.26, height: stroke, transform: [{ rotate: '45deg' }] }]} />
          <View style={[styles.row, { top: size * 0.4, left: size * 0.36, width: size * 0.5, height: stroke, transform: [{ rotate: '-45deg' }] }]} />
        </>
      ) : null}
      {name === 'chevron' ? (
        <>
          <View style={[styles.row, { top: size * 0.3, left: size * 0.44, width: size * 0.28, height: stroke, transform: [{ rotate: '45deg' }] }]} />
          <View style={[styles.row, { top: size * 0.5, left: size * 0.44, width: size * 0.28, height: stroke, transform: [{ rotate: '-45deg' }] }]} />
        </>
      ) : null}
    </View>
  );
}
