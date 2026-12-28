/**
 * Session 41 contrast evidence for the `ultra` palette.
 *
 * Unlike contrast.mjs (which pins literal pairs from earlier palettes), this reads the `ultra`
 * block out of apps/mobile/src/tokens.ts and measures the ratios the screens actually rely on —
 * including the GLASS PANEL, which is composited over the deep field before it is measured.
 *
 * Run: node contrast-ultra.mjs
 */
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../apps/mobile/src/tokens.ts', import.meta.url), 'utf8');
const start = src.indexOf('  ultra: {');
const end = src.indexOf('\n  },', start);
const block = src.slice(start, end);

const tok = (name) => {
  // `textOnBrand` is shared by every palette, so fall back to the file-wide value.
  const m =
    new RegExp(`\\b${name}:\\s*'(#[0-9a-fA-F]{6})'`).exec(block) ??
    new RegExp(`\\b${name}:\\s*'(#[0-9a-fA-F]{6})'`).exec(src);
  if (!m) throw new Error(`ultra palette is missing ${name}`);
  return m[1];
};

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = (hex) =>
  rgb(hex)
    .map((v) => v / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    .reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
};
/** Alpha-composite `fg` over `bg` — this is what a reader really sees through the glass. */
const over = (fg, bg, alpha) => {
  const f = rgb(fg);
  const b = rgb(bg);
  const out = f.map((v, i) => Math.round(v * alpha + b[i] * (1 - alpha)));
  return '#' + out.map((v) => v.toString(16).padStart(2, '0')).join('');
};

const c = {
  canvas: tok('canvas'),
  paper: tok('paper'),
  surface: tok('surface'),
  brandSubtle: tok('brandSubtle'),
  brand: tok('brand'),
  brandBright: tok('brandBright'),
  brandBrightInk: tok('brandBrightInk'),
  textPrimary: tok('textPrimary'),
  textSecondary: tok('textSecondary'),
  ink: tok('ink'),
  inkText: tok('inkText'),
  inkMuted: tok('inkMuted'),
  border: tok('border'),
  borderStrong: tok('borderStrong'),
  textOnBrand: tok('textOnBrand'),
  safe: tok('safe'),
  safeBg: tok('safeBg'),
  danger: tok('danger'),
  dangerBg: tok('dangerBg')
};

// The one translucent surface in the product, at its shipped opacity.
const GLASS = over('#ede9ff', c.ink, 0.9);

const rows = [];
const add = (name, fg, bg, need) => {
  const r = ratio(fg, bg);
  rows.push({ name, fg, bg, ratio: r, need, pass: r >= need });
};

// Text
add('body on canvas', c.textPrimary, c.canvas, 4.5);
add('secondary on canvas', c.textSecondary, c.canvas, 4.5);
add('body on paper', c.textPrimary, c.paper, 4.5);
add('secondary on paper', c.textSecondary, c.paper, 4.5);
add('body on act band', c.textPrimary, c.brandSubtle, 4.5);
add('secondary on act band', c.textSecondary, c.brandSubtle, 4.5);
add('brand link on paper', c.brand, c.paper, 4.5);
add('brand link on canvas', c.brand, c.canvas, 4.5);
add('signal on light', c.brandBrightInk, c.paper, 4.5);
add('white on brand (primary CTA)', c.textOnBrand, c.brand, 4.5);
// The deep field
add('date on deep field', c.inkMuted, c.ink, 4.5);
add('headline on deep field', c.inkText, c.ink, 4.5);
add('lilac ornament on deep field', c.brandBright, c.ink, 3);
// Glass panel (composited over the deep field)
add('body on glass panel', c.textPrimary, GLASS, 4.5);
add('secondary on glass panel', c.textSecondary, GLASS, 4.5);
// Non-text separation
add('hairline border on paper', c.border, c.paper, 1.3);
add('strong border on paper', c.borderStrong, c.paper, 3);
// Semantic states (unchanged from earlier sessions)
add('safe text on safe tint', c.safe, c.safeBg, 4.5);
add('danger text on danger tint', c.danger, c.dangerBg, 4.5);

const fails = rows.filter((r) => !r.pass);
const out = { glass: GLASS, checked: rows.length, fails: fails.map((f) => f.name), rows };
console.log(JSON.stringify(out, null, 1));
if (fails.length) {
  console.error(`\n${fails.length} failing pair(s)`);
  process.exitCode = 1;
} else {
  console.error(`\n${rows.length} pairs checked, 0 fails (glass composite ${GLASS})`);
}
