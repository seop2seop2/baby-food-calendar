import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeLayout } from '../../js/layout.js';

test('iPad mini portrait, 6 weeks × 7 slots fits on one screen', () => {
  assert.deepEqual(computeLayout({ available: 1049, weeks: 6, slots: 7 }), { lineHeight: 20.1, fontSize: 14, scroll: false });
});

test('iPad mini landscape, 6 weeks × 7 slots scrolls at the minimum line', () => {
  assert.deepEqual(computeLayout({ available: 660, weeks: 6, slots: 7 }), { lineHeight: 16, fontSize: 12, scroll: true });
});

test('lines are capped at 30px', () => {
  assert.deepEqual(computeLayout({ available: 1049, weeks: 4, slots: 5 }), { lineHeight: 30, fontSize: 16, scroll: false });
});

test('unusable space falls back to scrolling', () => {
  assert.equal(computeLayout({ available: 0, weeks: 6, slots: 5 }).scroll, true);
});
