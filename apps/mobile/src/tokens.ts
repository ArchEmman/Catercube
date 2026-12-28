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

/**
 * Three palette candidates, measured on the same screens (Session 39 art-direction pass).
 *
 * Semantic colours (safe / warn / danger) are IDENTICAL in all three: a status must not change
 * meaning because the brand changed. The variants differ in ground, ink, brand ramp and the
 * signal end of the ramp — the places where "harmony" actually lives.
 *
 * The active set is chosen at build/render time with CATERCUBE_PALETTE so the same components can
 * be rendered in every candidate for comparison (see .rendercheck/render-palette-compare.mjs).
 * Native and Jest default to `harbour`, which is what the preview ships.
 */
type PaletteName =
  | 'ember'
  | 'ultra'
  | 'harbour'
  | 'tide'
  | 'paper'
  | 'chalk'
  | 'graphite'
  | 'indigo';

/**
 * Semantic colours are FIXED across every direction and are never used decoratively:
 *   safe   a green that only ever means "confirmed / no conflict"
 *   danger a cherry red that only ever means "conflict / error / missed"
 *   warn   the smallest possible step away from safe and danger, for "needs a human"
 * Every one of them is accompanied by a word and a glyph, because the two surface tints are within
 * 1.05 of each other in luminance (see docs/ART_DIRECTION_S39.md §4).
 */
const SEMANTIC = {
  textOnBrand: '#ffffff',
  safe: '#146b3a',
  safeBg: '#e3efe7',
  warn: '#8a5300',
  warnBg: '#fbf0de',
  danger: '#a4142c',
  dangerBg: '#fbe7ea',
  pressOverlay: 'rgba(10, 20, 24, 0.06)'
} as const;

