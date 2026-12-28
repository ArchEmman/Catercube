/**
 * Web review-shell persistence for the Arena preview (presentation only).
 *
 * Surface persistence (persona + tab + first-run flag) exists so a reload during review
 * returns to the same screen; it is web-sessionStorage only, demo-mode only, and inert on
 * native and in the node SSR harness (no `window.sessionStorage` there). Product behaviour
 * on device is untouched: production renders without any of this state.
 *
 * The art-direction toggle is gone: the owner rejected the two-treatment review and the
 * single "modern Indian hospitality" system now lives directly in `tokens.ts`.
 */
import { Platform } from 'react-native';

const FIRST_RUN_KEY = 'cc-first-run-seen';
const SURFACE_KEY = 'cc-surface';

function storage(): Storage | null {
  if (Platform.OS !== 'web') return null;
  try {
    const g = globalThis as { sessionStorage?: Storage };
    return g.sessionStorage ?? null;
  } catch {
    return null;
  }
}

/** True only where the review shell can actually work (web + session storage). */
export function reviewControlsAvailable(): boolean {
  return storage() !== null;
}

export function readFirstRunSeen(): boolean {
  try {
    return storage()?.getItem(FIRST_RUN_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeFirstRunSeen(): void {
  try {
    storage()?.setItem(FIRST_RUN_KEY, '1');
  } catch {
    // non-fatal: the gate simply shows again
  }
}

export interface StoredSurface {
  readonly principalId: string | null;
  readonly tabId: string;
}

export function readSurface(): StoredSurface | null {
  try {
    const raw = storage()?.getItem(SURFACE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredSurface>;
    if (typeof parsed.tabId !== 'string') return null;
    if (parsed.principalId !== null && typeof parsed.principalId !== 'string') return null;
    return { principalId: parsed.principalId ?? null, tabId: parsed.tabId };
  } catch {
    return null;
  }
}

export function writeSurface(principalId: string | null, tabId: string): void {
  try {
    storage()?.setItem(SURFACE_KEY, JSON.stringify({ principalId, tabId }));
  } catch {
    // non-fatal: review convenience only
  }
}
