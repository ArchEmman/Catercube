/**
 * CaterCube native design tokens — v4 "coordinated service" system (owner reset, 2026-12).
 *
 * One source of truth for colour, type, space and control sizes. Screens import roles; they never
 * hard-code a hex value, a font size or a control height.
 *
 * COLOUR — a cool, neutral-led palette with ONE deliberate brand hue:
 *   • Neutrals (canvas / surface / sunken) carry the product. There is no warm ground, no cream,
 *     sand, beige or terracotta wash anywhere, and no gradient.
 *   • Brand is deep petrol teal (`brand`). It appears only where something is genuinely the
 *     primary action, the current stage, the active destination or a focused control. It is never
 *     decoration, never a card tint, never a status.
 *   • Status colours (safe / warn / danger) exist only for real statuses and warnings, always as
 *     text + icon on a light tint — meaning never rests on colour alone.
 *   • Chrome is near-black per the approved cube-logo identity: neutral ink, not a second hue.
 *
 * Contrast is computed, not eyeballed (`.rendercheck/contrast.mjs` +
 * `src/signin-contrast.test.ts`):
 *   ink/canvas 16.02 · ink/surface 18.18 · secondary/canvas 6.74 · secondary/surface 7.65
 *   white/brand 11.10 · brand/canvas 9.78 · safe 5.56 on safeBg, 5.80 on canvas
 *   warn 5.61 on warnBg, 5.58 on canvas · danger 6.35 on dangerBg, 7.45 on surface
 *   white/chrome 19.22 · inactive tab 11.05 on chrome · control border 3.95 canvas / 4.48 surface
 *
 * TYPE — two families, both OFL 1.1, bundled locally in `assets/fonts` (no network fonts):
 *   • Newsreader (Production Type, OFL 1.1) for display, screen titles and section titles. An
 *     editorial serif with open counters that reads as hospitality rather than software; it holds
 *     up at 24–32 px on a phone and has a real ₹ glyph.
 *   • IBM Plex Sans (IBM, OFL 1.1) for everything operational: body, captions, controls, money and
 *     counts (tabular figures). Drawn for interfaces, excellent at 14–16 px.
 *   The pairing is deliberate: serif names the moment, sans runs the service.
 *
 * Nothing here changes product behaviour. Presentation only.
 */

export interface TypeRole {
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly fontWeight: '400' | '500' | '600' | '700';
  /** Numeric roles use tabular figures so counts and money align in columns. */
  readonly fontVariant?: readonly ['tabular-nums'];
}

export interface TokenSet {
  readonly colors: {
    /** App ground behind content. */
    readonly canvas: string;
    /** Raised content surface (the few sheets that group a job). */
    readonly surface: string;
    /** Sunken neutral: contextual blocks, selected rows, secondary chrome. */
    readonly subtle: string;
    /** The one primary brand hue — primary actions, current stage, active destination. */
    readonly brand: string;
    readonly brandPressed: string;
    /** Very light brand tint, for the single selected control in a group. */
    readonly brandSubtle: string;
    readonly textPrimary: string;
    readonly textSecondary: string;
    readonly textOnBrand: string;
    /** Decorative hairline (list separators, grouping). Exempt from 3:1 — never carries meaning. */
    readonly border: string;
    /** Interactive control borders — ≥3:1 on surface (AA for non-text UI). */
    readonly borderStrong: string;
    /** Status text/border for a genuinely positive stored state. */
    readonly safe: string;
    readonly safeBg: string;
    readonly warn: string;
    readonly warnBg: string;
    readonly danger: string;
    readonly dangerBg: string;
    /** Near-black header — the approved logo identity. */
    readonly chrome: string;
    /** Neutral pressed overlay for secondary/ghost controls. */
    readonly pressOverlay: string;
  };
  readonly radius: {
    readonly sm: number;
    readonly md: number;
    readonly lg: number;
    readonly pill: number;
  };
  readonly spacing: {
    readonly xs: number;
    readonly sm: number;
    readonly md: number;
    readonly lg: number;
    readonly xl: number;
  };
  /** 44 dp minimum for any press target (Android/Material + WCAG 2.5.5). */
  readonly touchTargetMin: number;
  /** 52 dp primary action height: comfortable thumb target at the bottom of a phone. */
  readonly primaryControlHeight: number;
  readonly fonts: { readonly display: string; readonly displayRegular: string; readonly body: string; readonly bodyStrong: string };
  readonly type: {
    readonly display: TypeRole;
    readonly title: TypeRole;
    readonly section: TypeRole;
    readonly body: TypeRole;
    readonly bodyStrong: TypeRole;
    readonly caption: TypeRole;
    readonly label: TypeRole;
    readonly control: TypeRole;
    readonly numeric: TypeRole;
    readonly numericLarge: TypeRole;
  };
}

const palette: TokenSet = {
  colors: {
    canvas: '#eef1f3',
    surface: '#ffffff',
    subtle: '#e6eaee',
    brand: '#0f4150',
    brandPressed: '#0a2f3b',
    brandSubtle: '#e2ecef',
    textPrimary: '#12161a',
    textSecondary: '#4d545e',
    textOnBrand: '#ffffff',
    border: '#d8dee4',
    borderStrong: '#6f7883',
    safe: '#146b3a',
    safeBg: '#e3efe7',
    warn: '#8a5300',
    warnBg: '#fbf0de',
    danger: '#9e2b20',
    dangerBg: '#fbe9e7',
    chrome: '#0c0f12',
    pressOverlay: 'rgba(18, 22, 26, 0.06)'
  },
  radius: { sm: 8, md: 12, lg: 16, pill: 999 },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  touchTargetMin: 44,
  primaryControlHeight: 52,
  fonts: {
    display: 'Newsreader_600SemiBold',
    displayRegular: 'Newsreader_400Regular',
    body: 'IBMPlexSans_400Regular',
    bodyStrong: 'IBMPlexSans_600SemiBold'
  },
  type: {
    display: { fontFamily: 'Newsreader_600SemiBold', fontSize: 32, lineHeight: 38, fontWeight: '600' },
    title: { fontFamily: 'Newsreader_600SemiBold', fontSize: 24, lineHeight: 30, fontWeight: '600' },
    section: { fontFamily: 'Newsreader_600SemiBold', fontSize: 19, lineHeight: 25, fontWeight: '600' },
    body: { fontFamily: 'IBMPlexSans_400Regular', fontSize: 16, lineHeight: 24, fontWeight: '400' },
    bodyStrong: { fontFamily: 'IBMPlexSans_600SemiBold', fontSize: 16, lineHeight: 24, fontWeight: '600' },
    caption: { fontFamily: 'IBMPlexSans_400Regular', fontSize: 14, lineHeight: 20, fontWeight: '400' },
    label: { fontFamily: 'IBMPlexSans_600SemiBold', fontSize: 13, lineHeight: 18, fontWeight: '600' },
    control: { fontFamily: 'IBMPlexSans_600SemiBold', fontSize: 16, lineHeight: 20, fontWeight: '600' },
    numeric: {
      fontFamily: 'IBMPlexSans_600SemiBold',
      fontSize: 17,
      lineHeight: 22,
      fontWeight: '600',
      fontVariant: ['tabular-nums']
    },
    numericLarge: {
      fontFamily: 'IBMPlexSans_600SemiBold',
      fontSize: 26,
      lineHeight: 32,
      fontWeight: '600',
      fontVariant: ['tabular-nums']
    }
  }
};

/** The single token set. Importers never branch on art direction. */
export const tokens: TokenSet = palette;
