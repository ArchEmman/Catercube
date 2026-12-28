/**
 * CaterCube native semantic design tokens.
 * Mirrors apps/admin/src/app/globals.css while keeping React Native styles strictly native.
 * Brand palette uses the owner-supplied near-black (#0d0d0b) and warm ivory (#f4f1ea) mark.
 */
export const tokens = {
  colors: {
    canvas: '#faf9f6',
    surface: '#ffffff',
    subtle: '#f4f1ea',
    brand: '#0d0d0b',
    textPrimary: '#141413',
    textSecondary: '#4a4a44',
    textOnBrand: '#f4f1ea',
    // UX finishing pass: burnt orange is the selective action/progress accent only (never a status
    // replacement, never a background default). Semantic green/red roles stay untouched.
    accent: '#c25e1e',
    accentSoft: '#f7e8da',
    accentBorder: '#e4b48c',
    accentText: '#7a3c10',
    border: '#dfd9cd',
    borderStrong: '#141413',
    safe: '#14532d',
    safeBg: '#dcfce7',
    warn: '#92400e',
    warnBg: '#fef3c7',
    danger: '#991b1b',
    dangerBg: '#fee2e2'
  },
  radius: {
    sm: 8,
    md: 10,
    lg: 14,
    pill: 999
  },
  spacing: {
    xs: 6,
    sm: 10,
    md: 16,
    lg: 22
  },
  touchTargetMin: 44
} as const;
