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
 * `src/signin-contrast.test.ts`) — v7 "deep harbour", see `docs/COLOR_STUDY_S37.md`:
 *   ink/canvas 16.52 · ink/paper 18.27 · ink/brandSubtle 15.27
 *   secondary on canvas/paper/surface/subtle 6.78/7.49/7.65/6.34
 *   white/brand 12.30 · white/brandPressed 15.11 · brand on canvas 10.90, on paper 12.04
 *   inkText/ink 17.76 · inkMuted/ink 8.51 · brandBright/ink 12.16 · brandBrightInk/surface 6.08
 *   safe 5.56 safeBg · warn 5.61 warnBg · danger 6.35 dangerBg
 *   borderStrong/surface 4.54, /canvas 4.02 · focusRing/surface 7.33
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
  /** Optical tracking: large sizes tighten, small sizes stay neutral (never decorative). */
  readonly letterSpacing?: number;
}

export interface TokenSet {
  readonly colors: {
    /** App ground behind content. */
    readonly canvas: string;
    /** The raised paper surface: one step lighter than canvas, used for content sheets. */
    readonly paper: string;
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
    /** Ink tile: the dark band that alternates with light content (hero moments, totals). */
    readonly ink: string;
    /** One luminance step up from `ink`, for content nested inside an ink tile. */
    readonly inkRaised: string;
    readonly inkText: string;
    readonly inkMuted: string;
    readonly inkBorder: string;
    /** The brand hue at its lightest usable value — markers and figures on ink tiles. */
    readonly brandBright: string;
    /** The same hue darkened for text/markers on light surfaces. */
    readonly brandBrightInk: string;
    /** Keyboard/focus ring (web + hardware keyboards); never the only state cue. */
    readonly focusRing: string;
    /** Solid scrims over photography. Never a gradient; always paired with an opaque fallback. */
    readonly scrim: string;
    readonly scrimSoft: string;
    /** Neutral pressed overlay for secondary/ghost controls. */
    readonly pressOverlay: string;
  };
  readonly radius: {
    readonly sm: number;
    readonly md: number;
    readonly lg: number;
    readonly xl: number;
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
  /** Motion: designed curves and durations, not platform defaults. */
  readonly motion: {
    /** Instant acknowledgement (press, toggle). */
    readonly fast: number;
    /** Standard state change. */
    readonly base: number;
    /** Entrance / larger spatial change. */
    readonly slow: number;
  };
  readonly type: {
    readonly displayXL: TypeRole;
    readonly display: TypeRole;
    readonly titleL: TypeRole;
    readonly title: TypeRole;
    readonly section: TypeRole;
    readonly body: TypeRole;
    readonly bodyStrong: TypeRole;
    readonly caption: TypeRole;
    readonly label: TypeRole;
    readonly control: TypeRole;
    readonly numeric: TypeRole;
    readonly numericLarge: TypeRole;
    readonly numericHero: TypeRole;
    readonly bodyLarge: TypeRole;
    readonly labelSmall: TypeRole;
  };
}

const palette: TokenSet = {
  colors: {
    canvas: '#edf2f4',
    paper: '#fbfdfd',
    surface: '#ffffff',
    subtle: '#e4ebee',
    brand: '#0b3a46',
    brandPressed: '#072a34',
    brandSubtle: '#ddebee',
    textPrimary: '#0a1418',
    textSecondary: '#4a555c',
    textOnBrand: '#ffffff',
    border: '#d5dee2',
    borderStrong: '#6b7880',
    safe: '#146b3a',
    safeBg: '#e3efe7',
    warn: '#8a5300',
    warnBg: '#fbf0de',
    danger: '#9e2b20',
    dangerBg: '#fbe9e7',
    chrome: '#0a1014',
    pressOverlay: 'rgba(10, 20, 24, 0.06)',
    ink: '#081014',
    inkRaised: '#102028',
    inkText: '#f2f7f8',
    inkMuted: '#9db0b6',
    inkBorder: 'rgba(255, 255, 255, 0.12)',
    brandBright: '#5fe3c8',
    brandBrightInk: '#0a6f5f',
    focusRing: '#0b5f6b',
    scrim: 'rgba(8, 16, 20, 0.74)',
    scrimSoft: 'rgba(8, 16, 20, 0.56)'
  },
  radius: { sm: 8, md: 12, lg: 16, xl: 22, pill: 999 },
  spacing: { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 },
  touchTargetMin: 44,
  primaryControlHeight: 52,
  motion: { fast: 120, base: 180, slow: 240 },
  fonts: {
    display: 'Newsreader_600SemiBold',
    displayRegular: 'Newsreader_400Regular',
    body: 'IBMPlexSans_400Regular',
    bodyStrong: 'IBMPlexSans_600SemiBold'
  },
  type: {
    displayXL: {
      fontFamily: 'Newsreader_600SemiBold',
      fontSize: 42,
      lineHeight: 44,
      fontWeight: '600',
      letterSpacing: -1
    },
    display: {
      fontFamily: 'Newsreader_600SemiBold',
      fontSize: 34,
      lineHeight: 38,
      fontWeight: '600',
      letterSpacing: -0.7
    },
    titleL: {
      fontFamily: 'Newsreader_600SemiBold',
      fontSize: 28,
      lineHeight: 33,
      fontWeight: '600',
      letterSpacing: -0.4
    },
    title: {
      fontFamily: 'Newsreader_600SemiBold',
      fontSize: 24,
      lineHeight: 30,
      fontWeight: '600',
      letterSpacing: -0.2
    },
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
      fontVariant: ['tabular-nums'],
      letterSpacing: -0.3
    },
    /** The one big number on a screen (guest count, event total). */
    numericHero: {
      fontFamily: 'IBMPlexSans_600SemiBold',
      fontSize: 44,
      lineHeight: 46,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
      letterSpacing: -1.6
    },
    bodyLarge: {
      fontFamily: 'IBMPlexSans_400Regular',
      fontSize: 18,
      lineHeight: 27,
      fontWeight: '400'
    },
    labelSmall: {
      fontFamily: 'IBMPlexSans_600SemiBold',
      fontSize: 12,
      lineHeight: 16,
      fontWeight: '600'
    }
  }
};

/** The single token set. Importers never branch on art direction. */
export const tokens: TokenSet = palette;
