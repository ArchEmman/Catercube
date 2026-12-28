/**
 * Per-palette audit (Session 39). Reads the ACTIVE palette from tokens.ts (CATERCUBE_PALETTE) and
 * reports the numbers the art-direction comparison needs: tonal range, chroma of the two brand ends,
 * and the exact WCAG ratios for the pairs actually used on the host, planner, vendor and field
 * screens. Run it three times (harbour / tide / paper) — the comparison table in
 * docs/ART_DIRECTION_S39.md is this output, not an estimate.
 */
import { tokens } from '../apps/mobile/src/tokens.ts';
import { paletteName } from '../apps/mobile/src/tokens.ts';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const rgb = (hex) => {
  const n = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255);
};
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = (hex) => {
  const [r, g, b] = rgb(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
};
// CIELAB lightness + chroma, enough to say "how wide is the value range" and "how saturated".
const lab = (hex) => {
  const [r, g, b] = rgb(hex).map(lin);
  const X = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const Y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const Z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const [fx, fy, fz] = [f(X), f(Y), f(Z)];
  return { L: 116 * fy - 16, a: 500 * (fx - fy), b: 200 * (fy - fz) };
};
const chroma = (hex) => {
  const { a, b } = lab(hex);
  return Math.round(Math.hypot(a, b));
};

const c = tokens.colors;
const grounds = ['canvas', 'paper', 'surface', 'subtle', 'ink', 'chrome'];
const Ls = grounds.map((k) => lab(c[k]).L);
const Lrange = Math.round(Math.max(...Ls) - Math.min(...Ls));

const pairs = {
  'body on card (secondary/surface)': [c.textSecondary, c.surface],
  'body on canvas': [c.textSecondary, c.canvas],
  'heading on paper': [c.textPrimary, c.paper],
  'white on brand (primary action)': ['#ffffff', c.brand],
  'brand text on canvas': [c.brand, c.canvas],
  'ink text on ink field': [c.inkText, c.ink],
  'muted caption on ink field': [c.inkMuted, c.ink],
  'signal on ink field': [c.brandBright, c.ink],
  'signal on paper': [c.brandBrightInk, c.paper],
  'safe on its tint': [c.safe, c.safeBg],
  'warn on its tint': [c.warn, c.warnBg],
  'danger on its tint': [c.danger, c.dangerBg],
  'control border on surface (≥3 UI)': [c.borderStrong, c.surface],
  'focus ring on paper (≥3 UI)': [c.focusRing, c.paper]
};

const out = {
  palette: paletteName,
  grounds: Object.fromEntries(grounds.map((k) => [k, { hex: c[k], L: Math.round(lab(c[k]).L) }])),
  Lrange,
  chroma: {
    brand: chroma(c.brand),
    signalOnInk: chroma(c.brandBright),
    signalOnLight: chroma(c.brandBrightInk),
    canvas: chroma(c.canvas)
  },
  ratios: Object.fromEntries(
    Object.entries(pairs).map(([name, [fg, bg]]) => [name, { fg, bg, ratio: ratio(fg, bg) }])
  ),
  fails: Object.entries(pairs)
    .filter(([name, [fg, bg]]) => {
      const need = /≥3/.test(name) ? 3 : 4.5;
      return ratio(fg, bg) < need;
    })
    .map(([name]) => name)
};

const dir = fileURLToPath(new URL('../docs/ux-audit/palette-compare/', import.meta.url));
mkdirSync(dir, { recursive: true });
writeFileSync(`${dir}measured-${paletteName}.json`, JSON.stringify(out, null, 2));
console.log(JSON.stringify({ palette: out.palette, Lrange, chroma: out.chroma, fails: out.fails, ratios: Object.fromEntries(Object.entries(out.ratios).map(([k, v]) => [k, v.ratio])) }, null, 2));
