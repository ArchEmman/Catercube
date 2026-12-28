/**
 * CaterCube icon family — one hand-built, flow-drawn set (session 44).
 *
 * Rules this file follows:
 *   · **No boxes.** An icon is a drawing, not a glyph inside a plate. Call sites place the icon
 *     inline with text or in open space; they do not wrap it in a bordered square.
 *   · **Flow drawing only** — rows, columns and borders. No `position: absolute`, no icon font, no
 *     SVG dependency. That keeps the same pixels on native, react-native-web, and the static
 *     evidence rasteriser (which drops absolute positioning), and it keeps every glyph legible at
 *     14–24 dp.
 *   · **One stroke weight** per size, inherited from the `strokeWidth` prop, and `color` inherited
 *     from the caller so a glyph can sit on paper, on the dark field, or inside a status row.
 *   · Icon meaning is never carried by the glyph alone: every icon in this app sits beside a word.
 */
import React from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';

export type IconName =
  | 'check'
  | 'chevron'
  | 'plus'
  | 'minus'
  | 'ring'
  | 'dot'
  | 'bang'
  /* Navigation + structure */
  | 'calendar'
  | 'store'
  | 'doc'
  | 'list'
  | 'pot'
  | 'box'
  /* Catering + facts (session 44) */
  | 'people'
  | 'pin'
  | 'send'
  | 'route'
  | 'cloche'
  | 'shield'
  | 'plate'
  | 'cutlery';

const fill = (color: string, w: number, h: number, extra: ViewStyle = {}): ViewStyle => ({
  width: w,
  height: h,
  backgroundColor: color,
  borderRadius: Math.min(w, h) / 2,
  ...extra
});