const PALETTES: Record<PaletteName, TokenSet['colors']> = {
  /**
   * H - "Marigold & espresso". Session 42's answer to the reset: the purple direction is frozen and
   * this pass starts from the supplied reference sheets again.
   *
   * The pack's warm ladders are the evidence (Screenshot_20261226-231332: five steps from marigold
   * through rust to near-black over a warm-black dashboard; 230647: bronze glass floating over a warm
   * dark ground; 231328: a single-hue ladder where the light end stays warm). CaterCube's ladder:
   *
   *   cream #faf3ea / paper #fffdf9 / cloth #f7e3d1 / BURNT MARIGOLD #b23f14 / espresso #1b1310
   *   (ground)       (raised)       (tint, line)   (brand: max chroma)          (deep field)
   *
   * The signal is the same warm family walked up or down: amber glow #f6a85c on espresso (9.30:1),
   * deep rust #8f320d on paper (7.44:1). Green and cherry keep their semantic jobs and never decorate.
   */
  ember: {
    canvas: '#faf3ea',
    paper: '#fffdf9',
    surface: '#ffffff',
    subtle: '#f7e3d1',
    brand: '#b23f14',
    brandPressed: '#8f320d',
    brandSubtle: '#f7e3d1',
    textPrimary: '#1b1310',
    textSecondary: '#4a3a30',
    border: '#f0dcc4',
    borderStrong: '#7c6353',
    chrome: '#1b1310',
    ink: '#1b1310',
    inkRaised: '#2a1d17',
    inkText: '#fdf4e9',
    inkMuted: '#cdb9a6',
    inkBorder: 'rgba(253, 244, 233, 0.18)',
    brandBright: '#f6a85c',
    brandBrightInk: '#8f320d',
    focusRing: '#8f320d',
    scrim: 'rgba(27, 19, 16, 0.88)',
    scrimSoft: 'rgba(27, 19, 16, 0.58)',
    ...SEMANTIC
  },
  /**
   * G - "Ultramarine & lilac". Session 41's answer to the muted-palette verdict.
   *
   * The supplied reference sheets all show colour as a FIVE-STEP RAMP rather than a single accent:
   * a near-white, a low-chroma tint, one full-chroma mid, and two deep darks. CaterCube's ramp is
   *
   *   mist #f3f1fe / paper #fbfaff / lilac #e4deff / ULTRAVIOLET #3a2ed0 / ink #141033
   *   (ground)      (raised)          (tint, line)      (brand: max chroma)    (deep field)
   *
   * Saturation peaks once, in the brand. The signal is the same hue walked up or down the ramp
   * (electric #a78bff on ink, deep violet #5b3fd9 on light) - never a second hue family. Green and
   * cherry stay semantic and only appear on real states.
   */
  ultra: {
    canvas: '#f3f1fe',
    paper: '#fbfaff',
    surface: '#ffffff',
    subtle: '#e9e5fb',
    brand: '#3a2ed0',
    brandPressed: '#2c22a8',
    brandSubtle: '#e4deff',
    textPrimary: '#141033',
    textSecondary: '#4a4560',
    border: '#dcd7f1',
    borderStrong: '#6f6a8f',
    chrome: '#141033',
    ink: '#141033',
    inkRaised: '#221a56',
    inkText: '#f4f2ff',
    inkMuted: '#b9b3d6',
    inkBorder: 'rgba(255, 255, 255, 0.16)',
    brandBright: '#a78bff',
    brandBrightInk: '#5b3fd9',
    focusRing: '#5b3fd9',
    scrim: 'rgba(20, 16, 51, 0.86)',
    scrimSoft: 'rgba(20, 16, 51, 0.56)',
    ...SEMANTIC
  },
  // B · "Deep harbour" — the session-37 choice: one cool blue-green family, wide value range,
  // paper as the raised ground, a signal end that works on ink and on light.
  harbour: {
    canvas: '#edf2f4',
    paper: '#fbfdfd',
    surface: '#ffffff',
    subtle: '#e4ebee',
    brand: '#0b3a46',
    brandPressed: '#072a34',
    brandSubtle: '#ddebee',
    textPrimary: '#0a1418',
    textSecondary: '#4a555c',
    border: '#d5dee2',
    borderStrong: '#6b7880',
    chrome: '#0a1014',
    ink: '#081014',
    inkRaised: '#102028',
    inkText: '#f2f7f8',
    inkMuted: '#9db0b6',
    inkBorder: 'rgba(255, 255, 255, 0.12)',
    brandBright: '#5fe3c8',
    brandBrightInk: '#0a6f5f',
    focusRing: '#0b5f6b',
    scrim: 'rgba(8, 16, 20, 0.86)',
    scrimSoft: 'rgba(8, 16, 20, 0.56)',
    ...SEMANTIC
  },
  // A · "Tide" — the session-36 set: cooler and greyer, narrower value range, grey secondary role.
  // Kept as a candidate so the owner can see it rendered, not just described.
  tide: {
    canvas: '#eef1f3',
    paper: '#f8fafb',
    surface: '#ffffff',
    subtle: '#e7ebed',
    brand: '#0f4150',
    brandPressed: '#0b3340',
    brandSubtle: '#dce7ea',
    textPrimary: '#101619',
    textSecondary: '#4c565c',
    border: '#d6dde0',
    borderStrong: '#6e7a80',
    chrome: '#0c0f12',
    ink: '#0b1114',
    inkRaised: '#162024',
    inkText: '#f1f5f6',
    inkMuted: '#9aa6ac',
    inkBorder: 'rgba(255, 255, 255, 0.12)',
    brandBright: '#7fe0cf',
    brandBrightInk: '#0b4b45',
    focusRing: '#0f4150',
    scrim: 'rgba(11, 17, 20, 0.76)',
    scrimSoft: 'rgba(11, 17, 20, 0.58)',
    ...SEMANTIC
  },
  // D · "Chalk & navy" (Session 40 candidate) — paper ground, navy ink, a sky signal that is
  // clearly not the semantic green. Ramp: chalk #F2F5F8 → paper #FCFDFE → line #D3DCE4 → navy #16324F.
  chalk: {
    canvas: '#f2f5f8',
    paper: '#fcfdfe',
    surface: '#ffffff',
    subtle: '#e6ecf2',
    brand: '#16324f',
    brandPressed: '#0f2539',
    brandSubtle: '#dce6ef',
    textPrimary: '#0b1620',
    textSecondary: '#46535f',
    border: '#d3dce4',
    borderStrong: '#68757f',
    chrome: '#0b1620',
    ink: '#0b1620',
    inkRaised: '#152535',
    inkText: '#f4f8fb',
    inkMuted: '#9fb0bd',
    inkBorder: 'rgba(255, 255, 255, 0.12)',
    brandBright: '#9ccdf0',
    brandBrightInk: '#1d5a86',
    focusRing: '#1d5a86',
    scrim: 'rgba(11, 22, 32, 0.86)',
    scrimSoft: 'rgba(11, 22, 32, 0.56)',
    ...SEMANTIC
  },
  // E · "Bone & graphite" — the most neutral: no hue competition at all, hierarchy entirely from
  // value. Ramp: bone #F4F5F4 → paper #FDFDFC → line #D6D8D7 → graphite #22262A.
  graphite: {
    canvas: '#f4f5f4',
    paper: '#fdfdfc',
    surface: '#ffffff',
    subtle: '#e9eae9',
    brand: '#22262a',
    brandPressed: '#111417',
    brandSubtle: '#e2e4e4',
    textPrimary: '#121517',
    textSecondary: '#4b5054',
    border: '#d6d8d7',
    borderStrong: '#6d7175',
    chrome: '#121517',
    ink: '#121517',
    inkRaised: '#202529',
    inkText: '#f5f6f6',
    inkMuted: '#a2a7aa',
    inkBorder: 'rgba(255, 255, 255, 0.12)',
    brandBright: '#d7dadb',
    brandBrightInk: '#3a4045',
    focusRing: '#3a4045',
    scrim: 'rgba(18, 21, 23, 0.86)',
    scrimSoft: 'rgba(18, 21, 23, 0.56)',
    ...SEMANTIC
  },
  // F · "Slate & indigo" — indigo brand on a chalk-slate ground, periwinkle signal; the most
  // chromatic of the three while staying out of the semantic greens and reds.
  // Ramp: slate #EEF0F6 → paper #FBFCFE → line #D2D6E2 → indigo #2A3670.
  indigo: {
    canvas: '#eef0f6',
    paper: '#fbfcfe',
    surface: '#ffffff',
    subtle: '#e3e6f0',
    brand: '#2a3670',
    brandPressed: '#1e2755',
    brandSubtle: '#dfe3f2',
    textPrimary: '#0d1122',
    textSecondary: '#4a5069',
    border: '#d2d6e2',
    borderStrong: '#6b7290',
    chrome: '#0d1122',
    ink: '#0d1122',
    inkRaised: '#1b2140',
    inkText: '#f4f5fb',
    inkMuted: '#a3a9c4',
    inkBorder: 'rgba(255, 255, 255, 0.12)',
    brandBright: '#b9c6f5',
    brandBrightInk: '#3a4a9e',
    focusRing: '#3a4a9e',
    scrim: 'rgba(13, 17, 34, 0.86)',
    scrimSoft: 'rgba(13, 17, 34, 0.56)',
    ...SEMANTIC
  },
  // C · "Ink & paper" — near-neutral ground, ink panels carry the identity, signal only on light.
  paper: {
    canvas: '#f3f5f6',
    paper: '#ffffff',
    surface: '#ffffff',
    subtle: '#e9edee',
    brand: '#0b3a46',
    brandPressed: '#072a34',
    brandSubtle: '#e2e9ea',
    textPrimary: '#0a1418',
    textSecondary: '#49545a',
    border: '#d8dee0',
    borderStrong: '#6e7a80',
    chrome: '#0a1014',
    ink: '#0a1418',
    inkRaised: '#141e21',
    inkText: '#f4f7f8',
    inkMuted: '#9aa6ac',
    inkBorder: 'rgba(255, 255, 255, 0.10)',
    brandBright: '#5fe3c8',
    brandBrightInk: '#0a6f5f',
    focusRing: '#0b5f6b',
    scrim: 'rgba(10, 20, 24, 0.76)',
    scrimSoft: 'rgba(10, 20, 24, 0.58)',
    ...SEMANTIC
  }
};

const REQUESTED: string | undefined =
  typeof process !== 'undefined' && process.env ? process.env.CATERCUBE_PALETTE : undefined;
const PALETTE_NAMES: readonly PaletteName[] = [
  'ember',
  'ultra',
  'harbour',
  'tide',
  'paper',
  'chalk',
  'graphite',
  'indigo'
];
/** Default is `ember` (Session 42). Other known names still render, for comparison evidence. */
export const paletteName: PaletteName = PALETTE_NAMES.includes(REQUESTED as PaletteName)
  ? (REQUESTED as PaletteName)
  : 'ember';

const palette: TokenSet = {
  colors: { ...PALETTES[paletteName] },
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
