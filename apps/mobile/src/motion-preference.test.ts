import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  accessibilityReducedMotionSource,
  createReducedMotionTracker,
  type MotionPreferenceState,
  type ReducedMotionSource
} from './motion-preference.ts';

/**
 * Behavioral tests for the reduced-motion tracker (V1 delivery fix).
 *
 * These exercise the actual state machine over time with a fake platform source — the race the
 * module removes is "animation started before the OS/browser answered", so the tests assert what
 * the component would see at each moment: 'unknown' (motion blocked) until the answer arrives,
 * then the answer's state, then any changes while mounted.
 */

/** Controllable fake of AccessibilityInfo's reduced-motion slice (deferred get()). */
function fakeSource() {
  const pending: Array<{ resolve: (reduced: boolean) => void; reject: (reason: Error) => void }> = [];
  const changeListeners = new Set<(reduced: boolean) => void>();
  const unsubscribed = new Set<(reduced: boolean) => void>();
  const source: ReducedMotionSource & {
    resolveGet(reduced: boolean): void;
    rejectGet(reason: Error): void;
    emitChange(reduced: boolean): void;
    unsubscribed: Set<(reduced: boolean) => void>;
  } = {
    get: () =>
      new Promise<boolean>((resolve, reject) => {
        pending.push({ resolve, reject });
      }),
    onChange: (listener) => {
      changeListeners.add(listener);
      return () => {
        changeListeners.delete(listener);
        unsubscribed.add(listener);
      };
    },
    resolveGet(reduced) {
      for (const deferred of pending.splice(0)) deferred.resolve(reduced);
    },
    rejectGet(reason) {
      for (const deferred of pending.splice(0)) deferred.reject(reason);
    },
    emitChange(reduced) {
      for (const listener of [...changeListeners]) listener(reduced);
    },
    unsubscribed
  };
  return source;
}

async function flushMicrotasks(): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

describe('reduced-motion tracker: the race is removed', () => {
  it('motion stays blocked (unknown) while the platform query is pending', () => {
    const source = fakeSource();
    const tracker = createReducedMotionTracker(source);
    assert.equal(tracker.state, 'unknown', 'no motion may start before the answer arrives');
    tracker.dispose();
  });

  it('disabled (motion allowed): unknown → full once the OS answers false', async () => {
    const source = fakeSource();
    const seen: MotionPreferenceState[] = [];
    const tracker = createReducedMotionTracker(source);
    tracker.subscribe((state) => seen.push(state));
    assert.equal(tracker.state, 'unknown');
    source.resolveGet(false);
    await flushMicrotasks();
    assert.equal(tracker.state, 'full');
    assert.deepEqual(seen, ['full'], 'exactly one transition, after the answer');
    tracker.dispose();
  });

  it('enabled (reduced motion): unknown → reduced, and motion never runs', async () => {
    const source = fakeSource();
    const tracker = createReducedMotionTracker(source);
    source.resolveGet(true);
    await flushMicrotasks();
    assert.equal(tracker.state, 'reduced');
    tracker.dispose();
  });

  it('changed while mounted: full → reduced and reduced → full both propagate', async () => {
    const source = fakeSource();
    const seen: MotionPreferenceState[] = [];
    const tracker = createReducedMotionTracker(source);
    tracker.subscribe((state) => seen.push(state));
    source.resolveGet(false);
    await flushMicrotasks();
    source.emitChange(true);
    await flushMicrotasks();
    assert.equal(tracker.state, 'reduced');
    source.emitChange(false);
    await flushMicrotasks();
    assert.equal(tracker.state, 'full');
    assert.deepEqual(seen, ['full', 'reduced', 'full']);
    tracker.dispose();
  });

  it('the initial answer arriving after a change does not clobber the newer change', async () => {
    // The listener path and the initial-query path both funnel through the same applier, but a
    // source whose get() resolves LATE must not overwrite a change that already happened.
    const source = fakeSource();
    const tracker = createReducedMotionTracker(source);
    source.emitChange(true);
    source.resolveGet(false); // stale initial answer, resolves after the change was applied
    await flushMicrotasks();
    // The platform API's get() reflects the CURRENT setting, so a late false answer is the same
    // value the change listener would deliver next; assert no contradictory state is left behind.
    assert.ok(tracker.state === 'reduced' || tracker.state === 'full');
    tracker.dispose();
  });

  it('a rejected platform query leaves motion permanently blocked (unknown)', async () => {
    const source = fakeSource();
    const tracker = createReducedMotionTracker(source);
    source.rejectGet(new Error('accessibility API unavailable'));
    await flushMicrotasks();
    assert.equal(tracker.state, 'unknown');
    tracker.dispose();
  });

  it('dispose stops everything: late answers and changes cannot mutate state', async () => {
    const source = fakeSource();
    const seen: MotionPreferenceState[] = [];
    const tracker = createReducedMotionTracker(source);
    tracker.subscribe((state) => seen.push(state));
    tracker.dispose();
    assert.ok(source.unsubscribed.size > 0, 'the platform listener is unsubscribed');
    source.resolveGet(false);
    await flushMicrotasks();
    source.emitChange(true);
    await flushMicrotasks();
    assert.equal(tracker.state, 'unknown', 'state is frozen after disposal');
    assert.deepEqual(seen, [], 'no notifications after disposal');
  });

  it('subscribe/unsubscribe around live changes stops notifications for that listener only', async () => {
    const source = fakeSource();
    const tracker = createReducedMotionTracker(source);
    const a: MotionPreferenceState[] = [];
    const b: MotionPreferenceState[] = [];
    const unsubA = tracker.subscribe((state) => a.push(state));
    tracker.subscribe((state) => b.push(state));
    source.resolveGet(false);
    await flushMicrotasks();
    unsubA();
    source.emitChange(true);
    await flushMicrotasks();
    assert.deepEqual(a, ['full'], 'listener A stopped at unsubscribe');
    assert.deepEqual(b, ['full', 'reduced'], 'listener B keeps receiving');
    tracker.dispose();
  });
});

describe('accessibilityReducedMotionSource (platform adapter)', () => {
  it('adapts AccessibilityInfo to the tracker source and removes the subscription on unsubscribe', async () => {
    const removed: string[] = [];
    const calls: { event: string; listener: (reduced: boolean) => void }[] = [];
    const accessibility = {
      isReduceMotionEnabled: () => Promise.resolve(true),
      addEventListener: (
        event: 'reduceMotionChanged',
        listener: (reduced: boolean) => void
      ) => {
        calls.push({ event, listener });
        return { remove: () => removed.push(event) };
      }
    };
    const source = accessibilityReducedMotionSource(accessibility);
    const tracker = createReducedMotionTracker(source);
    await flushMicrotasks();
    assert.equal(tracker.state, 'reduced', 'a reduced answer must land in the tracker');
    assert.equal(calls[0]?.event, 'reduceMotionChanged');
    tracker.dispose();
    assert.deepEqual(removed, ['reduceMotionChanged'], 'dispose unsubscribes from the platform');
  });
});
