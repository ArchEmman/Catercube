/**
 * CaterCube native semantic design tokens — "modern Indian hospitality with operational
 * precision" (owner art direction, 2026-12, reset after the rejected preview).
 *
 * Semantic layers, in order:
 *   1. Neutrals carry the app: canvas, surfaces, text, borders. No warm ivory wash, no
 *      beige card fills, no tinted role bars — the hospitality warmth comes from type and
 *      imagery, not from colouring the chrome.
 *   2. ONE primary brand hue: deep green `brand` — primary actions, the active tab, the
 *      current-stage dot, focus. Nothing decorative wears it.
 *   3. Status colours (safe/warn/danger) appear only on real statuses and warnings, as
 *      light chips with text — never as decoration, never colour-alone.
 *
 * Near-black chrome (header) stays per the approved cube-logo identity; it is neutral
 * text colour, not a second hue. Every text pair is WCAG AA-verified in
 * `src/signin-contrast.test.ts`; control borders are ≥3:1 on surface.
 *
 * Type pairing (OFL, bundled locally, no runtime CDN) — the specified system:
 *   display / screenTitle / sectionTitle → Fraunces (hospitality character)
 *   body / supporting / control / numeric → IBM Plex Sans (operational legibility)
 *
 * One token set, resolved once at module load: there is no theme switch to get wrong.
 * Nothing here changes product behaviour — presentation only.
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
    readonly canvas: string;
    readonly surface: string;
    /** Sunken neutral fill: role bars, nested blocks, selected rows. */
    readonly subtle: string;
    /** The one primary brand hue — primary actions, active tab, current stage. */
    readonly brand: string;
    readonly brandPressed: string;
    readonly textPrimary: string;
    readonly textSecondary: string;
    readonly textOnBrand: string;
    readonly border: string;
    /** Interactive control borders — ≥3:1 on surface (AA for UI components). */
    readonly borderStrong: string;
    readonly safe: string;
    readonly safeBg: string;
    readonly warn: string;
    readonly warnBg: string;
    readonly danger: string;
    readonly dangerBg: string;
    /** Near-black chrome for the app header (approved logo identity). */
    readonly chrome: string;
    /** Neutral pressed overlay for secondary/ghost controls. */
    readonly pressOverlay: string;
  };
  readonly radius: { readonly sm: number; readonly md: number; readonly lg: number; readonly pill: number };
  readonly spacing: { readonly xs: number; readonly sm: number; readonly md: number; readonly lg: number };
  readonly touchTargetMin: number;
  readonly fonts: { readonly display: string; readonly body: string; readonly bodyStrong: string };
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
  };
}

const palette: TokenSet = {
  colors: {
    canvas: '#f7f7f8', // neutral ground (16.6:1 ink)
    surface: '#ffffff',
    subtle: '#f0f0f2', // sunken neutral (15.6:1 ink)
    brand: '#14532d', // deep green — 9.11:1 white on it, 8.51:1 on canvas
    brandPressed: '#0f3d24', // 12.3:1 white
    textPrimary: '#17181c', // 16.6:1 canvas / 17.7:1 surface
    textSecondary: '#565a63', // 6.5:1 canvas / 6.9:1 surface
    textOnBrand: '#ffffff',
    border: '#e3e3e6', // decorative hairlines
    borderStrong: '#8b8f97', // inputs, steppers, secondary buttons — 3.24:1 on surface
    safe: '#155e33', // status only — 7.8:1 on surface
    safeBg: '#e9f4ec',
    warn: '#8a5200', // status only — 6.4:1 on surface
    warnBg: '#fdf3e1',
    danger: '#9b2c1f', // status only — 7.6:1 on surface
    dangerBg: '#fbeceb',
    chrome: '#101114', // header — white text 18.9:1
    pressOverlay: 'rgba(23, 24, 28, 0.06)'
  },
  radius: { sm: 8, md: 10, lg: 14, pill: 999 },
  spacing: { xs: 6, sm: 10, md: 16, lg: 22 },
  touchTargetMin: 44,
  fonts: {
    display: 'Fraunces_600SemiBold',
    body: 'IBMPlexSans_400Regular',
    bodyStrong: 'IBMPlexSans_600SemiBold'
  },
  type: {
    display: { fontFamily: 'Fraunces_600SemiBold', fontSize: 28, lineHeight: 34, fontWeight: '600' },
    title: { fontFamily: 'Fraunces_600SemiBold', fontSize: 20, lineHeight: 26, fontWeight: '600' },
    section: { fontFamily: 'Fraunces_600SemiBold', fontSize: 17, lineHeight: 22, fontWeight: '600' },
    body: { fontFamily: 'IBMPlexSans_400Regular', fontSize: 15, lineHeight: 21, fontWeight: '400' },
    bodyStrong: { fontFamily: 'IBMPlexSans_600SemiBold', fontSize: 15, lineHeight: 21, fontWeight: '600' },
    caption: { fontFamily: 'IBMPlexSans_400Regular', fontSize: 13, lineHeight: 18, fontWeight: '400' },
    label: { fontFamily: 'IBMPlexSans_600SemiBold', fontSize: 12, lineHeight: 16, fontWeight: '600' },
    control: { fontFamily: 'IBMPlexSans_600SemiBold', fontSize: 15, lineHeight: 20, fontWeight: '600' },
    numeric: {
      fontFamily: 'IBMPlexSans_600SemiBold',
      fontSize: 15,
      lineHeight: 20,
      fontWeight: '600',
      fontVariant: ['tabular-nums']
    }
  }
};

/** The single token set. Importers never branch on art direction. */
export const tokens: TokenSet = palette;
