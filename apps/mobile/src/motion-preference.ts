/**
 * Reduced-motion preference tracker (V1 delivery fix).
 *
 * The race this module removes: the welcome entrance used to start from an assumed "motion
 * allowed" state and flip off only when the OS/browser answered asynchronously — so on slow
 * answers the entrance (and the idle rocking) would already be playing before the preference was
 * known. The tracker instead starts at `'unknown'`, which BLOCKS all motion, and moves to
 * `'full'`/`'reduced'` only once the platform API has actually answered. Motion can therefore
 * never start before the preference is known, on any platform and at any latency.
 *
 * The platform source is React Native's `AccessibilityInfo` (native) — react-native-web implements
 * `isReduceMotionEnabled`/`reduceMotionChanged` from the `prefers-reduced-motion` media query
 * (verified in the installed react-native-web), so one API serves both platforms. The tracker
 * itself is platform-free and unit-tested with a fake source (behavioral tests: unknown → enabled,
 * unknown → disabled, and changes while mounted, plus cleanup and rejection handling).
 */

export type MotionPreferenceState = 'unknown' | 'full' | 'reduced';

/** The minimal slice of `AccessibilityInfo` the tracker needs (faked in tests). */
export interface ReducedMotionSource {
  /** Resolves with true when the OS/browser asks for reduced motion. */
  get(): Promise<boolean>;
  /** Registers a change listener; returns an unsubscribe function. */
  onChange(listener: (reduced: boolean) => void): () => void;
}

export interface ReducedMotionTracker {
  /** Current state; `'unknown'` means "do not animate yet (or ever, if the query fails)". */
  readonly state: MotionPreferenceState;
  /** Notified on every state transition; returns an unsubscribe function. */
  subscribe(listener: (state: MotionPreferenceState) => void): () => void;
  /** Stops listening; late answers and late changes never mutate state afterwards. */
  dispose(): void;
}

export function createReducedMotionTracker(source: ReducedMotionSource): ReducedMotionTracker {
  let state: MotionPreferenceState = 'unknown';
  const listeners = new Set<(state: MotionPreferenceState) => void>();
  let disposed = false;

  const apply = (reduced: boolean) => {
    if (disposed) return;
    const next: MotionPreferenceState = reduced ? 'reduced' : 'full';
    if (next === state) return;
    state = next;
    for (const listener of [...listeners]) listener(state);
  };

  // The initial query is the race fix: until it answers, state stays 'unknown' and motion is
  // blocked. A rejected query leaves 'unknown' permanently — reduced motion is never assumed away.
  void source
    .get()
    .then((reduced) => apply(reduced))
    .catch(() => {});

  const unsubscribe = source.onChange((reduced) => apply(reduced));

  return {
    get state() {
      return state;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      unsubscribe();
      listeners.clear();
    }
  };
}

/** The real platform source (native AccessibilityInfo; web via RNW's media-query implementation). */
export function accessibilityReducedMotionSource(accessibility: {
  isReduceMotionEnabled: () => Promise<boolean>;
  addEventListener: (
    event: 'reduceMotionChanged',
    listener: (reduced: boolean) => void
  ) => { remove: () => void } | void;
}): ReducedMotionSource {
  return {
    get: () => Promise.resolve(accessibility.isReduceMotionEnabled()),
    onChange: (listener) => {
      const subscription = accessibility.addEventListener('reduceMotionChanged', listener);
      return () => {
        if (subscription && typeof subscription.remove === 'function') subscription.remove();
      };
    }
  };
}
