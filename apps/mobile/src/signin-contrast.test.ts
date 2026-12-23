import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * WCAG 2.2 AA contrast for the sign-in surfaces.
 *
 * No browser is available here, so contrast is computed from the token values the components
 * actually import. This caught a real defect: the disabled primary button drew ivory text on the
 * light grey `border` fill at **1.25:1** — effectively invisible. The label now switches to dark
 * text when the button is disabled (12.9:1), which is why the pair list below has both states.
 *
 * Scope: colour contrast only. It does not prove rendered size, spacing or focus visibility.
 */

function relativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  assert.equal(clean.length, 6, `expected a 6-digit hex colour, got ${hex}`);
  const channels = [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16) / 255);
  const linear = channels.map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * linear[0]! + 0.7152 * linear[1]! + 0.0722 * linear[2]!;
}

function contrast(fg: string, bg: string): number {
  const [a, b] = [relativeLuminance(fg), relativeLuminance(bg)].sort((x, y) => y - x);
  return (a! + 0.05) / (b! + 0.05);
}

const source = readFileSync(fileURLToPath(new URL('./tokens.ts', import.meta.url)), 'utf8');
const token = (name: string): string => {
  const match = new RegExp(`\\b${name}:\\s*'(#[0-9a-fA-F]{6})'`).exec(source);
  assert.ok(match, `token ${name} must exist in tokens.ts`);
  return match![1]!;
};

const c = {
  canvas: token('canvas'),
  surface: token('surface'),
  subtle: token('subtle'),
  brand: token('brand'),
  textPrimary: token('textPrimary'),
  textSecondary: token('textSecondary'),
  textOnBrand: token('textOnBrand'),
  border: token('border'),
  warn: token('warn'),
  warnBg: token('warnBg'),
  danger: token('danger'),
  dangerBg: token('dangerBg')
};

/** Every foreground/background pair the sign-in screens render. */
const pairs: ReadonlyArray<readonly [string, string, string, number]> = [
  ['body text on card', c.textSecondary, c.surface, 4.5],
  ['heading on card', c.textPrimary, c.surface, 4.5],
  ['hint / caption text', c.textSecondary, c.surface, 4.5],
  ['field label', c.textPrimary, c.surface, 4.5],
  ['input text on field fill', c.textPrimary, c.subtle, 4.5],
  ['country prefix', c.textSecondary, c.subtle, 4.5],
  ['error text on error fill', c.danger, c.dangerBg, 4.5],
  ['warning banner text', c.warn, c.warnBg, 4.5],
  ['primary button label', c.textOnBrand, c.brand, 4.5],
  ['primary button label, pressed', c.textOnBrand, '#2b2b26', 4.5],
  // The regression this file was written for.
  ['disabled primary label', c.textPrimary, c.border, 4.5],
  ['secondary button label', c.textPrimary, c.surface, 4.5],
  ['nested notice body', c.textSecondary, c.subtle, 4.5],
  ['neutral banner text', c.textPrimary, c.subtle, 4.5],
  // Session 15/16 booking surfaces: the status pill and the booking card share the existing pairs.
  ['booking status pill label', c.textOnBrand, c.brand, 4.5],
  ['booking title on booking card', c.textPrimary, c.subtle, 4.5],
  ['booking venue text on booking card', c.textSecondary, c.subtle, 4.5]
];

/** Treatment B (Modern Service Journal) shares every semantic status colour with A; only the
 *  paper tones, border and accent differ — so the same pair list is evaluated on B's values,
 *  plus the restrained accent pairs both treatments introduce. */
