import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * WCAG 2.2 AA contrast for every text/background pair the app renders on the neutral
 * "modern Indian hospitality with operational precision" system (neutral canvas and
 * surfaces, ONE deep-green brand hue, status colours only on real statuses).
 *
 * No browser is available here, so contrast is computed from the token values the
 * components actually import. This file has caught real defects before: the disabled
 * primary button once drew ivory text on the light `border` fill at 1.25:1. Each pair
 * below is computed from `tokens.ts` with a first-match regex — keep the token names
 * stable.
 *
 * Scope: colour contrast only. It does not prove rendered size, spacing or focus
 * visibility.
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
  brandPressed: token('brandPressed'),
  textPrimary: token('textPrimary'),
  textSecondary: token('textSecondary'),
  textOnBrand: token('textOnBrand'),
  border: token('border'),
  borderStrong: token('borderStrong'),
  safe: token('safe'),
  safeBg: token('safeBg'),
  warn: token('warn'),
  warnBg: token('warnBg'),
  danger: token('danger'),
  dangerBg: token('dangerBg'),
  chrome: token('chrome'),
  paper: token('paper'),
  // Session-36 ink tiles + the brand hue at its bright end (punctuation on dark surfaces).
  ink: token('ink'),
  inkRaised: token('inkRaised'),
  inkText: token('inkText'),
  inkMuted: token('inkMuted'),
  brandBright: token('brandBright'),
  brandBrightInk: token('brandBrightInk'),
  focusRing: token('focusRing')
};

/** Every foreground/background pair the screens render. */
const pairs: ReadonlyArray<readonly [string, string, string, number]> = [
  // Neutral core surfaces
  ['body text on card', c.textSecondary, c.surface, 4.5],
  ['heading on card', c.textPrimary, c.surface, 4.5],
  ['body text on canvas', c.textSecondary, c.canvas, 4.5],
  ['heading on canvas', c.textPrimary, c.canvas, 4.5],
  ['input text on field fill', c.textPrimary, c.surface, 4.5],
  ['text on sunken block', c.textPrimary, c.subtle, 4.5],
  ['secondary text on sunken block', c.textSecondary, c.subtle, 4.5],
  // The one brand hue
  ['primary button label', c.textOnBrand, c.brand, 4.5],
  ['primary button label, pressed', c.textOnBrand, c.brandPressed, 4.5],
  ['header title on app bar', c.textOnBrand, c.chrome, 4.5],
  ['active tab label on the tab bar', c.brand, c.surface, 4.5],
  ['inactive tab label on the tab bar', c.textSecondary, c.surface, 4.5],
  ['brand link on canvas', c.brand, c.canvas, 4.5],
  ['brand link on surface', c.brand, c.surface, 4.5],
  // Status colours — only on real statuses/warnings
  ['success chip label', c.safe, c.safeBg, 4.5],
  ['success text on surface', c.safe, c.surface, 4.5],
  ['success text on canvas', c.safe, c.canvas, 4.5],
  ['warning banner text', c.warn, c.warnBg, 4.5],
  ['warning text on surface', c.warn, c.surface, 4.5],
  ['error text on error fill', c.danger, c.dangerBg, 4.5],
  ['error text on surface', c.danger, c.surface, 4.5],
  // Neutral status pill (awaiting states) and booking cards
  ['neutral status pill label', c.textPrimary, c.subtle, 4.5],
  ['booking title on booking card', c.textPrimary, c.subtle, 4.5],
  ['booking venue text on booking card', c.textSecondary, c.subtle, 4.5],
  ['secondary button label', c.textPrimary, c.surface, 4.5],
  // Safety block sits on the canvas tint inside a card
  ['safety value text on canvas block', c.textPrimary, c.canvas, 4.5],
  ['safety label text on canvas block', c.textSecondary, c.canvas, 4.5],
  ['pending acknowledgement on canvas block', c.warn, c.canvas, 4.5],
  ['confirmed acknowledgement on canvas block', c.safe, c.canvas, 4.5],
  // Header caption (persona line) is 72% white over chrome
  ['app-bar persona caption on chrome', c.textOnBrand, c.chrome, 4.5],
  // Interactive control borders are UI components: ≥3:1 against their field
  ['control border on surface', c.borderStrong, c.surface, 3],
  ['control border on canvas', c.borderStrong, c.canvas, 3],
  // Ink tiles (the dark band on welcome + overview): every text pair that sits on them.
  ['ink tile venue/status text', c.inkText, c.ink, 4.5],
  ['ink tile date/caption', c.inkMuted, c.ink, 4.5],
  ['ink tile nested text', c.inkText, c.inkRaised, 4.5],
  ['ink tile muted on nested surface', c.inkMuted, c.inkRaised, 4.5],
  ['ink tile current-stage label', c.brandBright, c.ink, 4.5],
  ['bright brand on a light surface', c.brandBrightInk, c.surface, 4.5],
  ['bright brand on canvas', c.brandBrightInk, c.canvas, 4.5],
  ['focus ring on surface (UI)', c.focusRing, c.surface, 3],
  // Session-37 "deep harbour": the paper sheet and the signal end on light surfaces.
  ['body text on paper', c.textSecondary, c.paper, 4.5],
  ['heading on paper', c.textPrimary, c.paper, 4.5],
  ['selected row on brand tint', c.textPrimary, token('brandSubtle'), 4.5],
  ['signal label on paper', c.brandBrightInk, c.paper, 4.5],
  ['signal label on canvas', c.brandBrightInk, c.canvas, 4.5],
  ['focus ring on paper (UI)', c.focusRing, c.paper, 3]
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

  it('the historical disabled-label defect stays dead', () => {
    // Pins the defect: primary text on the light disabled fill must keep failing — that
    // combination is exactly why disabled states use faded neutral text, not brand text.
    const ratio = contrast(c.textOnBrand, c.border);
    assert.ok(ratio < 3, `expected the reverted pair to fail, got ${ratio.toFixed(2)}:1`);
  });
});
