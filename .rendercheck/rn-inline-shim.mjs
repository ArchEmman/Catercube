/**
 * Inline-style React Native shim for render evidence (replaces the react-native-web alias).
 *
 * Why: react-native-web's server render emits atomic CSS *class names* without shipping the
 * stylesheet, so the static HTML had structure but no styling outside a live browser — the owner
 * saw a blank page. This shim maps the RN primitives to plain DOM with the SAME style objects
 * flattened to inline styles, so the real components render fully styled anywhere, and the DOM
 * can be rasterized to PNG without a browser. It is presentational only: no gestures, no native
 * layout. Accessibility props are MAPPED to their DOM/ARIA equivalents (accessibilityRole → role,
 * accessibilityLabel → aria-label, …) so static evidence carries real accessible names and roles —
 * React 19 drops unknown camelCase props on plain DOM elements, so pass-through alone would
 * silently lose every accessible name.
 */

import React, { createContext, useContext } from 'react';

const NO_PX = new Set([
  'flex', 'flexGrow', 'flexShrink', 'opacity', 'zIndex', 'aspectRatio', 'fontWeight'
]);
const SHADOW_KEYS = new Set(['shadowColor', 'shadowRadius', 'shadowOffset', 'shadowOpacity']);

/** RN logical padding/margin shorthands → CSS sides. */
const EXPAND = {
  paddingHorizontal: ['paddingLeft', 'paddingRight'],
  paddingVertical: ['paddingTop', 'paddingBottom'],
  marginHorizontal: ['marginLeft', 'marginRight'],
  marginVertical: ['marginTop', 'marginBottom']
};

function toCss(style) {
  if (!style) return undefined;
  const list = Array.isArray(style) ? style : [style];
  const out = {};
  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue;
    for (const [key, value] of Object.entries(entry)) {
      if (value === undefined || value === null) continue;
      if (SHADOW_KEYS.has(key)) continue;
      const px = typeof value === 'number' && !NO_PX.has(key);
      const formatted = px ? `${value}px` : value;
      if (key === 'transform' && Array.isArray(value)) {
        out.transform = value
          .map((entry) => {
            const [name, raw] = Object.entries(entry)[0] ?? [];
            if (name === undefined) return '';
            let unit = '';
            let val = raw;
            if (name === 'rotate' && typeof raw === 'number') unit = 'deg';
            if (['translateX', 'translateY', 'translateZ'].includes(name) && typeof raw === 'number') unit = 'px';
            const v = typeof raw === 'number' && !NO_PX.has(name) && unit === '' && name !== 'scale' ? raw : raw;
            void v;
            return `${name}(${typeof raw === 'number' ? raw : raw}${unit})`;
          })
          .filter((x) => x.length > 0)
          .join(' ');
        continue;
      }
      if (EXPAND[key]) {
        for (const side of EXPAND[key]) out[side] = formatted;
        continue;
      }
      out[key] = formatted;
    }
  }
  // CSS defaults to border-style:none — a width without a style draws nothing in a browser.
  // Per-side styles ONLY: setting the shorthand here would give the other three sides the
  // `medium` default width in currentColor (the bogus black boxes the owner saw).
  const sideStyleMap = {
    borderTopWidth: 'borderTopStyle',
    borderBottomWidth: 'borderBottomStyle',
    borderLeftWidth: 'borderLeftStyle',
    borderRightWidth: 'borderRightStyle',
    borderWidth: 'borderStyle'
  };
  for (const [widthKey, styleKey] of Object.entries(sideStyleMap)) {
    if (out[widthKey] !== undefined && out[widthKey] !== '0px' && out[styleKey] === undefined) {
      out[styleKey] = 'solid';
    }
  }
  return out;
}

const viewBase = {
  boxSizing: 'border-box',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'stretch',
  alignContent: 'flex-start',
  flexShrink: 0,
  position: 'relative',
  minHeight: 0
};

const blockTextBase = {
  boxSizing: 'border-box',
  margin: 0,
  whiteSpace: 'pre-wrap',
  overflowWrap: 'break-word',
  flexShrink: 0,
  position: 'relative'
};

/** True while rendering inside another <Text>, so nested text stays on the same line. */
const InTextContext = createContext(false);

/** RN accessibilityRole → ARIA role. `null` = no DOM equivalent (prop dropped). */
const ROLE_MAP = {
  header: 'heading',
  none: 'presentation',
  text: null
};

/**
 * Convert React Native accessibility props to DOM attributes (react-native-web does the same in
 * the live bundle; the static shim must too, or evidence pages lose every accessible name).
 * RN-only props with no DOM meaning are dropped instead of leaking into the markup.
 */