const ring = (color: string, w: number, h: number, stroke: number, extra: ViewStyle = {}): ViewStyle => ({
  width: w,
  height: h,
  borderWidth: stroke,
  borderColor: color,
  borderRadius: Math.min(w, h) / 2,
  ...extra
});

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
  const s = strokeWidth;
  const base = {
    accessibilityElementsHidden: true,
    importantForAccessibility: 'no-hide-descendants' as const
  };

  switch (name) {
    /* ---------------- primitives ---------------- */
    case 'ring':
      return <View {...base} style={[box, ring(color, size * 0.72, size * 0.72, s), style]} />;
    case 'dot':
      return (
        <View {...base} style={[box, style]}>
          <View style={fill(color, size * 0.34, size * 0.34)} />
        </View>
      );
    case 'minus':
      return (
        <View {...base} style={[box, style]}>
          <View style={fill(color, size * 0.66, s, { borderRadius: s / 2 })} />
        </View>
      );
    case 'plus':
      return (
        <View {...base} style={[box, style]}>
          <View style={fill(color, size * 0.66, s, { borderRadius: s / 2 })} />
          <View
            style={[
              fill(color, s, size * 0.66, { borderRadius: s / 2 }),
              { marginTop: -(size * 0.66 - s) / 2 - s / 2 }
            ]}
          />
        </View>
      );
    case 'check':
      return (
        <View {...base} style={[box, style]}>
          <View
            style={{
              width: size * 0.5,
              height: size * 0.28,
              borderBottomWidth: s,
              borderRightWidth: s,
              borderColor: color,
              transform: [{ rotate: '45deg' }],
              marginTop: -size * 0.05
            }}
          />
        </View>
      );
    case 'chevron':
      return (
        <View {...base} style={[box, style]}>
          <View
            style={{
              width: size * 0.36,
              height: size * 0.36,
              borderBottomWidth: s,
              borderRightWidth: s,
              borderColor: color,
              transform: [{ rotate: '-45deg' }],
              marginLeft: -size * 0.08
            }}
          />
        </View>
      );

    /* ---------------- catering ---------------- */
    case 'cloche':
      // Serving dome: knob, bell, plate, foot. The app's signature catering mark.
      return (
        <View {...base} style={[box, style]}>
          <View style={fill(color, size * 0.16, size * 0.16, { borderRadius: size * 0.08 })} />
          <View
            style={{
              width: size * 0.74,
              height: size * 0.38,
              borderWidth: s,
              borderColor: color,
              borderBottomWidth: 0,
              borderTopLeftRadius: size * 0.37,
              borderTopRightRadius: size * 0.37,
              marginTop: size * 0.02
            }}
          />
          <View
            style={[
              fill(color, size * 0.92, s, { borderRadius: s / 2 }),
              { marginTop: size * 0.04 }
            ]}
          />
          <View
            style={[
              fill(color, size * 0.4, s, { borderRadius: s / 2, opacity: 0.7 }),
              { marginTop: size * 0.08 }
            ]}
          />
        </View>
      );
    case 'plate':
      return (
        <View {...base} style={[box, style]}>
          <View style={ring(color, size * 0.9, size * 0.9, s)}>
            <View style={ring(color, size * 0.5, size * 0.5, Math.max(1, s - 0.6))} />
          </View>
        </View>
      );
    case 'cutlery':
      // Fork tines, then a knife: three strokes read as a place setting without any curved path.
      return (
        <View {...base} style={[box, style]}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: size * 0.07 }}>
            <View style={fill(color, s * 0.8, size * 0.34, { borderRadius: s / 2 })} />
            <View style={fill(color, s * 0.8, size * 0.46, { borderRadius: s / 2 })} />
            <View style={fill(color, s * 0.8, size * 0.34, { borderRadius: s / 2 })} />
            <View style={fill(color, s, size * 0.62, { borderRadius: s / 2, marginLeft: size * 0.08 })} />
          </View>
        </View>
      );
    case 'pot':
      // A cooking pot: lid line, knob, handles, body.
      return (
        <View {...base} style={[box, style]}>
          <View style={fill(color, size * 0.18, size * 0.12, { borderRadius: size * 0.06 })} />
          <View
            style={[
              fill(color, size * 0.78, s, { borderRadius: s / 2 }),
              { marginTop: size * 0.03 }
            ]}
          />
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: size * 0.02 }}>
            <View style={fill(color, size * 0.1, s, { borderRadius: s / 2 })} />
            <View
              style={{
                width: size * 0.56,
                height: size * 0.34,
                borderWidth: s,
                borderTopWidth: 0,
                borderColor: color,
                borderBottomLeftRadius: size * 0.12,
                borderBottomRightRadius: size * 0.12
              }}
            />
            <View style={fill(color, size * 0.1, s, { borderRadius: s / 2 })} />
          </View>
        </View>
      );

    /* ---------------- facts ---------------- */
    case 'people':
      // Two heads, two shoulders. The second person is smaller: a party, not an avatar.
      return (
        <View {...base} style={[box, style]}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: size * 0.05 }}>
            <View style={ring(color, size * 0.3, size * 0.3, s)} />
            <View style={ring(color, size * 0.36, size * 0.36, s)} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: size * 0.05, marginTop: size * 0.06 }}>
            <View
              style={{
                width: size * 0.3,
                height: size * 0.16,
                borderWidth: s,
                borderBottomWidth: 0,
                borderColor: color,
                borderTopLeftRadius: size * 0.15,
                borderTopRightRadius: size * 0.15
              }}
            />
            <View
              style={{
                width: size * 0.36,
                height: size * 0.2,
                borderWidth: s,
                borderBottomWidth: 0,
                borderColor: color,
                borderTopLeftRadius: size * 0.18,
                borderTopRightRadius: size * 0.18
              }}
            />
          </View>
        </View>
      );
    case 'pin':
      // Map pin: a ringed head over a tapered point.
      return (
        <View {...base} style={[box, style]}>
          <View style={ring(color, size * 0.54, size * 0.54, s, { alignItems: 'center', justifyContent: 'center' })}>
            <View style={fill(color, size * 0.16, size * 0.16)} />
          </View>
          <View
            style={{
              width: 0,
              height: 0,
              borderLeftWidth: size * 0.16,
              borderRightWidth: size * 0.16,
              borderTopWidth: size * 0.2,
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              borderTopColor: color,
              marginTop: -size * 0.04
            }}
          />
        </View>
      );
    case 'calendar':
      // Month grid: two binding ticks, a filled header, two date marks.
      return (
        <View {...base} style={[box, style]}>
          <View style={{ flexDirection: 'row', gap: size * 0.3, marginBottom: size * 0.04 }}>
            <View style={fill(color, s, size * 0.12, { borderRadius: s / 2 })} />
            <View style={fill(color, s, size * 0.12, { borderRadius: s / 2 })} />
          </View>
          <View
            style={{
              width: size * 0.84,
              height: size * 0.7,
              borderWidth: s,
              borderColor: color,
              borderRadius: size * 0.1,
              overflow: 'hidden'
            }}
          >
            <View style={fill(color, size * 0.84, size * 0.16, { borderRadius: 0 })} />
            <View style={{ flexDirection: 'row', gap: size * 0.16, marginTop: size * 0.12, marginLeft: size * 0.14 }}>
              <View style={fill(color, size * 0.14, size * 0.14, { borderRadius: size * 0.03 })} />
              <View style={fill(color, size * 0.14, size * 0.14, { borderRadius: size * 0.03, opacity: 0.55 })} />
            </View>
          </View>
        </View>
      );
    case 'send':
      // A request leaving the frame: outlined plane head + a tail rule.
      return (
        <View {...base} style={[box, style]}>
          <View
            style={{
              width: 0,
              height: 0,
              borderTopWidth: size * 0.26,
              borderBottomWidth: size * 0.26,
              borderLeftWidth: size * 0.46,
              borderTopColor: 'transparent',
              borderBottomColor: 'transparent',
              borderLeftColor: color
            }}
          />
          <View style={[fill(color, size * 0.5, s * 0.9, { borderRadius: s / 2, opacity: 0.85 }), { marginTop: size * 0.1 }]} />
        </View>
      );
    case 'route':
      // Start dot, waypoint ring, end dot, joined by two rules: a route, not a location claim.
      return (
        <View {...base} style={[box, style]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.05 }}>
            <View style={fill(color, size * 0.2, size * 0.2)} />
            <View style={fill(color, size * 0.18, s, { borderRadius: s / 2 })} />
            <View style={ring(color, size * 0.24, size * 0.24, s)} />
            <View style={fill(color, size * 0.18, s, { borderRadius: s / 2 })} />
            <View style={fill(color, size * 0.2, size * 0.2)} />
          </View>
        </View>
      );
    case 'shield':
      // Safety brief: a shield with a read line through it — never a certification tick.
      return (
        <View {...base} style={[box, style]}>
          <View
            style={{
              width: size * 0.66,
              height: size * 0.8,
              borderWidth: s,
              borderColor: color,
              borderTopLeftRadius: size * 0.14,
              borderTopRightRadius: size * 0.14,
              borderBottomLeftRadius: size * 0.3,
              borderBottomRightRadius: size * 0.3,
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <View style={fill(color, size * 0.3, s, { borderRadius: s / 2 })} />
          </View>
        </View>
      );
    case 'store':
      // Shopfront: awning, two awning panels, counter line.
      return (
        <View {...base} style={[box, style]}>
          <View style={fill(color, size * 0.86, s, { borderRadius: s / 2 })} />
          <View style={{ flexDirection: 'row', gap: size * 0.06, marginTop: size * 0.05 }}>
            <View style={fill(color, size * 0.24, size * 0.12, { borderRadius: size * 0.03 })} />
            <View style={fill(color, size * 0.24, size * 0.12, { borderRadius: size * 0.03, opacity: 0.6 })} />
            <View style={fill(color, size * 0.24, size * 0.12, { borderRadius: size * 0.03 })} />
          </View>
          <View
            style={{
              width: size * 0.7,
              height: size * 0.34,
              borderWidth: s,
              borderTopWidth: 0,
              borderColor: color,
              marginTop: size * 0.05
            }}
          />
        </View>
      );
    case 'doc':
      // Page with a folded corner and two text rules.
      return (
        <View {...base} style={[box, style]}>
          <View
            style={{
              width: size * 0.68,
              height: size * 0.86,
              borderWidth: s,
              borderColor: color,
              borderRadius: size * 0.08,
              alignItems: 'center',
              justifyContent: 'center',
              gap: size * 0.1
            }}
          >
            <View style={fill(color, size * 0.36, s, { borderRadius: s / 2 })} />
            <View style={fill(color, size * 0.36, s, { borderRadius: s / 2, opacity: 0.6 })} />
          </View>
        </View>
      );
    case 'list':
      // Three rows: dot + rule.
      return (
        <View {...base} style={[box, style, { gap: size * 0.12 }]}>
          {[0.9, 0.7, 0.5].map((w, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.1 }}>
              <View style={fill(color, size * 0.12, size * 0.12)} />
              <View style={fill(color, size * 0.6 * w, s, { borderRadius: s / 2, opacity: i === 0 ? 1 : 0.7 })} />
            </View>
          ))}
        </View>
      );
    case 'box':
      // Crate: lid rule, body, centre seam (equipment, not a shipping claim).
      return (
        <View {...base} style={[box, style]}>
          <View style={fill(color, size * 0.86, s, { borderRadius: s / 2 })} />
          <View
            style={{
              width: size * 0.76,
              height: size * 0.56,
              borderWidth: s,
              borderTopWidth: 0,
              borderColor: color,
              borderBottomLeftRadius: size * 0.08,
              borderBottomRightRadius: size * 0.08,
              alignItems: 'center',
              marginTop: size * 0.04
            }}
          >
            <View style={[fill(color, size * 0.5, s, { borderRadius: s / 2, opacity: 0.7 }), { marginTop: size * 0.2 }]} />
          </View>
        </View>
      );
    case 'bang':
      return (
        <View {...base} style={[box, style]}>
          <View style={fill(color, size * 0.14, size * 0.5, { borderRadius: size * 0.07 })} />
          <View style={[fill(color, size * 0.14, size * 0.14), { marginTop: size * 0.1 }]} />
        </View>
      );
    default:
      return <View {...base} style={[box, style]} />;
  }
}
