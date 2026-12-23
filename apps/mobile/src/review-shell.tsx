/**
 * Web review-shell controls for the Arena preview (presentation only).
 *
 * The direction toggle switches between the two token treatments by persisting the choice and
 * reloading — tokens resolve once at module load, so this can never mutate behaviour mid-run.
 * Surface persistence (persona + tab + first-run flag) exists so a reload during review returns
 * to the same screen; it is web-sessionStorage only, demo-mode only, and inert on native and in
 * the node SSR harness (no `window.sessionStorage` there). Product behaviour on device is
 * untouched: production renders without any of this state.
 */
import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { TREATMENT_LABELS, activeTreatmentId, tokens, type TreatmentId } from './tokens';

const DIRECTION_KEY = 'cc-direction';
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

/**
 * Review-only art-direction switch. Clearly labelled, quiet, and web-session only: it writes the
 * treatment id, clears the first-run flag so the NEW treatment always starts on the welcome
 * screen (apples-to-apples comparison), keeps the restored surface for after "Explore the
 * preview", and reloads. Presentation changes only — same components, same state, same copy.
 */
export function DirectionToggle(): React.JSX.Element | null {
  if (!reviewControlsAvailable()) return null;
  const choose = (id: TreatmentId): void => {
    try {
      const g = globalThis as {
        sessionStorage?: Storage;
        location?: { reload(): void; search?: string; href?: string };
        history?: { replaceState(state: unknown, title: string, url: string): void };
      };
      g.sessionStorage?.setItem(DIRECTION_KEY, id);
      g.sessionStorage?.removeItem(FIRST_RUN_KEY);
      // Keep the URL honest so a refresh cannot override the stored choice.
      const href = g.location?.href ?? '';
      const url = href.replace(/[?&]direction=[AB]\b/, '').replace(/\?$/, '');
      const separator = url.includes('?') ? '&' : '?';
      g.history?.replaceState(null, '', `${url}${separator}direction=${id}`);
      g.location?.reload();
    } catch {
      // storage unavailable — nothing to switch
    }
  };
  return (
    <View style={reviewStyles.bar} accessibilityLabel="Review control: art direction treatment. Changes presentation only.">
      <Text style={reviewStyles.label}>Direction:</Text>
      {(['A', 'B'] as const).map((id) => {
        const selected = activeTreatmentId === id;
        return (
          <Pressable
            key={id}
            accessibilityRole="button"
            accessibilityLabel={`Art direction ${id}: ${TREATMENT_LABELS[id]}`}
            accessibilityState={{ selected }}
            aria-selected={selected}
            onPress={() => choose(id)}
            style={({ pressed }) => [
              reviewStyles.chip,
              selected && reviewStyles.chipSelected,
              pressed && reviewStyles.chipPressed
            ]}
          >
            <Text style={[reviewStyles.chipText, selected && reviewStyles.chipTextSelected]}>
              {id === 'A' ? 'Editorial' : 'Journal'}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const reviewStyles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    backgroundColor: tokens.colors.subtle,
    borderBottomColor: tokens.colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    gap: tokens.spacing.xs,
    justifyContent: 'center',
    paddingVertical: 4
  },
  label: {
    color: tokens.colors.textSecondary,
    fontSize: 11,
    fontWeight: '600'
  },
  chip: {
    borderColor: tokens.colors.border,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    minHeight: 24,
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 2
  },
  chipSelected: {
    backgroundColor: tokens.colors.surface,
    borderColor: tokens.colors.borderStrong
  },
  chipPressed: {
    backgroundColor: tokens.colors.canvas
  },
  chipText: {
    color: tokens.colors.textSecondary,
    fontSize: 11,
    fontWeight: '600'
  },
  chipTextSelected: {
    color: tokens.colors.textPrimary,
    fontWeight: '700'
  }
});
