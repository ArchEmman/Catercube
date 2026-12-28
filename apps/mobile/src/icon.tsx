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

export type IconName =
  | 'check'
  | 'chevron'
  | 'plus'
  | 'minus'
  | 'ring'
  | 'dot'
  | 'bang'
  /* Navigation + structure glyphs (drawn from the same stroke grid, one weight) */
  | 'calendar'
  | 'store'
  | 'doc'
  | 'list'
  | 'pot'
  | 'box'
  /* Finishing pass (session 43): people, place, request, route, service dome, safety brief. */
  | 'people'
  | 'pin'
  | 'send'
  | 'route'
  | 'cloche'
  | 'shield';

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


  if (name === 'people') {
    // Two heads and two shoulders: a party, not a single user avatar.
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: size * 0.06 }}>
          <View
            style={{
              width: size * 0.3,
              height: size * 0.3,
              borderWidth: strokeWidth,
              borderColor: color,
              borderRadius: size * 0.15
            }}
          />
          <View
            style={{
              width: size * 0.34,
              height: size * 0.34,
              borderWidth: strokeWidth,
              borderColor: color,
              borderRadius: size * 0.17
            }}
          />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: size * 0.06, marginTop: size * 0.08 }}>
          <View
            style={{
              width: size * 0.3,
              height: size * 0.2,
              borderWidth: strokeWidth,
              borderColor: color,
              borderTopLeftRadius: size * 0.15,
              borderTopRightRadius: size * 0.15
            }}
          />
          <View
            style={{
              width: size * 0.34,
              height: size * 0.24,
              borderWidth: strokeWidth,
              borderColor: color,
              borderTopLeftRadius: size * 0.17,
              borderTopRightRadius: size * 0.17
            }}
          />
        </View>
      </View>
    );
  }
  if (name === 'pin') {
    // A map pin: a square turned 45° with a solid eye, over a short stem.
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style]}
      >
        <View
          style={{
            width: size * 0.56,
            height: size * 0.56,
            borderWidth: strokeWidth,
            borderColor: color,
            borderRadius: size * 0.12,
            transform: [{ rotate: '45deg' }],
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <View
            style={{
              width: size * 0.16,
              height: size * 0.16,
              backgroundColor: color,
              borderRadius: size * 0.08
            }}
          />
        </View>
      </View>
    );
  }
  if (name === 'send') {
    // An arrow leaving the frame: request dispatched, not a live message.
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style]}
      >
        <View style={{ width: size * 0.62, height: strokeWidth, backgroundColor: color }} />
        <View
          style={{
            position: 'absolute',
            right: size * 0.12,
            width: size * 0.32,
            height: size * 0.32,
            borderTopWidth: strokeWidth,
            borderRightWidth: strokeWidth,
            borderColor: color,
            transform: [{ rotate: '45deg' }]
          }}
        />
      </View>
    );
  }
  if (name === 'route') {
    // A two-point route: origin dot, destination pin-head, one connecting elbow.
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style]}
      >
        <View
          style={{
            position: 'absolute',
            left: size * 0.24,
            top: size * 0.24,
            width: size * 0.5,
            height: size * 0.5,
            borderLeftWidth: strokeWidth,
            borderBottomWidth: strokeWidth,
            borderColor: color
          }}
        />
        <View
          style={{
            position: 'absolute',
            left: size * 0.16,
            top: size * 0.16,
            width: size * 0.24,
            height: size * 0.24,
            borderWidth: strokeWidth,
            borderColor: color,
            borderRadius: size * 0.12
          }}
        />
        <View
          style={{
            position: 'absolute',
            right: size * 0.12,
            bottom: size * 0.12,
            width: size * 0.22,
            height: size * 0.22,
            backgroundColor: color,
            borderRadius: size * 0.11
          }}
        />
      </View>
    );
  }
  if (name === 'cloche') {
    // The serving dome: a bell, a knob and a plate line. The app's strongest catering mark.
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style]}
      >
        <View
          style={{
            width: size * 0.28,
            height: size * 0.12,
            borderWidth: strokeWidth,
            borderColor: color,
            borderRadius: size * 0.06,
            marginBottom: size * 0.02
          }}
        />
        <View
          style={{
            width: size * 0.76,
            height: size * 0.4,
            borderWidth: strokeWidth,
            borderBottomWidth: 0,
            borderColor: color,
            borderTopLeftRadius: size * 0.4,
            borderTopRightRadius: size * 0.4
          }}
        />
        <View
          style={{
            width: size * 0.92,
            height: strokeWidth,
            backgroundColor: color,
            marginTop: size * 0.04
          }}
        />
      </View>
    );
  }
  if (name === 'shield') {
    // Safety brief: a shield outline with a rule through it (a read, not a certification).
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style]}
      >
        <View
          style={{
            width: size * 0.66,
            height: size * 0.78,
            borderWidth: strokeWidth,
            borderColor: color,
            borderTopLeftRadius: size * 0.1,
            borderTopRightRadius: size * 0.1,
            borderBottomLeftRadius: size * 0.3,
            borderBottomRightRadius: size * 0.3,
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <View style={{ width: size * 0.3, height: strokeWidth, backgroundColor: color }} />
        </View>
      </View>
    );
  }

  if (name === 'calendar') {
    // A month grid, not a page: frame + header rule + two date marks.
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style]}
      >
        <View
          style={{
            width: size * 0.84,
            height: size * 0.76,
            borderWidth: strokeWidth,
            borderColor: color,
            borderRadius: size * 0.14,
            overflow: 'hidden'
          }}
        >
          <View style={{ height: size * 0.2, backgroundColor: color }} />
          <View
            style={{
              flexDirection: 'row',
              gap: size * 0.13,
              paddingTop: size * 0.15,
              paddingLeft: size * 0.13
            }}
          >
            <View style={{ width: size * 0.11, height: size * 0.11, backgroundColor: color }} />
            <View style={{ width: size * 0.11, height: size * 0.11, backgroundColor: color }} />
          </View>
        </View>
      </View>
    );
  }
  if (name === 'store') {
    // Awning over a shopfront: three canopy segments, body, door.
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style]}
      >
        <View style={{ flexDirection: 'row', gap: size * 0.04 }}>
          {[0, 1, 2].map((i) => (
            <View
              key={i}
              style={{
                width: size * 0.26,
                height: size * 0.2,
                backgroundColor: color,
                borderTopLeftRadius: i === 0 ? size * 0.1 : 0,
                borderTopRightRadius: i === 2 ? size * 0.1 : 0
              }}
            />
          ))}
        </View>
        <View
          style={{
            width: size * 0.84,
            height: size * 0.46,
            borderWidth: strokeWidth,
            borderTopWidth: 0,
            borderColor: color,
            borderBottomLeftRadius: size * 0.08,
            borderBottomRightRadius: size * 0.08,
            marginTop: -strokeWidth / 2,
            justifyContent: 'flex-end',
            alignItems: 'center'
          }}
        >
          <View
            style={{
              width: size * 0.24,
              height: size * 0.24,
              borderWidth: strokeWidth,
              borderBottomWidth: 0,
              borderColor: color
            }}
          />
        </View>
      </View>
    );
  }
  if (name === 'doc') {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style]}
      >
        <View
          style={{
            width: size * 0.72,
            height: size * 0.86,
            borderWidth: strokeWidth,
            borderColor: color,
            borderRadius: size * 0.1,
            paddingTop: size * 0.24,
            paddingHorizontal: size * 0.12,
            gap: size * 0.11
          }}
        >
          <View style={{ height: strokeWidth, backgroundColor: color, width: '100%' }} />
          <View style={{ height: strokeWidth, backgroundColor: color, width: '62%' }} />
        </View>
      </View>
    );
  }
  if (name === 'list') {
    // Three rows of decreasing length — a schedule, not a hamburger.
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style, { gap: size * 0.16 }]}
      >
        <View style={{ width: size * 0.86, height: strokeWidth, backgroundColor: color }} />
        <View style={{ width: size * 0.64, height: strokeWidth, backgroundColor: color }} />
        <View style={{ width: size * 0.44, height: strokeWidth, backgroundColor: color }} />
      </View>
    );
  }
  if (name === 'pot') {
    // Kitchen pot: lid line, body, base — the kitchens surface.
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style]}
      >
        <View style={{ width: size * 0.5, height: strokeWidth, backgroundColor: color }} />
        <View
          style={{
            width: size * 0.86,
            height: size * 0.5,
            borderWidth: strokeWidth,
            borderTopWidth: 0,
            borderColor: color,
            borderBottomLeftRadius: size * 0.16,
            borderBottomRightRadius: size * 0.16
          }}
        />
      </View>
    );
  }
  if (name === 'box') {
    // Equipment case: lid seam and centre flap.
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[box, style]}
      >
        <View
          style={{
            width: size * 0.84,
            height: size * 0.68,
            borderWidth: strokeWidth,
            borderColor: color,
            borderRadius: size * 0.08,
            overflow: 'hidden'
          }}
        >
          <View style={{ marginTop: size * 0.2, height: strokeWidth, backgroundColor: color }} />
          <View
            style={{
              alignSelf: 'center',
              width: strokeWidth,
              height: size * 0.2,
              backgroundColor: color
            }}
          />
        </View>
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
