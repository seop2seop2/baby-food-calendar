import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthKey, dateKey, parseMonthKey, addMonths, buildMonthGrid, todayKey } from '../../js/dates.js';

test('keys are zero-padded', () => {
  assert.equal(monthKey(2027, 1), '2027-01');
  assert.equal(dateKey(2027, 1, 3), '2027-01-03');
  assert.deepEqual(parseMonthKey('2026-12'), { year: 2026, month: 12 });
});

test('addMonths crosses year boundaries', () => {
  assert.deepEqual(addMonths(2027, 1, -1), { year: 2026, month: 12 });
  assert.deepEqual(addMonths(2026, 12, 1), { year: 2027, month: 1 });
  assert.deepEqual(addMonths(2027, 1, 13), { year: 2028, month: 2 });
});

test('January 2027 spans six Sunday-first weeks', () => {
  const g = buildMonthGrid(2027, 1);
  assert.equal(g.length, 6);
  assert.deepEqual(g[0], [null, null, null, null, null, '2027-01-01', '2027-01-02']);
  assert.equal(g[1][0], '2027-01-03');
  assert.deepEqual(g[5], ['2027-01-31', null, null, null, null, null, null]);
});

test('February 2026 is four weeks, March 2026 is five', () => {
  assert.equal(buildMonthGrid(2026, 2).length, 4);
  assert.equal(buildMonthGrid(2026, 2)[0][0], '2026-02-01');
  assert.equal(buildMonthGrid(2026, 3).length, 5);
});

test('todayKey uses the local date', () => {
  assert.equal(todayKey(new Date(2027, 0, 7, 23, 59)), '2027-01-07');
});