function stripProps(rest) {
  const out = {};
  for (const [key, value] of Object.entries(rest ?? {})) {
    if (key === 'numberOfLines' || key === 'ellipsizeMode' || key === 'key') continue;
    if (value === undefined || value === null) continue;
    switch (key) {
      case 'accessibilityRole': {
        const role = Object.prototype.hasOwnProperty.call(ROLE_MAP, value)
          ? ROLE_MAP[value]
          : value;
        if (role) out.role = role;
        break;
      }
      case 'accessibilityLabel':
        out['aria-label'] = value;
        break;
      case 'accessibilityHint':
        out['aria-description'] = value;
        break;
      case 'accessibilityLiveRegion':
        out['aria-live'] = value;
        break;
      case 'accessibilityElementsHidden':
        if (value) out['aria-hidden'] = 'true';
        break;
      case 'importantForAccessibility':
        if (value === 'no' || value === 'no-hide-descendants' || value === 'hide-descendants') {
          out['aria-hidden'] = 'true';
        }
        break;
      case 'accessibilityState': {
        if (value === null || typeof value !== 'object') break;
        if (value.disabled) out.disabled = true;
        if (value.checked !== undefined && value.checked !== null) out['aria-checked'] = value.checked;
        if (value.selected !== undefined && value.selected !== null) out['aria-selected'] = value.selected;
        if (value.busy !== undefined && value.busy !== null) out['aria-busy'] = value.busy;
        if (value.expanded !== undefined && value.expanded !== null) out['aria-expanded'] = value.expanded;
        break;
      }
      case 'accessibilityValue': {
        if (value === null || typeof value !== 'object') break;
        if (value.text !== undefined && value.text !== null) out['aria-valuetext'] = value.text;
        if (value.now !== undefined && value.now !== null) out['aria-valuenow'] = value.now;
        if (value.min !== undefined && value.min !== null) out['aria-valuemin'] = value.min;
        if (value.max !== undefined && value.max !== null) out['aria-valuemax'] = value.max;
        break;
      }
      case 'accessible':
        break;
      default:
        out[key] = value;
    }
  }
  return out;
}

export function View({ style, children, ...rest }) {
  return React.createElement(
    'div',
    { ...stripProps(rest), style: { ...viewBase, ...toCss(style) } },
    children
  );
}

export function Text({ style, children, ...rest }) {
  const inline = useContext(InTextContext);
  const css = inline ? { ...toCss(style) } : { ...blockTextBase, ...toCss(style) };
  const tag = inline ? 'span' : 'div';
  return React.createElement(
    tag,
    { ...stripProps(rest), style: css },
    React.createElement(InTextContext.Provider, { value: true }, children)
  );
}

export function Pressable({ style, children, onPress, ...rest }) {
  const resolved = typeof style === 'function' ? style({ pressed: false }) : style;
  return React.createElement(
    'div',
    {
      ...stripProps(rest),
      style: { ...viewBase, cursor: 'pointer', ...toCss(resolved) },
      'data-pressable': 'true'
    },
    children
  );
}

export function ScrollView({ style, contentContainerStyle, children, ...rest }) {
  return React.createElement(
    'div',
    { ...stripProps(rest), style: { ...viewBase, flex: 1, overflow: 'hidden', ...toCss(style) } },
    React.createElement(
      'div',
      { style: { ...viewBase, ...toCss(contentContainerStyle) } },
      children
    )
  );
}

export function SafeAreaView({ style, children, ...rest }) {
  return React.createElement(View, { ...stripProps(rest), style }, children);
}

export function Image({ source, style, ...rest }) {
  const uri = typeof source === 'object' && source !== null ? source.uri : undefined;
  const css = toCss(style) ?? {};
  // RN resizeMode → CSS object-fit, so evidence images letterbox exactly as native does.
  const resizeMode = style && !Array.isArray(style) ? style.resizeMode : undefined;
  if (resizeMode) css.objectFit = resizeMode === 'contain' ? 'contain' : resizeMode === 'cover' ? 'cover' : 'fill';
  else if (css.width && css.height) css.objectFit = 'contain';
  return React.createElement('img', { ...stripProps(rest), src: uri, alt: '', style: css });
}

/**
 * ImageBackground for evidence renders: the RN contract is "children laid over an image", so the
 * shim emits a relative box, an absolutely-filled <img> behind, and the children in a flex wrapper
 * above it. Keeps the rasterizer honest about the spatial treatment (scrim, hero photo).
 */
export function ImageBackground({ source, style, children, ...rest }) {
  // Evidence note: this shim cannot composite an absolutely-positioned image under flowing text,
  // so it hands the rasterizer the photograph as a declared backdrop (`data-backdrop-src`) and
  // lays out only the children. The rasterizer paints the backdrop first, then the scrim, then the
  // text — the same paint order the browser produces. The product still ships RN's real
  // ImageBackground; this is evidence plumbing, not the app.
  const src = typeof source === 'object' && source !== null ? source.uri : undefined;
  return React.createElement(
    'div',
    {
      ...stripProps(rest),
      'data-backdrop-src': src,
      style: { position: 'relative', overflow: 'hidden', display: 'flex', flexDirection: 'column', ...(toCss(style) ?? {}) }
    },
    children
  );
}

