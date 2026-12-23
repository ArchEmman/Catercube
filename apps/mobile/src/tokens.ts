/**
 * CaterCube native semantic design tokens — two owner-review art-direction treatments.
 *
 * Treatment A (default) mirrors `apps/admin/src/app/globals.css` exactly (the established
 * ivory/near-black system) plus the restrained clay accent; Treatment B is the cooler-paper
 * "Modern Service Journal" variant with a service-blue accent. Both keep the owner-supplied
 * brand mark colors (#0d0d0b near-black, #f4f1ea warm ivory) and every semantic status colour
 * unchanged — safety colours are not art direction.
 *
 * Type pairing (OFL, bundled locally, no runtime CDN):
 *   A — Fraunces (display) + Inter (body)      "Hospitality Editorial"
 *   B — Archivo (display) + IBM Plex Sans      "Modern Service Journal"
 *
 * The active treatment is resolved ONCE at module load (web: ?direction= / sessionStorage;
 * everything else: A) so every StyleSheet in the app reads one consistent set — switching
 * treatments is a page reload, never a behaviour change. Nothing here is locked until the
 * owner approves a direction (see docs/UX_REDESIGN_DIRECTION.md).
 */

export type TreatmentId = 'A' | 'B';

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
    /** Restrained action accent (treatment A clay / treatment B service blue). Light surfaces only. */
    readonly accent: string;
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

const statusColors = {
  brand: '#0d0d0b',
  textPrimary: '#141413',
  textSecondary: '#4a4a44',
  textOnBrand: '#f4f1ea',
  borderStrong: '#141413',
  safe: '#14532d',
  safeBg: '#dcfce7',
  warn: '#92400e',
  warnBg: '#fef3c7',
  danger: '#991b1b',
  dangerBg: '#fee2e2'
} as const;

/** Treatment A — Hospitality Editorial. Base palette is the established brand system. */
const treatmentA: TokenSet = {
  colors: {
    canvas: '#faf9f6',
    surface: '#ffffff',
    subtle: '#f4f1ea',
    ...statusColors,
    border: '#dfd9cd',
    accent: '#8f4b2e' // clay — 6.21:1 on canvas, 5.79:1 on subtle (computed, WCAG AA)
  },
  radius: { sm: 8, md: 10, lg: 14, pill: 999 },
  spacing: { xs: 6, sm: 10, md: 16, lg: 22 },
  touchTargetMin: 44,
  fonts: { display: 'Fraunces_600SemiBold', body: 'Inter_400Regular' },
  type: {
    display: { fontFamily: 'Fraunces_600SemiBold', fontSize: 26, lineHeight: 32, fontWeight: '600' },
    title: { fontFamily: 'Fraunces_600SemiBold', fontSize: 20, lineHeight: 26, fontWeight: '600' },
    section: { fontFamily: 'Inter_600SemiBold', fontSize: 15, lineHeight: 20, fontWeight: '600' },
    body: { fontFamily: 'Inter_400Regular', fontSize: 15, lineHeight: 22, fontWeight: '400' },
    bodyStrong: { fontFamily: 'Inter_600SemiBold', fontSize: 15, lineHeight: 22, fontWeight: '600' },
    caption: { fontFamily: 'Inter_400Regular', fontSize: 13, lineHeight: 18, fontWeight: '400' },
    label: { fontFamily: 'Inter_600SemiBold', fontSize: 12, lineHeight: 16, fontWeight: '600' }
  }
};

/** Treatment B — Modern Service Journal. Same brand anchor, cooler paper, structured accent. */
const treatmentB: TokenSet = {
  colors: {
    canvas: '#f7f6f2',
    surface: '#ffffff',
    subtle: '#efeee9',
    ...statusColors,
    border: '#d6d1c4',
    accent: '#1e4e8c' // service blue — 7.90:1 on canvas, 7.38:1 on subtle (computed, WCAG AA)
  },
  radius: { sm: 8, md: 10, lg: 14, pill: 999 },
  spacing: { xs: 6, sm: 10, md: 16, lg: 22 },
  touchTargetMin: 44,
  fonts: { display: 'Archivo_600SemiBold', body: 'IBMPlexSans_400Regular' },
  type: {
    display: { fontFamily: 'Archivo_600SemiBold', fontSize: 24, lineHeight: 30, fontWeight: '600' },
    title: { fontFamily: 'Archivo_600SemiBold', fontSize: 20, lineHeight: 26, fontWeight: '600' },
    section: { fontFamily: 'IBMPlexSans_600SemiBold', fontSize: 15, lineHeight: 20, fontWeight: '600' },
    body: { fontFamily: 'IBMPlexSans_400Regular', fontSize: 15, lineHeight: 22, fontWeight: '400' },
    bodyStrong: { fontFamily: 'IBMPlexSans_600SemiBold', fontSize: 15, lineHeight: 22, fontWeight: '600' },
    caption: { fontFamily: 'IBMPlexSans_400Regular', fontSize: 13, lineHeight: 18, fontWeight: '400' },
    label: { fontFamily: 'IBMPlexSans_600SemiBold', fontSize: 12, lineHeight: 16, fontWeight: '600' }
  }
};

export const TREATMENTS: Readonly<Record<TreatmentId, TokenSet>> = {
  A: treatmentA,
  B: treatmentB
};

export const TREATMENT_LABELS: Readonly<Record<TreatmentId, string>> = {
  A: 'Hospitality Editorial',
  B: 'Modern Service Journal'
};

/**
 * Resolve the active treatment once per page load. Web-only inputs (?direction= wins and is
 * persisted; then sessionStorage); anything else — node tests, native — gets A until the owner
 * approves a direction. Never throws (private-mode storage, non-browser hosts).
 */
export function resolveTreatment(): TreatmentId {
  try {
    const g = globalThis as {
      location?: { search?: string };
      sessionStorage?: { getItem(k: string): string | null; setItem(k: string, v: string): void };
    };
    const fromQuery = new URLSearchParams(g.location?.search ?? '').get('direction');
    if (fromQuery === 'A' || fromQuery === 'B') {
      g.sessionStorage?.setItem('cc-direction', fromQuery);
      return fromQuery;
    }
    const stored = g.sessionStorage?.getItem('cc-direction');
    if (stored === 'A' || stored === 'B') return stored;
  } catch {
    // fall through — default treatment
  }
  return 'A';
}

export const activeTreatmentId: TreatmentId = resolveTreatment();

/** The active token set. Same shape for both treatments; importers never branch on treatment. */
export const tokens: TokenSet = TREATMENTS[activeTreatmentId];
