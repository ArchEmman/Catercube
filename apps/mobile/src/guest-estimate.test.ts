import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  clampGuestCount,
  parseGuestEntry,
  sharedGuestBounds,
  stepGuestCount
} from './guest-estimate.ts';

describe('guest estimate model (brief 4.C)', () => {
  it('steps by ±1 and ±10 and clamps at the listed min and max', () => {
    assert.equal(stepGuestCount(60, 1, 30, 250), 61);
    assert.equal(stepGuestCount(60, -1, 30, 250), 59);
    assert.equal(stepGuestCount(60, 10, 30, 250), 70);
    assert.equal(stepGuestCount(60, -10, 30, 250), 50);
    assert.equal(stepGuestCount(31, -10, 30, 250), 30, 'floor at minimum');
    assert.equal(stepGuestCount(248, 10, 30, 250), 250, 'ceiling at maximum');
  });

  it('exact entry: digits only, separators ignored, empty or non-numeric returns null', () => {
    assert.equal(parseGuestEntry('120'), 120);
    assert.equal(parseGuestEntry(' 1,200 '), 1200);
    assert.equal(parseGuestEntry(''), null);
    assert.equal(parseGuestEntry('12a'), null);
    assert.equal(parseGuestEntry('-5'), null);
    assert.equal(parseGuestEntry('123456'), null, 'more than five digits is rejected');
  });

  it('a typed count outside the bounds is clamped, not left in place', () => {
    assert.equal(clampGuestCount(5, 30, 250), 30);
    assert.equal(clampGuestCount(999, 30, 250), 250);
    assert.equal(clampGuestCount(Number.NaN, 30, 250), 30);
    assert.equal(clampGuestCount(44.6, 30, 250), 45, 'rounds to whole guests');
  });

  it('shared bounds come from the listed caterers, never invented', () => {
    const fallback = { min: 1, max: 2 };
    assert.deepEqual(
      sharedGuestBounds(
        [
          { minGuests: 30, maxGuests: 250 },
          { minGuests: 25, maxGuests: 180 }
        ],
        fallback
      ),
      { min: 25, max: 250 }
    );
    assert.deepEqual(sharedGuestBounds([], fallback), fallback);
  });
});