export function TextInput({ value, style, accessibilityLabel, ...rest }) {
  // Evidence plumbing: the static rasteriser cannot paint a real <input>'s value, so a text field
  // renders as a label showing the current value. The live bundle uses react-native-web's real
  // TextInput — typing, clamping and focus behaviour are unchanged there.
  return React.createElement(
    'div',
    {
      ...stripProps(rest),
      'aria-label': accessibilityLabel,
      'data-text-input': 'true',
      style: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...(toCss(style) ?? {})
      }
    },
    String(value ?? '')
  );
}

/**
 * Static evidence renders never run refs or effects, so handle lookup is a no-op here; the
 * live bundle uses react-native-web's real findNodeHandle.
 */
export function findNodeHandle() {
  return null;
}

export function ActivityIndicator() {
  // Not rendered by the evidence pages; exported so importing modules resolve.
  return null;
}

export const Platform = {
  OS: 'web',
  select: (options) => options?.web ?? options?.default
};

export function StatusBar() {
  // No status bar in a DOM raster; the header inset already models the reserved space.
  return null;
}

/**
 * Reduced-motion stand-in for evidence renders: answers "no reduced motion" immediately so the
 * welcome screen settles into its resting state in static output. Never animates anything itself.
 */
export const AccessibilityInfo = {
  isReduceMotionEnabled: () => Promise.resolve(false),
  addEventListener: () => ({ remove() {} }),
  removeEventListener() {}
};

/**
 * Hardware-back stand-in: registration is a no-op in a DOM render (there is no Android back
 * button in static evidence), and the subscription removes cleanly.
 */
export const BackHandler = {
  addEventListener: () => ({ remove() {} }),
  removeEventListener() {},
  exitApp() {}
};

export const StyleSheet = {
  create(styles) {
    return styles;
  },
  flatten(style) {
    return toCss(style);
  },
  hairlineWidth: 1,
  absoluteFill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }
};

export default {
  View,
  Text,
  Pressable,
  ScrollView,
  SafeAreaView,
  Image,
  ImageBackground,
  TextInput,
  ActivityIndicator,
  StatusBar,
  StyleSheet,
  findNodeHandle
};

/**
 * Minimal Animated stand-in for evidence renders: values hold their initial (final-state) value
 * and every composition reports an immediate finished start(). The real app uses RN's Animated.
 */
class StubAnimatedValue {
  constructor(value) {
    this._value = value;
  }
  setValue(value) {
    this._value = value;
  }
  interpolate(config) {
    const input = config?.inputRange ?? [0, 1];
    const output = config?.outputRange ?? [0, 1];
    const v = this._value;
    let lo = 0, hi = 1;
    for (let i = 0; i < input.length - 1; i++) {
      if (v >= input[i] && v <= input[i + 1]) { lo = i; hi = i + 1; break; }
    }
    const span = input[hi] - input[lo] || 1;
    const t = Math.min(1, Math.max(0, (v - input[lo]) / span));
    const outLo = output[lo], outHi = output[hi];
    if (typeof outLo === 'number' && typeof outHi === 'number') return outLo + (outHi - outLo) * t;
    const numLo = parseFloat(outLo);
    const numHi = parseFloat(outHi);
    if (!Number.isNaN(numLo) && !Number.isNaN(numHi)) {
      const suffixLo = String(outLo).slice(String(numLo).length);
      const suffixHi = String(outHi).slice(String(numHi).length);
      if (suffixLo === suffixHi) return `${numLo + (numHi - numLo) * t}${suffixLo}`;
    }
    return outLo;
  }
  addListener() {
    return { remove() {} };
  }
}

function stubAnimation() {
  return { start(cb) { if (cb) cb({ finished: true }); return undefined; } };
}

export const Easing = {
  linear: (t) => t,
  quad: (t) => t * t,
  cubic: (t) => t,
  inOut: (f) => f,
  out: (f) => f,
  in: (f) => f,
  bounce: (t) => t,
  ease: (t) => t
};

function resolveAnimatedValues(value) {
  if (value instanceof StubAnimatedValue) return value._value;
  if (Array.isArray(value)) return value.map(resolveAnimatedValues);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = resolveAnimatedValues(v);
    return out;
  }
  return value;
}

function animatedComponent(Base) {
  return function AnimatedBase({ style, ...rest }) {
    const flat = Array.isArray(style) ? Object.assign({}, ...style.filter(Boolean)) : style ?? {};
    // Evidence renders show the RESTING screen: animated values resolve to their current values.
    return React.createElement(Base, { ...rest, style: resolveAnimatedValues(flat) });
  };
}

/** PanResponder stand-in: gestures are not simulated in evidence renders, but the shape the
 *  component reads (`panHandlers`, `create`) must exist so the tree renders unchanged. */
export const PanResponder = {
  create: () => ({ panHandlers: {} })
};

export const Animated = {
  Value: StubAnimatedValue,
  Image: animatedComponent(Image),
  Text: animatedComponent(Text),
  View: animatedComponent(View),
  ScrollView: animatedComponent(ScrollView),
  timing: stubAnimation,
  spring: stubAnimation,
  loop: stubAnimation,
  sequence: stubAnimation,
  parallel: stubAnimation,
  delay: stubAnimation
};