// Treatment B's palette block — parsed from the same source with the same regex discipline.
const treatmentBStart = source.indexOf('const treatmentB');
assert.ok(treatmentBStart > 0, 'treatment B must exist in tokens.ts');
const treatmentBSource = source.slice(treatmentBStart);
const tokenB = (name: string): string => {
  // Prefer treatment B's own block; fall back to the shared status-colour constant that B
  // spreads in (both treatments deliberately share every semantic status colour).
  const match =
    new RegExp(`\\b${name}:\\s*'(#[0-9a-fA-F]{6})'`).exec(treatmentBSource) ??
    new RegExp(`\\b${name}:\\s*'(#[0-9a-fA-F]{6})'`).exec(source);
  assert.ok(match, `token ${name} must exist in treatment B (or its shared status palette)`);
  return match![1]!;
};
const cb = {
  canvas: tokenB('canvas'),
  surface: tokenB('surface'),
  subtle: tokenB('subtle'),
  brand: tokenB('brand'),
  textPrimary: tokenB('textPrimary'),
  textSecondary: tokenB('textSecondary'),
  textOnBrand: tokenB('textOnBrand'),
  border: tokenB('border'),
  warn: tokenB('warn'),
  warnBg: tokenB('warnBg'),
  danger: tokenB('danger'),
  dangerBg: tokenB('dangerBg'),
  accent: tokenB('accent')
};
const ca = { ...c, accent: token('accent') };

describe('sign-in contrast (WCAG 2.2 AA)', () => {
  for (const [name, fg, bg, minimum] of pairs) {
    it(`${name} meets ${minimum}:1`, () => {
      const ratio = contrast(fg, bg);
      assert.ok(
        ratio >= minimum,
        `${name}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1, below ${minimum}:1`
      );
    });
  }

  it('the old ivory-on-grey disabled label would have failed', () => {
    // Pins the defect: if someone reverts to ivory on the disabled fill, this documents why not.
    const ratio = contrast(c.textOnBrand, c.border);
    assert.ok(ratio < 3, `expected the reverted pair to fail, got ${ratio.toFixed(2)}:1`);
  });
});

describe('treatment B contrast (WCAG 2.2 AA)', () => {
  const pairsB: ReadonlyArray<readonly [string, string, string, number]> = [
    ['B body text on card', cb.textSecondary, cb.surface, 4.5],
    ['B heading on card', cb.textPrimary, cb.surface, 4.5],
    ['B input text on field fill', cb.textPrimary, cb.subtle, 4.5],
    ['B primary button label', cb.textOnBrand, cb.brand, 4.5],
    ['B error text on error fill', cb.danger, cb.dangerBg, 4.5],
    ['B warning banner text', cb.warn, cb.warnBg, 4.5],
    ['B disabled primary label', cb.textPrimary, cb.border, 4.5],
    ['B venue/secondary on subtle', cb.textSecondary, cb.subtle, 4.5]
  ];
  for (const [name, fg, bg, minimum] of pairsB) {
    it(`${name} meets ${minimum}:1`, () => {
      const ratio = contrast(fg, bg);
      assert.ok(ratio >= minimum, `${name}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1, below ${minimum}:1`);
    });
  }
});

describe('restrained action accents (both treatments)', () => {
  const accentPairs: ReadonlyArray<readonly [string, string, string, number]> = [
    ['A clay accent text on canvas', ca.accent, ca.canvas, 4.5],
    ['A clay accent text on subtle', ca.accent, ca.subtle, 4.5],
    ['A ivory text on clay fill', ca.textOnBrand, ca.accent, 4.5],
    ['B service-blue accent text on canvas', cb.accent, cb.canvas, 4.5],
    ['B service-blue accent text on subtle', cb.accent, cb.subtle, 4.5],
    ['B ivory text on service-blue fill', cb.textOnBrand, cb.accent, 4.5]
  ];
  for (const [name, fg, bg, minimum] of accentPairs) {
    it(`${name} meets ${minimum}:1`, () => {
      const ratio = contrast(fg, bg);
      assert.ok(ratio >= minimum, `${name}: ${fg} on ${bg} is ${ratio.toFixed(2)}:1, below ${minimum}:1`);
    });
  }
});
