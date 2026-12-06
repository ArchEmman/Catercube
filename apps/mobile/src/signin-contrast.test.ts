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
