/**
 * CaterCube native semantic design tokens — "modern Indian hospitality with precise event
 * operations" (owner art direction, 2026-12).
 *
 * Deep green carries the brand (app bar, primary actions, progress), warm ivory is the
 * canvas and paper surfaces, and restrained turmeric/amber marks emphasis (prices, the
 * current stage, small fills) — never large text backgrounds. Every semantic status colour
 * is tuned to the same warm ground and re-verified for WCAG AA in
 * `src/signin-contrast.test.ts`; safety colours remain semantics, not art direction.
 *
 * Type pairing (OFL, bundled locally, no runtime CDN):
 *   Fraunces (display)    — hospitality warmth for dates, titles, totals
 *   IBM Plex Sans (body)  — operational precision for controls, lists, data
 *
 * One token set, resolved once at module load: there is no theme switch to get wrong.
 * Nothing here changes product behaviour — presentation only.
 */

export interface TypeRole {
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly lineHeight: number;
  readonly fontWeight: '400' | '500' | '600' | '700';
}

export interface TokenSet {
  readonly colors: {
    readonly canvas: string;
    readonly surface: string;
    readonly subtle: string;
    readonly brand: string;
    /** Soft green fill — active nav, selected rows, quiet positive panels. */
    readonly brandSoft: string;
    readonly textPrimary: string;
    readonly textSecondary: string;
    readonly textOnBrand: string;
    readonly border: string;
    readonly borderStrong: string;
    readonly safe: string;
    readonly safeBg: string;
    readonly warn: string;
    readonly warnBg: string;
    readonly danger: string;
    readonly dangerBg: string;
    /** Restrained turmeric text accent (light surfaces only, AA-verified). */
    readonly accent: string;
    /** Turmeric fill for markers, chips and progress emphasis (pair with ink text). */
    readonly accentFill: string;
  };
  readonly radius: { readonly sm: number; readonly md: number; readonly lg: number; readonly pill: number };
  readonly spacing: { readonly xs: number; readonly sm: number; readonly md: number; readonly lg: number };
  readonly touchTargetMin: number;
  readonly fonts: { readonly display: string; readonly body: string };
  readonly type: {
    readonly display: TypeRole;
    readonly title: TypeRole;
    readonly section: TypeRole;
    readonly body: TypeRole;
    readonly bodyStrong: TypeRole;
    readonly caption: TypeRole;
    readonly label: TypeRole;
  };
}

/** Semantic status colours — shared by every surface; tuned to the warm ivory ground. */
const statusColors = {
  brand: '#17432e', // deep green — app bar, primary actions, active nav
  textPrimary: '#18291f', // green-cast ink (13.7:1 on canvas)
  textSecondary: '#4d5a51', // (6.5:1 on canvas)
  textOnBrand: '#f6f1e1', // warm ivory on green (9.9:1)
  borderStrong: '#18291f',
  safe: '#14532d', // (8.2:1 on canvas)
  safeBg: '#e3f0e4',
  warn: '#8a5200', // turmeric-dark (5.7:1 on canvas)
  warnBg: '#fbeecb',
  danger: '#9b2c1f', // (6.8:1 on canvas)
  dangerBg: '#fbe8e3'
} as const;

const palette: TokenSet = {
  colors: {
    canvas: '#f8f2e3', // warm ivory ground
    surface: '#fffdf7', // paper card
    subtle: '#f0e7d2', // sand fill (12.4:1 ink)
    ...statusColors,
    border: '#e3d9c2', // warm hairline
    brandSoft: '#e6eee7', // quiet green tint
    accent: '#8a5200', // turmeric text — 5.72 canvas / 6.28 surface / 5.19 subtle
    accentFill: '#e8a33d' // turmeric fill — ink text on it 7.08:1
  },
  radius: { sm: 8, md: 10, lg: 14, pill: 999 },
  spacing: { xs: 6, sm: 10, md: 16, lg: 22 },
  touchTargetMin: 44,
  fonts: { display: 'Fraunces_600SemiBold', body: 'IBMPlexSans_400Regular' },
  type: {
    display: { fontFamily: 'Fraunces_600SemiBold', fontSize: 26, lineHeight: 32, fontWeight: '600' },
    title: { fontFamily: 'Fraunces_600SemiBold', fontSize: 20, lineHeight: 26, fontWeight: '600' },
    section: { fontFamily: 'IBMPlexSans_600SemiBold', fontSize: 15, lineHeight: 20, fontWeight: '600' },
    body: { fontFamily: 'IBMPlexSans_400Regular', fontSize: 15, lineHeight: 22, fontWeight: '400' },
    bodyStrong: { fontFamily: 'IBMPlexSans_600SemiBold', fontSize: 15, lineHeight: 22, fontWeight: '600' },
    caption: { fontFamily: 'IBMPlexSans_400Regular', fontSize: 13, lineHeight: 18, fontWeight: '400' },
    label: { fontFamily: 'IBMPlexSans_600SemiBold', fontSize: 12, lineHeight: 16, fontWeight: '600' }
  }
};

/** The single token set. Importers never branch on art direction. */
export const tokens: TokenSet = palette;
