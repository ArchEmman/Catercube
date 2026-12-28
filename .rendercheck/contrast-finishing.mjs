/**
 * Contrast evidence for the session-43 finishing pass.
 *
 * Reads the ACTIVE palette block out of apps/mobile/src/tokens.ts (default: ember) and measures the
 * pairs this pass introduced or now relies on: the receipt receipt/ticket edges, step and act
 * sequence text, the stage rail on the dark tracking summary, the nav active/inactive states, and
 * the semantic states that must not have moved.
 *
 * Decorative things (perforation dashes, hairlines, the rejected page motif) are listed but not
 * asserted: they carry no meaning and are hidden from assistive technology.
 */
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../apps/mobile/src/tokens.ts', import.meta.url), 'utf8');
const start = src.indexOf('  ember: {');
const end = src.indexOf('\n  },', start);
const block = src.slice(start, end);

const tok = (name) => {
  const m =
    new RegExp(`\\b${name}:\\s*'(#[0-9a-fA-F]{6})'`).exec(block) ??
    new RegExp(`\\b${name}:\\s*'(#[0-9a-fA-F]{6})'`).exec(src);
  if (!m) throw new Error(`token ${name} missing`);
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
const over = (fg, bg, alpha) => {
  const f = rgb(fg);
  const b = rgb(bg);
  return (
    '#' +
    f
      .map((v, i) => Math.round(v * alpha + b[i] * (1 - alpha)))
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
};

const c = {
  canvas: tok('canvas'),
  paper: tok('paper'),
  surface: tok('surface'),
  brandSubtle: tok('brandSubtle'),
  brand: tok('brand'),
  brandBright: tok('brandBright'),
  textPrimary: tok('textPrimary'),
  textSecondary: tok('textSecondary'),
  border: tok('border'),
  borderStrong: tok('borderStrong'),
  ink: tok('ink'),
  inkText: tok('inkText'),
  inkMuted: tok('inkMuted'),
  focusRing: tok('focusRing'),
  safe: tok('safe'),
  safeBg: tok('safeBg'),
  danger: tok('danger'),
  dangerBg: tok('dangerBg'),
  warn: tok('warn'),
  warnBg: tok('warnBg')
};

const inkBorderOverInk = over('#fdf4e9', c.ink, 0.18);

const rows = [];
const add = (name, fg, bg, need) => {
  const r = ratio(fg, bg);
  rows.push({ name, fg, bg, ratio: r, need, pass: r >= need });
};
const note = (name, detail) => rows.push({ name, detail, decorative: true });

// Receipt + guest control
add('receipt body on paper', c.textPrimary, c.paper, 4.5);
add('receipt secondary on paper', c.textSecondary, c.paper, 4.5);
add('receipt total on paper', c.textPrimary, c.paper, 4.5);
add('ticket border vs paper (boundary)', c.brand, c.paper, 3);
add('count value on paper', c.textPrimary, c.paper, 4.5);
add('±1 glyph on paper', c.brand, c.paper, 3);
add('±10 glyph on surface', c.textPrimary, c.surface, 4.5);
note(
  'receipt ornament (flourish + frame hairline)',
  `composite ${over(c.brand, c.paper, 0.55)} on paper — decorative, aria-hidden, not asserted`
);
note('receipt dotted leaders', 'decorative, aria-hidden, not asserted');
note('receipt torn foot teeth', 'canvas-coloured notches — decorative, not asserted');

// Dish cards (S44): the chosen dish flips to the ink field
add('dish name on ink (selected)', c.inkText, c.ink, 4.5);
add('dish meta on ink (selected)', c.inkMuted, c.ink, 4.5);
add('dish "Selected" word on ink', c.brandBright, c.ink, 4.5);
add('dish check glyph on brand ring (non-text)', c.ink, c.brandBright, 3);
add('dish unselected ring on paper (boundary)', c.borderStrong, c.paper, 3);

// Notice banner (S44)
add('banner title on paper', c.textPrimary, c.paper, 4.5);
add('banner message on paper', c.textSecondary, c.paper, 4.5);
add('banner close glyph on paper (non-text)', c.textSecondary, c.paper, 3);
add('banner success glyph on safe tint (non-text)', c.safe, c.safeBg, 3);
add('banner error glyph on danger tint (non-text)', c.danger, c.dangerBg, 3);

// Sequence + act text
add('step sequence on canvas', c.textSecondary, c.canvas, 4.5);
add('step sequence "now" on canvas', c.brand, c.canvas, 4.5);
add('act title on canvas', c.textPrimary, c.canvas, 4.5);
add('act label live on canvas', c.brand, c.canvas, 3);

// Stage rail, dark tracking summary
add('rail label done on ink', c.inkText, c.ink, 4.5);
add('rail label now on ink', c.brandBright, c.ink, 4.5);
add('rail label upcoming on ink', c.inkMuted, c.ink, 4.5);
add('rail icon amber on ink (non-text)', c.brandBright, c.ink, 3);
add('rail icon upcoming on ink (non-text)', c.inkMuted, c.ink, 3);
add('rail connector amber on ink (non-text)', c.brandBright, c.ink, 3);
note('rail hairline divider', `composite ${inkBorderOverInk} — decorative`);

// Nav
add('nav active label on surface', c.brand, c.surface, 4.5);
add('nav inactive label on surface', c.textSecondary, c.surface, 4.5);
add('nav active icon on surface', c.brand, c.surface, 3);
add('nav indicator on surface (non-text)', c.brand, c.surface, 3);
add('focus ring on paper (non-text)', c.focusRing, c.paper, 3);

// Fixtures + disclosures
add('fixture name on paper', c.textPrimary, c.paper, 4.5);
add('fixture metadata on paper', c.textSecondary, c.paper, 4.5);
add('disclosure line on canvas', c.textSecondary, c.canvas, 4.5);

// Semantic states that must not have moved
add('safe on safe tint', c.safe, c.safeBg, 4.5);
add('danger on danger tint', c.danger, c.dangerBg, 4.5);
add('warn on warn tint', c.warn, c.warnBg, 4.5);

const fails = rows.filter((r) => r.pass === false);
for (const r of rows) {
  if (r.decorative) {
    console.log(`  · ${r.name}: ${r.detail}`);
  } else {
    console.log(
      `${r.pass ? 'PASS' : 'FAIL'}  ${r.name.padEnd(38)} ${r.fg} on ${r.bg}  ${r.ratio} (need ${r.need})`
    );
  }
}
console.log(`\n${rows.filter((r) => !r.decorative).length} pairs measured, ${fails.length} failing`);
if (fails.length) process.exitCode = 1;
