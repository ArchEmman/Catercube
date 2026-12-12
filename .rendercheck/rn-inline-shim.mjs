/**
 * Inline-style React Native shim for render evidence (replaces the react-native-web alias).
 *
 * Why: react-native-web's server render emits atomic CSS *class names* without shipping the
 * stylesheet, so the static HTML had structure but no styling outside a live browser — the owner
 * saw a blank page. This shim maps the RN primitives to plain DOM with the SAME style objects
 * flattened to inline styles, so the real components render fully styled anywhere, and the DOM
 * can be rasterized to PNG without a browser. It is presentational only: no gestures, no native
 * layout, no accessibility-tree behaviour (accessibility props pass through as attributes).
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
      if (EXPAND[key]) {
        for (const side of EXPAND[key]) out[side] = formatted;
        continue;
      }
      out[key] = formatted;
    }
  }
  // CSS defaults to border-style:none — a width without a style draws nothing in a browser.
  for (const key of Object.keys(out)) {
    if (/^border(Top|Right|Bottom|Left)?Width$/.test(key) && out[key] !== '0px') {
      out.borderStyle = out.borderStyle ?? 'solid';
      if (key === 'borderTopWidth') out.borderTopStyle = out.borderTopStyle ?? 'solid';
      if (key === 'borderBottomWidth') out.borderBottomStyle = out.borderBottomStyle ?? 'solid';
      if (key === 'borderLeftWidth') out.borderLeftStyle = out.borderLeftStyle ?? 'solid';
      if (key === 'borderRightWidth') out.borderRightStyle = out.borderRightStyle ?? 'solid';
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

function stripProps(rest) {
  const out = {};
  for (const [key, value] of Object.entries(rest ?? {})) {
    if (key === 'numberOfLines' || key === 'ellipsizeMode' || key === 'key') continue;
    out[key] = value;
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
  return React.createElement('img', { ...stripProps(rest), src: uri, alt: '', style: toCss(style) });
}

export function TextInput() {
  // Not rendered by the evidence pages; exported so importing modules resolve.
  return null;
}

export function ActivityIndicator() {
  // Not rendered by the evidence pages; exported so importing modules resolve.
  return null;
}

export function StatusBar() {
  // No status bar in a DOM raster; the header inset already models the reserved space.
  return null;
}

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
  TextInput,
  ActivityIndicator,
  StatusBar,
  StyleSheet
};
