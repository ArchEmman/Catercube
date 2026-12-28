/**
 * Guest-count model for the caterer estimate (UX finishing brief 4.C).
 *
 * Pure helpers only. The bounds passed in always come from the listed caterers' own min/max
 * guests (no invented limits). Out-of-range input is clamped, never rejected silently: the count
 * shown is always the count the estimate is computed from.
 */

export const GUEST_STEP_SMALL = 1;
export const GUEST_STEP_LARGE = 10;

/** Clamp a guest count into [min, max]. Non-finite input falls back to the minimum. */
export function clampGuestCount(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** Step the count by a delta (e.g. ±1 or ±10) inside the bounds. */
export function stepGuestCount(current: number, delta: number, min: number, max: number): number {
  return clampGuestCount(current + delta, min, max);
}

/**
 * Parse a typed guest entry. Accepts digits only (spaces and thousands separators are ignored).
 * Returns null for an empty or non-numeric entry so the caller keeps the last valid count.
 */
export function parseGuestEntry(text: string): number | null {
  const digits = text.replace(/[\s,]/g, '');
  if (!/^\d{1,5}$/.test(digits)) return null;
  return Number.parseInt(digits, 10);
}

/** Bounds shared by a set of listed caterers: the smallest min and largest max they accept. */
export function sharedGuestBounds(
  vendors: readonly { minGuests: number; maxGuests: number }[],
  fallback: { min: number; max: number }
): { min: number; max: number } {
  if (vendors.length === 0) return fallback;
  return {
    min: Math.min(...vendors.map((v) => v.minGuests)),
    max: Math.max(...vendors.map((v) => v.maxGuests))
  };
}
